import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

process.env.AUTH_RATE_LIMIT = '3';
process.env.API_RATE_LIMIT = '60';
const { useTestServer } = await import('./helpers.js');
const { Prescription } = await import('../src/models/Prescription.js');

describe('Throttling', () => {
  const api = useTestServer();

  test('repeated failed sign-ins are blocked with a clear message', async () => {
    const attempt = () =>
      api.request('POST', '/auth/login', { body: { email: 'admin@medassist.local', password: 'x' } });
    for (let i = 0; i < 3; i += 1) assert.equal((await attempt()).status, 401);
    const blocked = await attempt();
    assert.equal(blocked.status, 429);
    assert.match(blocked.body.message, /wait 15 minutes/);
  });

  test('the current password cannot be guessed from a session left open', async () => {
    const { generateAccessToken } = await import('../src/utils/token.js');
    const { User } = await import('../src/models/User.js');
    const user = await User.findOne({ email: 'labtech@medassist.local' });
    api.tokens.labTech = generateAccessToken({ userId: String(user._id), role: user.role });
    const guess = () =>
      api.request('POST', '/auth/change-password', {
        as: 'labTech',
        body: { currentPassword: 'guess', newPassword: 'LongEnough1!' },
      });
    for (let i = 0; i < 3; i += 1) assert.equal((await guess()).status, 422);
    assert.equal((await guess()).status, 429);
  });

  test('one person cannot request AI texts without end, and a runaway client is stopped', async () => {
    const { generateAccessToken } = await import('../src/utils/token.js');
    const { User } = await import('../src/models/User.js');
    const user = await User.findOne({ email: 'patient@medassist.local' });
    api.tokens.patient = generateAccessToken({ userId: String(user._id), role: user.role }); // sign-in is blocked above
    const { _id } = await Prescription.findOne({ patientId: user.patientProfile });

    const explain = () => api.request('POST', `/prescriptions/${_id}/explain-ai`, { as: 'patient' });
    const answers = await Promise.all(Array.from({ length: 31 }, explain));
    assert.equal(answers.filter(({ status }) => status === 429).length, 1);
    assert.match(answers.find(({ status }) => status === 429).body.message, /AI texts/);

    const list = await Promise.all(Array.from({ length: 40 }, () => api.request('GET', '/lab', { as: 'patient' })));
    assert.ok(list.some(({ status }) => status === 429));
    assert.equal((await api.request('GET', '/health')).status, 200); // the host must still see it is up
  });
});
