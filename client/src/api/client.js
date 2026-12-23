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

const send = async (path, { method = 'GET', body, signal } = {}) => {
  const token = tokenStore.get();
  try {
    return await fetch(`${BASE_URL}${path}`, {
      method,
      credentials: 'include',
      signal,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError('Cannot reach the server. Check your connection and try again.', 0);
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

const request = async (path, options) => {
  const usedToken = tokenStore.get();
  let response = await send(path, options);

  if (response.status === 401 && usedToken && !path.startsWith('/auth/log')) {
    if (await renewSession()) response = await send(path, options);
    if (response.status === 401) {
      tokenStore.clear();
      onSessionExpired();
    }
  }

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
  let response = await send('/events', { signal });
  if (response.status === 401 && (await renewSession())) response = await send('/events', { signal });
  if (!response.ok) throw new ApiError('Live updates are not available.', response.status);
  return response;
};

const toQuery = (params = {}) => {
  const entries = Object.entries(params).filter(([, value]) => value !== undefined && value !== '');
  return entries.length > 0 ? `?${new URLSearchParams(entries)}` : '';
};

export const api = {
  get: async (path, params) => (await request(path + toQuery(params))).data,
  /** For paginated endpoints. Resolves to { items, meta: { page, pages, total } }. */
  list: async (path, params) => {
    const { data, meta } = await request(path + toQuery(params));
    return { items: data ?? [], meta };
  },
  post: async (path, body = {}) => (await request(path, { method: 'POST', body })).data,
  put: async (path, body = {}) => (await request(path, { method: 'PUT', body })).data,
  patch: async (path, body = {}) => (await request(path, { method: 'PATCH', body })).data,
  delete: async (path) => (await request(path, { method: 'DELETE' })).data,
};
