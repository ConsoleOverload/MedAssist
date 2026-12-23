import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { DIAGNOSES } from '../src/constants/diagnoses.js';
import { MEDICINES, STARTER_MEDICINES } from '../src/constants/medicines.js';
import { missingFrom, notYetIn, toMedication, toRow } from '../src/features/doctor/encounter/medicineRows.js';
import {
  joinInstructions,
  matchedBrand,
  searchDiagnoses,
  searchMedicines,
  splitInstructions,
  strengthsOf,
} from '../src/utils/clinicalSearch.js';

const names = (items) => items.map(({ name }) => name);
const codes = (items) => items.map(({ code }) => code);

describe('Diagnosis search', () => {
  test('everyday words find the right code', () => {
    const expected = {
      fever: 'R50.9',
      'loose motions': 'A09',
      sugar: 'E11.9',
      'high bp': 'I10',
      giddiness: 'R42',
      piles: 'K64.9',
      'back pain': 'M54.5',
      dengue: 'A90',
      R50: 'R50.9',
    };
    for (const [text, code] of Object.entries(expected)) {
      assert.ok(codes(searchDiagnoses(text)).includes(code), `"${text}" should find ${code}`);
    }
    assert.equal(searchDiagnoses('fever')[0].code, 'R50.9');
  });

  test('nothing typed, or nothing known, gives no suggestions', () => {
    assert.deepEqual(searchDiagnoses('  '), []);
    assert.deepEqual(searchDiagnoses('zzz'), []);
  });

  test("the doctor's usual ones come first and are not repeated", () => {
    const found = searchDiagnoses('pain', [{ code: 'M54.2', description: 'Neck pain' }]);
    assert.ok(codes(found).indexOf('M54.2') < codes(found).indexOf('M54.5'));
    assert.equal(codes(found).filter((code) => code === 'M54.2').length, 1);
  });

  test('every code is listed once', () => {
    assert.equal(new Set(codes(DIAGNOSES)).size, DIAGNOSES.length);
  });
});

describe('Medicine search', () => {
  test('brands find the medicine, and say which brand matched', () => {
    const [found] = searchMedicines('dolo');
    assert.equal(found.name, 'Paracetamol');
    assert.equal(matchedBrand('dolo', found.brands), 'Dolo');
    assert.equal(matchedBrand('para', found.brands), undefined);
    assert.ok(names(searchMedicines('augm')).includes('Amoxicillin + clavulanic acid'));
  });

  test('never suggests a dose, except the one this doctor uses', () => {
    assert.equal(searchMedicines('panto')[0].regimen, undefined);
    const usual = [{ name: 'Pantoprazole', dosage: '40 mg', frequency: '1-0-0 (morning)', duration: '5 days' }];
    const found = searchMedicines('panto', usual);
    assert.equal(found[0].regimen.dosage, '40 mg');
    assert.equal(names(found).filter((name) => name === 'Pantoprazole').length, 1);
  });

  test('every medicine is listed once and has a strength to tap', () => {
    assert.equal(new Set(names(MEDICINES)).size, MEDICINES.length);
    assert.ok(MEDICINES.every(({ strengths }) => strengths.length > 0));
    assert.deepEqual(strengthsOf('paracetamol'), ['500 mg', '650 mg']);
    assert.deepEqual(strengthsOf('Something new'), []);
  });
});

describe('Medicines on the prescription', () => {
  test('says what is missing, and starters need nothing more', () => {
    assert.deepEqual(missingFrom(toRow({ name: 'Cetirizine' })), ['dose', 'how often', 'how long']);
    assert.ok(STARTER_MEDICINES.every((medicine) => missingFrom(toRow(medicine)).length === 0));
  });

  test('sends only the medicine itself, and adds none twice', () => {
    const row = toRow({ ...STARTER_MEDICINES[0], _id: 'old', quantity: '14 tablets' });
    assert.deepEqual(toMedication(row), STARTER_MEDICINES[0]);
    assert.deepEqual(notYetIn([row], [{ name: 'paracetamol ' }]), []);
  });

  test('food timing and the note stay together in one instruction', () => {
    assert.deepEqual(splitInstructions('After food. Avoid alcohol'), { food: 'After food', note: 'Avoid alcohol' });
    assert.deepEqual(splitInstructions('May cause drowsiness'), { food: '', note: 'May cause drowsiness' });
    for (const text of ['', 'Before food', 'After food. Avoid alcohol', 'Dissolve in water']) {
      assert.equal(joinInstructions(splitInstructions(text)), text);
    }
  });
});
