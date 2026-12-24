import mongoose from 'mongoose';
import {
  ACTIVE_APPOINTMENT_STATUSES,
  APPOINTMENT_STATUS,
  APPOINTMENT_STATUSES,
} from '../constants/domain.js';
import { withRequestKey } from '../services/createOnce.js';

const appointmentSchema = new mongoose.Schema(
  {
    appointmentNumber: {
      type: String,
      required: true,
      unique: true,
      uppercase: true,
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Patient',
      required: [true, 'Patient is required'],
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: [true, 'Doctor is required'],
    },
    departmentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
    },
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'ClinicService',
    },
    // Calendar day, stored as midnight UTC (see utils/clinicTime.js).
    appointmentDate: {
      type: Date,
      required: [true, 'Appointment date is required'],
    },
    startTime: {
      type: String,
      required: [true, 'Start time is required'], // HH:mm
    },
    endTime: {
      type: String,
      required: [true, 'End time is required'], // HH:mm
    },
    status: {
      type: String,
      enum: APPOINTMENT_STATUSES,
      default: APPOINTMENT_STATUS.BOOKED,
    },
    queueNumber: {
      type: Number,
      default: null,
    },
    reason: {
      type: String,
      default: 'General Consultation',
    },
    notes: {
      type: String,
      default: '',
    },
    checkInTime: {
      type: Date,
    },
    // Minutes estimated at check-in: `raw` from visit lengths alone, `shown` after correction.
    waitEstimate: {
      raw: { type: Number },
      shown: { type: Number },
    },
    consultationStartTime: {
      type: Date,
    },
    completedTime: {
      type: Date,
    },
    cancelledTime: {
      type: Date,
    },
    cancellationReason: {
      type: String,
      default: '',
    },
    bookedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: true,
  }
);

// The database itself refuses two active appointments for the same doctor, day and time, which
// closes the race between checking a slot and booking it. Requires MongoDB 6.0 or newer.
appointmentSchema.index(
  { doctorId: 1, appointmentDate: 1, startTime: 1 },
  {
    name: 'unique_active_doctor_slot',
    unique: true,
    partialFilterExpression: { status: { $in: [...ACTIVE_APPOINTMENT_STATUSES] } },
  }
);
appointmentSchema.index({ appointmentDate: 1, status: 1 });
appointmentSchema.index({ doctorId: 1, appointmentDate: 1, status: 1 });
appointmentSchema.index({ patientId: 1, appointmentDate: -1 });
// Holds only visits with an estimate, so judging accuracy never reads the whole history.
appointmentSchema.index(
  { consultationStartTime: -1 },
  { name: 'visits_with_estimate', partialFilterExpression: { 'waitEstimate.shown': { $exists: true } } }
);

appointmentSchema.plugin(withRequestKey);

export const Appointment = mongoose.model('Appointment', appointmentSchema);
