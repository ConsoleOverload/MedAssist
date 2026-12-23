import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import mongoose from 'mongoose';
import { useTestServer } from './helpers.js';
import { AuditLog } from '../src/models/AuditLog.js';
import { AuditSeal } from '../src/models/AuditSeal.js';
import { sealAuditTrail } from '../src/services/auditSealService.js';

const LATER = 60 * 1000; // pretend a minute has passed, so entries have settled

describe('Tamper-evident audit trail', () => {
  const api = useTestServer();
  const verify = async (receipt) =>
    (await api.request('POST', '/audit/verify', { as: 'admin', body: { receipt } })).body.data;
  const act = () => api.request('GET', '/patients/ffffffffffffffffffffffff/timeline', { as: 'doctor' });
  // What someone with direct database access could do, going around the application.
  const entries = AuditLog.collection;
  const seals = AuditSeal.collection;

  /** Runs one kind of tampering, checks that it is caught, then puts the data back. */
  const caught = async (tamper, expected) => {
    const [savedEntries, savedSeals] = [await entries.find().toArray(), await seals.find().toArray()];
    await tamper();
    const result = await verify();
    assert.equal(result.status, 'altered', String(tamper));
    assert.match(result.reason, expected);
    await entries.deleteMany({});
    await entries.insertMany(savedEntries);
    await seals.deleteMany({});
    await seals.insertMany(savedSeals);
  };

  test('is intact after normal use, across several seals', async () => {
    for (let i = 0; i < 3; i += 1) {
      await act();
      await act();
      assert.ok((await sealAuditTrail(Date.now() + LATER)) > 0);
    }
    assert.equal(await sealAuditTrail(Date.now() + LATER), 0);
    const result = await verify();
    assert.equal(result.status, 'intact');
    assert.equal(result.receipt.seal, 3);
    assert.ok(result.entriesChecked >= 6);
  });

  test('notices changed, removed and inserted entries', async () => {
    const [first, second] = await entries.find().sort({ _id: 1 }).limit(2).toArray();
    await caught(() => entries.updateOne({ _id: first._id }, { $set: { actorName: 'Nobody' } }), /was changed/);
    await caught(() => entries.updateOne({ _id: second._id }, { $set: { 'details.extra': 1 } }), /was changed/);
    await caught(() => entries.deleteOne({ _id: second._id }), /1 entry was removed/);
    await caught(async () => {
      const earlier = `${first._id.toHexString().slice(0, 8)}0000000000000000`;
      await entries.insertOne({ ...first, _id: new mongoose.Types.ObjectId(earlier) });
    }, /1 entry was added/);
    assert.equal((await verify()).status, 'intact');
  });

  test('notices changed, removed and forged seals', async () => {
    const seal = await seals.findOne({ _id: 2 });
    await caught(() => seals.updateOne({ _id: 2 }, { $set: { count: 99 } }), /seal for this period was changed/);
    await caught(() => seals.deleteOne({ _id: 2 }), /missing or was replaced/);
    // Rewriting an entry and its seal still fails without the key.
    await caught(async () => {
      await entries.deleteOne({ _id: seal.lastEntry });
      await seals.updateOne({ _id: 2 }, { $set: { count: seal.count - 1, entriesHash: 'a'.repeat(64) } });
    }, /seal for this period was changed/);
  });

  test('a receipt kept elsewhere reveals seals deleted from the end', async () => {
    const { receipt } = await verify();
    assert.equal((await verify(receipt)).status, 'intact');
    const last = await seals.findOne({ _id: 3 });
    await seals.deleteOne({ _id: 3 });
    assert.equal((await verify()).status, 'intact'); // the chain alone cannot tell
    const result = await verify(receipt);
    assert.equal(result.status, 'altered');
    assert.match(result.reason, /receipt does not match/);
    await seals.insertOne(last);
  });

  test('seals cannot be changed through the application', async () => {
    await assert.rejects(async () => AuditSeal.deleteMany({}), /append-only/);
    await assert.rejects(async () => AuditSeal.updateOne({ _id: 1 }, { count: 0 }), /append-only/);
  });
});
