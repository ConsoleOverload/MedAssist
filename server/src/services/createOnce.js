/**
 * Makes "create" safe to repeat. The browser sends the same `requestId` when it retries after a
 * dropped connection, and gets the first result back instead of a second record.
 *
 * Resolves to { record, isRepeat }. Skip notifications and audit entries when `isRepeat` is true.
 */
export const createOnce = async (model, { requestId, userId }, create) => {
  if (!requestId) return { record: await create(undefined), isRepeat: false };

  const key = requestKey(userId, requestId);
  const existing = await model.findOne({ requestKey: key });
  if (existing) return { record: existing, isRepeat: true };

  try {
    return { record: await create(key), isRepeat: false };
  } catch (error) {
    const isDuplicate = error.code === 11000 && 'requestKey' in (error.keyPattern ?? {});
    if (!isDuplicate) throw error;
    return { record: await model.findOne({ requestKey: key }), isRepeat: true };
  }
};

/** Tied to the user, so one person's request can never return another person's record. */
export const requestKey = (userId, requestId) => `${userId}:${requestId}`;

/** Adds the field and unique index that createOnce relies on. Existing records are unaffected. */
export const withRequestKey = (schema) => {
  schema.add({ requestKey: { type: String, select: false } });
  schema.index(
    { requestKey: 1 },
    { unique: true, partialFilterExpression: { requestKey: { $type: 'string' } } }
  );
};
