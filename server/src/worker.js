// Cloudflare Workers entry point: D1 database, Judge0 runner (Workers cannot run g++), static assets binding.
import { createD1Db } from './db/d1.js';
import { createApp } from './app.js';
import { createAi } from './ai/claude.js';
import { readConfig, createJudge0FromEnv } from './settings.js';

let ready = null;
async function init(env) {
  const config = readConfig(env);
  const db = createD1Db(env.DB);
  await db.migrate();
  // Workers cannot spawn processes: code runs on Judge0 if configured, otherwise running code is unavailable.
  const runner = env.JUDGE0_URL ? createJudge0FromEnv(env) : null;
  const ai = createAi(env, { runner, log: console.log });
  const { app, bank } = createApp({ db, runner, ai, config, log: console.log });
  await bank.seedIfNeeded();
  // SPA fallback: non-API paths go to the static assets binding (the app shell at / for client routes).
  app.get('*', async (c) => {
    if (c.req.path.startsWith('/api/')) return c.json({ error: 'Not found' }, 404);
    // Responses from the assets binding have immutable headers; copy them so secureHeaders can add CSP etc.
    const mutable = (r) => new Response(r.body, r);
    const res = await env.ASSETS.fetch(c.req.raw);
    if (res.status !== 404) return mutable(res);
    const p = new URL(c.req.url).pathname;
    if (p.startsWith('/assets/') || /\.[a-z0-9]{2,5}$/i.test(p)) return mutable(res);
    return mutable(await env.ASSETS.fetch(new Request(new URL('/', c.req.url), c.req.raw)));
  });
  return app;
}

export default {
  async fetch(request, env, ctx) {
    ready ||= init(env).catch((e) => { ready = null; throw e; });
    const app = await ready;
    return app.fetch(request, env, ctx);
  },
};
