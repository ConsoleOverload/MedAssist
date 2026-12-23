import { useCallback, useEffect, useRef, useState } from 'react';

const DELAY_MS = 2500;
const RETRY_MS = 10000;

/**
 * Saves `value` shortly after it stops changing, one save at a time.
 *
 * `save(value, { isAutosave })` should reject on failure. A 409 means someone else changed the
 * record: saving pauses in the 'conflict' state until `resume()` is called. Any other failure is
 * retried. `flush()` saves anything outstanding now and rejects if that fails.
 */
export const useAutosave = (value, save, { enabled }) => {
  const [state, setState] = useState('saved'); // saved | unsaved | saving | failed | conflict
  const [savedAt, setSavedAt] = useState(null);
  const serialized = JSON.stringify(value);

  const savedContent = useRef(serialized);
  const latest = useRef({ value, serialized });
  const saveRef = useRef(save);
  const running = useRef(null);

  useEffect(() => {
    latest.current = { value, serialized };
    saveRef.current = save;
  });

  const runOnce = useCallback(async (isAutosave) => {
    const { value: content, serialized: text } = latest.current;
    if (text === savedContent.current) return;
    setState('saving');
    try {
      await saveRef.current(content, { isAutosave });
      savedContent.current = text;
      setSavedAt(new Date());
      setState(latest.current.serialized === text ? 'saved' : 'unsaved');
    } catch (error) {
      setState(error.status === 409 ? 'conflict' : 'failed');
      throw error;
    }
  }, []);

  /** Queues behind a save already in progress, so an older one can never land last. */
  const flush = useCallback(
    ({ isAutosave = false } = {}) => {
      const next = (running.current ?? Promise.resolve()).catch(() => {}).then(() => runOnce(isAutosave));
      running.current = next;
      return next;
    },
    [runOnce]
  );

  useEffect(() => {
    if (!enabled || state === 'conflict' || serialized === savedContent.current) return undefined;
    setState((previous) => (previous === 'saved' ? 'unsaved' : previous));
    const timer = setTimeout(
      () => flush({ isAutosave: true }).catch(() => {}),
      state === 'failed' ? RETRY_MS : DELAY_MS
    );
    return () => clearTimeout(timer);
  }, [enabled, serialized, state, flush]);

  const resume = useCallback(() => setState('unsaved'), []);
  return { state, savedAt, flush, resume, isDirty: enabled && serialized !== savedContent.current };
};
