// Node entry point: SQLite database, local sandboxed g++ runner (or Judge0), serves the built web app.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { createNodeDb } from './db/node-sqlite.js';
import { createApp } from './app.js';
import { createAi } from './ai/claude.js';
import { readConfig, createRunner } from './config.js';
import { restrictForJobs } from './runner/local.js';

const here = path.dirname(fileURLToPath(import.meta.url));
for (const f of [path.join(here, '../.env'), path.join(here, '../../.env')]) {
  try { if (fs.existsSync(f)) process.loadEnvFile(f); } catch { /* ignore malformed .env */ }
}
const env = process.env;
const log = (...a) => console.log(new Date().toISOString(), ...a);

export async function start({ port = Number(env.PORT || 8787), dbPath = env.DATABASE_PATH || path.join(here, '../data/portal.db'), webDist = env.WEB_DIST || path.join(here, '../../web/dist'), runner: runnerOverride } = {}) {
  const config = readConfig(env);
  const db = createNodeDb(dbPath);
  await db.migrate();
  const runner = runnerOverride !== undefined ? runnerOverride : createRunner(env, config.runner, { fallback: config.fallback, log });
  if (runner?.isolation && !(runner.isolation.dropPrivileges && runner.isolation.network)) {
    log('WARNING: the local C++ runner is NOT fully isolated (' +
      [!runner.isolation.dropPrivileges && 'programs run as the server user (start the server as root so it can switch to per-job uids)',
       !runner.isolation.network && 'programs can reach the network (unshare is not permitted: in Docker add --cap-add SYS_ADMIN)'].filter(Boolean).join('; ') +
      '). Fine for a personal machine; for a shared deployment fix this or use RUNNER=judge0. See docs/deployment.md.');
  }
  if (runner?.isolation?.dropPrivileges && env.RUNNER_RESTRICT_FS !== 'false') {
    // Student programs must not read the application (reference solutions) or the database.
    restrictForJobs([path.resolve(here, '../..'), path.dirname(path.resolve(dbPath))], log);
  }
  const ai = createAi(env, { runner, log });
  const { app, bank } = createApp({ db, runner, ai, config, log });

  const seeded = await bank.seedIfNeeded();
  log('Question bank:', JSON.stringify(seeded));
  // Questions whose content changed since the build manifest are validated with the real compiler in the background.
  bank.validatePending().then((r) => { if (r.validated || r.rejected) log('Background validation:', JSON.stringify(r)); }).catch((e) => log('Background validation failed:', e.message));

  if (fs.existsSync(path.join(webDist, 'index.html'))) {
    const rel = path.relative(process.cwd(), webDist) || '.';
    app.use('/assets/*', async (c, next) => { await next(); c.header('Cache-Control', 'public, max-age=31536000, immutable'); });
    app.use('/*', serveStatic({ root: rel }));
    // SPA fallback for page routes only. Missing files (e.g. an old /assets/*.js after a redeploy) get a real 404,
    // and index.html is read per request so a rebuild is picked up without a restart.
    app.get('*', (c) => {
      if (c.req.path.startsWith('/api/')) return c.json({ error: 'Not found' }, 404);
      if (c.req.path.startsWith('/assets/') || /\.[a-z0-9]{2,5}$/i.test(c.req.path)) return c.text('Not found', 404);
      c.header('Cache-Control', 'no-cache');
      return c.html(fs.readFileSync(path.join(webDist, 'index.html'), 'utf8'));
    });
  } else {
    log(`Web build not found at ${webDist} – API only. Run "npm run build" in the project root.`);
  }

  const server = serve({ fetch: app.fetch, port, hostname: env.HOST || '0.0.0.0' });
  log(`OOP Exam Prep listening on http://localhost:${port} (db: ${dbPath}, runner: ${runner?.name || 'none'}, ai: ${ai.enabled ? ai.model : 'off'})`);
  return { server, app, db, bank, close: () => new Promise((r) => { server.close(() => { db.close(); r(); }); }) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  start().catch((e) => { console.error(e); process.exit(1); });
}
