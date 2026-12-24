import { ACTIVE_APPOINTMENT_STATUSES } from '../constants/domain.js';
import { Appointment } from '../models/Appointment.js';
import { DoctorAvailability } from '../models/DoctorAvailability.js';
import { AppError } from '../utils/AppError.js';
import { clinicDay, clinicMinutesNow, dateOnlyRange, toDateOnly } from '../utils/clinicTime.js';

// Used only for doctors who have never had a schedule configured.
const DEFAULT_SCHEDULE = Object.freeze({
  startTime: '08:00',
  endTime: '18:00',
  slotDurationMinutes: 30,
  breakStartTime: '13:00',
  breakEndTime: '14:00',
});

export const timeToMinutes = (time) => {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
};

export const minutesToTime = (minutes) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

const overlaps = (startA, endA, startB, endB) => startA < endB && endA > startB;

/** The doctor's working hours for a weekday, or null when it is their day off. */
const getSchedule = async (doctorId, dayOfWeek) => {
  const schedules = await DoctorAvailability.find({ doctorId }).lean();
  if (schedules.length === 0) return DEFAULT_SCHEDULE;
  const schedule = schedules.find((item) => item.dayOfWeek === dayOfWeek);
  return schedule?.isAvailable ? schedule : null;
};

/** Lists every slot in a doctor's day, marking which are free and why the others are not. */
export const getAvailableSlots = async (doctorId, date) => {
  const dayOfWeek = toDateOnly(date).getUTCDay();
  const schedule = await getSchedule(doctorId, dayOfWeek);
  if (!schedule) {
    return {
      isAvailable: false,
      dayOfWeek,
      workingHours: null,
      slots: [],
      message: 'The doctor does not work on this day. Please choose another date.',
    };
  }

  const appointments = await Appointment.find({
    doctorId,
    appointmentDate: dateOnlyRange(date),
    status: { $in: ACTIVE_APPOINTMENT_STATUSES },
  })
    .select('startTime endTime')
    .lean();
  const booked = appointments.map((a) => [timeToMinutes(a.startTime), timeToMinutes(a.endTime)]);

  const day = toDateOnly(date).toISOString().slice(0, 10);
  const today = clinicDay();
  const minutesNow = clinicMinutesNow();
  const isPast = (start) => day < today || (day === today && start < minutesNow);

  const duration = schedule.slotDurationMinutes || 30;
  const dayEnd = timeToMinutes(schedule.endTime);
  const hasBreak = Boolean(schedule.breakStartTime && schedule.breakEndTime);
  const breakStart = hasBreak ? timeToMinutes(schedule.breakStartTime) : 0;
  const breakEnd = hasBreak ? timeToMinutes(schedule.breakEndTime) : 0;

  const slots = [];
  for (let start = timeToMinutes(schedule.startTime); start + duration <= dayEnd; start += duration) {
    const end = start + duration;
    let reason = 'Available';
    if (hasBreak && overlaps(start, end, breakStart, breakEnd)) reason = 'Scheduled Break';
    else if (booked.some(([from, to]) => overlaps(start, end, from, to))) reason = 'Already Booked';
    else if (isPast(start)) reason = 'Time Passed';

    slots.push({
      startTime: minutesToTime(start),
      endTime: minutesToTime(end),
      isAvailable: reason === 'Available',
      reason,
    });
  }

  return {
    isAvailable: true,
    dayOfWeek,
    workingHours: `${schedule.startTime} - ${schedule.endTime}`,
    slots,
  };
};

/**
 * Confirms a requested time is a free slot and returns it. This gives a helpful message early;
 * the unique index on Appointment is what guarantees no double booking under concurrency.
 */
export const validateSlotAvailability = async (doctorId, date, startTime) => {
  const { isAvailable, message, workingHours, slots } = await getAvailableSlots(doctorId, date);
  if (!isAvailable) throw new AppError(message, 409);

  const slot = slots.find((item) => item.startTime === startTime);
  if (!slot) {
    throw new AppError(`${startTime} is outside the doctor's working hours (${workingHours}).`, 409);
  }
  if (slot.reason === 'Scheduled Break') {
    throw new AppError(`${startTime} falls during the doctor's scheduled break.`, 409);
  }
  if (slot.reason === 'Time Passed') {
    throw new AppError(`${startTime} has already passed. Please choose a later slot.`, 409);
  }
  if (!slot.isAvailable) {
    throw new AppError('That time slot is already booked. Please choose another.', 409);
  }
  return slot;
};

/** The first free slot of the day, or null. */
export const findNextFreeSlot = async (doctorId, date) => {
  const { slots } = await getAvailableSlots(doctorId, date);
  return slots.find((slot) => slot.isAvailable) ?? null;
};

const WALK_IN_MINUTES = 15;
const LAST_WALK_IN_START = 24 * 60 - 1 - WALK_IN_MINUTES; // so that it still ends on the same day

/**
 * A time today for a walk-in patient. Walk-ins are never turned away: when no regular slot is left
 * they are placed at the current minute, and the queue token decides who is seen next.
 */
export const findWalkInTime = async (doctorId) => {
  const today = clinicDay();
  const slot = await findNextFreeSlot(doctorId, today);
  if (slot) return slot;

  const taken = new Set(
    await Appointment.distinct('startTime', {
      doctorId,
      appointmentDate: dateOnlyRange(today),
      status: { $in: ACTIVE_APPOINTMENT_STATUSES },
    })
  );
  const start = pickWalkInMinute(clinicMinutesNow(), taken);
  return { startTime: minutesToTime(start), endTime: minutesToTime(start + WALK_IN_MINUTES) };
};

/** The first untaken minute from now on, or the last one before that when the day is nearly over. */
export const pickWalkInMinute = (now, taken) => {
  const from = Math.min(now, LAST_WALK_IN_START);
  const isFree = (minute) => !taken.has(minutesToTime(minute));
  for (let minute = from; minute <= LAST_WALK_IN_START; minute += 1) if (isFree(minute)) return minute;
  for (let minute = from - 1; minute >= 0; minute -= 1) if (isFree(minute)) return minute;
  return from;
};
