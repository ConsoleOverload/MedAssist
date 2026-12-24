import { useCallback, useEffect, useRef, useState } from 'react';
import { getLive, subscribe } from '../utils/refreshBus.js';

const CHECK_MS = 15000;
const FALLBACK_MS = 60000; // no live connection
const SAFETY_NET_MS = 5 * 60000; // live, but covers a missed message or the day changing

/**
 * Loads data and keeps it fresh.
 *
 * `key` is anything JSON-serializable that identifies the request; when it changes the data is
 * loaded again, and answers to older requests are ignored. A null key means "not yet".
 *
 * `fetcher` receives { signal } to pass to the request, which is cancelled when the answer is no
 * longer wanted.
 *
 * `topics` lists what the screen shows ('queue', 'lab', 'billing', 'notifications'). It then
 * reloads by itself, quietly, whenever the server says one of them changed. `maxAge(data)` gives
 * the age in milliseconds after which data that also changes with the clock is loaded again.
 */
export const useApi = (key, fetcher, { topics = '', maxAge } = {}) => {
  const cacheKey = key === null ? null : JSON.stringify(key);
  const topicList = String(topics);
  const [state, setState] = useState({ key: undefined, data: undefined, error: null });
  const latest = useRef({ fetcher, maxAge, data: undefined });
  const controller = useRef(null);
  const latestRequest = useRef(0);
  const loadedAt = useRef(0);
  const isStale = useRef(false);

  useEffect(() => {
    latest.current = { fetcher, maxAge, data: state.data };
  });

  const load = useCallback(async () => {
    if (cacheKey === null) return;
    latestRequest.current += 1;
    const requestId = latestRequest.current;
    controller.current?.abort();
    controller.current = new AbortController();
    loadedAt.current = Date.now();
    isStale.current = false;
    try {
      const data = await latest.current.fetcher({ signal: controller.current.signal });
      if (requestId === latestRequest.current) setState({ key: cacheKey, data, error: null });
    } catch (error) {
      if (requestId === latestRequest.current) {
        // Keep showing the last good data if a background refresh of the same request fails.
        setState((previous) => ({
          key: cacheKey,
          data: previous.key === cacheKey ? previous.data : undefined,
          error,
        }));
      }
    }
  }, [cacheKey]);

  useEffect(() => {
    load();
    return () => {
      latestRequest.current += 1;
      controller.current?.abort();
    };
  }, [load]);

  useEffect(() => {
    const wanted = topicList.split(',').filter(Boolean);
    // Hidden tabs only remember that they are out of date, and catch up when looked at.
    const refresh = () => {
      if (document.hidden) isStale.current = true;
      else load();
    };
    const unsubscribe = subscribe((changed) => {
      if (changed.some((topic) => topic === '*' || wanted.includes(topic))) refresh();
    });
    if (wanted.length === 0) return unsubscribe;

    const onVisible = () => {
      if (!document.hidden && isStale.current) load();
    };
    const timer = setInterval(() => {
      const age = Date.now() - loadedAt.current;
      const wantedAge = latest.current.maxAge?.(latest.current.data) ?? Infinity;
      if (age >= Math.min(wantedAge, getLive() ? SAFETY_NET_MS : FALLBACK_MS)) refresh();
    }, CHECK_MS);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      unsubscribe();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [load, topicList]);

  const isCurrent = state.key === cacheKey;
  return {
    data: isCurrent ? state.data : undefined,
    error: isCurrent ? state.error : null,
    loading: cacheKey !== null && !isCurrent,
    reload: load,
  };
};
