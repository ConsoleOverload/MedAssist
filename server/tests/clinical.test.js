import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ACCOUNTS, nextWeekday, useTestServer } from './helpers.js';
import { Appointment } from '../src/models/Appointment.js';
import { Doctor } from '../src/models/Doctor.js';
import { LaboratoryOrder } from '../src/models/LaboratoryOrder.js';
import { Patient } from '../src/models/Patient.js';
import { User } from '../src/models/User.js';

describe('Lab lifecycle', () => {
  const api = useTestServer();
  const results = [{ parameter: 'Potassium', value: '6.8', unit: 'mmol/L', referenceRange: '3.5 - 5.1', flag: 'critical' }];

  test('moves through all six stages, in order, with a second person verifying', async () => {
    const patient = await Patient.findOne({ mrn: 'MRN-10021' });
    const created = await api.request('POST', '/lab', {
      as: 'doctor',
      body: { patientId: patient._id, testName: 'Potassium', testCode: 'K', priority: 'stat' },
    });
    assert.equal(created.status, 201);
    const path = `/lab/${created.body.data._id}`;
    const step = async (as, method, action, body) =>
      (await api.request(method, `${path}/${action}`, { as, body })).status;

    // Skipping ahead is refused.
    assert.equal(await step('labTech', 'POST', 'enter-results', { results }), 409);
    assert.equal(await step('labTech', 'PATCH', 'start-processing'), 409);
    assert.equal(await step('doctor', 'PATCH', 'release'), 409);

    assert.equal(await step('labTech', 'PATCH', 'collect-sample', {}), 200);
    assert.equal(await step('labTech', 'PATCH', 'start-processing'), 200);
    assert.equal(await step('labTech', 'POST', 'enter-results', { results }), 200);
    assert.equal((await LaboratoryOrder.findById(created.body.data._id)).results[0].flag, 'critical');

    // The ordering doctor is told that it is their turn, and that the result is critical.
    const inbox = await api.request('GET', '/notifications', { as: 'doctor' });
    assert.equal(inbox.body.data.notifications[0].title, 'Critical lab result to sign');

    assert.equal(await step('labTech', 'PATCH', 'verify'), 403); // signing belongs to the doctor
    // Nor may someone sign results they entered themselves before their role changed.
    const doctorUser = await User.findOne({ email: ACCOUNTS.doctor[0] });
    const { resultsEnteredBy } = await LaboratoryOrder.findById(created.body.data._id);
    await LaboratoryOrder.updateOne({ _id: created.body.data._id }, { resultsEnteredBy: doctorUser._id });
    assert.equal(await step('doctor', 'PATCH', 'verify'), 403);
    await LaboratoryOrder.updateOne({ _id: created.body.data._id }, { resultsEnteredBy });
    assert.equal(await step('doctor', 'PATCH', 'release'), 409); // not verified yet
    assert.equal(await step('doctor', 'PATCH', 'verify'), 200);

    // Verified results are locked.
    assert.equal(await step('labTech', 'POST', 'enter-results', { results }), 409);

    const sees = async () =>
      (await api.request('GET', '/lab', { as: 'patient' })).body.data.some((o) => o._id === created.body.data._id);
    assert.equal(await sees(), false);
    assert.equal(await step('doctor', 'PATCH', 'release'), 200);
    assert.equal(await sees(), true);
    assert.equal(await step('labTech', 'POST', 'enter-results', { results }), 409);

    const { body } = await api.request('GET', '/notifications', { as: 'patient' });
    assert.ok(body.data.notifications.some((n) => n.title === 'Lab report available'));
  });

  test('accession numbers are generated when left blank and never reused', async () => {
    const order = await LaboratoryOrder.findOne({ status: 'ordered' });
    const { body } = await api.request('PATCH', `/lab/${order._id}/collect-sample`, { as: 'labTech', body: {} });
    assert.match(body.data.accessionNumber, /^ACC-\d{5}$/);
    assert.equal(await LaboratoryOrder.countDocuments({ accessionNumber: body.data.accessionNumber }), 1);
  });
});

describe('Visits', () => {
  const api = useTestServer();

  test('the doctor dashboard shows recorded vitals, allergies and reports awaiting sign-off', async () => {
    const { body } = await api.request('GET', '/dashboard/stats', { as: 'doctor' });
    const active = body.data.todayAppointments.find((a) => a.status === 'in-consultation');
    assert.equal(active.encounter.vitals.oxygenSaturation, 89);
    assert.deepEqual(active.patientId.allergies, ['Penicillin', 'Sulfa drugs']);
    assert.deepEqual(new Set(body.data.pendingApprovals.map((o) => o.testCode)), new Set(['HBA1C', 'ABG', 'PSG']));
    assert.equal(body.data.kpis.criticalLabs, 1);

    const summary = await api.request('GET', `/patients/${active.patientId._id}/care-summary`, { as: 'doctor' });
    assert.equal(summary.body.data.latestVitals.values.peakFlow, 290);
    assert.ok(summary.body.data.activeMedications.some((m) => m.name === 'Lisinopril'));
  });

  test('a visit goes from draft to signed, and is then locked', async () => {
    const doctor = await Doctor.findOne({ licenseNumber: 'MD-884910' });
    const patient = await Patient.findOne({ mrn: 'MRN-10021' });
    const booked = await api.request('POST', '/appointments/book', {
      as: 'receptionist',
      body: { doctorId: doctor._id, patientId: patient._id, appointmentDate: nextWeekday(3), startTime: '09:00' },
    });
    const appointmentId = booked.body.data._id;

    // Opening it twice at once must not create two encounters.
    const opened = await Promise.all(
      [1, 2].map(() => api.request('GET', `/encounters/appointment/${appointmentId}`, { as: 'doctor' }))
    );
    assert.deepEqual(opened.map((r) => r.status), [200, 200]);
    assert.equal(opened[0].body.data._id, opened[1].body.data._id);
    const path = `/encounters/${opened[0].body.data._id}`;
    const save = (body) => api.request('PUT', `${path}/draft`, { as: 'doctor', body });

    const saved = await save({
      vitals: { oxygenSaturation: '91', peakFlow: '310', heartRate: '' },
      soapNotes: { subjective: 'Cough', objective: '', assessment: 'Bronchitis', plan: 'Rest' },
    });
    assert.equal(saved.status, 200);
    assert.deepEqual(saved.body.data.vitals, { oxygenSaturation: 91, peakFlow: 310 });
    assert.equal((await save({ vitals: { oxygenSaturation: 970 } })).status, 422);

    // Emptying a field removes the old reading instead of leaving it in the chart.
    const cleared = await save({ vitals: { oxygenSaturation: '91', peakFlow: '' } });
    assert.deepEqual(cleared.body.data.vitals, { oxygenSaturation: 91 });

    const summary = await api.request('POST', `${path}/ai-summary`, { as: 'doctor' });
    assert.equal(summary.body.data.status, 'unapproved_draft');
    assert.match(summary.body.data.generatedText, /SpO2 91%/);
    const approved = await api.request('POST', `${path}/ai-summary/approve`, { as: 'doctor', body: {} });
    assert.equal(approved.body.data.status, 'approved_by_clinician');

    assert.equal((await api.request('POST', `${path}/finalize`, { as: 'doctor' })).status, 200);
    assert.equal((await Appointment.findById(appointmentId)).status, 'completed');
    assert.equal((await api.request('POST', `${path}/finalize`, { as: 'doctor' })).status, 409);
    assert.equal((await save({ chiefComplaint: 'Changed' })).status, 403);

    const amended = await save({ chiefComplaint: 'Changed', amendmentReason: 'Typo' });
    assert.equal(amended.body.data.status, 'amended');
    assert.equal((await save({ chiefComplaint: 'Again' })).status, 403); // each change needs a reason
  });

  test('a prescription must match the visit it belongs to', async () => {
    const appointment = await Appointment.findOne({ status: 'in-consultation' });
    const { body } = await api.request('GET', `/encounters/appointment/${appointment._id}`, { as: 'doctor' });
    const other = await Patient.findOne({ mrn: 'MRN-10024' });
    const medications = [{ name: 'Salbutamol', dosage: '100 mcg', frequency: 'As needed', duration: '30 days' }];
    const issue = (patientId) =>
      api.request('POST', '/prescriptions', {
        as: 'doctor',
        body: { encounterId: body.data._id, patientId, medications },
      });

    assert.equal((await issue(other._id)).status, 422);
    const issued = await issue(body.data.patientId._id);
    assert.equal(issued.status, 201);

    const guide = await api.request('POST', `/prescriptions/${issued.body.data._id}/explain-ai`, { as: 'patient' });
    assert.equal(guide.status, 200);
    assert.match(guide.body.data.text, /Salbutamol\*\* \(100 mcg\)/);
  });
});
