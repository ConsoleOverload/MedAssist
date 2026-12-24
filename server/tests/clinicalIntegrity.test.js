import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { before, describe, test } from 'node:test';

// Turns on the AI path. No request leaves this computer: fetch is replaced below.
process.env.TEST_GEMINI_API_KEY = 'not-a-real-key';
const { nextWeekday, useTestServer } = await import('./helpers.js');
const { Doctor } = await import('../src/models/Doctor.js');
const { Encounter } = await import('../src/models/Encounter.js');
const { LaboratoryOrder } = await import('../src/models/LaboratoryOrder.js');
const { Patient } = await import('../src/models/Patient.js');
const { Prescription } = await import('../src/models/Prescription.js');

const realFetch = globalThis.fetch;
let whileGenerating = async () => {};
let lastPrompt = '';
globalThis.fetch = async (url, options) => {
  if (!String(url).includes('generativelanguage')) return realFetch(url, options);
  lastPrompt = options.body;
  await whileGenerating();
  return Response.json({ candidates: [{ content: { parts: [{ text: 'Generated text' }] } }] });
};

const medications = [{ name: 'Salbutamol', dosage: '100 mcg', frequency: 'As needed', duration: '30 days' }];

describe('Clinical records stay in the right name and closed once signed', () => {
  const api = useTestServer();
  const call = (method, path, body, as = 'doctor') => api.request(method, path, { as, body });
  const slots = ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00'];
  let mine;
  let theirs;
  let patient;

  before(async () => {
    mine = await Doctor.findOne({ licenseNumber: 'MD-884910' });
    theirs = await Doctor.findOne({ licenseNumber: 'MD-921475' });
    patient = await Patient.findOne({ mrn: 'MRN-10023' });
  });

  const bookVisit = async (doctor = mine) => {
    const { status, body } = await call(
      'POST',
      '/appointments/book',
      { doctorId: doctor._id, patientId: patient._id, appointmentDate: nextWeekday(2), startTime: slots.pop() },
      'receptionist'
    );
    assert.equal(status, 201);
    return body.data;
  };
  const openVisit = async () => {
    const appointment = await bookVisit();
    return (await call('GET', `/encounters/appointment/${appointment._id}`)).body.data;
  };
  const prescribe = (encounterId, extra, as) =>
    call('POST', '/prescriptions', { encounterId, patientId: patient._id, medications, ...extra }, as);

  test("nobody can prescribe or order tests in another doctor's name", async () => {
    const visit = await openVisit();
    const rx = await prescribe(visit._id, { doctorId: theirs._id });
    const lab = await call('POST', '/lab', {
      patientId: patient._id, doctorId: theirs._id, testName: 'Potassium', testCode: 'K',
    });
    assert.deepEqual([rx.status, lab.status], [201, 201]);
    assert.ok((await Prescription.findById(rx.body.data._id)).doctorId.equals(mine._id));
    assert.ok((await LaboratoryOrder.findById(lab.body.data._id)).doctorId.equals(mine._id));
  });

  test("a doctor can read, but not write in or move, another doctor's visit", async () => {
    const visit = await openVisit();
    const path = `/encounters/${visit._id}`;
    const attempts = [
      ['GET', `/encounters/appointment/${visit.appointmentId}`, 403],
      ['PUT', `${path}/draft`, 403, { chiefComplaint: 'Changed' }],
      ['POST', `${path}/finalize`, 403, {}],
      ['POST', `${path}/ai-summary`, 403],
      ['POST', `${path}/ai-summary/approve`, 403, {}],
      ['PATCH', `/appointments/${visit.appointmentId}/status`, 404, { status: 'in-consultation' }],
    ];
    for (const [method, url, expected, body] of attempts) {
      assert.equal((await call(method, url, body, 'otherDoctor')).status, expected, `${method} ${url}`);
    }
    assert.equal((await prescribe(visit._id, {}, 'otherDoctor')).status, 403);
    const { status } = await call('POST', '/lab', {
      encounterId: visit._id, patientId: patient._id, testName: 'K', testCode: 'K',
    }, 'otherDoctor');
    assert.equal(status, 422);

    const stored = await Encounter.findById(visit._id);
    assert.deepEqual([stored.status, stored.revision], ['draft', 0]);
    assert.equal((await call('GET', `/patients/${patient._id}/timeline`, undefined, 'otherDoctor')).status, 200);

    // Nor does opening someone else's appointment start notes for it.
    const unopened = await bookVisit();
    assert.equal((await call('GET', `/encounters/appointment/${unopened._id}`, undefined, 'otherDoctor')).status, 403);
    assert.equal(await Encounter.exists({ appointmentId: unopened._id }), null);
  });

  test('a signed visit takes no more medicines, and a retry still finds the one already issued', async () => {
    const visit = await openVisit();
    const requestId = randomUUID();
    const issued = await prescribe(visit._id, { requestId });
    assert.equal(issued.status, 201);
    assert.equal((await call('POST', `/encounters/${visit._id}/finalize`, {})).status, 200);

    assert.equal((await prescribe(visit._id)).status, 409);
    const retried = await prescribe(visit._id, { requestId });
    assert.deepEqual([retried.status, retried.body.data._id], [200, issued.body.data._id]);
    assert.equal(await Prescription.countDocuments({ encounterId: visit._id }), 1);
  });

  test('an AI summary cannot be made or approved after signing, or after an amendment', async () => {
    const visit = await openVisit();
    const path = `/encounters/${visit._id}`;
    assert.equal((await call('POST', `${path}/ai-summary`)).body.data.status, 'unapproved_draft');
    await call('POST', `${path}/finalize`, {});

    const refused = async () => {
      assert.equal((await call('POST', `${path}/ai-summary`)).status, 409);
      assert.equal((await call('POST', `${path}/ai-summary/approve`, {})).status, 409);
    };
    await refused();
    await call('PUT', `${path}/draft`, { chiefComplaint: 'Corrected', amendmentReason: 'Typo' });
    assert.equal((await Encounter.findById(visit._id)).status, 'amended');
    await refused();
    assert.equal((await Encounter.findById(visit._id)).aiSummary.status, 'unapproved_draft');
  });

  test('a visit signed while its AI summary is being written keeps the text out', async () => {
    const visit = await openVisit();
    whileGenerating = () => call('POST', `/encounters/${visit._id}/finalize`, {});
    const { status } = await call('POST', `/encounters/${visit._id}/ai-summary`);
    whileGenerating = async () => {};

    assert.equal(status, 409);
    const stored = await Encounter.findById(visit._id);
    assert.deepEqual([stored.status, stored.aiSummary.status], ['finalized', 'none']);
  });

  test('the AI is given every recorded reading and nothing that was not recorded', async () => {
    const visit = await openVisit();
    const vitals = { oxygenSaturation: 95, temperature: 38.4, weightKg: 70, heightCm: 175, bmi: 22.9 };
    await call('PUT', `/encounters/${visit._id}/draft`, { vitals });
    await call('POST', `/encounters/${visit._id}/ai-summary`);
    assert.match(lastPrompt, /SpO2 95%, Temp 38.4 °C, Weight 70 kg, Height 175 cm, BMI 22.9\./);
    assert.doesNotMatch(lastPrompt, /room air/);
  });

  test('a deactivated doctor can no longer be booked', async () => {
    const setActive = () => call('PATCH', `/users/${theirs.userId}/toggle-status`, {}, 'admin');
    const isListed = async () =>
      (await call('GET', '/doctors', undefined, 'patient')).body.data.some(({ _id }) => _id === String(theirs._id));

    assert.equal((await setActive()).status, 200);
    assert.equal(await isListed(), false);
    const booking = { doctorId: theirs._id, appointmentDate: nextWeekday(3), startTime: '09:00' };
    assert.equal((await call('POST', '/appointments/book', booking, 'patient')).status, 404);

    assert.equal((await setActive()).status, 200);
    assert.equal(await isListed(), true);
  });
});
