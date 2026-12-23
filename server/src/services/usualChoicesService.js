import { Encounter } from '../models/Encounter.js';
import { Prescription } from '../models/Prescription.js';

const RECENT = 300; // records looked at, newest first
const LIMIT = 30;

/** Only the reusable part of an instruction: anything else may have been written about one patient. */
const foodTiming = (instructions = '') => {
  const [, when] = instructions.match(/\b(before|after|with)\s+(?:food|meals?)\b/i) ?? [];
  return when ? `${when[0].toUpperCase()}${when.slice(1).toLowerCase()} food` : '';
};

/** Most used first. Between equals, whichever came first in `items`, which is the most recent. */
const rank = (items, keyOf) => {
  const groups = new Map();
  for (const item of items) {
    const key = keyOf(item).trim().toLowerCase();
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return [...groups.values()].sort((a, b) => b.length - a.length);
};

const toRegimen = ({ name, dosage, frequency, duration, instructions }) => ({
  name: name.trim(),
  dosage,
  frequency,
  duration,
  instructions: foodTiming(instructions),
});

/**
 * What this doctor prescribes and diagnoses most, learned from their own records so there is no
 * list to maintain. Each medicine comes with the dose and timing they use for it most often.
 */
export const getUsualChoices = async (doctorId) => {
  if (!doctorId) return { medicines: [], diagnoses: [] };

  const [prescriptions, encounters] = await Promise.all([
    Prescription.find({ doctorId, status: { $ne: 'cancelled' } })
      .sort({ createdAt: -1 })
      .limit(RECENT)
      .select('medications')
      .lean(),
    Encounter.find({ doctorId }).sort({ encounterDate: -1 }).limit(RECENT).select('diagnoses').lean(),
  ]);

  const regimens = prescriptions.flatMap(({ medications }) => medications.map(toRegimen));
  // Diagnoses in the doctor's own words have no code and may describe one patient, so they are left out.
  const coded = encounters.flatMap(({ diagnoses = [] }) => diagnoses.filter(({ code }) => code));

  return {
    medicines: rank(regimens, ({ name }) => name)
      .slice(0, LIMIT)
      .map((sameName) => rank(sameName, (regimen) => JSON.stringify(regimen))[0][0]),
    diagnoses: rank(coded, ({ code }) => code)
      .slice(0, LIMIT)
      .map(([{ code, description }]) => ({ code, description })),
  };
};
