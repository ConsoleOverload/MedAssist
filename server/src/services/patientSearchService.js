import { escapeRegex } from '../utils/query.js';

const words = (text) => text.toLowerCase().split(/\s+/).filter(Boolean);
const digitsOnly = (text) => text.replace(/\D/g, '');

/**
 * Everything a patient can be found by, as short lowercase entries in one indexed array:
 * each part of the name, the MRN with and without its prefix, the phone digits, and the email.
 */
export const buildSearchKeys = ({ firstName = '', lastName = '', mrn = '', phone = '', email = '' }) => [
  ...new Set(
    [
      ...words(firstName),
      ...words(lastName),
      ...`${firstName} ${lastName}`.toLowerCase().split(/[\s'-]+/),
      mrn.toLowerCase(),
      digitsOnly(mrn),
      digitsOnly(phone),
      email.toLowerCase(),
    ].filter(Boolean)
  ),
];

/** Turns "maya fam" into a filter where every word starts one of the patient's search keys. */
export const patientSearchFilter = (search) => {
  const text = search.trim();
  // "555-010-0101" and "(555) 010 0101" are one phone number, not several words.
  const isPhoneNumber = /^[\d\s()+.-]+$/.test(text);
  const terms = isPhoneNumber ? [digitsOnly(text)].filter(Boolean) : words(text);
  if (terms.length === 0) return {};
  return { $and: terms.map((term) => ({ searchKeys: { $regex: `^${escapeRegex(term)}` } })) };
};

/** Fills in search keys for patients saved before they existed. Safe to run again at any time. */
export const backfillSearchKeys = async ({ onlyMissing = true } = {}) => {
  const { Patient } = await import('../models/Patient.js');
  const patients = Patient.find(onlyMissing ? { searchKeys: { $exists: false } } : {})
    .select('firstName lastName mrn phone email')
    .lean()
    .cursor({ batchSize: 1000 });

  let updated = 0;
  let batch = [];
  const flush = async () => {
    if (batch.length > 0) await Patient.collection.bulkWrite(batch, { ordered: false });
    updated += batch.length;
    batch = [];
  };
  for await (const patient of patients) {
    batch.push({
      updateOne: { filter: { _id: patient._id }, update: { $set: { searchKeys: buildSearchKeys(patient) } } },
    });
    if (batch.length === 1000) await flush();
  }
  await flush();
  return updated;
};
