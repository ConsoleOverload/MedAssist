import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { useTestServer } from './helpers.js';
import { Appointment } from '../src/models/Appointment.js';
import { Encounter } from '../src/models/Encounter.js';
import { Invoice } from '../src/models/Invoice.js';
import { Patient } from '../src/models/Patient.js';
import { User } from '../src/models/User.js';
import { minutesToTime, pickWalkInMinute } from '../src/services/schedulingService.js';
import { toPaise, toRupees } from '../src/utils/money.js';

const SERVER_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

describe('Records stay linked to the right person', () => {
  const api = useTestServer();
  const send = (method, url, body, as = 'receptionist') => api.request(method, url, { as, body });

  test("an invoice cannot carry another patient's visit", async () => {
    const [arthur, clara] = await Promise.all(['MRN-10021', 'MRN-10022'].map((mrn) => Patient.findOne({ mrn })));
    const appointment = await Appointment.findOne({ patientId: arthur._id });
    const encounter = await Encounter.findOne({ patientId: arthur._id });
    const items = [{ description: 'Consultation', unitPrice: 100 }];

    const before = await Invoice.countDocuments();
    for (const link of [{ appointmentId: appointment._id }, { encounterId: encounter._id }]) {
      assert.equal((await send('POST', '/billing', { patientId: clara._id, items, ...link })).status, 422);
    }
    assert.equal(await Invoice.countDocuments(), before);
    const links = { appointmentId: appointment._id, encounterId: encounter._id };
    assert.equal((await send('POST', '/billing', { patientId: arthur._id, items, ...links })).status, 201);
  });

  const newRecord = (changes) => ({
    firstName: 'Meera', lastName: 'Rao', dateOfBirth: '1985-03-09', gender: 'female', phone: '+91 98765 43210', ...changes,
  });
  const account = (changes) => ({
    name: 'Meera Rao', email: 'meera@example.com', password: 'LongEnough1!', phone: '9876543210',
    dateOfBirth: '1985-03-09', gender: 'female', ...changes,
  });
  const signUp = (body) => api.request('POST', '/auth/register', { body });

  test('sending the registration form twice at once creates one patient', async () => {
    await api.tokenFor('receptionist');
    const body = { ...newRecord(), requestId: randomUUID() };
    const answers = await Promise.all([1, 2, 3].map(() => send('POST', '/patients', body)));
    assert.ok(answers.every(({ status }) => status === 201));
    assert.equal(new Set(answers.map((answer) => answer.body.data._id)).size, 1);
    assert.equal(await Patient.countDocuments({ lastName: 'Rao' }), 1);
    assert.doesNotMatch(JSON.stringify(answers[0].body), /requestKey|searchKeys/);
  });

  test('someone the clinic knows cannot sign up as a new person, however the number is written', async () => {
    for (const phone of ['9876543210', '+919876543210', '98765-43210']) {
      const { status, body } = await signUp(account({ phone }));
      assert.equal(status, 409, phone);
      assert.doesNotMatch(body.message, /Meera|MRN/); // this page is public
    }
    assert.equal(await User.countDocuments({ email: 'meera@example.com' }), 0);
    assert.equal(await Patient.countDocuments({ lastName: 'Rao' }), 1);
    assert.equal((await send('POST', '/patients', newRecord({ firstName: 'M', phone: '09876543210'.slice(1) }))).status, 409);
  });

  test('a code from reception links the new account to the existing record, once', async () => {
    const record = await Patient.findOne({ lastName: 'Rao' });
    const issue = () => send('POST', `/patients/${record._id}/sign-up-code`);
    const first = await issue();
    const { code } = (await issue()).body.data;
    assert.match(code, /^[2-9A-Z]{4}-[2-9A-Z]{4}$/);

    assert.equal((await signUp(account({ signUpCode: first.body.data.code }))).status, 422); // replaced
    assert.equal((await signUp(account({ signUpCode: code, dateOfBirth: '1985-03-10' }))).status, 422);
    assert.equal(await User.countDocuments({ email: 'meera@example.com' }), 0);

    const [a, b] = await Promise.all(
      ['meera@example.com', 'someone.else@example.com'].map((email) =>
        signUp(account({ email, signUpCode: code.toLowerCase().replace('-', ' ') }))
      )
    );
    assert.deepEqual([a.status, b.status].sort(), [201, 422]);
    const { user } = (a.status === 201 ? a : b).body.data;
    assert.equal(user.patientProfile.mrn, record.mrn);
    assert.equal(await Patient.countDocuments({ lastName: 'Rao' }), 1);
    assert.equal(await User.countDocuments({ email: { $in: ['meera@example.com', 'someone.else@example.com'] } }), 1);

    assert.equal((await issue()).status, 409); // has an account now
    const seen = await send('GET', `/patients/${record._id}`);
    assert.doesNotMatch(JSON.stringify(seen.body), /signUpCode|hash/);
  });

  test('an expired code is refused', async () => {
    const record = await Patient.create({ ...newRecord({ lastName: 'Late', phone: '9000000001' }), mrn: 'MRN-77777' });
    const { code } = (await send('POST', `/patients/${record._id}/sign-up-code`)).body.data;
    await Patient.updateOne({ _id: record._id }, { 'signUpCode.expiresAt': new Date(Date.now() - 1000) });
    assert.equal((await signUp(account({ email: 'late@example.com', signUpCode: code }))).status, 422);
  });

  test('"more history" is true only when there is more', async () => {
    const patient = await Patient.findOne({ mrn: 'MRN-10021' });
    const visits = await Appointment.countDocuments({ patientId: patient._id });
    const hasMore = async (limit) =>
      (await send('GET', `/patients/${patient._id}/timeline?limit=${limit}`, undefined, 'doctor')).body.meta.hasMore;
    assert.equal(await hasMore(100), false);
    assert.equal(await hasMore(1), true);
    const { data } = (await send('GET', `/patients/${patient._id}/timeline?limit=1`, undefined, 'doctor')).body;
    assert.equal(data.filter(({ eventType }) => eventType === 'appointment').length, Math.min(1, visits));
  });

  test('administrators see 14 days of totals, and patients see what they owe', async () => {
    const { trend } = (await send('GET', '/dashboard/stats', undefined, 'admin')).body.data;
    assert.equal(trend.length, 14);
    assert.equal(trend.at(-1).date, new Date().toISOString().slice(0, 10));
    assert.equal(trend.at(-1).visits, 4);
    assert.ok(trend.every(({ visits, collected }) => visits >= 0 && collected >= 0));

    const clara = await Patient.findOne({ mrn: 'MRN-10022' });
    const unpaid = await Invoice.find({ patientId: clara._id, status: { $in: ['pending', 'partially_paid'] } });
    const { kpis } = (await send('GET', '/dashboard/stats', undefined, 'otherPatient')).body.data;
    assert.ok(kpis.amountDue > 0);
    assert.equal(kpis.amountDue, toRupees(unpaid.reduce((sum, item) => sum + toPaise(item.balanceAmount), 0)));
  });
});

describe('Rules without a database', () => {
  test('a walk-in always gets a visit that ends after it starts', () => {
    const at = (time, taken = []) => minutesToTime(pickWalkInMinute(time, new Set(taken)));
    assert.equal(at(18 * 60), '18:00');
    assert.equal(at(18 * 60, ['18:00', '18:01']), '18:02');
    assert.equal(at(23 * 60 + 59), '23:44');
    assert.equal(at(23 * 60 + 59, ['23:44']), '23:43');
  });

  test('money is added up in whole paise', () => {
    assert.deepEqual([0.1, 0.07, 1.005, 19.99, 10.075, 999999.99].map(toPaise), [10, 7, 101, 1999, 1008, 99999999]);
    assert.equal(toRupees(toPaise(0.1) + toPaise(0.2)), 0.3);
  });

  test('production refuses to start without an audit key, unless sealing is switched off', async () => {
    const start = (extra) =>
      new Promise((resolve) => {
        const secret = 'x'.repeat(40);
        const env = {
          ...process.env, NODE_ENV: 'production', JWT_SECRET: secret, REFRESH_TOKEN_SECRET: secret,
          AUDIT_SEAL_KEY: '', FEATURE_AUDIT_SEALS: '', ...extra,
        };
        const args = ['--input-type=module', '-e', "await import('./src/config/env.js')"];
        execFile(process.execPath, args, { cwd: SERVER_DIR, env }, (error, _out, stderr) => resolve({ ok: !error, stderr }));
      });
    const [missing, set, optedOut] = await Promise.all([
      start({}), start({ AUDIT_SEAL_KEY: 'y'.repeat(40) }), start({ FEATURE_AUDIT_SEALS: 'false' }),
    ]);
    assert.equal(missing.ok, false);
    assert.match(missing.stderr, /AUDIT_SEAL_KEY must be set/);
    assert.deepEqual([set.ok, optedOut.ok], [true, true]);
  });
});
