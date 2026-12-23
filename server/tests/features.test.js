import assert from 'node:assert/strict';
import { describe, test } from 'node:test';

for (const name of ['RX_SAFETY', 'MISSED_CARE', 'WAIT_TIMES', 'AUDIT_SEALS']) {
  process.env[`FEATURE_${name}`] = 'false';
}
const { useTestServer } = await import('./helpers.js');
const { Encounter } = await import('../src/models/Encounter.js');

describe('With every optional feature switched off', () => {
  const api = useTestServer();

  test('the site is told, and the endpoints are gone', async () => {
    const me = await api.request('GET', '/auth/me', { as: 'doctor' });
    assert.deepEqual(me.body.data.features, {
      rxSafety: false, missedCare: false, waitTimes: false, auditSeals: false,
    });
    const encounter = await Encounter.findOne({ status: 'draft' });
    const check = { patientId: encounter.patientId, medicines: ['Amoxicillin'] };
    assert.equal((await api.request('POST', '/prescriptions/check', { as: 'doctor', body: check })).status, 404);
    assert.equal((await api.request('GET', '/attention', { as: 'doctor' })).status, 404);
    assert.equal((await api.request('POST', '/audit/verify', { as: 'admin', body: {} })).status, 404);
    assert.equal((await api.request('GET', '/appointments/my-wait', { as: 'otherPatient' })).body.data, null);
  });

  test('everyday work is unaffected', async () => {
    const encounter = await Encounter.findOne({ status: 'draft' });
    const issued = await api.request('POST', '/prescriptions', {
      as: 'doctor',
      body: {
        encounterId: encounter._id, patientId: encounter.patientId,
        medications: [{ name: 'Amoxicillin', dosage: '1', frequency: '1', duration: '1 day' }],
      },
    });
    assert.equal(issued.status, 201);
    assert.equal(issued.body.data.safetyCheck?.warnings, undefined);
    for (const as of ['doctor', 'receptionist', 'admin', 'labTech', 'patient']) {
      assert.equal((await api.request('GET', '/dashboard/stats', { as })).status, 200, as);
    }
  });
});
