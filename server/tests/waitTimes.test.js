import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { useTestServer } from './helpers.js';
import { Appointment } from '../src/models/Appointment.js';
import { Doctor } from '../src/models/Doctor.js';
import { Patient } from '../src/models/Patient.js';
import { estimateQueue, summarizeVisits } from '../src/services/waitTimeService.js';

const at = (minutes) => new Date(Date.UTC(2026, 0, 5, 9, 0) + minutes * 60000);
const visit = (length, extra = {}) => ({ consultationStartTime: at(0), completedTime: at(length), ...extra });
const steady = (count, length) => Array.from({ length: count }, () => visit(length));

describe('Wait estimates', () => {
  test('need enough history, and ignore forgotten clicks', () => {
    assert.equal(summarizeVisits(steady(9, 15)), null);
    const noisy = [...steady(12, 15), visit(0.2), visit(600), visit(-5)];
    assert.equal(summarizeVisits(noisy).typical, 15);
  });

  test('grow with the queue and shrink as the current visit goes on', () => {
    const stats = { typical: 15, spread: 6, correction: 1 };
    const early = estimateQueue([1, 2, 3], stats, at(0), at(2));
    const late = estimateQueue([1, 2, 3], stats, at(0), at(12));
    assert.deepEqual(early.map((e) => e.position), [1, 2, 3]);
    assert.deepEqual(early.map((e) => e.raw), [13, 28, 43]);
    assert.deepEqual(late.map((e) => e.raw), [3, 18, 33]);
    assert.ok(early.every((e) => e.lowMinutes < e.highMinutes && e.lowMinutes % 5 === 0));
    // A visit that overruns never makes the wait zero or negative.
    assert.equal(estimateQueue([1], stats, at(0), at(90))[0].raw, 3);
    assert.equal(estimateQueue([1], stats, null, at(0))[0].raw, 0);
  });

  test('learn from past error, within limits', () => {
    const history = (actual) =>
      Array.from({ length: 12 }, () =>
        visit(15, { checkInTime: new Date(at(0) - actual * 60000), waitEstimate: { raw: 20, shown: 20 } })
      );
    assert.equal(summarizeVisits(history(30)).correction, 1.5);
    assert.equal(summarizeVisits(history(200)).correction, 2);
    assert.equal(summarizeVisits(history(1)).correction, 0.5);
    const [estimate] = estimateQueue([1], summarizeVisits(history(30)), at(0), at(5));
    assert.deepEqual([estimate.raw, estimate.shown], [10, 15]);
  });

  test('show only a position when there is no history', () => {
    assert.deepEqual(estimateQueue([1, 2], null, null), [{ position: 1 }, { position: 2 }]);
  });
});

describe('Wait times in use', () => {
  const api = useTestServer();

  test('a waiting patient sees their own place, and reception sees everyone', async () => {
    const doctor = await Doctor.findOne({ licenseNumber: 'MD-884910' });
    const patient = await Patient.findOne({ mrn: 'MRN-10024' });
    await Appointment.insertMany(
      Array.from({ length: 12 }, (_, i) => {
        const start = new Date(Date.now() - (i + 2) * 86400000);
        return {
          appointmentNumber: `PAST-${i}`, patientId: patient._id, doctorId: doctor._id, status: 'completed',
          appointmentDate: new Date(start.toISOString().slice(0, 10)), startTime: '09:00', endTime: '09:30',
          consultationStartTime: start, completedTime: new Date(start.getTime() + 15 * 60000),
        };
      })
    );

    const mine = await api.request('GET', '/appointments/my-wait', { as: 'otherPatient' });
    assert.equal(mine.body.data.position, 1);
    assert.equal(mine.body.data.token, 2);
    assert.ok(mine.body.data.highMinutes > 0);
    assert.equal(mine.body.data.raw, undefined);
    assert.equal((await api.request('GET', '/appointments/my-wait', { as: 'patient' })).body.data, null);

    const walkIn = await api.request('POST', '/appointments/book', {
      as: 'receptionist',
      body: { doctorId: doctor._id, patientId: patient._id, appointmentDate: '2026-01-01', status: 'arrived' },
    });
    const saved = await Appointment.findById(walkIn.body.data._id);
    assert.ok(saved.waitEstimate.shown > 0);

    const { body } = await api.request('GET', '/dashboard/stats', { as: 'receptionist' });
    const waits = body.data.waitingQueue.filter((v) => v.wait).map((v) => v.wait);
    assert.deepEqual(waits.map((w) => w.position), [1, 2]);
    assert.ok(waits[1].highMinutes > waits[0].highMinutes);
  });
});

describe('Accuracy figure', () => {
  useTestServer();

  test('reads only visits that have an estimate', async () => {
    const filter = { 'waitEstimate.shown': { $exists: true }, consultationStartTime: { $gt: new Date(0) } };
    const plan = await Appointment.find(filter).sort({ consultationStartTime: -1 }).limit(200).explain('executionStats');
    assert.match(JSON.stringify(plan.queryPlanner.winningPlan), /visits_with_estimate/);
    assert.equal(plan.executionStats.totalDocsExamined, 0); // the demo data has finished visits, but no estimates
  });
});
