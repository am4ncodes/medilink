// Thin API client: talks to the Express backend via the Vite proxy (/api → :3001).
// Graceful degradation everywhere — if the backend is down, callers fall back to demo mode.
const BASE = '/api';
const TOKEN_KEY = 'medilink-tokens';
let apiOnline = null;

const timeoutFetch = (path, opts = {}, ms = 6000) => {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  return fetch(BASE + path, { ...opts, signal: ctrl.signal }).finally(() => clearTimeout(timer));
};

// One cheap probe at boot; results cached for the session.
export async function pingApi() {
  try {
    const res = await timeoutFetch('/health', {}, 2500);
    apiOnline = res.ok;
  } catch { apiOnline = false; }
  return apiOnline;
}
export const isApiOnline = () => apiOnline;

export const getTokens = () => {
  try { return JSON.parse(localStorage.getItem(TOKEN_KEY)); } catch { return null; }
};
export const setTokens = (t) => localStorage.setItem(TOKEN_KEY, JSON.stringify(t));
export const clearTokens = () => localStorage.removeItem(TOKEN_KEY);

async function raw(path, method, body, accessToken) {
  return timeoutFetch(path, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
}

// Authenticated fetch with automatic refresh-token rotation on 401.
export async function apiFetch(path, { method = 'GET', body } = {}) {
  const t = getTokens();
  let res = await raw(path, method, body, t?.accessToken);
  if (res.status === 401 && t?.refreshToken) {
    const r2 = await raw('/auth/token/refresh', 'POST', { refreshToken: t.refreshToken });
    if (r2.ok) {
      const fresh = await r2.json();
      setTokens(fresh);
      res = await raw(path, method, body, fresh.accessToken);
    }
  }
  return res;
}

// JSON helpers returning parsed data or null (callers decide fallback behavior).
export async function apiPost(path, body) {
  if (apiOnline === false) return null;
  try {
    const res = await apiFetch(path, { method: 'POST', body });
    if (res.ok) return await res.json();
    const errBody = await res.json().catch(() => ({}));
    return { error: errBody.error || `Request failed (${res.status})`, status: res.status };
  } catch { return null; }
}

export async function apiGet(path) {
  if (apiOnline === false) return null;
  try {
    const res = await apiFetch(path);
    if (res.ok) return await res.json();
    if (res.status === 401 || res.status === 403) {
      const errBody = await res.json().catch(() => ({}));
      return { error: errBody.error || 'Forbidden', status: res.status };
    }
    return null;
  } catch { return null; }
}

export async function apiPatch(path, body) {
  if (apiOnline === false) return null;
  try {
    const res = await apiFetch(path, { method: 'PATCH', body });
    if (res.ok) return await res.json();
    const errBody = await res.json().catch(() => ({}));
    return { error: errBody.error || 'Request failed', status: res.status };
  } catch { return null; }
}

export async function apiDelete(path) {
  if (apiOnline === false) return null;
  try {
    const res = await apiFetch(path, { method: 'DELETE' });
    if (res.ok) return await res.json();
    const errBody = await res.json().catch(() => ({}));
    return { error: errBody.error || 'Request failed', status: res.status };
  } catch { return null; }
}
