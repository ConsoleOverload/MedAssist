// Never pass request bodies, query strings, names or raw error messages here: they can hold PHI.
const REDACTED_KEYS = ['password', 'token', 'secret', 'authorization', 'cookie'];

const sanitize = (value) => {
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(sanitize);
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      REDACTED_KEYS.some((word) => key.toLowerCase().includes(word)) ? '[REDACTED]' : sanitize(item),
    ])
  );
};

const write = (method, level) => (message, meta) => {
  if (process.env.NODE_ENV === 'test') return;
  const line = `[${level}] ${new Date().toISOString()} - ${message}`;
  if (meta) console[method](line, sanitize(meta));
  else console[method](line);
};

export const logger = {
  info: write('log', 'INFO'),
  warn: write('warn', 'WARN'),
  error: write('error', 'ERROR'),
};
