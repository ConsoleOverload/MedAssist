import { useCallback, useEffect, useRef, useState } from 'react';
import { subscribe } from '../utils/refreshBus.js';

/**
 * Loads data and keeps it fresh.
 *
 * `key` is anything JSON-serializable that identifies the request; when it changes the data is
 * loaded again, and answers to older requests are ignored. A null key means "not yet".
 * After the first load, refreshes happen quietly without showing the loading state again.
 */
export const useApi = (key, fetcher, { pollMs } = {}) => {
  const cacheKey = key === null ? null : JSON.stringify(key);
  const [state, setState] = useState({ key: undefined, data: undefined, error: null });
  const fetcherRef = useRef(fetcher);
  const latestRequest = useRef(0);

  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  const load = useCallback(async () => {
    if (cacheKey === null) return;
    latestRequest.current += 1;
    const requestId = latestRequest.current;
    try {
      const data = await fetcherRef.current();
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
    };
  }, [load]);

  useEffect(() => subscribe((topic) => topic === '*' && load()), [load]);

  useEffect(() => {
    if (!pollMs) return undefined;
    const timer = setInterval(() => {
      if (!document.hidden) load();
    }, pollMs);
    return () => clearInterval(timer);
  }, [load, pollMs]);

  const isCurrent = state.key === cacheKey;
  return {
    data: isCurrent ? state.data : undefined,
    error: isCurrent ? state.error : null,
    loading: cacheKey !== null && !isCurrent,
    reload: load,
  };
};
