const AUTH_BASE = '/api/auth';
const DOODLES_BASE = '/api/doodles';
const TOKEN_KEY = 'doodle_gallery_token';

export function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

function authHeaders() {
  const token = getToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}

async function handle(res) {
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.error) message = body.error;
    } catch (_) {
      /* no JSON body */
    }
    throw new Error(message);
  }
  if (res.status === 204) return null;
  return res.json();
}

/* ---------------- Auth ---------------- */

export async function register(username, password) {
  const res = await fetch(`${AUTH_BASE}/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  return handle(res);
}

export async function login(username, password) {
  const res = await fetch(`${AUTH_BASE}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password })
  });
  return handle(res);
}

export async function fetchMe() {
  const res = await fetch(`${AUTH_BASE}/me`, { headers: authHeaders() });
  return handle(res);
}

/* ---------------- Doodles ---------------- */

export async function fetchDoodles(query = '') {
  const qs = query ? `?q=${encodeURIComponent(query)}` : '';
  const res = await fetch(`${DOODLES_BASE}${qs}`, { headers: authHeaders() });
  return handle(res);
}

export async function fetchPublicDoodles(query = '') {
  const qs = query ? `?q=${encodeURIComponent(query)}` : '';
  const res = await fetch(`${DOODLES_BASE}/public${qs}`, { headers: authHeaders() });
  return handle(res);
}

export async function saveDoodle(title, dataUrl, isPublic = false) {
  const res = await fetch(DOODLES_BASE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ title, dataUrl, isPublic })
  });
  return handle(res);
}

export async function updateDoodle(id, changes) {
  const res = await fetch(`${DOODLES_BASE}/${id}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify(changes)
  });
  return handle(res);
}

export async function deleteDoodle(id) {
  const res = await fetch(`${DOODLES_BASE}/${id}`, {
    method: 'DELETE',
    headers: authHeaders()
  });
  return handle(res);
}
