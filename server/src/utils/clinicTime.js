import { ENV } from '../config/env.js';

// Appointment dates are calendar days, not moments in time. They are stored as midnight UTC of
// that day, and "today" is always decided in the clinic's own timezone (CLINIC_TIMEZONE).

export const DAY_MS = 24 * 60 * 60 * 1000;

// Creating a formatter is slow, so one is shared.
const clinicFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: ENV.CLINIC_TIMEZONE,
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
});

const clinicParts = (instant) => {
  const parts = clinicFormat.formatToParts(instant);
  return Object.fromEntries(parts.map(({ type, value }) => [type, value]));
};

/** The clinic's calendar day for a moment in time, as YYYY-MM-DD. */
export const clinicDay = (instant = new Date()) => {
  const { year, month, day } = clinicParts(instant);
  return `${year}-${month}-${day}`;
};

/** Minutes since midnight on the clinic's wall clock. */
export const clinicMinutesNow = (instant = new Date()) => {
  const { hour, minute } = clinicParts(instant);
  return Number(hour) * 60 + Number(minute);
};

/** Normalizes 'YYYY-MM-DD', a full ISO string, or a Date to midnight UTC of that calendar day. */
export const toDateOnly = (input) => {
  const text = input instanceof Date ? input.toISOString() : String(input);
  return new Date(`${text.slice(0, 10)}T00:00:00.000Z`);
};

/** Query bounds for calendar-day fields such as appointmentDate. */
export const dateOnlyRange = (input = clinicDay()) => {
  const start = toDateOnly(input);
  return { $gte: start, $lt: new Date(start.getTime() + DAY_MS) };
};

/** Query bounds for real timestamps (e.g. releasedAt) that fall within the clinic's today. */
export const clinicTodayInstants = (now = new Date()) => {
  const minutesIn = clinicMinutesNow(now);
  const start = new Date(Math.floor(now.getTime() / 60000) * 60000 - minutesIn * 60000);
  return { $gte: start, $lt: new Date(start.getTime() + DAY_MS) };
};
