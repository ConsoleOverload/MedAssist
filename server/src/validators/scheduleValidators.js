import { z } from 'zod';
import { APPOINTMENT_STATUS, APPOINTMENT_STATUSES } from '../constants/domain.js';
import {
  calendarDate,
  clockTime,
  listQuery,
  notes,
  number,
  objectId,
  oneOf,
  optional,
  optionalText,
  requestId,
} from './common.js';

export const appointmentListQuery = listQuery({
  doctorId: optional(objectId('Doctor')),
  patientId: optional(objectId('Patient')),
  date: optional(calendarDate('Date')),
  status: optional(oneOf('Status', APPOINTMENT_STATUSES)),
});

export const queueQuery = z.object({ doctorId: optional(objectId('Doctor')) });

export const bookAppointmentBody = z.object({
  requestId,
  doctorId: objectId('Doctor'),
  patientId: optional(objectId('Patient')),
  appointmentDate: calendarDate('Appointment date'),
  startTime: optional(clockTime('Start time')),
  serviceId: optional(objectId('Service')),
  departmentId: optional(objectId('Department')),
  reason: optionalText('Reason', 300),
  notes: notes('Notes', 2000),
  status: optional(
    oneOf('Status', [APPOINTMENT_STATUS.BOOKED, APPOINTMENT_STATUS.ARRIVED])
  ),
});

export const appointmentStatusBody = z.object({
  status: oneOf('Status', APPOINTMENT_STATUSES),
  cancellationReason: optionalText('Cancellation reason', 300),
});

export const doctorListQuery = z.object({
  departmentId: optional(objectId('Department')),
  search: optionalText('Search', 100),
});

export const slotsQuery = z.object({ date: calendarDate('Date') });

const isOrdered = (start, end) => !start || !end || start < end;

export const availabilityBody = z.object({
  schedules: z
    .array(
      z
        .object({
          dayOfWeek: number('Day of week', 0, 6),
          startTime: clockTime('Start time'),
          endTime: clockTime('End time'),
          breakStartTime: optional(clockTime('Break start')),
          breakEndTime: optional(clockTime('Break end')),
          slotDurationMinutes: optional(number('Slot length', 15, 120)),
          maxPatientsPerDay: optional(number('Patients per day', 1, 200)),
          isAvailable: z.boolean().optional(),
        })
        .refine((day) => isOrdered(day.startTime, day.endTime), 'End time must be after start time')
        .refine((day) => isOrdered(day.breakStartTime, day.breakEndTime), 'Break must end after it starts')
    )
    .min(1, 'At least one day is required')
    .max(7),
});
