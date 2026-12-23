// Tells screens that something they show may have changed. Topics are plain names such as
// 'queue' or 'lab'; '*' reaches every screen.
const listeners = new Set();
let isLive = false;

export const publish = (...topics) => listeners.forEach((listener) => listener(topics));

export const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** Whether the live connection is up. Screens refresh on a timer more often when it is not. */
export const getLive = () => isLive;
export const setLive = (value) => {
  isLive = value;
};
