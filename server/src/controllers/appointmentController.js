import { FEATURES } from '../config/features.js';
import {
  APPOINTMENT_STATUS,
  APPOINTMENT_STATUS_BY_ROLE,
  APPOINTMENT_TRANSITIONS,
  ROLES,
} from '../constants/domain.js';
import { patientFieldsFor, withDoctor, withPatient } from '../constants/projections.js';
import { Appointment } from '../models/Appointment.js';
import { Doctor } from '../models/Doctor.js';
import { Patient } from '../models/Patient.js';
import { recordAudit } from '../services/auditService.js';
import { createOnce } from '../services/createOnce.js';
import { publishLive } from '../services/liveService.js';
import { notify } from '../services/notificationService.js';
import {
  findNextFreeSlot,
  findWalkInTime,
  validateSlotAvailability,
} from '../services/schedulingService.js';
import { getMyWait, rememberEstimate } from '../services/waitTimeService.js';
import { nextAppointmentNumber, nextQueueToken } from '../services/sequenceService.js';
import { AppError, notFound } from '../utils/AppError.js';
import { clinicDay, dateOnlyRange, toDateOnly } from '../utils/clinicTime.js';
import { logger } from '../utils/logger.js';
import { paginate } from '../utils/query.js';
import { sendSuccess } from '../utils/response.js';

const { ARRIVED, BOOKED, CANCELLED, COMPLETED, IN_CONSULTATION } = APPOINTMENT_STATUS;
const MAX_WALK_IN_ATTEMPTS = 5;

const isSlotCollision = (error) => error.code === 11000 && 'startTime' in (error.keyPattern || {});

/** An estimate is a courtesy: failing to make one must never get in the way of checking in. */
const noteEstimate = async (appointment) => {
  if (!FEATURES.waitTimes) return;
  await rememberEstimate(appointment).catch((error) =>
    logger.error('Could not estimate a wait', { name: error.name, code: error.code })
  );
};

export const getMyWaitTime = async (req, res) => {
  const { patientId } = req.user;
  return sendSuccess(res, FEATURES.waitTimes && patientId ? await getMyWait(patientId) : null);
};

export const listAppointments = async (req, res) => {
  const { doctorId, patientId, date, status, page, limit } = req.query;
  const { role } = req.user;
  const filter = {};

  if (role === ROLES.PATIENT) {
    if (!req.user.patientId) return sendSuccess(res, []);
    filter.patientId = req.user.patientId;
  } else if (patientId) {
    filter.patientId = patientId;
  }

  if (doctorId) filter.doctorId = doctorId;
  else if (role === ROLES.DOCTOR && req.user.doctorId) filter.doctorId = req.user.doctorId;

  if (status) filter.status = status;
  if (date) filter.appointmentDate = dateOnlyRange(date);

  const { items, meta } = await paginate(Appointment, filter, {
    page,
    limit,
    sort: { appointmentDate: -1, startTime: 1 },
    populate: [
      withPatient(patientFieldsFor(role)),
      withDoctor,
      { path: 'serviceId', select: 'name fee durationMinutes' },
    ],
  });
  return sendSuccess(res, items, 'Appointments retrieved', 200, meta);
};

export const getWaitingQueue = async (req, res) => {
  const filter = { appointmentDate: dateOnlyRange(), status: { $in: [ARRIVED, IN_CONSULTATION] } };
  const doctorId = req.query.doctorId || (req.user.role === ROLES.DOCTOR && req.user.doctorId);
  if (doctorId) filter.doctorId = doctorId;

  const queue = await Appointment.find(filter)
    .populate([withPatient(patientFieldsFor(req.user.role)), withDoctor])
    .sort({ queueNumber: 1, checkInTime: 1 })
    .limit(200)
    .lean();
  return sendSuccess(res, queue);
};

export const bookAppointment = async (req, res) => {
  const { doctorId, startTime, serviceId, departmentId, reason, notes, status, requestId } = req.body;
  const isPatient = req.user.role === ROLES.PATIENT;
  const isWalkIn = status === ARRIVED;

  if (isPatient && isWalkIn) throw new AppError('Please check in at the front desk.', 403);
  const patientId = isPatient ? req.user.patientId : req.body.patientId;
  if (!patientId) throw new AppError('Choose a patient.', 422);

  const [doctor, patient] = await Promise.all([
    Doctor.findOne({ _id: doctorId, isActive: true }).populate('userId', 'name').lean(),
    Patient.findOne({ _id: patientId, isActive: true }).select('userId firstName lastName').lean(),
  ]);
  if (!doctor) throw notFound('Doctor');
  if (!patient) throw notFound('Patient');

  // A walk-in is by definition here today.
  const day = isWalkIn ? clinicDay() : req.body.appointmentDate;
  const appointmentDate = toDateOnly(day);

  const pickSlot = async () => {
    if (isWalkIn) return findWalkInTime(doctorId);
    if (startTime) return validateSlotAvailability(doctorId, day, startTime);
    const slot = await findNextFreeSlot(doctorId, day);
    if (!slot) throw new AppError('No free slots are left on this day. Please choose another date.', 409);
    return slot;
  };

  const book = async (requestKey) => {
    const details = {
      requestKey,
      appointmentNumber: await nextAppointmentNumber(day),
      patientId,
      doctorId,
      departmentId: departmentId || doctor.departmentId,
      serviceId,
      appointmentDate,
      reason: reason || 'Consultation',
      notes,
      status: isWalkIn ? ARRIVED : BOOKED,
      checkInTime: isWalkIn ? new Date() : undefined,
      queueNumber: isWalkIn ? await nextQueueToken(doctorId, appointmentDate) : null,
      bookedBy: req.user.userId,
    };

    for (let attempt = 1; ; attempt += 1) {
      const slot = await pickSlot();
      try {
        return await Appointment.create({ ...details, startTime: slot.startTime, endTime: slot.endTime });
      } catch (error) {
        // Someone took this slot first. A walk-in can move to the next one; a booking cannot.
        const canRetry = isWalkIn && isSlotCollision(error) && attempt < MAX_WALK_IN_ATTEMPTS;
        if (!canRetry) throw error;
      }
    }
  };

  const { record: appointment, isRepeat } = await createOnce(
    Appointment,
    { requestId, userId: req.user.userId },
    book
  );
  if (isRepeat) return sendSuccess(res, appointment, 'Appointment booked successfully');
  if (isWalkIn) await noteEstimate(appointment);
  publishLive('queue');

  const when = `${day} at ${appointment.startTime}`;
  await Promise.all([
    notify({
      userId: doctor.userId?._id,
      title: isWalkIn ? 'Patient waiting' : 'New appointment booked',
      message: isWalkIn
        ? `${patient.firstName} ${patient.lastName} has checked in (token ${appointment.queueNumber}).`
        : `${patient.firstName} ${patient.lastName} is booked for ${when}.`,
      type: 'appointment',
      link: '/doctor/dashboard',
    }),
    notify({
      userId: patient.userId,
      title: isWalkIn ? 'You are checked in' : 'Appointment confirmed',
      message: isWalkIn
        ? `Your token is ${appointment.queueNumber}.`
        : `Your appointment with ${doctor.userId?.name || 'your doctor'} is confirmed for ${when}.`,
      type: 'appointment',
      link: '/patient/appointments',
    }),
    recordAudit(req, {
      action: isWalkIn ? 'APPOINTMENT_WALK_IN' : 'APPOINTMENT_BOOK',
      resourceType: 'Appointment',
      resourceId: appointment._id,
      details: { appointmentNumber: appointment.appointmentNumber },
    }),
  ]);

  return sendSuccess(res, appointment, 'Appointment booked successfully', 201);
};

export const updateAppointmentStatus = async (req, res) => {
  const { status, cancellationReason } = req.body;
  const isPatient = req.user.role === ROLES.PATIENT;

  if (!APPOINTMENT_STATUS_BY_ROLE[req.user.role].includes(status)) {
    throw new AppError(
      isPatient ? 'You can only cancel a visit. For other changes, contact the clinic.' : 'Your role does not include this action.',
      403
    );
  }

  const filter = { _id: req.params.id };
  if (isPatient) filter.patientId = req.user.patientId ?? null;
  else if (req.user.role === ROLES.DOCTOR) filter.doctorId = req.user.doctorId ?? null;

  const appointment = await Appointment.findOne(filter).populate([withPatient(patientFieldsFor(req.user.role)), withDoctor]);
  if (!appointment) throw notFound('Appointment');

  const previousStatus = appointment.status;
  if (isPatient && previousStatus !== BOOKED) {
    throw new AppError('This visit can no longer be cancelled. Please contact the clinic.', 409);
  }
  if (previousStatus === status) {
    return sendSuccess(res, appointment, `Appointment is already ${status}`);
  }
  if (!APPOINTMENT_TRANSITIONS[previousStatus].includes(status)) {
    throw new AppError(`An appointment that is ${previousStatus} cannot be changed to ${status}.`, 409);
  }

  const changes = { status };
  if (status === ARRIVED) {
    changes.checkInTime = new Date();
    changes.queueNumber =
      appointment.queueNumber ?? (await nextQueueToken(appointment.doctorId._id, appointment.appointmentDate));
  } else if (status === IN_CONSULTATION) {
    changes.consultationStartTime = new Date();
  } else if (status === COMPLETED) {
    changes.completedTime = new Date();
  } else if (status === CANCELLED) {
    changes.cancelledTime = new Date();
    changes.cancellationReason =
      cancellationReason || (isPatient ? 'Cancelled by patient' : 'Cancelled by clinic');
  }

  const updated = await Appointment.findOneAndUpdate(
    { _id: appointment._id, status: previousStatus },
    { $set: changes },
    { returnDocument: 'after' }
  ).populate([withPatient(patientFieldsFor(req.user.role)), withDoctor]);
  if (!updated) {
    throw new AppError('Someone else has just updated this appointment. Please refresh.', 409);
  }

  if (status === ARRIVED) await noteEstimate(updated);
  publishLive('queue');

  if (isPatient) {
    await notify({
      userId: updated.doctorId?.userId?._id,
      title: 'Appointment cancelled',
      message: `Appointment ${updated.appointmentNumber} was cancelled by the patient.`,
      type: 'appointment',
      link: '/doctor/dashboard',
    });
  }
  await recordAudit(req, {
    action: 'APPOINTMENT_STATUS_CHANGE',
    resourceType: 'Appointment',
    resourceId: updated._id,
    details: { previousStatus, newStatus: status },
  });
  return sendSuccess(res, updated, `Appointment status updated to ${status}`);
};
