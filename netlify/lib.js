// Shared helpers: encrypted stateless session cookie, Hevy OAuth + API.
// No database. Tokens never reach browser JavaScript (http-only cookie),
// and the client secret never leaves these functions.
const crypto = require('node:crypto');

const CLIENT_ID = process.env.HEVY_CLIENT_ID || 'e58fa91a15c1bb35ed8e15380dd4a6c2';
const API = 'https://api.hevyapp.com/v1';
const COOKIE = 'lastseen_session';

function secret() {
  const s = process.env.HEVY_CLIENT_SECRET;
  if (!s) throw new Error('HEVY_CLIENT_SECRET is not set');
  return s;
}
function key() {
  // Dedicated SESSION_SECRET preferred; client secret is an acceptable fallback.
  return crypto.createHash('sha256').update(process.env.SESSION_SECRET || secret()).digest();
}
function encrypt(obj) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', key(), iv);
  const body = Buffer.concat([c.update(JSON.stringify(obj), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString('base64url');
}
function decrypt(value) {
  try {
    const b = Buffer.from(value, 'base64url');
    const d = crypto.createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12));
    d.setAuthTag(b.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8'));
  } catch { return null; }
}
function cookies(event) {
  const out = {};
  for (const part of (event.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0) out[part.slice(0, i).trim()] = part.slice(i + 1).trim();
  }
  return out;
}
function sessionCookie(session, maxAge = 60 * 60 * 24 * 30) {
  return `${COOKIE}=${encrypt(session)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${maxAge}`;
}
function getSession(event) {
  const v = cookies(event)[COOKIE];
  return v ? decrypt(v) : null;
}
function origin(event) {
  if (process.env.URL) return process.env.URL.replace(/\/$/, ''); // Netlify site URL
  const h = event.headers;
  return `${h['x-forwarded-proto'] || 'https'}://${h.host}`;
}
function redirectUri(event) { return `${origin(event)}/oauth/callback`; }

async function tokenRequest(params) {
  const res = await fetch('https://hevy.com/api/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ ...params, client_id: CLIENT_ID, client_secret: secret() })
  });
  if (!res.ok) throw new Error(`Hevy token exchange failed (${res.status})`);
  return res.json();
}

// Refresh tokens are single-use: refresh only when needed, and the caller
// must persist the returned session cookie before using the new token.
async function ensureFresh(session) {
  if (session.expires_at && Date.now() < session.expires_at - 60000) return { session, changed: false };
  const t = await tokenRequest({ grant_type: 'refresh_token', refresh_token: session.refresh_token });
  return {
    changed: true,
    session: { ...session, access_token: t.access_token, refresh_token: t.refresh_token,
               expires_at: Date.now() + (t.expires_in || 3600) * 1000 }
  };
}

async function hevy(session, path, options = {}) {
  const res = await fetch(`${API}${path}`, {
    ...options,
    headers: { Authorization: `Bearer ${session.access_token}`,
               ...(options.body ? { 'Content-Type': 'application/json' } : {}),
               ...(options.headers || {}) }
  });
  const text = await res.text();
  let json = null; try { json = text ? JSON.parse(text) : null; } catch { /* keep null */ }
  if (!res.ok) {
    const e = new Error(`Hevy API ${res.status} on ${path}`);
    e.status = res.status; e.body = json;
    throw e;
  }
  return json;
}

// Page through a Hevy list endpoint defensively: pageSize caps at 10 for
// workouts (100 for templates), page_count may or may not be present.
async function listAll(session, path, keyName, pageSize, maxPages) {
  const first = await hevy(session, `${path}?page=1&pageSize=${pageSize}`);
  const items = [...(first[keyName] || first.items || [])];
  const pages = Math.min(first.page_count || first.pageCount || 1, maxPages);
  const rest = [];
  for (let p = 2; p <= pages; p++) rest.push(p);
  for (let i = 0; i < rest.length; i += 5) {           // gentle parallelism
    const batch = await Promise.all(rest.slice(i, i + 5).map(p =>
      hevy(session, `${path}?page=${p}&pageSize=${pageSize}`).catch(() => ({}))));
    for (const b of batch) items.push(...(b[keyName] || b.items || []));
  }
  return items;
}

function json(statusCode, body, extraHeaders = {}) {
  return { statusCode, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extraHeaders },
           body: JSON.stringify(body) };
}

module.exports = { CLIENT_ID, COOKIE, cookies, encrypt, decrypt, sessionCookie, getSession,
                   origin, redirectUri, tokenRequest, ensureFresh, hevy, listAll, json };
