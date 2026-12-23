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

/** Keeps one live connection open while someone is signed in, and reconnects if it drops. */
export const useLiveUpdates = (userId) => {
  useEffect(() => {
    if (!userId) return undefined;
    const controller = new AbortController();
    const { signal } = controller;

    const run = async () => {
      let failures = 0;
      let hasConnectedBefore = false;
      while (!signal.aborted) {
        try {
          const response = await openEventStream(signal);
          failures = 0;
          setLive(true);
          if (hasConnectedBefore) publish('*'); // catch up on anything missed while disconnected
          hasConnectedBefore = true;
          await readTopics(response);
        } catch {
          failures += 1;
        }
        setLive(false);
        // Random spread, so that a restarted server is not hit by every browser at once.
        const delay = Math.min(1000 * 2 ** failures, MAX_DELAY_MS) * (0.5 + Math.random() / 2);
        await wait(delay, signal);
      }
    };
    run();
    return () => {
      controller.abort();
      setLive(false);
    };
  }, [userId]);
};
