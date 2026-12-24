import { escapeRegex } from '../utils/query.js';

const words = (text) => text.toLowerCase().split(/\s+/).filter(Boolean);
const digitsOnly = (text) => text.replace(/\D/g, '');

const LOCAL_DIGITS = 10;
/** "+91 98765 43210" -> with and without the country code, so either way of writing it is found. */
const phoneKeys = (phone) => {
  const digits = digitsOnly(phone);
  return digits.length > LOCAL_DIGITS ? [digits, digits.slice(-LOCAL_DIGITS)] : [digits];
};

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
      ...phoneKeys(phone),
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

const MIN_PHONE_DIGITS = 7; // shorter ones could equal the digits of an MRN

/** Matches patients with this phone number, however it was written down. */
export const samePhoneFilter = (phone) => {
  const keys = phoneKeys(phone);
  return keys[0].length < MIN_PHONE_DIGITS ? { phone } : { searchKeys: { $in: keys } };
};

const NEEDS_KEYS = {
  $or: [
    { searchKeys: { $exists: false } },
    // Saved before phone numbers were also stored without their country code.
    { phone: /^\s*(\+|00)/, searchKeys: { $not: /^\d{10}$/ } },
  ],
};

/** Fills in search keys for patients saved before they existed. Safe to run again at any time. */
export const backfillSearchKeys = async ({ onlyMissing = true } = {}) => {
  const { Patient } = await import('../models/Patient.js');
  const patients = Patient.find(onlyMissing ? NEEDS_KEYS : {})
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
