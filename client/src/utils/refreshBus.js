// Tells screens that something they show may have changed. Topics are plain names such as
// 'queue' or 'lab'; '*' reaches every screen.
const listeners = new Set();

export const publish = (topic) => listeners.forEach((listener) => listener(topic));

export const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
