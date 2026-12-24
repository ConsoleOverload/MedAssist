import { ROLES } from '../constants/domain.js';

// Tells open browsers that something changed, so they do not have to keep asking. Messages carry
// only a topic name such as "queue": each browser then fetches what its user is allowed to see.
//
// Connections live in this process. With several servers, a browser connected to another one would
// miss the message and catch up on its slower fallback refresh.

const TOPIC_ROLES = Object.freeze({
  queue: [ROLES.RECEPTIONIST, ROLES.DOCTOR, ROLES.ADMIN, ROLES.PATIENT],
  lab: [ROLES.LAB_TECHNICIAN, ROLES.DOCTOR],
  billing: [ROLES.RECEPTIONIST],
});

const HEARTBEAT_MS = 25000; // keeps proxies from closing a quiet connection
const MAX_AGE_MS = 15 * 60 * 1000; // reconnecting re-checks that the account is still allowed
const BATCH_MS = 100;
const MAX_PER_USER = 8;

const connections = new Set();

const flush = (connection) => {
  connection.timer = null;
  connection.response.write(`data: ${[...connection.pending].join(',')}\n\n`);
  connection.pending.clear();
};

const queueTopic = (connection, topic) => {
  connection.pending.add(topic);
  connection.timer ??= setTimeout(flush, BATCH_MS, connection);
};

/** Announces a change to every role that shows this topic. */
export const publishLive = (topic) => {
  for (const connection of connections) {
    if (TOPIC_ROLES[topic].includes(connection.role)) queueTopic(connection, topic);
  }
};

/** Announces a change to one person, on all their open screens. */
export const publishToUser = (userId, topic) => {
  const id = String(userId);
  for (const connection of connections) {
    if (connection.userId === id) queueTopic(connection, topic);
  }
};

const close = (connection) => {
  connections.delete(connection);
  clearTimeout(connection.timer);
  clearTimeout(connection.expiry);
  clearInterval(connection.heartbeat);
  connection.response.end();
};

export const closeUserConnections = (userId) => {
  const id = String(userId);
  [...connections].filter((connection) => connection.userId === id).forEach(close);
};

export const closeAllConnections = () => [...connections].forEach(close);

export const openConnection = (request, response) => {
  const { userId, role } = request.user;
  const mine = [...connections].filter((connection) => connection.userId === userId);
  if (mine.length >= MAX_PER_USER) close(mine[0]);

  response.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-store, no-transform',
    'X-Accel-Buffering': 'no',
  });
  response.write(': connected\n\n');

  const connection = { userId, role, response, pending: new Set(), timer: null };
  connection.heartbeat = setInterval(() => response.write(': ping\n\n'), HEARTBEAT_MS);
  connection.expiry = setTimeout(close, MAX_AGE_MS, connection);
  connections.add(connection);
  request.on('close', () => close(connection));
};
