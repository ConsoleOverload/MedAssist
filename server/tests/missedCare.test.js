import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { ACCOUNTS, nextWeekday, useTestServer } from './helpers.js';
import { Doctor } from '../src/models/Doctor.js';
import { Encounter } from '../src/models/Encounter.js';
import { LaboratoryOrder } from '../src/models/LaboratoryOrder.js';
import { Notification } from '../src/models/Notification.js';
import { User } from '../src/models/User.js';
import { runMissedCareChecks } from '../src/services/missedCareService.js';

const minutesAgo = (minutes) => new Date(Date.now() - minutes * 60000);

describe('Nothing gets missed', () => {
  const api = useTestServer();
  const inbox = async (email, title) => {
    const user = await User.findOne({ email });
    return Notification.countDocuments({ userId: user._id, title });
  };
  const attention = async (as) => (await api.request('GET', '/attention', { as })).body.data;

  test('a critical result is reminded once, then escalated once to the other doctors', async () => {
    const mine = 'Critical result still not signed';
    const others = "Another doctor's critical result needs signing";
    const order = await LaboratoryOrder.findOne({ testCode: 'ABG' });
    const enteredAt = (date) => LaboratoryOrder.updateOne({ _id: order._id }, { resultsEnteredAt: date });
    const counts = async () => [
      await inbox(ACCOUNTS.doctor[0], mine),
      await inbox('dr.lin@medassist.local', others),
      await inbox(ACCOUNTS.doctor[0], others),
    ];

    await enteredAt(minutesAgo(10));
    await runMissedCareChecks();
    assert.deepEqual(await counts(), [0, 0, 0]);

    const entered = minutesAgo(35);
    await enteredAt(entered);
    await Promise.all([runMissedCareChecks(), runMissedCareChecks(), runMissedCareChecks()]);
    await runMissedCareChecks();
    assert.deepEqual(await counts(), [1, 0, 0]);

    // Same result, now over an hour old. Only the age is moved, as time passing would do.
    await enteredAt(minutesAgo(65));
    await runMissedCareChecks();
    await runMissedCareChecks();
    const [, escalated, toSelf] = await counts();
    assert.deepEqual([escalated, toSelf], [1, 0]);

    assert.equal((await attention('doctor')).criticalResults.length, 1);
    await api.request('PATCH', `/lab/${order._id}/verify`, { as: 'doctor' });
    assert.equal((await attention('doctor')).criticalResults.length, 0);
  });

  test("yesterday's unsigned notes are listed, today's are not", async () => {
    const draft = await Encounter.findOne({ status: 'draft' });
    assert.equal((await attention('doctor')).unsignedVisits.length, 0);
    await Encounter.updateOne({ _id: draft._id }, { encounterDate: minutesAgo(26 * 60) });
    await runMissedCareChecks();
    await runMissedCareChecks();
    assert.equal((await attention('doctor')).unsignedVisits.length, 1);
    assert.equal(await inbox(ACCOUNTS.doctor[0], 'Visits waiting for your signature'), 1);
  });

  test('reception gets a call list without clinical details, which clears when booked or settled', async () => {
    const { followUps } = await attention('receptionist');
    assert.equal(followUps.length, 1);
    assert.equal(followUps[0].patient.mrn, 'MRN-10024');
    assert.doesNotMatch(JSON.stringify(followUps), /otitis|ear |healed|allergies|diagnos/i);
    assert.equal(await inbox(ACCOUNTS.receptionist[0], 'Follow-up visits to book'), 1);

    const settle = () =>
      api.request('POST', `/attention/follow-ups/${followUps[0]._id}/settle`, {
        as: 'receptionist',
        body: { reason: 'Seeing a specialist' },
      });
    assert.equal((await settle()).status, 200);
    assert.equal((await settle()).status, 200);
    assert.equal((await attention('receptionist')).followUps.length, 0);

    // A second signed visit with a due date, cleared by booking this time.
    const other = await Encounter.findOne({ status: 'draft' });
    const signed = await Encounter.create({
      encounterNumber: 'ENC-FOLLOW', appointmentId: other._id, patientId: other.patientId, doctorId: other.doctorId,
      status: 'finalized', encounterDate: minutesAgo(60 * 24 * 20),
      followUpPlan: { recommendedDate: minutesAgo(60 * 24 * 2) },
    });
    // The demo visit booked for today already counts as a later visit, so date this one after it.
    await Encounter.updateOne({ _id: signed._id }, { encounterDate: new Date() });
    assert.equal((await attention('receptionist')).followUps.length, 1);
    const doctor = await Doctor.findOne({ licenseNumber: 'MD-884910' });
    const booked = await api.request('POST', '/appointments/book', {
      as: 'receptionist',
      body: { doctorId: doctor._id, patientId: other.patientId, appointmentDate: nextWeekday(2), startTime: '09:00' },
    });
    assert.equal(booked.status, 201);
    assert.equal((await attention('receptionist')).followUps.length, 0);
  });

  test('administrators see numbers only', async () => {
    const data = await attention('admin');
    assert.deepEqual(Object.keys(data), ['counts']);
    assert.ok(Object.values(data.counts).every(Number.isInteger));
  });

  test('a follow-up date can be set and removed in the notes', async () => {
    const draft = await Encounter.findOne({ status: 'draft' });
    const save = (followUpPlan) =>
      api.request('PUT', `/encounters/${draft._id}/draft`, { as: 'doctor', body: { followUpPlan } });
    const set = await save({ recommendedDate: '2030-05-01', instructions: 'Repeat spirometry' });
    assert.match(set.body.data.followUpPlan.recommendedDate, /^2030-05-01/);
    const cleared = await save({ recommendedDate: '', instructions: '' });
    assert.equal(cleared.body.data.followUpPlan.recommendedDate, undefined);
  });
});
