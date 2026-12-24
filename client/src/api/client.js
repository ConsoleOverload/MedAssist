const TOKEN_KEY = 'medassist_token';

/** Accepts a full API URL or just the server's origin, with or without trailing slashes. */
const resolveBaseUrl = () => {
  const configured = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (!configured) return '/api/v1';
  return /\/api(\/v1)?$/.test(configured) ? configured : `${configured}/api/v1`;
};

const BASE_URL = resolveBaseUrl();

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (token) => localStorage.setItem(TOKEN_KEY, token),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

let onSessionExpired = () => {};
/** Registers what happens when the session cannot be renewed (AuthProvider signs the user out). */
export const setSessionExpiredHandler = (handler) => {
  onSessionExpired = handler;
};

export class ApiError extends Error {
  constructor(message, status, details = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    /** Validation messages keyed by field name, ready to show next to form inputs. */
    this.fields = Object.fromEntries(details.map(({ field, message: text }) => [field, text]));
  }
}

const FALLBACK_MESSAGES = {
  403: 'You do not have permission to do this.',
  404: 'We could not find that record.',
  429: 'Too many requests. Please wait a moment and try again.',
};

const TIMEOUT_MS = 90000; // generous, because a free hosting plan can need a minute to wake up

/** Resolves once the server starts to answer. Aborting `signal` cancels the request at any point. */
const send = async (path, { method = 'GET', body, signal } = {}) => {
  const token = tokenStore.get();
  const controller = new AbortController();
  const cancel = () => controller.abort();
  if (signal?.aborted) cancel();
  signal?.addEventListener('abort', cancel, { once: true });
  let isTooSlow = false;
  const timer = setTimeout(() => {
    isTooSlow = true;
    cancel();
  }, TIMEOUT_MS);

  try {
    return await fetch(`${BASE_URL}${path}`, {
      method,
      credentials: 'include',
      signal: controller.signal,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    const problem = isTooSlow ? 'The server is taking too long to answer.' : 'Cannot reach the server.';
    throw new ApiError(`${problem} Check your connection and try again.`, 0);
  } finally {
    clearTimeout(timer);
  }
};

// Several requests can fail at once when a token expires; they all share one renewal.
let renewal = null;
const renewSession = () => {
  renewal ??= send('/auth/refresh', { method: 'POST' })
    .then(async (response) => {
      if (!response.ok) return false;
      const { data } = await response.json();
      tokenStore.set(data.accessToken);
      return true;
    })
    .catch(() => false)
    .finally(() => {
      renewal = null;
    });
  return renewal;
};

/** Sends as the signed-in user. Renews the session once if needed, and says so if that fails. */
const sendSignedIn = async (path, options) => {
  const usedToken = tokenStore.get();
  let response = await send(path, options);

  if (response.status === 401 && usedToken && !path.startsWith('/auth/log')) {
    // Another tab, or a changed password, may have replaced the token in the meantime.
    const isReplaced = tokenStore.get() && tokenStore.get() !== usedToken;
    if (isReplaced || (await renewSession())) response = await send(path, options);
    if (response.status === 401) {
      tokenStore.clear();
      onSessionExpired();
    }
  }
  return response;
};

const request = async (path, options) => {
  const response = await sendSignedIn(path, options);
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message =
      result.message || FALLBACK_MESSAGES[response.status] || 'Something went wrong. Please try again.';
    throw new ApiError(message, response.status, result.details);
  }
  return result;
};

/** Opens the live update connection, renewing the session first if it has expired. */
export const openEventStream = async (signal) => {
  const response = await sendSignedIn('/events', { signal });
  if (!response.ok) throw new ApiError('Live updates are not available.', response.status);
  return response;
};

const toQuery = (params = {}) => {
  const entries = Object.entries(params).filter(([, value]) => value !== undefined && value !== '');
  return entries.length > 0 ? `?${new URLSearchParams(entries)}` : '';
};

export const api = {
  // Reads accept { signal }, which useApi supplies to cancel answers nobody is waiting for.
  get: async (path, params, options) => (await request(path + toQuery(params), options)).data,
  /** For paginated endpoints. Resolves to { items, meta: { page, pages, total } }. */
  list: async (path, params, options) => {
    const { data, meta } = await request(path + toQuery(params), options);
    return { items: data ?? [], meta };
  },
  post: async (path, body = {}, options) => (await request(path, { ...options, method: 'POST', body })).data,
  put: async (path, body = {}) => (await request(path, { method: 'PUT', body })).data,
  patch: async (path, body = {}) => (await request(path, { method: 'PATCH', body })).data,
  delete: async (path) => (await request(path, { method: 'DELETE' })).data,
};
