import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { useTestServer } from './helpers.js';
import { Patient } from '../src/models/Patient.js';
import { backfillSearchKeys } from '../src/services/patientSearchService.js';

describe('Finding patients', () => {
  const api = useTestServer();
  const find = async (search) =>
    (await api.request('GET', `/patients?search=${encodeURIComponent(search)}`, { as: 'receptionist' })).body.data
      .map((patient) => patient.mrn)
      .sort();

  test('finds by any part of the name, MRN, phone or email, however it is typed', async () => {
    for (const text of [
      'arthur', 'PENDEL', 'pendelton arthur', 'art pen', 'MRN-10021', 'mrn-1002 arthur', '10021',
      '555-010-0101', '(555) 010 0101', '5550100101', 'patient@medassist',
    ]) {
      assert.deepEqual(await find(text), ['MRN-10021'], text);
    }
    assert.deepEqual(await find('arthur chen'), []);
    assert.deepEqual(await find('.*'), []);
  });

  test('double-barrelled and apostrophe names are found by either part', async () => {
    await Patient.create({
      mrn: 'MRN-70001', firstName: 'Anne-Marie', lastName: "O'Brien Smith", dateOfBirth: '1980-01-01',
      gender: 'female', phone: '555-900-1',
    });
    for (const text of ['marie', "o'brien", 'brien', 'smith', 'anne-marie smith']) {
      assert.deepEqual(await find(text), ['MRN-70001'], text);
    }
  });

  test('a changed name is searchable at once, and the old one is not', async () => {
    const patient = await Patient.findOne({ mrn: 'MRN-10024' });
    await api.request('PUT', `/patients/${patient._id}`, { as: 'receptionist', body: { lastName: 'Newname' } });
    assert.deepEqual(await find('newname'), ['MRN-10024']);
    assert.deepEqual(await find('rodriguez'), []);
  });

  test('patients saved before search keys existed are filled in once', async () => {
    await Patient.collection.updateOne({ mrn: 'MRN-10023' }, { $unset: { searchKeys: 1 } });
    assert.deepEqual(await find('robert'), []);
    assert.equal(await backfillSearchKeys(), 1);
    assert.equal(await backfillSearchKeys(), 0);
    assert.deepEqual(await find('robert'), ['MRN-10023']);
  });

  test('search uses the index', async () => {
    const plan = await Patient.find({ searchKeys: { $regex: '^arth' } }).explain('queryPlanner');
    assert.match(JSON.stringify(plan.queryPlanner.winningPlan), /IXSCAN/);
  });
});
