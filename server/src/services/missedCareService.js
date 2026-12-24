import { ENV } from '../config/env.js';
import {
  ACTIVE_APPOINTMENT_STATUSES,
  APPOINTMENT_STATUS,
  ENCOUNTER_STATUS,
  LAB_STATUS,
  ROLES,
  SIGNED_ENCOUNTER_STATUSES,
} from '../constants/domain.js';
import { withDoctor, withPatient } from '../constants/projections.js';
import { Appointment } from '../models/Appointment.js';
import { Doctor } from '../models/Doctor.js';
import { Encounter } from '../models/Encounter.js';
import { LaboratoryOrder } from '../models/LaboratoryOrder.js';
import { Reminder } from '../models/Reminder.js';
import { User } from '../models/User.js';
import { clinicDay, clinicTodayInstants, toDateOnly } from '../utils/clinicTime.js';
import { publishLive } from './liveService.js';
import { notify } from './notificationService.js';

const MINUTE_MS = 60 * 1000;
const DAY_MS = 24 * 60 * MINUTE_MS;
const REMEMBER_MS = 90 * DAY_MS;
const FOLLOW_UP_NOTICE_DAYS = 7;
const FOLLOW_UP_HISTORY_DAYS = 90;
const LIST_LIMIT = 50;

/** Returns true for the first caller only, however often this runs. */
const claim = async (id) => {
  try {
    await Reminder.create({ _id: id, expiresAt: new Date(Date.now() + REMEMBER_MS) });
    return true;
  } catch (error) {
    if (error.code === 11000) return false;
    throw error;
  }
};

const minutesAgo = (minutes) => new Date(Date.now() - minutes * MINUTE_MS);

const unsignedCritical = (doctorFilter, before) => ({
  ...doctorFilter,
  status: LAB_STATUS.PENDING_VERIFICATION,
  'results.flag': 'critical',
  resultsEnteredAt: { $lte: before },
});

/** Critical results past the reminder time. Newer ones are already on the doctor's list to sign. */
const overdueCritical = (doctorFilter) =>
  unsignedCritical(doctorFilter, minutesAgo(ENV.CRITICAL_REMINDER_MINUTES));

/** Visits from earlier days whose notes were started but never signed. */
const unsignedVisits = (doctorFilter) => ({
  ...doctorFilter,
  status: ENCOUNTER_STATUS.DRAFT,
  encounterDate: { $lt: clinicTodayInstants().$gte },
});

/** Signed visits whose follow-up is due soon or overdue, with nothing booked since. */
const findDueFollowUps = async () => {
  const today = toDateOnly(clinicDay()).getTime();
  const encounters = await Encounter.find({
    status: { $in: SIGNED_ENCOUNTER_STATUSES },
    'followUpPlan.recommendedDate': {
      $gte: new Date(today - FOLLOW_UP_HISTORY_DAYS * DAY_MS),
      $lte: new Date(today + FOLLOW_UP_NOTICE_DAYS * DAY_MS),
    },
  })
    .select('patientId doctorId encounterDate followUpPlan.recommendedDate')
    .populate([withPatient(), withDoctor])
    .sort({ 'followUpPlan.recommendedDate': 1 })
    .limit(500)
    .lean();

  if (encounters.length === 0) return [];

  const earliestVisit = new Date(Math.min(...encounters.map(({ encounterDate }) => encounterDate.getTime())));
  const [laterVisits, settled] = await Promise.all([
    Appointment.find({
      patientId: { $in: encounters.map((item) => item.patientId?._id) },
      status: { $in: [...ACTIVE_APPOINTMENT_STATUSES, APPOINTMENT_STATUS.COMPLETED] },
      appointmentDate: { $gt: toDateOnly(clinicDay(earliestVisit)) },
    })
      .select('patientId appointmentDate')
      .lean(),
    Reminder.find({ _id: { $in: encounters.map((item) => `followup-settled:${item._id}`) } })
      .select('_id')
      .lean(),
  ]);
  const settledIds = new Set(settled.map(({ _id }) => _id));

  return encounters.filter(({ _id, patientId, encounterDate }) => {
    if (!patientId || settledIds.has(`followup-settled:${_id}`)) return false;
    const visitDay = toDateOnly(clinicDay(encounterDate));
    return !laterVisits.some((visit) => visit.patientId.equals(patientId._id) && visit.appointmentDate > visitDay);
  });
};

const remindAboutCriticalResults = async () => {
  const waiting = await LaboratoryOrder.find(overdueCritical({}))
    .select('orderNumber testName doctorId resultsEnteredAt')
    .limit(200)
    .lean();
  if (waiting.length === 0) return;

  const doctors = await Doctor.find({ isActive: true }).select('userId').lean();
  for (const order of waiting) {
    // Corrected results get a new entry time, and so a new set of reminders.
    const key = `critical:${order._id}:${order.resultsEnteredAt.getTime()}`;
    const message = (minutes) => `${order.testName} (${order.orderNumber}) has waited over ${minutes} minutes.`;

    if (await claim(`${key}:reminder`)) {
      await notify({
        userId: doctors.find((doctor) => doctor._id.equals(order.doctorId))?.userId,
        title: 'Critical result still not signed',
        message: message(ENV.CRITICAL_REMINDER_MINUTES),
        type: 'lab',
        link: '/doctor/results',
      });
    }
    const isOverdue = order.resultsEnteredAt <= minutesAgo(ENV.CRITICAL_ESCALATION_MINUTES);
    if (isOverdue && (await claim(`${key}:escalation`))) {
      await Promise.all(
        doctors
          .filter((doctor) => !doctor._id.equals(order.doctorId))
          .map((doctor) =>
            notify({
              userId: doctor.userId,
              title: "Another doctor's critical result needs signing",
              message: message(ENV.CRITICAL_ESCALATION_MINUTES),
              type: 'lab',
              link: '/doctor/results?all=1',
            })
          )
      );
    }
  }
};

const remindAboutUnsignedVisits = async () => {
  const rows = await Encounter.aggregate([
    { $match: unsignedVisits({}) },
    { $group: { _id: '$doctorId', count: { $sum: 1 } } },
  ]);
  for (const { _id: doctorId, count } of rows) {
    if (!(await claim(`unsigned:${doctorId}:${clinicDay()}`))) continue;
    const doctor = await Doctor.findById(doctorId).select('userId').lean();
    await notify({
      userId: doctor?.userId,
      title: 'Visits waiting for your signature',
      message: `${count} earlier ${count === 1 ? 'visit has' : 'visits have'} notes that are not signed.`,
      type: 'clinical',
      link: '/doctor/dashboard',
    });
  }
};

const remindAboutFollowUps = async () => {
  const id = `followups:${clinicDay()}`;
  if (await Reminder.exists({ _id: id })) return;
  const due = await findDueFollowUps();
  if (due.length === 0 || !(await claim(id))) return;

  const staff = await User.find({ role: ROLES.RECEPTIONIST, isActive: true }).select('_id').lean();
  await Promise.all(
    staff.map(({ _id }) =>
      notify({
        userId: _id,
        title: 'Follow-up visits to book',
        message: `${due.length} ${due.length === 1 ? 'patient is' : 'patients are'} due for a follow-up with nothing booked.`,
        type: 'appointment',
        link: '/receptionist/dashboard',
      })
    )
  );
};

/** Runs every minute. Safe to run late, or twice: each reminder is sent once. */
export const runMissedCareChecks = async () => {
  await remindAboutCriticalResults();
  await remindAboutUnsignedVisits();
  await remindAboutFollowUps();
};

const forDoctor = async ({ doctorId }) => {
  const mine = { doctorId: doctorId ?? null };
  const [criticalResults, visits] = await Promise.all([
    LaboratoryOrder.find(overdueCritical(mine))
      .select('testName resultsEnteredAt patientId')
      .populate(withPatient())
      .sort({ resultsEnteredAt: 1 })
      .limit(LIST_LIMIT)
      .lean(),
    Encounter.find(unsignedVisits(mine))
      .select('appointmentId encounterDate chiefComplaint patientId')
      .populate(withPatient())
      .sort({ encounterDate: 1 })
      .limit(LIST_LIMIT)
      .lean(),
  ]);
  return { criticalResults, unsignedVisits: visits };
};

/** Reception gets what it needs to make a call: who, their number, which doctor, and by when. */
const forReception = async () => {
  const due = await findDueFollowUps();
  return {
    followUps: due.slice(0, LIST_LIMIT).map(({ _id, patientId, doctorId, followUpPlan }) => ({
      _id,
      patient: patientId,
      doctor: doctorId,
      dueDate: followUpPlan.recommendedDate,
    })),
  };
};

const forAdmin = async () => {
  const [criticalResults, visits, followUps] = await Promise.all([
    LaboratoryOrder.countDocuments(overdueCritical({})),
    Encounter.countDocuments(unsignedVisits({})),
    findDueFollowUps(),
  ]);
  return { counts: { criticalResults, unsignedVisits: visits, followUps: followUps.length } };
};

export const getNeedsAttention = (user) =>
  ({ [ROLES.DOCTOR]: forDoctor, [ROLES.RECEPTIONIST]: forReception, [ROLES.ADMIN]: forAdmin })[user.role](user);

/** For a patient who was contacted and does not want or need the follow-up. */
export const settleFollowUp = async (encounterId, { userId, reason }) => {
  await Reminder.updateOne(
    { _id: `followup-settled:${encounterId}` },
    { $setOnInsert: { settledBy: userId, reason } },
    { upsert: true }
  );
  publishLive('queue');
};
