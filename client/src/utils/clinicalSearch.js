import { DIAGNOSES } from '../constants/diagnoses.js';
import { MEDICINES } from '../constants/medicines.js';

const LIMIT = 7;

const wordsOf = (text) => text.toLowerCase().split(/[^a-z0-9.%-]+/).filter(Boolean);
const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();

/**
 * Items where every typed word starts some word in their name or search words. Best first: name
 * starts with the text, then name contains it, then only the search words do. Ties keep list order.
 */
const search = (text, items, { nameOf, wordsFor }) => {
  const typed = wordsOf(text);
  if (typed.length === 0) return [];
  const start = text.trim().toLowerCase();

  return items
    .map((item) => {
      const name = wordsOf(nameOf(item));
      const all = [...name, ...wordsOf(wordsFor(item))];
      const isIn = (words) => typed.every((word) => words.some((candidate) => candidate.startsWith(word)));
      if (!isIn(all)) return null;
      const score = nameOf(item).toLowerCase().startsWith(start) ? 0 : isIn(name) ? 1 : 2;
      return { item, score };
    })
    .filter(Boolean)
    .sort((a, b) => a.score - b.score)
    .slice(0, LIMIT)
    .map(({ item }) => item);
};

const KNOWN = new Map(DIAGNOSES.map((item) => [item.code, item]));

/** The same diagnosis under the short name from our list, when it has one. */
export const withKnownName = (diagnosis) => KNOWN.get(diagnosis.code) ?? { words: '', ...diagnosis };

/** The doctor's own usual diagnoses come before the general list. */
export const searchDiagnoses = (text, usual = []) => {
  const mine = usual.map(withKnownName);
  const rest = DIAGNOSES.filter(({ code }) => !usual.some((item) => item.code === code));
  return search(text, [...mine, ...rest], {
    nameOf: ({ description }) => description,
    wordsFor: ({ code, words }) => `${code} ${words}`,
  });
};

export const strengthsOf = (name) => MEDICINES.find((item) => same(item.name, name))?.strengths ?? [];

/**
 * Medicines by name or brand. One the doctor often prescribes carries its usual dose and timing;
 * the others arrive without a dose, because choosing one is the doctor's decision.
 */
export const searchMedicines = (text, usual = []) => {
  const brandsOf = (name) => MEDICINES.find((item) => same(item.name, name))?.brands ?? '';
  const mine = usual.map((regimen) => ({ name: regimen.name, brands: brandsOf(regimen.name), regimen }));
  const rest = MEDICINES.filter(({ name }) => !usual.some((item) => same(item.name, name)));
  return search(text, [...mine, ...rest], {
    nameOf: ({ name }) => name,
    wordsFor: ({ brands }) => brands,
  });
};

/** The brand that matched what was typed, to show why "Paracetamol" answers "Dolo". */
export const matchedBrand = (text, brands) => {
  const [first] = wordsOf(text);
  return first && brands.split(' ').find((brand) => /^[A-Z]/.test(brand) && brand.toLowerCase().startsWith(first));
};

const FOOD = /^(before|after|with) food\b[.,]?\s*/i;

/** "After food. Avoid alcohol" -> { food: 'After food', note: 'Avoid alcohol' } */
export const splitInstructions = (instructions = '') => {
  const [found] = instructions.match(FOOD) ?? [];
  if (!found) return { food: '', note: instructions };
  const food = found.trim().replace(/[.,]$/, '');
  return { food: `${food[0].toUpperCase()}${food.slice(1).toLowerCase()}`, note: instructions.slice(found.length) };
};

export const joinInstructions = ({ food, note }) => (food && note ? `${food}. ${note}` : food || note);
