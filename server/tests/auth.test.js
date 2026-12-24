import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ACCOUNTS, useTestServer } from './helpers.js';
import { AuditLog } from '../src/models/AuditLog.js';
import { RefreshSession } from '../src/models/RefreshSession.js';
import { User } from '../src/models/User.js';

const newPatient = {
  name: 'Test Person',
  email: 'new.patient@example.com',
  password: 'LongEnough1!',
  phone: '555-010-7777',
  dateOfBirth: '1990-04-02',
  gender: 'female',
};

describe('Accounts and sessions', () => {
  const api = useTestServer();
  const signIn = (account) => {
    const [email, password] = ACCOUNTS[account];
    return api.request('POST', '/auth/login', { body: { email, password } });
  };
  const refreshCookie = (response) => response.headers.get('set-cookie').split(';')[0];

  test('passwords are hashed and never returned', async () => {
    const stored = await User.findOne({ email: ACCOUNTS.admin[0] }).select('+password');
    assert.notEqual(stored.password, ACCOUNTS.admin[1]);
    assert.doesNotMatch(JSON.stringify((await signIn('admin')).body), /\$2[aby]\$/);
  });

  test('responses are compressed, except those that carry tokens', async () => {
    const encoding = async (path, options) =>
      (await api.request(options?.body ? 'POST' : 'GET', path, options)).headers.get('content-encoding');
    const [email, password] = ACCOUNTS.admin;
    assert.ok(await encoding('/users', { as: 'admin' }));
    assert.equal(await encoding('/auth/login', { body: { email, password } }), null);
    assert.equal(await encoding('/auth/me', { as: 'doctor' }), null);
  });

  test('all five roles can sign in', async () => {
    for (const account of ['admin', 'doctor', 'receptionist', 'labTech', 'patient']) {
      const { status, body } = await signIn(account);
      assert.equal(status, 200, account);
      assert.ok(body.data.accessToken);
    }
  });

  test('a wrong password and an unknown email give the same answer', async () => {
    const [email] = ACCOUNTS.admin;
    const wrong = await api.request('POST', '/auth/login', { body: { email, password: 'nope' } });
    const unknown = await api.request('POST', '/auth/login', {
      body: { email: 'nobody@example.com', password: 'nope' },
    });
    assert.equal(wrong.status, 401);
    assert.deepEqual([unknown.status, unknown.body.message], [wrong.status, wrong.body.message]);
  });

  test('query-operator injection in the sign-in form is rejected', async () => {
    const { status } = await api.request('POST', '/auth/login', {
      body: { email: { $ne: null }, password: { $ne: null } },
    });
    assert.equal(status, 422);
  });

  test('public sign-up creates patients only', async () => {
    for (const role of ['admin', 'doctor', 'receptionist', 'lab_technician']) {
      const { status } = await api.request('POST', '/auth/register', { body: { ...newPatient, role } });
      assert.equal(status, 422, role);
    }
    const { status, body } = await api.request('POST', '/auth/register', { body: newPatient });
    assert.equal(status, 201);
    assert.equal(body.data.user.role, 'patient');
    assert.match(body.data.user.patientProfile.mrn, /^MRN-\d{5}$/);
  });

  test('refresh rotates the cookie, and signing out ends the session', async () => {
    const first = refreshCookie(await signIn('receptionist'));
    const refreshed = await api.request('POST', '/auth/refresh', { headers: { cookie: first } });
    assert.equal(refreshed.status, 200);
    const second = refreshCookie(refreshed);
    assert.notEqual(second, first);

    // Once the short grace period is over, the replaced cookie is useless.
    await RefreshSession.updateMany(
      { rotatedAt: { $ne: null } },
      { rotatedAt: new Date(Date.now() - 60000) }
    );
    assert.equal((await api.request('POST', '/auth/refresh', { headers: { cookie: first } })).status, 401);

    await api.request('POST', '/auth/logout', { headers: { cookie: second } });
    assert.equal((await api.request('POST', '/auth/refresh', { headers: { cookie: second } })).status, 401);
  });

  test('deactivating staff cuts off their existing token immediately', async () => {
    assert.equal((await api.request('GET', '/auth/me', { as: 'labTech' })).status, 200);
    const user = await User.findOne({ email: ACCOUNTS.labTech[0] });
    const toggle = () => api.request('PATCH', `/users/${user._id}/toggle-status`, { as: 'admin' });

    assert.equal((await toggle()).status, 200);
    assert.equal((await api.request('GET', '/auth/me', { as: 'labTech' })).status, 401);
    assert.equal((await toggle()).status, 200);
  });

  test('changing a password signs out every other device, and only the new one works', async () => {
    const [email, oldPassword] = ACCOUNTS.otherPatient;
    const newPassword = 'A-Better-Secret-9';
    const login = (password) => api.request('POST', '/auth/login', { body: { email, password } });
    const me = (token) => api.request('GET', '/auth/me', { headers: { authorization: `Bearer ${token}` } });
    const change = (token, body) =>
      api.request('POST', '/auth/change-password', { headers: { authorization: `Bearer ${token}` }, body });

    assert.equal((await api.request('POST', '/auth/change-password', { body: {} })).status, 401);
    const [here, elsewhere] = [await login(oldPassword), await login(oldPassword)];
    const token = here.body.data.accessToken;

    const refusals = [
      [{ currentPassword: 'wrong', newPassword }, 'currentPassword'],
      [{ currentPassword: oldPassword, newPassword: oldPassword }, 'newPassword'],
      [{ currentPassword: oldPassword, newPassword: 'short' }, 'newPassword'],
      [{ currentPassword: { $ne: null }, newPassword }, 'currentPassword'],
    ];
    for (const [body, field] of refusals) {
      const { status, body: answer } = await change(token, body);
      assert.deepEqual([status, answer.details[0].field], [422, field]);
    }
    assert.equal((await me(token)).status, 200); // a refusal changes nothing

    const changed = await change(token, { currentPassword: oldPassword, newPassword });
    assert.equal(changed.status, 200);
    assert.equal((await me(changed.body.data.accessToken)).status, 200);
    const renewed = await api.request('POST', '/auth/refresh', { headers: { cookie: refreshCookie(changed) } });
    assert.equal((await me(renewed.body.data.accessToken)).status, 200);

    // The other device, and the token this one used before, are cut off straight away.
    assert.equal((await me(elsewhere.body.data.accessToken)).status, 401);
    assert.equal((await me(token)).status, 401);
    const cookie = refreshCookie(elsewhere);
    assert.equal((await api.request('POST', '/auth/refresh', { headers: { cookie } })).status, 401);

    assert.equal((await login(oldPassword)).status, 401);
    assert.equal((await login(newPassword)).status, 200);

    const user = await User.findOne({ email });
    const entries = await AuditLog.find({ resourceId: user._id.toString(), action: /PASSWORD/ }).lean();
    assert.deepEqual(entries.map(({ action }) => action).sort(), ['AUTH_PASSWORD_CHANGED', 'AUTH_PASSWORD_CHANGE_FAILED']);
    assert.doesNotMatch(JSON.stringify(entries), /Better|wrong/);
  });

  test('a session renewed at the very moment of the change does not survive it', async () => {
    const [email, password] = ACCOUNTS.doctor;
    const session = await api.request('POST', '/auth/login', { body: { email, password } });
    // As if the change had happened between reading the account and storing the new session.
    await User.updateOne({ email }, { passwordChangedAt: new Date() });
    const headers = { cookie: refreshCookie(session) };
    assert.equal((await api.request('POST', '/auth/refresh', { headers })).status, 401);
    await User.updateOne({ email }, { $unset: { passwordChangedAt: '' } });
  });

  test('the last active administrator cannot be deactivated', async () => {
    const admin = await User.findOne({ email: ACCOUNTS.admin[0] });
    const { status, body } = await api.request('PATCH', `/users/${admin._id}/toggle-status`, { as: 'admin' });
    assert.equal(status, 400);
    assert.match(body.message, /last active administrator/);
    assert.equal((await User.findById(admin._id)).isActive, true);
  });

  test('a failed doctor account leaves no half-created user behind', async () => {
    const { body: departments } = await api.request('GET', '/departments', { as: 'admin' });
    const { status } = await api.request('POST', '/users/staff', {
      as: 'admin',
      body: {
        name: 'Dr. Duplicate',
        email: 'dup@example.com',
        password: 'LongEnough1!',
        role: 'doctor',
        licenseNumber: 'MD-884910', // already used by a seeded doctor
        departmentId: departments.data[0]._id,
      },
    });
    assert.equal(status, 409);
    assert.equal(await User.countDocuments({ email: 'dup@example.com' }), 0);
  });
});
