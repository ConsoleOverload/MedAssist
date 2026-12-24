import mongoose from 'mongoose';
import { ENV } from '../config/env.js';
import { FEATURES } from '../config/features.js';
import { APPOINTMENT_STATUS, INVOICE_STATUS, LAB_STATUS } from '../constants/domain.js';
import { PATIENT_CLINICAL, withDoctor, withPatient } from '../constants/projections.js';
import { Appointment } from '../models/Appointment.js';
import { Department } from '../models/Department.js';
import { Doctor } from '../models/Doctor.js';
import { Encounter } from '../models/Encounter.js';
import { Invoice } from '../models/Invoice.js';
import { LaboratoryOrder } from '../models/LaboratoryOrder.js';
import { Patient } from '../models/Patient.js';
import { Prescription } from '../models/Prescription.js';
import { cached } from '../utils/cached.js';
import { DAY_MS, clinicTodayInstants, dateOnlyRange } from '../utils/clinicTime.js';
import { toPaise, toRupees } from '../utils/money.js';
import { releasedToPatient } from './labService.js';
import { getWaitAccuracy, withWaits } from './waitTimeService.js';

const MAX_PENDING_LOADED = 100;
const MAX_PENDING_SHOWN = 10;
const TREND_DAYS = 14;

const { ARRIVED, BOOKED, CANCELLED, COMPLETED, IN_CONSULTATION, NO_SHOW } = APPOINTMENT_STATUS;
const UNPAID = Object.freeze([INVOICE_STATUS.PENDING, INVOICE_STATUS.PARTIALLY_PAID]);

// Counting every patient is the slowest part of a dashboard, and the total barely moves.
const countPatients = cached(() => Patient.countDocuments({ isActive: true }), 60 * 1000);

const countByStatus = async (model, match) => {
  const rows = await model.aggregate([{ $match: match }, { $group: { _id: '$status', count: { $sum: 1 } } }]);
  const counts = Object.fromEntries(rows.map(({ _id, count }) => [_id, count]));
  return {
    get: (status) => counts[status] ?? 0,
    total: rows.reduce((sum, { count }) => sum + count, 0),
  };
};

const sumPayments = async (match = {}) => {
  const [row] = await Invoice.aggregate([
    { $match: match },
    { $group: { _id: null, total: { $sum: '$paidAmount' } } },
  ]);
  return toRupees(toPaise(row?.total ?? 0));
};

/** Visits and payments for each of the last days, oldest first, with zeros for quiet days. */
const getDailyTrend = cached(async () => {
  const today = dateOnlyRange().$gte.getTime();
  const span = (TREND_DAYS - 1) * DAY_MS;
  const paidSince = { 'payments.paidAt': { $gte: new Date(clinicTodayInstants().$gte.getTime() - span) } };
  const [visits, payments] = await Promise.all([
    Appointment.aggregate([
      {
        $match: {
          appointmentDate: { $gte: new Date(today - span), $lte: new Date(today) },
          status: { $nin: [CANCELLED, NO_SHOW] },
        },
      },
      { $group: { _id: { $dateToString: { date: '$appointmentDate', format: '%Y-%m-%d' } }, total: { $sum: 1 } } },
    ]),
    Invoice.aggregate([
      { $match: paidSince },
      { $project: { 'payments.paidAt': 1, 'payments.amount': 1 } },
      { $unwind: '$payments' },
      { $match: paidSince },
      {
        $group: {
          _id: { $dateToString: { date: '$payments.paidAt', format: '%Y-%m-%d', timezone: ENV.CLINIC_TIMEZONE } },
          total: { $sum: '$payments.amount' },
        },
      },
    ]),
  ]);
  const byDay = (rows) => new Map(rows.map(({ _id, total }) => [_id, total]));
  const [visitsByDay, paidByDay] = [byDay(visits), byDay(payments)];
  return Array.from({ length: TREND_DAYS }, (_, index) => {
    const date = new Date(today - span + index * DAY_MS).toISOString().slice(0, 10);
    return { date, visits: visitsByDay.get(date) ?? 0, collected: toRupees(toPaise(paidByDay.get(date) ?? 0)) };
  });
}, 60 * 1000);

/** Today's visits per doctor and status. Counts only: administrators do not see patients. */
const getWorkloadByDoctor = async () => {
  const [doctors, rows] = await Promise.all([
    Doctor.find({ isActive: true })
      .select(withDoctor.select)
      .populate(withDoctor.populate)
      .sort({ createdAt: 1 })
      .lean(),
    Appointment.aggregate([
      { $match: { appointmentDate: dateOnlyRange() } },
      { $group: { _id: { doctorId: '$doctorId', status: '$status' }, count: { $sum: 1 } } },
    ]),
  ]);
  return doctors.map((doctor) => {
    const count = (status) =>
      rows.find(({ _id }) => _id.doctorId.equals(doctor._id) && _id.status === status)?.count ?? 0;
    return {
      _id: doctor._id,
      doctor,
      booked: count(BOOKED),
      waiting: count(ARRIVED),
      inConsultation: count(IN_CONSULTATION),
      completed: count(COMPLETED),
    };
  });
};

export const getAdminDashboard = async () => {
  const [totalPatients, today, activeDoctors, departments, totalRevenue, workload, trend, waitAccuracy] =
    await Promise.all([
      countPatients(),
      countByStatus(Appointment, { appointmentDate: dateOnlyRange() }),
      Doctor.countDocuments({ isActive: true }),
      Department.countDocuments({ isActive: true }),
      sumPayments({ status: { $in: [INVOICE_STATUS.PAID, INVOICE_STATUS.PARTIALLY_PAID] } }),
      getWorkloadByDoctor(),
      getDailyTrend(),
      FEATURES.waitTimes ? getWaitAccuracy() : null,
    ]);

  return {
    kpis: {
      totalPatients,
      appointmentsToday: today.total,
      totalToday: today.total,
      arrivedQueue: today.get(ARRIVED),
      inConsultation: today.get(IN_CONSULTATION),
      completedToday: today.get(COMPLETED),
      activeDoctors,
      departments,
      totalRevenue,
    },
    workload,
    trend,
    waitAccuracy,
    system: {
      database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
      aiProvider: ENV.GEMINI_API_KEY ? 'Gemini' : 'Built-in',
    },
  };
};

export const getDoctorDashboard = async ({ doctorId }) => {
  const mine = { doctorId: doctorId ?? null };
  const pendingFilter = { ...mine, status: LAB_STATUS.PENDING_VERIFICATION };

  const [appointments, pendingApprovals, pendingLabVerifications, criticalLabs] = await Promise.all([
    Appointment.find({ ...mine, appointmentDate: dateOnlyRange() })
      .populate([withPatient(PATIENT_CLINICAL), withDoctor])
      .sort({ startTime: 1 })
      .limit(200)
      .lean(),
    LaboratoryOrder.find(pendingFilter)
      .populate([withPatient(), { path: 'resultsEnteredBy', select: 'name' }])
      .sort({ resultsEnteredAt: 1 })
      .limit(MAX_PENDING_LOADED)
      .lean(),
    LaboratoryOrder.countDocuments(pendingFilter),
    LaboratoryOrder.countDocuments({ ...pendingFilter, 'results.flag': 'critical' }),
  ]);

  const encounters = await Encounter.find({ appointmentId: { $in: appointments.map((a) => a._id) } })
    .select('appointmentId status vitals')
    .lean();
  const encounterFor = new Map(encounters.map((item) => [item.appointmentId.toString(), item]));
  const isCritical = (order) => order.results.some((result) => result.flag === 'critical');
  const count = (status) => appointments.filter((item) => item.status === status).length;

  return {
    kpis: {
      totalToday: appointments.length,
      arrivedQueue: count(ARRIVED),
      inConsultation: count(IN_CONSULTATION),
      completedToday: count(COMPLETED),
      pendingLabVerifications,
      criticalLabs,
    },
    todayAppointments: appointments.map((item) => ({
      ...item,
      encounter: encounterFor.get(item._id.toString()) ?? null,
    })),
    // Critical results first; otherwise longest-waiting first.
    pendingApprovals: pendingApprovals
      .sort((a, b) => Number(isCritical(b)) - Number(isCritical(a)))
      .slice(0, MAX_PENDING_SHOWN),
  };
};

export const getReceptionDashboard = async () => {
  const today = { appointmentDate: dateOnlyRange() };
  const [counts, waitingQueue, expectedToday, pendingInvoices, totalRegisteredPatients] = await Promise.all([
    countByStatus(Appointment, today),
    Appointment.find({ ...today, status: { $in: [ARRIVED, IN_CONSULTATION] } })
      .populate([withPatient(), withDoctor])
      .sort({ checkInTime: 1 })
      .limit(200)
      .lean(),
    Appointment.find({ ...today, status: BOOKED })
      .populate([withPatient(), withDoctor])
      .sort({ startTime: 1 })
      .limit(200)
      .lean(),
    Invoice.countDocuments({ status: { $in: UNPAID } }),
    countPatients(),
  ]);

  return {
    kpis: {
      appointmentsToday: counts.total,
      inWaitingRoom: counts.get(ARRIVED),
      inConsultation: counts.get(IN_CONSULTATION),
      pendingInvoices,
      totalRegisteredPatients,
    },
    waitingQueue: FEATURES.waitTimes ? await withWaits(waitingQueue) : waitingQueue,
    expectedToday,
  };
};

export const getLabDashboard = async () => {
  const [counts, releasedToday] = await Promise.all([
    countByStatus(LaboratoryOrder, { status: { $ne: LAB_STATUS.RELEASED } }),
    LaboratoryOrder.countDocuments({ status: LAB_STATUS.RELEASED, releasedAt: clinicTodayInstants() }),
  ]);
  return {
    kpis: {
      ordered: counts.get(LAB_STATUS.ORDERED),
      sampleCollected: counts.get(LAB_STATUS.SAMPLE_COLLECTED),
      processing: counts.get(LAB_STATUS.IN_PROCESSING),
      pendingVerification: counts.get(LAB_STATUS.PENDING_VERIFICATION),
      verified: counts.get(LAB_STATUS.VERIFIED),
      releasedToday,
    },
  };
};

export const getPatientDashboard = async ({ patientId }) => {
  if (!patientId) {
    return {
      kpis: { upcomingCount: 0, activePrescriptions: 0, releasedLabReports: 0, unpaidInvoices: 0, amountDue: 0 },
      upcomingAppointments: [],
    };
  }

  const upcoming = {
    patientId,
    appointmentDate: { $gte: dateOnlyRange().$gte },
    status: { $in: [BOOKED, ARRIVED, IN_CONSULTATION] },
  };
  const [upcomingAppointments, upcomingCount, activePrescriptions, releasedLabReports, unpaid] =
    await Promise.all([
      Appointment.find(upcoming)
        .populate(withDoctor)
        .sort({ appointmentDate: 1, startTime: 1 })
        .limit(3)
        .lean(),
      Appointment.countDocuments(upcoming),
      Prescription.countDocuments({ patientId, status: 'active' }),
      LaboratoryOrder.countDocuments(releasedToPatient(patientId)),
      Invoice.find({ patientId, status: { $in: UNPAID } }).select('balanceAmount').lean(),
    ]);

  const amountDue = toRupees(unpaid.reduce((sum, { balanceAmount }) => sum + toPaise(balanceAmount), 0));
  return {
    kpis: { upcomingCount, activePrescriptions, releasedLabReports, unpaidInvoices: unpaid.length, amountDue },
    upcomingAppointments,
  };
};
