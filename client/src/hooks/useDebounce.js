import { useEffect, useState } from 'react';

/** Returns `value` once it has stopped changing for `delay` milliseconds. */
export const useDebounce = (value, delay = 300) => {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return settled;
};
