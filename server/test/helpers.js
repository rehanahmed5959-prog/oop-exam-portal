// Shared test fixtures: in-memory database, real local compiler runner, HTTP client for the Hono app.
import { createNodeDb } from '../src/db/node-sqlite.js';
import { createLocalRunner } from '../src/runner/local.js';
import { createApp } from '../src/app.js';

let sharedRunner;
export function runner() {
  sharedRunner ||= createLocalRunner({ timeLimitMs: 2000, memoryLimitMb: 256 });
  return sharedRunner;
}

export async function makeApp({ ai = { enabled: false, reason: 'test' }, instructors = ['teacher'], withRunner = true, runner: customRunner = null } = {}) {
  const db = createNodeDb(':memory:');
  await db.migrate();
  const ctx = createApp({ db, runner: customRunner || (withRunner ? runner() : null), ai, config: { instructors, trustProxy: true }, log: () => {} });
  await ctx.bank.seedIfNeeded();
  return { ...ctx, db };
}

/** Minimal cookie-keeping client around app.request(). */
export function client(app) {
  let cookie = '';
  const ip = `198.51.100.${Math.floor(Math.random() * 250) + 1}-${Math.random().toString(36).slice(2, 8)}`;
  const call = async (method, path, body, headers = {}) => {
    const res = await app.request(`http://localhost${path}`, {
      method,
      headers: { host: 'localhost', 'x-forwarded-for': ip, ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...(cookie ? { cookie } : {}), ...headers },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const sc = res.headers.get('set-cookie');
    if (sc) cookie = sc.split(';')[0];
    let json = null;
    try { json = await res.json(); } catch { /* not JSON */ }
    return { status: res.status, json, headers: res.headers };
  };
  return {
    get: (p, h) => call('GET', p, undefined, h), post: (p, b = {}, h) => call('POST', p, b, h), put: (p, b = {}, h) => call('PUT', p, b, h),
    raw: call, get cookie() { return cookie; },
  };
}

export async function registered(app, username = `u${Math.random().toString(36).slice(2, 10)}`) {
  const c = client(app);
  const r = await c.post('/api/auth/register', { username, password: 'password123' });
  if (r.status !== 201) throw new Error(`register failed: ${JSON.stringify(r.json)}`);
  return c;
}
