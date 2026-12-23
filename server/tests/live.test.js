import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ACCOUNTS, useTestServer } from './helpers.js';
import { Appointment } from '../src/models/Appointment.js';
import { User } from '../src/models/User.js';

describe('Live updates', () => {
  const api = useTestServer();

  /** Opens a live connection and collects what arrives. */
  const listen = async (as) => {
    const controller = new AbortController();
    const response = await fetch(`${api.origin}/api/v1/events`, {
      headers: { Authorization: `Bearer ${await api.tokenFor(as)}`, 'Accept-Encoding': 'gzip' },
      signal: controller.signal,
    });
    const connection = { response, text: '', ended: false, stop: () => controller.abort() };
    (async () => {
      const decoder = new TextDecoder();
      for await (const chunk of response.body) connection.text += decoder.decode(chunk, { stream: true });
      connection.ended = true;
    })().catch(() => {});
    return connection;
  };
  const pause = (ms = 350) => new Promise((resolve) => setTimeout(resolve, ms));

  test('requires a session', async () => {
    assert.equal((await fetch(`${api.origin}/api/v1/events`)).status, 401);
  });

  test('tells the right screens within a second, without any patient data', async () => {
    const [doctor, lab, patient] = await Promise.all(['doctor', 'labTech', 'patient'].map(listen));
    assert.equal(doctor.response.headers.get('content-encoding'), null);

    const visit = await Appointment.findOne({ status: 'booked', appointmentNumber: 'APT-20261014-004' });
    await api.request('PATCH', `/appointments/${visit._id}/status`, {
      as: 'receptionist',
      body: { status: 'arrived' },
    });
    await pause();
    assert.match(doctor.text, /data: queue\n/);
    assert.match(patient.text, /data: queue\n/);
    assert.doesNotMatch(lab.text, /data:/);

    const allData = [doctor, lab, patient].flatMap((c) => c.text.match(/^data: .*/gm) ?? []);
    assert.ok(allData.every((line) => /^data: (queue|lab|billing|notifications)(,(queue|lab|billing|notifications))*$/.test(line)));
    [doctor, lab, patient].forEach((connection) => connection.stop());
  });

  test('several changes at once arrive as one message', async () => {
    const lab = await listen('labTech');
    const doctorUser = await api.request('GET', '/lab?status=ordered', { as: 'labTech' });
    const path = `/lab/${doctorUser.body.data[0]._id}`;
    await api.request('PATCH', `${path}/collect-sample`, { as: 'labTech', body: {} });
    await api.request('PATCH', `${path}/start-processing`, { as: 'labTech', body: {} });
    await pause();
    assert.equal(lab.text.match(/data: lab/g).length, 1);
    lab.stop();
  });

  test('deactivating an account closes its connection', async () => {
    const lab = await listen('labTech');
    const { _id } = await User.findOne({ email: ACCOUNTS.labTech[0] });
    await api.request('PATCH', `/users/${_id}/toggle-status`, { as: 'admin' });
    await pause();
    assert.equal(lab.ended, true);
  });
});
