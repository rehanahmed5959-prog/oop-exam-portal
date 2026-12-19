// Cloudflare Workers entry point: D1 database, a remote compiler (Workers cannot run g++), static assets binding.
import { createD1Db } from './db/d1.js';
import { createApp } from './app.js';
import { createAi } from './ai/claude.js';
import { readConfig, createRemoteProvider } from './settings.js';
import { createCompilerService } from './compiler/service.js';
import { brokenProvider } from './compiler/broken.js';

let ready = null;
async function init(env) {
  const config = readConfig(env);
  const db = createD1Db(env.DB);
  await db.migrate();
  // Workers cannot spawn processes and must never execute student code themselves: code runs on a remote
  // sandbox (Wandbox, or your own Judge0) if one is configured; otherwise running code is unavailable
  // (theory still works). COMPILER_PROVIDER picks it; JUDGE0_URL alone also selects Judge0.
  let runner = null;
  const kind = env.COMPILER_PROVIDER || (env.JUDGE0_URL ? 'judge0' : 'none');
  if (kind === 'judge0' || kind === 'wandbox') {
    let primary;
    try { primary = createRemoteProvider(env, kind); } catch (e) { console.log('Compiler:', e.detail || e.message); primary = brokenProvider(kind, e); }
    let fallback = null;
    const fb = env.COMPILER_FALLBACK;
    if (fb && fb !== 'none' && fb !== kind && (fb === 'judge0' || fb === 'wandbox')) {
      try { fallback = createRemoteProvider(env, fb); } catch (e) { console.log('Fallback compiler not used:', e.detail || e.message); }
    }
    runner = createCompilerService({ primary, fallback, log: console.log });
  } else if (kind !== 'none') console.log(`Compiler: provider "${kind}" is not available on Workers`);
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
