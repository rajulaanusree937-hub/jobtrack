const BASE_URL = import.meta.env.VITE_API_URL || '/api';

/** Error thrown for any non-2xx response; carries field-level details when present. */
export class ApiError extends Error {
  constructor(message, status, details = []) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

// Called whenever the server says the session is missing/expired (set by AuthProvider).
let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => {
  onUnauthorized = fn;
};

async function request(path, { method = 'GET', body, signal, skipAuthRedirect = false } = {}) {
  let res;
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      signal,
      credentials: 'include', // send the httpOnly session cookie
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError('Cannot reach the server. Is the API running?', 0);
  }

  if (res.status === 204) return null;

  const payload = await res.json().catch(() => null);
  if (res.status === 401 && !skipAuthRedirect) onUnauthorized();
  if (!res.ok) {
    const { message = `Request failed (${res.status})`, details = [] } = payload?.error || {};
    throw new ApiError(message, res.status, details);
  }
  return payload;
}

const toQuery = (params) => {
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== '') q.set(k, v);
  });
  const s = q.toString();
  return s ? `?${s}` : '';
};

export const authApi = {
  me: () => request('/auth/me', { skipAuthRedirect: true }),
  login: (data) => request('/auth/login', { method: 'POST', body: data, skipAuthRedirect: true }),
  register: (data) => request('/auth/register', { method: 'POST', body: data, skipAuthRedirect: true }),
  logout: () => request('/auth/logout', { method: 'POST' }),
  updateMe: (data) => request('/auth/me', { method: 'PATCH', body: data }),
};

export const notificationsApi = {
  status: () => request('/notifications/status'),
  sendTest: () => request('/notifications/test', { method: 'POST' }),
  checkNow: () => request('/notifications/check', { method: 'POST' }),
};

export const applicationsApi = {
  list: (params, signal) => request(`/applications${toQuery(params)}`, { signal }),
  stats: (signal) => request('/applications/stats', { signal }),
  upcoming: (params, signal) => request(`/applications/upcoming${toQuery(params)}`, { signal }),
  create: (data) => request('/applications', { method: 'POST', body: data }),
  update: (id, data) => request(`/applications/${id}`, { method: 'PATCH', body: data }),
  remove: (id) => request(`/applications/${id}`, { method: 'DELETE' }),
};
