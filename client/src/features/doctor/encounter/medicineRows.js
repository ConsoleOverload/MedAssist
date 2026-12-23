const FIELDS = ['name', 'dosage', 'frequency', 'duration', 'instructions'];
const NEEDED = { dosage: 'dose', frequency: 'how often', duration: 'how long' };

let lastId = 0;

/** A medicine on the screen. `rowId` only tells rows apart and is never sent. */
export const toRow = (medicine) => {
  lastId += 1;
  return { rowId: lastId, ...Object.fromEntries(FIELDS.map((field) => [field, medicine[field] ?? ''])) };
};

export const toMedication = (row) => Object.fromEntries(FIELDS.map((field) => [field, row[field].trim()]));

/** What still has to be chosen, in words: ['dose', 'how long'] */
export const missingFrom = (row) =>
  Object.entries(NEEDED)
    .filter(([field]) => !row[field].trim())
    .map(([, words]) => words);

const sameName = (a, b) => a.name.trim().toLowerCase() === b.name.trim().toLowerCase();

/** Those that are not on the prescription yet, so that a double tap cannot add one twice. */
export const notYetIn = (rows, medicines) => medicines.filter((medicine) => !rows.some((row) => sameName(row, medicine)));
