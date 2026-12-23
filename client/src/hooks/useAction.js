import { useCallback, useRef, useState } from 'react';
import { useToast } from '../context/ToastContext.jsx';

/**
 * Runs something the user asked for (save, sign, pay...) and handles the feedback: ignores
 * double clicks, tracks what is busy, and shows a toast for success or failure.
 *
 * `run` resolves to true or false. Pass `key` when several buttons share one hook, and
 * `onError` to handle an error yourself (return true to stop the toast).
 */
export const useAction = () => {
  const toast = useToast();
  const [busy, setBusy] = useState(null);
  const isRunning = useRef(false);

  const run = useCallback(
    async (action, { success, key = 'default', onError } = {}) => {
      if (isRunning.current) return false;
      isRunning.current = true;
      setBusy(key);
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
        isRunning.current = false;
        setBusy(null);
      }
    },
    [toast]
  );

  return { run, busy, isBusy: busy !== null };
};
