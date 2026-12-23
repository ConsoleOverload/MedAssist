import { useCallback, useRef } from 'react';

/** crypto.randomUUID needs HTTPS, which a clinic's local network may not have. */
const newId = () => {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = [...bytes].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
};

/**
 * Lets a form be sent again safely after a dropped connection. `withId(body)` adds the same
 * requestId for as long as the content is the same, and the server stores it only once.
 * Call `done()` after success, so that submitting the same content again on purpose is new.
 */
export const useRequestId = () => {
  const last = useRef(null);

  const withId = useCallback((body) => {
    const content = JSON.stringify(body);
    if (last.current?.content !== content) last.current = { content, id: newId() };
    return { ...body, requestId: last.current.id };
  }, []);
  const done = useCallback(() => {
    last.current = null;
  }, []);

  return { withId, done };
};
