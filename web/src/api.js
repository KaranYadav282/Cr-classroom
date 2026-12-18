// Tiny API client with automatic access-token refresh.
const BASE = (import.meta.env.VITE_API_URL || 'http://localhost:10000').replace(/\/$/, '');
const KEY = 'cr_session_v1';

export const session = {
  get() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch { return null; } },
  set(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage blocked */ } },
  clear() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } },
};

export class ApiError extends Error {
  constructor(status, code, message, details) { super(message); this.status = status; this.code = code; this.details = details; }
}

async function raw(path, { method = 'GET', body, token } = {}) {
  let res;
  try {
    res = await fetch(BASE + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError(0, 'NETWORK', 'Cannot reach the server. The free server may be waking up (up to ~1 minute) – please try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error?.code, data.error?.message || 'Request failed', data.error?.details);
  return data;
}

let refreshing = null;
async function refresh() {
  const s = session.get();
  if (!s?.refreshToken) throw new ApiError(401, 'UNAUTHENTICATED', 'Please log in.');
  refreshing ||= raw('/auth/refresh', { method: 'POST', body: { refreshToken: s.refreshToken } })
    .then((d) => { session.set({ accessToken: d.accessToken, refreshToken: d.refreshToken }); return d; })
    .finally(() => { refreshing = null; });
  return refreshing;
}

/** Authenticated call; retries once after refreshing an expired access token. */
export async function authed(path, opts = {}) {
  const s = session.get();
  try {
    return await raw(path, { ...opts, token: s?.accessToken });
  } catch (e) {
    if (e.status === 401 && s?.refreshToken) {
      try { const d = await refresh(); return await raw(path, { ...opts, token: d.accessToken }); }
      catch (e2) { session.clear(); throw e2; }
    }
    throw e;
  }
}

export const api = {
  register: (b) => raw('/auth/register', { method: 'POST', body: b }),
  verifyEmail: (b) => raw('/auth/verify-email', { method: 'POST', body: b }),
  resend: (b) => raw('/auth/resend-otp', { method: 'POST', body: b }),
  login: (b) => raw('/auth/login', { method: 'POST', body: b }),
  loginOtpRequest: (b) => raw('/auth/login-otp/request', { method: 'POST', body: b }),
  loginOtpVerify: (b) => raw('/auth/login-otp/verify', { method: 'POST', body: b }),
  forgot: (b) => raw('/auth/forgot-password', { method: 'POST', body: b }),
  reset: (b) => raw('/auth/reset-password', { method: 'POST', body: b }),
  logout: (refreshToken) => raw('/auth/logout', { method: 'POST', body: { refreshToken } }),
  me: () => authed('/me'),
  updateMe: (b) => authed('/me', { method: 'PATCH', body: b }),
  roleRequests: (status = 'PENDING') => authed(`/admin/role-requests?status=${status}`),
  decide: (id, decision) => authed(`/admin/role-requests/${id}/decision`, { method: 'POST', body: { decision } }),
  stats: () => authed('/admin/stats'),
};
