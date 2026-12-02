// Shared helpers for the admin API. Files starting with "_" are not exposed as routes by Vercel.
import crypto from 'node:crypto';

const SESSION_HOURS = 8;

export function env(name) {
  const v = process.env[name];
  if (!v) throw Object.assign(new Error(`Missing environment variable ${name}`), { status: 500 });
  return v;
}

function secret() {
  // SESSION_SECRET is recommended; falls back to a key derived from the admin password.
  return process.env.SESSION_SECRET || crypto.createHash('sha256').update('kv:' + env('ADMIN_PASSWORD')).digest('hex');
}

export function passwordMatches(input) {
  const a = crypto.createHash('sha256').update(String(input || '')).digest();
  const b = crypto.createHash('sha256').update(env('ADMIN_PASSWORD')).digest();
  return crypto.timingSafeEqual(a, b);
}

export function issueToken() {
  const exp = Date.now() + SESSION_HOURS * 3600 * 1000;
  const payload = Buffer.from(JSON.stringify({ exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', secret()).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function requireAuth(req) {
  const h = req.headers['authorization'] || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  const [payload, sig] = token.split('.');
  if (!payload || !sig) throw Object.assign(new Error('Not signed in'), { status: 401 });
  const expected = crypto.createHmac('sha256', secret()).update(payload).digest('base64url');
  const ok = sig.length === expected.length && crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
  if (!ok) throw Object.assign(new Error('Invalid session'), { status: 401 });
  const { exp } = JSON.parse(Buffer.from(payload, 'base64url').toString());
  if (!exp || Date.now() > exp) throw Object.assign(new Error('Session expired, please sign in again'), { status: 401 });
}

export async function gh(path, init = {}) {
  const repo = env('GITHUB_REPO');
  const res = await fetch(`https://api.github.com/repos/${repo}${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${env('GITHUB_TOKEN')}`,
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'kyle-portfolio-admin',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers || {})
    }
  });
  if (!res.ok) {
    const text = await res.text();
    throw Object.assign(new Error(`GitHub ${res.status}: ${text.slice(0, 300)}`), { status: 502 });
  }
  return res.json();
}

export function branch() {
  return process.env.GITHUB_BRANCH || 'main';
}

export function send(res, status, body) {
  res.status(status).setHeader('Cache-Control', 'no-store').json(body);
}

export function fail(res, err) {
  send(res, err.status || 500, { error: err.message || 'Server error' });
}
