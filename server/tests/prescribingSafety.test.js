import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { useTestServer } from './helpers.js';
import { INGREDIENTS, INTERACTIONS } from '../src/constants/medicineRules.js';
import { AuditLog } from '../src/models/AuditLog.js';
import { Encounter } from '../src/models/Encounter.js';
import { Prescription } from '../src/models/Prescription.js';
import { durationInDays } from '../src/services/currentMedicines.js';
import { evaluateMedicines } from '../src/services/prescribingSafetyService.js';

const kinds = (input) => evaluateMedicines(input).warnings.map(({ kind, level }) => `${level} ${kind}`);

describe('Prescribing rules', () => {
  test('match allergies by name, brand, family and spelling', () => {
    const allergic = (medicine, allergy) => kinds({ medicines: [medicine], allergies: [allergy] });
    assert.deepEqual(allergic('Amoxicillin', 'Penicillin'), ['serious allergy']);
    assert.deepEqual(allergic('AUGMENTIN 625 Duo', 'penicillins (rash)'), ['serious allergy']);
    assert.deepEqual(allergic('Bactrim DS', 'Sulfa drugs'), ['serious allergy']);
    assert.deepEqual(allergic('Ibuprofen', 'Aspirin (triggers bronchospasm)'), ['serious allergy']);
    assert.deepEqual(allergic('Naproxen', 'NSAIDs'), ['serious allergy']);
    assert.deepEqual(allergic('Cefalexin', 'Penicillin'), ['caution allergy']);
    assert.deepEqual(allergic('Amoxicillin', 'Amoxicillin'), ['serious allergy']);
    assert.deepEqual(allergic('Zanubrutinib', 'zanubrutinib'), ['serious allergy']); // not in the rules
  });

  test('do not warn when there is nothing to warn about', () => {
    assert.deepEqual(kinds({ medicines: ['Paracetamol'], allergies: ['Penicillin', 'Aspirin', 'Latex', 'Peanuts'] }), []);
    assert.deepEqual(kinds({ medicines: ['Azithromycin'], allergies: ['Penicillin'], current: ['Metformin'] }), []);
    assert.deepEqual(kinds({ medicines: ['Furosemide'], allergies: ['Sulfa drugs'] }), []);
  });

  test('find duplicates and interactions, with current medicines and within one prescription', () => {
    assert.deepEqual(kinds({ medicines: ['Crocin'], current: ['Paracetamol 650'] }), ['caution duplicate']);
    assert.deepEqual(kinds({ medicines: ['Ibuprofen', 'Diclofenac'] }), ['caution duplicate']);
    assert.deepEqual(kinds({ medicines: ['Ibuprofen'], current: ['Warfarin'] }), ['serious interaction']);
    assert.deepEqual(kinds({ medicines: ['Warfarin'], current: ['Brufen'] }), ['serious interaction']);
    assert.deepEqual(kinds({ medicines: ['Viagra', 'GTN spray'] }), ['serious interaction']);
  });

  test('say what was not checked instead of implying it is safe', () => {
    const result = evaluateMedicines({
      medicines: ['Amoxicilin', 'Paracetamol'], // misspelled on purpose
      allergies: ['Iodine contrast', 'Latex'],
      current: ['Herbal mix'],
    });
    assert.deepEqual(result.notChecked, ['Amoxicilin']);
    assert.deepEqual(result.unknownAllergies, ['Iodine contrast']);
    assert.deepEqual(result.unknownCurrent, ['Herbal mix']);
  });

  test('every interaction names a real ingredient or family', () => {
    const known = new Set(Object.entries(INGREDIENTS).flatMap(([name, { families }]) => [name, ...families]));
    INTERACTIONS.forEach(({ a, b }) => assert.ok(known.has(a) && known.has(b), `${a} + ${b}`));
  });

  test('read durations as doctors write them', () => {
    const cases = { '90 days': 90, '7 day course': 7, '1-2 weeks': 14, '3 to 5 days': 5, '6 months': 180, ongoing: null };
    for (const [text, days] of Object.entries(cases)) assert.equal(durationInDays(text), days, text);
  });
});

describe('Prescribing safety in use', () => {
  const api = useTestServer();

  test('warns, allows, and records what the doctor was shown', async () => {
    const encounter = await Encounter.findOne({ status: 'draft' }); // Arthur: Penicillin, Sulfa drugs
    const check = await api.request('POST', '/prescriptions/check', {
      as: 'doctor',
      body: { patientId: encounter.patientId, medicines: ['Amoxicillin', 'Ramipril'] },
    });
    // Ramipril repeats the family of Lisinopril, which he is still taking.
    assert.deepEqual(check.body.data.warnings.map((w) => w.kind), ['allergy', 'duplicate']);

    const issued = await api.request('POST', '/prescriptions', {
      as: 'doctor',
      body: {
        encounterId: encounter._id,
        patientId: encounter.patientId,
        medications: [{ name: 'Amoxicillin', dosage: '500 mg', frequency: 'Daily', duration: '5 days' }],
      },
    });
    assert.equal(issued.status, 201);
    assert.equal(issued.body.data.safetyCheck.warnings[0].level, 'serious');

    const entry = await AuditLog.findOne({ action: 'PRESCRIPTION_CREATE' });
    assert.deepEqual(entry.details.safetyWarnings, ['serious allergy']);
    assert.doesNotMatch(JSON.stringify(entry.details), /amoxicillin|penicillin/i);

    const asPatient = await api.request('GET', '/prescriptions', { as: 'patient' });
    assert.doesNotMatch(JSON.stringify(asPatient.body), /safetyCheck/);
  });

  test('finished courses no longer count as current', async () => {
    const encounter = await Encounter.findOne({ status: 'draft' });
    await Prescription.updateMany({}, { issuedDate: new Date(Date.now() - 200 * 86400000) });
    const { body } = await api.request('POST', '/prescriptions/check', {
      as: 'doctor',
      body: { patientId: encounter.patientId, medicines: ['Ramipril'] },
    });
    assert.deepEqual(body.data.warnings, []);
  });
});
