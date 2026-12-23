import { Prescription } from '../models/Prescription.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const UNIT_DAYS = { day: 1, week: 7, month: 30, year: 365 };

/** "90 days" -> 90, "1-2 weeks" -> 14. Returns null when the text does not say, e.g. "ongoing". */
export const durationInDays = (text = '') => {
  const match = text.toLowerCase().match(/(\d+)(?:\s*(?:-|to)\s*(\d+))?\s*(day|week|month|year)/);
  return match ? Number(match[2] ?? match[1]) * UNIT_DAYS[match[3]] : null;
};

/** When the longest medicine on a prescription runs out, or null when that is not stated. */
export const prescriptionEndsAt = ({ issuedDate, medications }) => {
  const days = medications.map((medicine) => durationInDays(medicine.duration));
  if (days.includes(null)) return null;
  return new Date(new Date(issuedDate).getTime() + Math.max(...days) * DAY_MS);
};

/**
 * What the patient should still be taking, worked out from issue date and duration. Medicines
 * without a clear duration are kept in the list, because leaving one out is the riskier mistake.
 */
export const getCurrentMedicines = async (patientId, now = new Date()) => {
  const prescriptions = await Prescription.find({ patientId, status: 'active' })
    .sort({ issuedDate: -1 })
    .limit(50)
    .select('medications issuedDate')
    .lean();

  return prescriptions.flatMap(({ medications, issuedDate }) =>
    medications
      .filter(({ duration }) => {
        const days = durationInDays(duration);
        return days === null || issuedDate.getTime() + days * DAY_MS >= now.getTime();
      })
      .map(({ name, dosage, frequency }) => ({ name, dosage, frequency, issuedDate }))
  );
};
