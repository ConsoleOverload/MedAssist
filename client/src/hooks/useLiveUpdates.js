import { useEffect } from 'react';
import { openEventStream } from '../api/client.js';
import { publish, setLive } from '../utils/refreshBus.js';

const MAX_DELAY_MS = 30000;

const wait = (ms, signal) =>
  new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener('abort', () => (clearTimeout(timer), resolve()), { once: true });
  });

/** Reads "data: queue,lab" lines and passes the topics on. Resolves when the server closes. */
const readTopics = async (response) => {
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return;
    const lines = (buffer + value).split('\n');
    buffer = lines.pop();
    lines
      .filter((line) => line.startsWith('data: '))
      .forEach((line) => publish(...line.slice(6).split(',')));
  }
};

/** Stays connected until aborted or signed out, reconnecting whenever the connection drops. */
const keepConnected = async (signal, onConnected) => {
  let failures = 0;
  while (!signal.aborted) {
    try {
      const response = await openEventStream(signal);
      failures = 0;
      setLive(true);
      onConnected();
      await readTopics(response);
    } catch (error) {
      if (error.status === 401) return; // signed out: the caller connects again after signing in
      failures += 1;
    }
    if (signal.aborted) return;
    setLive(false);
    // Random spread, so that a restarted server is not hit by every browser at once.
    const delay = Math.min(1000 * 2 ** failures, MAX_DELAY_MS) * (0.5 + Math.random() / 2);
    await wait(delay, signal);
  }
};

/**
 * Keeps a live connection while someone is signed in and looking at this tab.
 *
 * Browsers allow only six connections to one site over plain HTTP, shared by all tabs. If every tab
 * held one, the seventh request would wait forever. So a tab lets go as soon as it is hidden or
 * left, and catches up on whatever it missed when it is shown again.
 */
export const useLiveUpdates = (userId) => {
  useEffect(() => {
    if (!userId) return undefined;
    let controller = null;
    let hasConnectedBefore = false;

    const disconnect = () => {
      controller?.abort();
      controller = null;
      setLive(false);
    };
    const connect = () => {
      if (controller || document.hidden) return;
      controller = new AbortController();
      keepConnected(controller.signal, () => {
        if (hasConnectedBefore) publish('*');
        hasConnectedBefore = true;
      });
    };
    const onVisibility = () => (document.hidden ? disconnect() : connect());

    connect();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', disconnect);
    window.addEventListener('pageshow', connect);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', disconnect);
      window.removeEventListener('pageshow', connect);
      disconnect();
    };
  }, [userId]);
};
