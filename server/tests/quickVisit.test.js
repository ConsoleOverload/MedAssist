import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { Appointment } from '../src/models/Appointment.js';
import { Encounter } from '../src/models/Encounter.js';
import { Patient } from '../src/models/Patient.js';
import { evaluateMedicines } from '../src/services/prescribingSafetyService.js';
import { useTestServer } from './helpers.js';

describe('One-minute visit', () => {
  const api = useTestServer();
  const send = async (method, path, body, as = 'doctor') => {
    const response = await api.request(method, path, { as, body });
    assert.ok(response.status < 300, `${method} ${path}: ${response.status} ${response.body.message}`);
    return response.body.data;
  };
  const cetirizine = (changes) => ({
    name: 'Cetirizine',
    dosage: '10 mg',
    frequency: '0-0-1 (night)',
    duration: '5 days',
    instructions: '',
    ...changes,
  });
  let encounter;

  before(async () => {
    const patient = await Patient.findOne({ mrn: 'MRN-10021' });
    const appointment = await Appointment.findOne({ patientId: patient._id, status: 'in-consultation' });
    encounter = await send('GET', `/encounters/appointment/${appointment._id}`);
  });

  const prescribe = (medications) =>
    send('POST', '/prescriptions', { encounterId: encounter._id, patientId: encounter.patientId._id, medications });

  test('learns the regimen the doctor uses most, without notes about one patient', async () => {
    await prescribe([cetirizine({ instructions: 'After food. Ask Mrs Rao to help him' })]);
    await prescribe([cetirizine({ instructions: 'After food' })]);
    await prescribe([cetirizine({ dosage: '5 mg' })]);

    const { medicines } = await send('GET', '/encounters/usual');
    assert.deepEqual(medicines[0], cetirizine({ instructions: 'After food' }));
    assert.equal(medicines.filter(({ name }) => name === 'Cetirizine').length, 1);
    assert.doesNotMatch(JSON.stringify(medicines), /Rao/);
  });

  test('belongs to doctors only', async () => {
    for (const as of ['receptionist', 'patient', 'labTech', 'admin']) {
      assert.equal((await api.request('GET', '/encounters/usual', { as })).status, 403);
    }
  });

  test('a diagnosis can be in the doctor\'s own words, which are not offered for other patients', async () => {
    await send('PUT', `/encounters/${encounter._id}/draft`, {
      diagnoses: [
        { code: '', description: 'Dust reaction after moving house', type: 'primary' },
        { code: 'R50.9', description: 'Fever', type: 'secondary' },
      ],
    });
    const { diagnoses } = await Encounter.findById(encounter._id).lean();
    assert.equal(diagnoses[0].description, 'Dust reaction after moving house');

    const usual = await send('GET', '/encounters/usual');
    assert.ok(usual.diagnoses.some(({ code }) => code === 'R50.9'));
    assert.doesNotMatch(JSON.stringify(usual), /Dust reaction/);
  });

  test('the patient sees the diagnosis on a prescription only once the visit is signed', async () => {
    const seenBy = async (as) => {
      const items = await send('GET', '/prescriptions', undefined, as);
      return items.find((item) => item.encounterId?._id === encounter._id).encounterId.diagnoses;
    };
    assert.equal((await seenBy('doctor')).length, 2);
    assert.equal(await seenBy('patient'), undefined);
    await send('POST', `/encounters/${encounter._id}/finalize`, {});
    assert.equal((await seenBy('patient')).length, 2);
  });

  test('names the part of a combination that could not be checked', () => {
    const check = (name) => evaluateMedicines({ medicines: [name], allergies: ['Penicillin'] });
    assert.deepEqual(check('Pantoprazole + domperidone').notChecked, ['domperidone']);
    assert.deepEqual(check('Unknown + other').notChecked, ['Unknown + other']);
    assert.deepEqual(check('Ibuprofen + paracetamol').notChecked, []);
    assert.equal(check('Amoxicillin + clavulanic acid').warnings[0].level, 'serious');
  });
});
