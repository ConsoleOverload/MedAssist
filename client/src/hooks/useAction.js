import { useCallback, useRef, useState } from 'react';
import { useToast } from '../context/ToastContext.jsx';

/**
 * Runs something the user asked for (save, sign, pay...) and handles the feedback: ignores
 * double clicks, tracks what is busy, and shows a toast for success or failure.
 *
 * `run` resolves to true or false. When several buttons share one hook, pass each a `key`, and
 * `isRunning(key)` tells which one is busy. Only one runs at a time, unless the hook is
 * `independent`: then only the same key waits, as in a list where each row is saved on its own.
 * Pass `onError` to handle an error yourself (return true to stop the toast).
 */
export const useAction = ({ independent = false } = {}) => {
  const toast = useToast();
  const [keys, setKeys] = useState([]);
  const running = useRef(new Set()); // known at once, while the state waits for the next render

  const run = useCallback(
    async (action, { success, key = 'default', onError } = {}) => {
      if (independent ? running.current.has(key) : running.current.size > 0) return false;
      running.current.add(key);
      setKeys([...running.current]);
      try {
        const result = await action();
        const message = typeof success === 'function' ? success(result) : success;
        if (message) toast.success(message);
        return true;
      } catch (error) {
        // After 401 the sign-in dialog is already explaining what happened.
        if (error.status !== 401 && !onError?.(error)) toast.error(error.message);
        return false;
      } finally {
        running.current.delete(key);
        setKeys([...running.current]);
      }
    },
    [toast, independent]
  );

  return { run, isBusy: keys.length > 0, isRunning: (key) => keys.includes(key) };
};
