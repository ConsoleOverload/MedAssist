import { useEffect, useState } from 'react';

/** Counts up from a moment in time, e.g. 14:05 or 1:02:09. */
export const ElapsedTime = ({ since }) => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const seconds = Math.max(0, Math.floor((now - new Date(since).getTime()) / 1000));
  const parts = [Math.floor(seconds / 60) % 60, seconds % 60].map((part) => String(part).padStart(2, '0'));
  const hours = Math.floor(seconds / 3600);
  return <time className="data">{hours > 0 ? `${hours}:${parts.join(':')}` : parts.join(':')}</time>;
};
