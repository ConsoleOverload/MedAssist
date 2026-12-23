/** Wraps an async function so that its result is reused for `ttlMs`. Only for figures where slightly old is fine. */
export const cached = (load, ttlMs) => {
  let value;
  let expiresAt = 0;
  return async () => {
    if (Date.now() >= expiresAt) {
      expiresAt = Date.now() + ttlMs;
      value = load().catch((error) => {
        expiresAt = 0;
        throw error;
      });
    }
    return value;
  };
};
