import {
  ALLERGY_FAMILIES,
  CROSS_REACTIONS,
  INGREDIENTS,
  INTERACTIONS,
  NO_DOUBLE_FAMILIES,
  NON_DRUG_ALLERGIES,
} from '../constants/medicineRules.js';
import { Patient } from '../models/Patient.js';
import { getCurrentMedicines } from './currentMedicines.js';

// Fixed rules, applied the same way every time. This only ever warns: the doctor decides.

const normalize = (text) => ` ${text.toLowerCase().replace(/[^a-z0-9-]+/g, ' ').trim()} `;

const LOOKUP = Object.entries(INGREDIENTS).flatMap(([ingredient, { names }]) =>
  [ingredient, ...names].map((name) => [normalize(name), ingredient])
);

/** "Augmentin 625" -> ['amoxicillin']. Combination products can contain several ingredients. */
export const findIngredients = (text) => {
  const haystack = normalize(text);
  return [...new Set(LOOKUP.filter(([name]) => haystack.includes(name)).map(([, ingredient]) => ingredient))];
};

/** "Pantoprazole + domperidone" -> ['domperidone'] when only the first one is in the rules. */
const unknownParts = (name) => {
  const parts = name.split('+').map((part) => part.trim()).filter(Boolean);
  const unknown = parts.filter((part) => findIngredients(part).length === 0);
  return unknown.length === parts.length ? [name] : unknown;
};

const familiesOf = (ingredient) => INGREDIENTS[ingredient].families;
const matches = (ingredient, target) => ingredient === target || familiesOf(ingredient).includes(target);

const readAllergy = (text) => {
  const words = normalize(text).trim().split(' ');
  const ingredients = findIngredients(text);
  const families = [...new Set(words.map((word) => ALLERGY_FAMILIES[word]).filter(Boolean))];
  const isDrug = ingredients.length > 0 || families.length > 0;
  const isNonDrug = NON_DRUG_ALLERGIES.some((name) => normalize(text).includes(normalize(name)));
  return { text, ingredients, families, isDrug, isNonDrug };
};

const allergyWarning = (medicine, ingredients, allergy) => {
  const about = { kind: 'allergy', medicine };
  const recorded = `Recorded allergy: ${allergy.text}.`;

  const isSame =
    ingredients.some((item) => allergy.ingredients.includes(item) || allergy.families.some((f) => matches(item, f))) ||
    // Catches a medicine that is not in the rules but is written in the allergy itself.
    (!allergy.isNonDrug && normalize(allergy.text).includes(normalize(medicine)));
  if (isSame) return { ...about, level: 'serious', message: `${recorded} ${medicine} is the same medicine or family.` };

  const allergicFamilies = [...allergy.families, ...allergy.ingredients.flatMap(familiesOf)];
  const isRelated = ingredients.some((item) => familiesOf(item).some((family) => allergicFamilies.includes(family)));
  if (isRelated) {
    return { ...about, level: 'serious', message: `${recorded} ${medicine} belongs to the same drug family.` };
  }

  const isCross = CROSS_REACTIONS.some(
    (rule) => allergicFamilies.includes(rule.allergy) && ingredients.some((item) => matches(item, rule.family))
  );
  return isCross
    ? { ...about, level: 'caution', message: `${recorded} Some people with it also react to ${medicine}.` }
    : null;
};

const pairWarnings = (medicine, ingredients, other, isCurrent) => {
  const found = [];
  const where = isCurrent ? 'already taken by the patient' : 'also on this prescription';

  for (const mine of ingredients) {
    for (const theirs of other.ingredients) {
      if (mine === theirs) {
        found.push({ kind: 'duplicate', level: 'caution', message: `Same ingredient (${mine}) as ${other.name}, ${where}.` });
        continue;
      }
      const shared = familiesOf(mine).find(
        (family) => NO_DOUBLE_FAMILIES.includes(family) && familiesOf(theirs).includes(family)
      );
      if (shared) {
        found.push({ kind: 'duplicate', level: 'caution', message: `Same type of medicine (${shared}) as ${other.name}, ${where}.` });
      }
      const interaction = INTERACTIONS.find(
        ({ a, b }) => (matches(mine, a) && matches(theirs, b)) || (matches(mine, b) && matches(theirs, a))
      );
      if (interaction) {
        found.push({ kind: 'interaction', level: 'serious', message: `With ${other.name} (${where}): ${interaction.effect}.` });
      }
    }
  }
  return found.map((warning) => ({ ...warning, medicine }));
};

/** The rules on their own, without a database. */
export const evaluateMedicines = ({ medicines, allergies = [], current = [] }) => {
  const read = (name) => ({ name, ingredients: findIngredients(name) });
  const items = medicines.map((name) => name.trim()).filter(Boolean).map(read);
  const taking = current.map(read);
  const recorded = allergies.map(readAllergy);

  const warnings = items.flatMap((item, index) => [
    ...recorded.map((allergy) => allergyWarning(item.name, item.ingredients, allergy)).filter(Boolean),
    ...taking.flatMap((other) => pairWarnings(item.name, item.ingredients, other, true)),
    ...items.slice(index + 1).flatMap((other) => pairWarnings(item.name, item.ingredients, other, false)),
  ]);

  const seen = new Set();
  return {
    warnings: warnings
      .filter(({ medicine, message }) => {
        const key = `${medicine}|${message}`;
        return !seen.has(key) && seen.add(key);
      })
      .sort((a, b) => Number(b.level === 'serious') - Number(a.level === 'serious')),
    notChecked: [...new Set(items.flatMap((item) => unknownParts(item.name)))],
    // Current medicines and allergies the rules do not know, so the doctor can judge them.
    unknownCurrent: [...new Set(taking.flatMap((item) => unknownParts(item.name)))],
    unknownAllergies: recorded.filter((a) => !a.isDrug && !a.isNonDrug).map((a) => a.text),
  };
};

export const checkPrescribing = async (patientId, medicines) => {
  const [patient, current] = await Promise.all([
    Patient.findById(patientId).select('allergies').lean(),
    getCurrentMedicines(patientId),
  ]);
  return evaluateMedicines({
    medicines,
    allergies: patient?.allergies ?? [],
    current: current.map(({ name }) => name),
  });
};
