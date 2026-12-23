import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { describe, test } from 'node:test';
import { nextWeekday, useTestServer } from './helpers.js';
import { Appointment } from '../src/models/Appointment.js';
import { Doctor } from '../src/models/Doctor.js';
import { Encounter } from '../src/models/Encounter.js';
import { Invoice } from '../src/models/Invoice.js';
import { Notification } from '../src/models/Notification.js';
import { Patient } from '../src/models/Patient.js';
import { Prescription } from '../src/models/Prescription.js';

describe('Repeated and conflicting requests', () => {
  const api = useTestServer();
  const send = (as, path, body, method = 'POST') => api.request(method, path, { as, body });

  test('reception never receives or overwrites allergies and conditions', async () => {
    const patient = await Patient.findOne({ mrn: 'MRN-10022' });
    const visit = await Appointment.findOne({ patientId: patient._id, status: 'arrived' });
    const responses = [
      await api.request('GET', '/patients?search=clara', { as: 'receptionist' }),
      await api.request('GET', `/patients/${patient._id}`, { as: 'receptionist' }),
      await api.request('GET', '/appointments', { as: 'receptionist' }),
      await api.request('GET', '/appointments/queue', { as: 'receptionist' }),
      await api.request('GET', '/dashboard/stats', { as: 'receptionist' }),
      await send('receptionist', `/appointments/${visit._id}/status`, { status: 'arrived' }, 'PATCH'),
      await send('receptionist', `/patients/${patient._id}`, { allergies: [], city: 'X' }, 'PUT'),
      await send('receptionist', '/patients', {
        firstName: 'New', lastName: 'Person', dateOfBirth: '1990-01-01', gender: 'other',
        phone: '555-777-1', allergies: ['Latex'],
      }),
    ];
    for (const { status, body } of responses) {
      assert.ok(status < 300, JSON.stringify(body));
      assert.doesNotMatch(JSON.stringify(body), /allergies|medicalHistory|bloodGroup|Latex/);
    }
    assert.deepEqual((await Patient.findById(patient._id)).allergies, ['Latex']);
    assert.deepEqual((await Patient.findOne({ phone: '555-777-1' })).allergies, ['Latex']);

    const asDoctor = await api.request('GET', '/patients?search=clara', { as: 'doctor' });
    assert.deepEqual(asDoctor.body.data[0].allergies, ['Latex']);
  });

  test('a retried payment is recorded once, and a new one still goes through', async () => {
    const { body } = await send('receptionist', '/billing', {
      patientId: (await Patient.findOne())._id,
      items: [{ description: 'X', unitPrice: 100 }],
    });
    const pay = (requestId) =>
      send('receptionist', `/billing/${body.data._id}/payments`, { amount: 20, requestId });
    const id = randomUUID();
    await pay(id);
    const together = await Promise.all([pay(id), pay(id), pay(id)]);
    assert.ok(together.every((r) => r.status === 200 && r.body.data.paidAmount === 20));
    await pay(randomUUID());
    const invoice = await Invoice.findById(body.data._id);
    assert.deepEqual([invoice.paidAmount, invoice.payments.length], [40, 2]);
    assert.doesNotMatch(JSON.stringify(together[0].body), /requestKey/);
  });

  test('retried prescriptions, bookings, lab orders and invoices create one record', async () => {
    const encounter = await Encounter.findOne({ status: 'draft' });
    const doctor = await Doctor.findOne({ licenseNumber: 'MD-884910' });
    const patient = await Patient.findOne({ mrn: 'MRN-10021' });
    const patientId = patient._id;
    const requests = [
      ['doctor', '/prescriptions', {
        encounterId: encounter._id, patientId,
        medications: [{ name: 'Salbutamol', dosage: '100 mcg', frequency: 'As needed', duration: '30 days' }],
      }],
      ['receptionist', '/appointments/book', {
        doctorId: doctor._id, patientId, appointmentDate: nextWeekday(4), startTime: '09:00',
      }],
      ['doctor', '/lab', { patientId, testName: 'CBC', testCode: 'CBC-DIFF' }],
      ['receptionist', '/billing', { patientId, items: [{ description: 'Y', unitPrice: 5 }] }],
    ];
    const notified = () => Notification.countDocuments({ userId: patient.userId });
    for (const [as, path, body] of requests) {
      const requestId = randomUUID();
      const first = await send(as, path, { ...body, requestId });
      assert.equal(first.status, 201, path);
      const before = await notified();
      const repeats = await Promise.all([1, 2, 3].map(() => send(as, path, { ...body, requestId })));
      for (const repeat of repeats) {
        assert.equal(repeat.status, 200, path);
        assert.equal(repeat.body.data._id, first.body.data._id);
      }
      assert.equal(await notified(), before, 'a repeat must not notify again');
    }

    // Five at the very same moment, with nothing stored yet.
    const requestId = randomUUID();
    const [, path, body] = requests[0];
    const results = await Promise.all(Array.from({ length: 5 }, () => send('doctor', path, { ...body, requestId })));
    assert.equal(new Set(results.map((r) => r.body.data._id)).size, 1);
    assert.equal(await Prescription.countDocuments({ encounterId: encounter._id }), 2);
  });

  test('an outdated tab cannot overwrite newer notes, or sign them unseen', async () => {
    const encounter = await Encounter.findOne({ status: 'draft' });
    await Encounter.collection.updateOne({ _id: encounter._id }, { $unset: { revision: 1 } }); // an older record
    const path = `/encounters/${encounter._id}`;
    const save = (chiefComplaint, revision) =>
      send('doctor', `${path}/draft`, { chiefComplaint, revision, isAutosave: true }, 'PUT');

    const first = await save('From tab A', 0);
    assert.equal(first.body.data.revision, 1);
    const stale = await save('From tab B', 0);
    assert.equal(stale.status, 409);
    assert.match(stale.body.message, /changed somewhere else/);
    assert.equal((await Encounter.findById(encounter._id)).chiefComplaint, 'From tab A');

    const race = await Promise.all([save('C', 1), save('D', 1)]);
    assert.deepEqual(race.map((r) => r.status).sort(), [200, 409]);
    assert.equal((await send('doctor', `${path}/finalize`, { revision: 1 })).status, 409);
    assert.equal((await send('doctor', `${path}/finalize`, { revision: 2 })).status, 200);
  });
});
