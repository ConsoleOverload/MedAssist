import crypto from 'crypto';
import { ENV } from '../config/env.js';
import { AuditLog } from '../models/AuditLog.js';
import { AuditSeal } from '../models/AuditSeal.js';

// Entries are left to settle briefly, so that one still being written cannot fall behind a seal.
const SETTLE_MS = 10 * 1000;
const MAX_PER_SEAL = 5000;

/** The same entry always gives the same text, whatever order its fields come back in. */
const canonical = (value) => {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
  if (value instanceof Date) return JSON.stringify(value.toISOString());
  if (value._bsontype) return JSON.stringify(value.toString());
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  const fields = Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical(value[key])}`);
  return `{${fields.join(',')}}`;
};

const hashEntries = async (cursor) => {
  const hash = crypto.createHash('sha256');
  let count = 0;
  let first;
  let last;
  for await (const entry of cursor) {
    hash.update(canonical(entry)).update('\n');
    first ??= entry;
    last = entry;
    count += 1;
  }
  return { entriesHash: hash.digest('hex'), count, first, last };
};

const sign = (seal) =>
  crypto
    .createHmac('sha256', ENV.AUDIT_SEAL_KEY)
    .update(
      [seal._id, seal.firstEntry, seal.lastEntry, seal.count, seal.entriesHash, seal.previousSignature].join('|')
    )
    .digest('hex');

// Reads the stored documents as they are, without Mongoose defaults filling anything in.
const rawEntries = (filter, limit = 0) =>
  AuditLog.collection.find(filter).sort({ _id: 1 }).limit(limit);

/** Seals everything written since the last seal. Returns how many entries were sealed. */
export const sealAuditTrail = async (now = Date.now()) => {
  let total = 0;
  for (;;) {
    const previous = await AuditSeal.findOne().sort({ _id: -1 }).lean();
    const filter = { createdAt: { $lt: new Date(now - SETTLE_MS) } };
    if (previous) filter._id = { $gt: previous.lastEntry };

    const { entriesHash, count, first, last } = await hashEntries(rawEntries(filter, MAX_PER_SEAL));
    if (count === 0) return total;

    const seal = {
      _id: (previous?._id ?? 0) + 1,
      firstEntry: first._id,
      lastEntry: last._id,
      firstAt: first.createdAt,
      lastAt: last.createdAt,
      count,
      entriesHash,
      previousSignature: previous?.signature ?? '',
    };
    try {
      await AuditSeal.create({ ...seal, signature: sign(seal) });
    } catch (error) {
      if (error.code === 11000) return total; // another process has just written this seal
      throw error;
    }
    total += count;
    if (count < MAX_PER_SEAL) return total;
  }
};

const altered = (seal, reason, checked) => ({
  status: 'altered',
  reason,
  from: seal.firstAt,
  to: seal.lastAt,
  entriesChecked: checked,
});

/**
 * Recomputes every seal and compares. `receipt` is an optional copy of an earlier seal that was
 * kept outside the database; it also reveals seals deleted from the end, which the chain cannot.
 */
export const verifyAuditTrail = async (receipt) => {
  let previous = null;
  let checked = 0;
  let foundReceipt = false;

  for await (const seal of AuditSeal.find().sort({ _id: 1 }).lean().cursor()) {
    const isNext = seal._id === (previous?._id ?? 0) + 1;
    if (!isNext || seal.previousSignature !== (previous?.signature ?? '')) {
      return altered(seal, 'A seal before this period is missing or was replaced.', checked);
    }
    if (seal.signature !== sign(seal)) {
      return altered(seal, 'The seal for this period was changed, or the seal key is different.', checked);
    }
    // Starts right after the previous seal, so entries slipped in between are noticed too.
    const range = { $lte: seal.lastEntry, ...(previous && { $gt: previous.lastEntry }) };
    const { entriesHash, count } = await hashEntries(rawEntries({ _id: range }));
    if (count !== seal.count || entriesHash !== seal.entriesHash) {
      const difference = count - seal.count;
      const reason =
        difference === 0
          ? 'At least one entry from this period was changed.'
          : `${Math.abs(difference)} ${Math.abs(difference) === 1 ? 'entry was' : 'entries were'} ${difference < 0 ? 'removed from' : 'added to'} this period.`;
      return altered(seal, reason, checked);
    }
    checked += count;
    if (receipt && seal._id === receipt.seal) foundReceipt = seal.signature === receipt.signature;
    previous = seal;
  }

  if (receipt && !foundReceipt) {
    return {
      status: 'altered',
      reason: 'The saved receipt does not match. Seals were deleted or replaced after it was made.',
      entriesChecked: checked,
    };
  }
  return {
    status: previous ? 'intact' : 'empty',
    entriesChecked: checked,
    sealedUntil: previous?.lastAt ?? null,
    receipt: previous && { seal: previous._id, signature: previous.signature, sealedUntil: previous.lastAt },
  };
};
