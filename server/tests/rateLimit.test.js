import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

process.env.AUTH_RATE_LIMIT = '3';
const { useTestServer } = await import('./helpers.js');

describe('Sign-in throttling', () => {
  const api = useTestServer();

  test('repeated failures are blocked with a clear message', async () => {
    const attempt = () =>
      api.request('POST', '/auth/login', { body: { email: 'admin@medassist.local', password: 'x' } });
    for (let i = 0; i < 3; i += 1) assert.equal((await attempt()).status, 401);
    const blocked = await attempt();
    assert.equal(blocked.status, 429);
    assert.match(blocked.body.message, /wait 15 minutes/);
  });
});
