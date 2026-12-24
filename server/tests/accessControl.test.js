import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { useTestServer } from './helpers.js';
import { ALL_ROLES } from '../src/constants/domain.js';
import { PERMISSIONS, isAllowed } from '../src/constants/permissions.js';
import { AuditLog } from '../src/models/AuditLog.js';
import { Encounter } from '../src/models/Encounter.js';
import { LaboratoryOrder } from '../src/models/LaboratoryOrder.js';
import { Patient } from '../src/models/Patient.js';
import { Prescription } from '../src/models/Prescription.js';

const ID = 'a'.repeat(24);

describe('Who can see and do what', () => {
  const api = useTestServer();

  test('every endpoint except health and sign-in requires a session', async () => {
    const paths = [
      '/users', '/patients', '/doctors', '/departments', '/services', '/appointments', '/lab',
      '/appointments/queue', '/prescriptions', '/billing', '/notifications', '/audit',
      '/dashboard/stats', `/patients/${ID}`, `/lab/${ID}`, `/encounters/appointment/${ID}`,
    ];
    for (const path of paths) assert.equal((await api.request('GET', path)).status, 401, path);
  });

  test('each role has one clear job', () => {
    // Written out by hand on purpose: a change to who does what should have to be made twice.
    const holders = (permission) => ALL_ROLES.filter((role) => isAllowed(role, permission)).sort();
    assert.deepEqual(holders('visits.write'), ['doctor']);
    assert.deepEqual(holders('patients.invite'), ['receptionist']);
    assert.deepEqual(holders('careSummary.view'), ['doctor']);
    assert.deepEqual(holders('prescriptions.issue'), ['doctor']);
    assert.deepEqual(holders('lab.order'), ['doctor']);
    assert.deepEqual(holders('lab.process'), ['lab_technician']);
    assert.deepEqual(holders('lab.sign'), ['doctor']);
    assert.deepEqual(holders('patients.register'), ['receptionist']);
    assert.deepEqual(holders('billing.manage'), ['receptionist']);
    assert.deepEqual(holders('staff.manage'), ['admin']);
    assert.deepEqual(holders('audit.view'), ['admin']);
    assert.deepEqual(holders('history.view'), ['doctor', 'patient']);
  });

  test('every endpoint is enforced for every role', async () => {
    const endpoints = [
      ['GET', '/patients', 'patients.find'],
      ['POST', '/patients', 'patients.register'],
      ['GET', `/patients/${ID}`, 'patients.view'],
      ['PUT', `/patients/${ID}`, 'patients.update'],
      ['GET', `/patients/${ID}/timeline`, 'history.view'],
      ['GET', `/patients/${ID}/care-summary`, 'careSummary.view'],
      ['POST', `/patients/${ID}/sign-up-code`, 'patients.invite'],
      ['GET', '/doctors', 'doctors.view'],
      ['PUT', `/doctors/${ID}/availability`, 'schedules.manage'],
      ['GET', '/appointments', 'visits.view'],
      ['GET', '/appointments/queue', 'visits.queue'],
      ['GET', '/appointments/my-wait', 'visits.myWait'],
      ['POST', '/appointments/book', 'visits.book'],
      ['PATCH', `/appointments/${ID}/status`, 'visits.changeStatus'],
      ['GET', `/encounters/appointment/${ID}`, 'visits.write'],
      ['PUT', `/encounters/${ID}/draft`, 'visits.write'],
      ['POST', `/encounters/${ID}/finalize`, 'visits.write'],
      ['POST', `/encounters/${ID}/ai-summary`, 'visits.write'],
      ['POST', `/encounters/${ID}/ai-summary/approve`, 'visits.write'],
      ['GET', '/prescriptions', 'prescriptions.view'],
      ['POST', '/prescriptions', 'prescriptions.issue'],
      ['POST', `/prescriptions/${ID}/explain-ai`, 'prescriptions.view'],
      ['GET', '/lab', 'lab.view'],
      ['POST', '/lab', 'lab.order'],
      ['PATCH', `/lab/${ID}/collect-sample`, 'lab.process'],
      ['PATCH', `/lab/${ID}/start-processing`, 'lab.process'],
      ['POST', `/lab/${ID}/enter-results`, 'lab.process'],
      ['PATCH', `/lab/${ID}/verify`, 'lab.sign'],
      ['PATCH', `/lab/${ID}/release`, 'lab.sign'],
      ['GET', '/billing', 'billing.view'],
      ['POST', '/billing', 'billing.manage'],
      ['POST', `/billing/${ID}/payments`, 'billing.manage'],
      ['GET', '/departments', 'catalog.view'],
      ['POST', '/departments', 'catalog.manage'],
      ['GET', '/services', 'catalog.view'],
      ['PUT', `/services/${ID}`, 'catalog.manage'],
      ['DELETE', `/services/${ID}`, 'catalog.manage'],
      ['GET', '/users', 'staff.manage'],
      ['GET', '/users/permissions', 'staff.manage'],
      ['POST', '/users/staff', 'staff.manage'],
      ['PATCH', `/users/${ID}/toggle-status`, 'staff.manage'],
      ['GET', '/audit', 'audit.view'],
      ['POST', '/audit/verify', 'audit.view'],
      ['GET', '/attention', 'attention.view'],
      ['POST', `/attention/follow-ups/${ID}/settle`, 'followUps.settle'],
      ['POST', '/prescriptions/check', 'prescriptions.issue'],
    ];
    const accounts = { admin: 'admin', doctor: 'doctor', receptionist: 'receptionist', labTech: 'lab_technician', patient: 'patient' };

    for (const [as, role] of Object.entries(accounts)) {
      for (const [method, path, permission] of endpoints) {
        const { status } = await api.request(method, path, { as, body: method === 'GET' ? undefined : {} });
        const isOwnOnly = PERMISSIONS[permission].own?.includes(role);
        // ID belongs to nobody, so "own only" access may be refused there too.
        if (isOwnOnly && path.includes(ID)) continue;
        assert.equal(status === 403, !isAllowed(role, permission), `${role} ${method} ${path} -> ${status}`);
      }
    }
  });

  test('a patient can open their own record but not another one', async () => {
    const own = await Patient.findOne({ mrn: 'MRN-10021' });
    const other = await Patient.findOne({ mrn: 'MRN-10022' });
    for (const suffix of ['', '/timeline']) {
      const mine = await api.request('GET', `/patients/${own._id}${suffix}`, { as: 'patient' });
      const theirs = await api.request('GET', `/patients/${other._id}${suffix}`, { as: 'patient' });
      assert.equal(mine.status, 200);
      assert.equal(theirs.status, 403);
    }
  });

  test("a patient cannot read or rewrite another patient's prescription", async () => {
    const rx = await Prescription.findOne();
    const before = rx.plainLanguageExplanation.text;
    for (const [method, suffix] of [['GET', ''], ['POST', '/explain-ai']]) {
      const { status } = await api.request(method, `/prescriptions/${rx._id}${suffix}`, { as: 'otherPatient' });
      assert.equal(status, 404);
    }
    assert.equal((await Prescription.findById(rx._id)).plainLanguageExplanation.text, before);
  });

  test('patients only ever receive released and verified lab reports', async () => {
    const { body } = await api.request('GET', '/lab?status=ordered&limit=100', { as: 'patient' });
    assert.ok(body.data.length > 0);
    assert.ok(body.data.every((order) => order.status === 'released' && order.verifiedAt));

    const patient = await Patient.findOne({ mrn: 'MRN-10021' });
    const pending = await LaboratoryOrder.findOne({
      patientId: patient._id,
      status: 'completed_pending_verification',
    });
    assert.equal((await api.request('GET', `/lab/${pending._id}`, { as: 'patient' })).status, 404);

    // Marked released without a verifier (for example by a manual database edit): still hidden.
    const unverified = await LaboratoryOrder.create({
      orderNumber: 'LAB-UNVERIFIED',
      patientId: patient._id,
      doctorId: pending.doctorId,
      testName: 'Unverified test',
      testCode: 'X',
      status: 'released',
    });
    const list = await api.request('GET', '/lab', { as: 'patient' });
    assert.ok(!list.body.data.some((order) => order._id === unverified._id.toString()));
  });

  test('the patient timeline hides unsigned notes and unapproved summaries', async () => {
    const patient = await Patient.findOne({ mrn: 'MRN-10021' });
    const signed = await Encounter.findOne({ patientId: patient._id, status: 'finalized' });
    await Encounter.updateOne({ _id: signed._id }, { 'aiSummary.status': 'unapproved_draft' });

    const load = async (as) =>
      (await api.request('GET', `/patients/${patient._id}/timeline`, { as })).body.data.filter(
        (event) => event.eventType === 'encounter'
      );
    const [asPatient, asDoctor] = [await load('patient'), await load('doctor')];

    assert.equal(asDoctor.length, 2);
    assert.equal(asPatient.length, 1);
    assert.equal(asPatient[0].aiSummary, undefined);
    assert.equal(asPatient[0].data, undefined); // no second copy of the record
  });

  test('protected fields cannot be changed through a profile update', async () => {
    const patient = await Patient.findOne({ mrn: 'MRN-10023' });
    const { status } = await api.request('PUT', `/patients/${patient._id}`, {
      as: 'receptionist',
      body: { firstName: 'Bobby', mrn: 'MRN-99999', isActive: false, userId: ID },
    });
    assert.equal(status, 200);
    const saved = await Patient.findById(patient._id);
    assert.deepEqual([saved.firstName, saved.mrn, saved.isActive], ['Bobby', 'MRN-10023', true]);
    assert.equal(saved.userId, undefined);
  });

  test('the audit trail records who, what and where, and cannot be altered', async () => {
    const patient = await Patient.findOne({ mrn: 'MRN-10022' });
    await api.request('GET', `/patients/${patient._id}`, {
      as: 'doctor',
      headers: { 'user-agent': 'audit-test' },
    });
    const entry = await AuditLog.findOne({ action: 'PATIENT_RECORD_VIEW', userAgent: 'audit-test' });
    assert.equal(entry.resourceId, patient._id.toString());
    assert.equal(entry.actorRole, 'doctor');
    assert.ok(entry.ipAddress);

    const before = await AuditLog.countDocuments();
    const attempts = [
      () => AuditLog.updateOne({ _id: entry._id }, { action: 'X' }),
      () => AuditLog.updateMany({}, { action: 'X' }),
      () => AuditLog.findOneAndUpdate({ _id: entry._id }, { action: 'X' }),
      () => AuditLog.findByIdAndDelete(entry._id),
      () => AuditLog.deleteOne({ _id: entry._id }),
      () => AuditLog.deleteMany({}),
      () => AuditLog.replaceOne({ _id: entry._id }, { action: 'X', resourceType: 'X' }),
      () => AuditLog.bulkWrite([{ deleteOne: { filter: { _id: entry._id } } }]),
      () => entry.set({ action: 'X' }).save(),
      () => entry.deleteOne(),
      () => entry.updateOne({ action: 'X' }),
    ];
    for (const attempt of attempts) await assert.rejects(async () => attempt(), /append-only/, `${attempt}`);
    assert.equal(await AuditLog.countDocuments(), before);
    assert.equal((await AuditLog.findById(entry._id)).action, 'PATIENT_RECORD_VIEW');
  });

  test('unknown websites get no CORS access', async () => {
    const evil = await api.request('GET', '/health', { headers: { origin: 'https://evil.example' } });
    const own = await api.request('GET', '/health', { headers: { origin: 'http://localhost:3000' } });
    assert.equal(evil.headers.get('access-control-allow-origin'), null);
    assert.equal(own.headers.get('access-control-allow-origin'), 'http://localhost:3000');
  });

  test('errors share one format and reveal nothing internal', async () => {
    const badId = await api.request('GET', '/patients/not-an-id', { as: 'doctor' });
    assert.equal(badId.status, 400);
    assert.equal(badId.body.success, false);
    assert.equal(badId.body.data, null);
    assert.equal(typeof badId.body.message, 'string');

    const regex = await api.request('GET', '/patients?search=((((a%2B)%2B', { as: 'doctor' });
    assert.equal(regex.status, 200);
    const operator = await api.request('GET', '/patients?search[$ne]=x', { as: 'doctor' });
    assert.equal(operator.status, 200);
    assert.doesNotMatch(JSON.stringify(badId.body), /node_modules|at /);
  });
});
