import { CURRENCY, LOCALE } from '../constants/clinic.js';

const DAY_FORMAT = { year: 'numeric', month: 'short', day: 'numeric' };

/**
 * Formats a calendar day (appointment date, date of birth). These are stored as midnight UTC, so
 * they are read back in UTC; otherwise clinics west of Greenwich would see the previous day.
 */
export const formatDay = (value, options = DAY_FORMAT) =>
  value ? new Date(value).toLocaleDateString(LOCALE, { ...options, timeZone: 'UTC' }) : '—';

/** Formats a moment in time (e.g. when a report was released) in the viewer's own timezone. */
export const formatDate = (value) => (value ? new Date(value).toLocaleDateString(LOCALE, DAY_FORMAT) : '—');

export const formatTime = (value) =>
  value ? new Date(value).toLocaleTimeString(LOCALE, { hour: 'numeric', minute: '2-digit' }) : '—';

export const formatDateTime = (value) => (value ? `${formatDate(value)}, ${formatTime(value)}` : '—');

/** Today as YYYY-MM-DD on the user's own calendar. */
export const todayISO = () => {
  const now = new Date();
  return [now.getFullYear(), now.getMonth() + 1, now.getDate()]
    .map((part) => String(part).padStart(2, '0'))
    .join('-');
};

export const ageFrom = (dateOfBirth) => {
  if (!dateOfBirth) return null;
  const born = new Date(dateOfBirth);
  const now = new Date();
  const hadBirthday =
    now.getMonth() > born.getUTCMonth() ||
    (now.getMonth() === born.getUTCMonth() && now.getDate() >= born.getUTCDate());
  return now.getFullYear() - born.getUTCFullYear() - (hadBirthday ? 0 : 1);
};

export const fullName = (person) => [person?.firstName, person?.lastName].filter(Boolean).join(' ') || '—';

/** e.g. "58 M" */
export const ageAndSex = (patient) =>
  [ageFrom(patient?.dateOfBirth), patient?.gender?.[0]?.toUpperCase()].filter((v) => v !== null && v).join(' ');

export const doctorName = (doctor) => doctor?.userId?.name || 'Doctor';

const moneyFormat = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: CURRENCY });
export const money = (amount) => moneyFormat.format(Number(amount) || 0);

/** For adding up, because 0.1 + 0.2 is not 0.3. Matches server/src/utils/money.js. */
export const toPaise = (rupees) => Math.round(Number(((Number(rupees) || 0) * 100).toFixed(4)));

/** "a, b , ,c" -> ['a', 'b', 'c'] */
export const splitList = (text) =>
  text
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

export const plural = (count, word, pluralWord = `${word}s`) => `${count} ${count === 1 ? word : pluralWord}`;
