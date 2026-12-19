// HTTP API (Hono): runs on Node (src/node.js) and Cloudflare Workers (src/worker.js).
import { Hono } from 'hono';
import { getCookie, setCookie, deleteCookie } from 'hono/cookie';
import { secureHeaders } from 'hono/secure-headers';
import { bodyLimit } from 'hono/body-limit';
import { createAuth, createRateLimiter, validateCredentials } from './auth.js';
import { createBankService, publicView, solutionView } from './services/bank.js';
import { createPracticeService } from './services/practice.js';
import { createExamService, PRESETS } from './services/exams.js';
import { createStatsService } from './services/stats.js';
import { TOPICS, CATEGORIES, DIFFICULTIES, KINDS, FURPS_CATEGORIES } from './syllabus.js';

const COOKIE = 'oop_session';

/**
 * @param {object} deps { db, runner, ai, config: { secureCookies, instructors, appName } , log }
 */
export function createApp({ db, runner, ai, config = {}, log = console.log }) {
  const auth = createAuth(db, { instructors: config.instructors || [] });
  const bank = createBankService(db, { runner, log });
  const practice = createPracticeService(db, { bank, runner, ai });
  const exams = createExamService(db, { bank, runner, ai, log });
  const stats = createStatsService(db);
  const limit = createRateLimiter();
  const app = new Hono();

  app.use('*', secureHeaders({
    contentSecurityPolicy: {
      defaultSrc: ["'self'"], scriptSrc: ["'self'"], styleSrc: ["'self'", "'unsafe-inline'"], imgSrc: ["'self'", 'data:'],
      fontSrc: ["'self'", 'data:'], connectSrc: ["'self'"], frameAncestors: ["'none'"], objectSrc: ["'none'"], baseUri: ["'self'"], formAction: ["'self'"],
    },
    referrerPolicy: 'same-origin',
  }));

  app.onError((e, c) => {
    const status = e.status && e.status >= 400 && e.status < 600 ? e.status : 500;
    if (status >= 500) log(`[error] ${c.req.method} ${c.req.path}: ${e.stack || e.message}`);
    const body = { error: status >= 500 && !e.expose ? (e.status ? e.message : 'Internal server error') : e.message };
    if (e.examId) body.examId = e.examId;
    if (e.examStatus) body.examStatus = e.examStatus;
    return c.json(body, status);
  });
  app.notFound((c) => c.json({ error: 'Not found' }, 404));

  const api = new Hono();
  api.use('*', bodyLimit({ maxSize: 512 * 1024, onError: (c) => c.json({ error: 'Request body too large' }, 413) }));

  // CSRF defence: the session cookie is SameSite=Lax, and state-changing requests must be same-origin JSON.
  api.use('*', async (c, next) => {
    if (!['GET', 'HEAD', 'OPTIONS'].includes(c.req.method)) {
      const origin = c.req.header('origin');
      const host = c.req.header('x-forwarded-host') || c.req.header('host');
      if (origin && host && new URL(origin).host !== host) return c.json({ error: 'Cross-origin request rejected' }, 403);
      const ct = c.req.header('content-type') || '';
      if (c.req.method !== 'DELETE' && !ct.includes('application/json')) return c.json({ error: 'Content-Type must be application/json' }, 415);
    }
    c.header('Cache-Control', 'no-store');
    await next();
  });

  // Client IP for rate limiting. Forwarding headers are client-controlled unless a trusted proxy sets them,
  // so they are only used when TRUST_PROXY=true (cf-connecting-ip is set by Cloudflare itself).
  const ip = (c) => c.req.header('cf-connecting-ip')
    || (config.trustProxy ? c.req.header('x-forwarded-for')?.split(',')[0].trim() : null)
    || c.env?.incoming?.socket?.remoteAddress || 'local';
  const rate = (c, key, max, windowMs) => {
    const retry = limit(key, max, windowMs);
    if (retry) { c.header('Retry-After', String(retry)); throw Object.assign(new Error(`Too many requests. Try again in ${retry} s.`), { status: 429 }); }
  };
  const body = async (c) => { try { return await c.req.json(); } catch { throw Object.assign(new Error('Invalid JSON body'), { status: 400 }); } };
  const setSession = (c, s) => setCookie(c, COOKIE, s.token, { httpOnly: true, secure: !!config.secureCookies, sameSite: 'Lax', path: '/', expires: new Date(s.expires) });

  // ---------------- public ----------------
  api.get('/health', async (c) => {
    const counts = await bank.counts();
    return c.json({ ok: true, db: db.kind, runner: runner?.name || null, ai: !!ai?.enabled, questions: counts.filter((r) => r.status === 'validated').reduce((s, r) => s + r.n, 0) });
  });
  api.get('/meta', (c) => c.json({
    appName: config.appName || 'OOP Exam Prep',
    topics: TOPICS.map((t) => ({ id: t.id, name: t.name, area: t.area, summary: t.summary })),
    categories: CATEGORIES, difficulties: DIFFICULTIES, kinds: KINDS, furpsCategories: FURPS_CATEGORIES,
    examPresets: Object.fromEntries(Object.entries(PRESETS).map(([k, v]) => [k, v])),
    features: {
      ai: !!ai?.enabled, aiModel: ai?.enabled ? ai.model : null, aiReason: ai?.enabled ? null : ai?.reason,
      runner: runner?.name || null, memoryCheck: !!runner?.supportsSanitizers,
      runnerLimits: runner?.limits || null, isolation: runner?.isolation || null,
    },
  }));

  api.post('/auth/register', async (c) => {
    rate(c, `reg:${ip(c)}`, 10, 3600e3);
    const b = await body(c);
    const errors = validateCredentials(b, { registering: true });
    if (errors.length) return c.json({ error: errors.join('. ') }, 400);
    const s = await auth.register(b);
    setSession(c, s);
    return c.json({ user: await auth.userForToken(s.token) }, 201);
  });
  api.post('/auth/login', async (c) => {
    rate(c, `login:${ip(c)}`, 20, 15 * 60e3);
    const b = await body(c);
    if (typeof b.username !== 'string' || typeof b.password !== 'string') return c.json({ error: 'Username and password are required' }, 400);
    const s = await auth.login(b);
    setSession(c, s);
    return c.json({ user: await auth.userForToken(s.token) });
  });
  // Session check: answers 200 with user null when signed out, so the client can tell "signed out" from an error.
  api.get('/auth/me', async (c) => c.json({ user: await auth.userForToken(getCookie(c, COOKIE)) }));
  api.post('/auth/logout', async (c) => {
    await auth.logout(getCookie(c, COOKIE));
    deleteCookie(c, COOKIE, { path: '/' });
    return c.json({ ok: true });
  });

  // ---------------- authenticated ----------------
  const authed = new Hono();
  authed.use('*', async (c, next) => {
    const user = await auth.userForToken(getCookie(c, COOKIE));
    if (!user) return c.json({ error: 'Please sign in' }, 401);
    c.set('user', user);
    await next();
  });
  const uid = (c) => c.get('user').id;
  const instructorOnly = async (c, next) => (c.get('user').role === 'instructor' ? next() : c.json({ error: 'Instructor access required' }, 403));
  const notLocked = async (c, id) => {
    if ((await exams.lockedQuestionIds(uid(c))).has(id)) throw Object.assign(new Error('This question is part of your running exam. Answer it in the exam.'), { status: 403 });
  };


  // IDE: compile and run arbitrary code against one or more stdin inputs
  authed.post('/run', async (c) => {
    rate(c, `run:${uid(c)}`, 30, 60e3);
    if (!runner) return c.json({ error: 'No compiler service is configured' }, 503);
    const b = await body(c);
    if (typeof b.code !== 'string' || !b.code.trim()) return c.json({ error: 'code is required' }, 400);
    if (b.code.length > 64 * 1024) return c.json({ error: 'Code is larger than 64 KB' }, 413);
    const inputs = Array.isArray(b.inputs) ? b.inputs : [typeof b.stdin === 'string' ? b.stdin : ''];
    if (inputs.length < 1 || inputs.length > 10 || !inputs.every((s) => typeof s === 'string' && s.length <= 64 * 1024)) return c.json({ error: 'Provide 1–10 inputs of at most 64 KB each' }, 400);
    const sanitize = !!b.memoryCheck && !!runner.supportsSanitizers;
    const r = await runner.runMany({ code: b.code, inputs, sanitize });
    return c.json({ ...r, memoryCheck: sanitize });
  });
  authed.get('/code/:slot', async (c) => c.json(await practice.savedCode(uid(c), c.req.param('slot'))));
  authed.put('/code/:slot', async (c) => c.json(await practice.saveCode(uid(c), c.req.param('slot'), (await body(c)).code)));

  // Practice
  authed.get('/questions', async (c) => {
    const q = c.req.query();
    const list = await bank.list({ topic: q.topic, kind: q.kind, difficulty: q.difficulty, category: q.category });
    const mine = await db.all('SELECT question_id, COUNT(*) AS n, MAX(score / max_score) AS best FROM attempts WHERE user_id = ? GROUP BY question_id', [uid(c)]);
    const byQ = Object.fromEntries(mine.map((m) => [m.question_id, m]));
    return c.json({ questions: list.map((x) => ({ id: x.id, title: x.title, kind: x.kind, category: x.category, difficulty: x.difficulty, topics: x.topics, marks: x.marks, origin: x.origin, attempts: byQ[x.id]?.n || 0, best: byQ[x.id] ? Math.round(byQ[x.id].best * 100) : null })) });
  });
  authed.get('/questions/:id', async (c) => { await notLocked(c, c.req.param('id')); return c.json(await practice.question(uid(c), c.req.param('id'))); });
  authed.post('/practice/next', async (c) => {
    const b = await body(c);
    const locked = await exams.lockedQuestionIds(uid(c));
    if (locked.size) return c.json({ error: 'Finish your running exam before practising.' }, 409);
    const r = await practice.next(uid(c), b);
    return r ? c.json(r) : c.json({ error: 'No validated questions match these filters yet. Try another difficulty or type.' }, 404);
  });
  authed.post('/questions/:id/submit', async (c) => {
    rate(c, `submit:${uid(c)}`, 40, 60e3);
    await notLocked(c, c.req.param('id'));
    const b = await body(c);
    if (b.aiFeedback) rate(c, `aifb:${uid(c)}`, 10, 3600e3);
    return c.json(await practice.submit(uid(c), c.req.param('id'), b));
  });
  authed.post('/questions/:id/reveal', async (c) => {
    await notLocked(c, c.req.param('id'));
    return c.json(await practice.reveal(uid(c), c.req.param('id')));
  });
  authed.get('/attempts', async (c) => c.json({ attempts: await practice.history(uid(c), { limit: Number(c.req.query('limit') || 50), offset: Number(c.req.query('offset') || 0), mode: c.req.query('mode') }) }));
  authed.get('/attempts/:id', async (c) => c.json(await practice.attempt(uid(c), Number(c.req.param('id')))));
  authed.get('/mistakes', async (c) => c.json({ mistakes: await practice.mistakes(uid(c)) }));
  authed.get('/stats/dashboard', async (c) => c.json(await stats.dashboard(uid(c))));

  // Exams
  authed.get('/exams', async (c) => c.json({ exams: await exams.list(uid(c)) }));
  authed.post('/exams', async (c) => { rate(c, `exam:${uid(c)}`, 20, 3600e3); return c.json(await exams.create(uid(c), await body(c)), 201); });
  authed.get('/exams/:id', async (c) => c.json(await exams.get(uid(c), c.req.param('id'))));
  authed.put('/exams/:id/answers', async (c) => { rate(c, `save:${uid(c)}`, 240, 60e3); return c.json(await exams.save(uid(c), c.req.param('id'), await body(c))); });
  authed.post('/exams/:id/submit', async (c) => c.json(await exams.submit(uid(c), c.req.param('id'), await body(c))));
  authed.get('/exams/:id/result', async (c) => c.json(await exams.result(uid(c), c.req.param('id'))));

  // Instructor: bank management and AI generation
  authed.get('/admin/questions', instructorOnly, async (c) => {
    const q = c.req.query();
    return c.json({ questions: await bank.list({ status: q.status || 'any', topic: q.topic, kind: q.kind, origin: q.origin }), counts: await bank.counts() });
  });
  authed.get('/admin/questions/:id', instructorOnly, async (c) => {
    const row = await bank.row(c.req.param('id'));
    if (!row) return c.json({ error: 'Question not found' }, 404);
    return c.json({ question: publicView(row.data), solution: solutionView(row.data), status: row.status, origin: row.origin, version: row.version, validation: row.validation, createdAt: row.created_at, updatedAt: row.updated_at });
  });
  authed.post('/admin/questions/:id/status', instructorOnly, async (c) => {
    const { status } = await body(c);
    if (!['retired', 'validated'].includes(status)) return c.json({ error: 'status must be retired or validated' }, 400);
    const row = await bank.row(c.req.param('id'));
    if (!row) return c.json({ error: 'Question not found' }, 404);
    if (status === 'validated' && !row.validation?.ok) return c.json({ error: 'Only questions that passed validation can be restored' }, 409);
    await bank.setStatus(row.id, status);
    return c.json({ ok: true });
  });
  authed.post('/admin/generate', instructorOnly, async (c) => {
    if (!ai?.enabled) return c.json({ error: `AI generation is disabled: ${ai?.reason || 'not configured'}` }, 503);
    if (!runner) return c.json({ error: 'A compiler service is required to validate generated questions' }, 503);
    rate(c, `gen:${uid(c)}`, 20, 3600e3);
    const b = await body(c);
    const existing = (await db.all("SELECT data FROM questions WHERE status IN ('validated','pending','retired')")).map((r) => JSON.parse(r.data));
    const t = new Date().toISOString();
    try {
      const out = await ai.generate({ topic: b.topic, kind: b.kind, difficulty: b.difficulty || 'intermediate', marks: b.marks, bank, existing });
      await db.run('INSERT INTO generation_jobs (user_id, topic, difficulty, kind, status, question_id, report, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [uid(c), b.topic, b.difficulty || 'intermediate', b.kind, out.accepted ? 'accepted' : 'rejected', out.question.id, JSON.stringify({ steps: out.report, errors: out.validation.errors, warnings: out.validation.warnings }), t]);
      return c.json({ accepted: out.accepted, questionId: out.question.id, steps: out.report, errors: out.validation.errors, warnings: out.validation.warnings, question: publicView(out.question) });
    } catch (e) {
      await db.run('INSERT INTO generation_jobs (user_id, topic, difficulty, kind, status, question_id, report, created_at) VALUES (?, ?, ?, ?, ?, NULL, ?, ?)',
        [uid(c), String(b.topic || ''), String(b.difficulty || ''), String(b.kind || ''), 'error', JSON.stringify({ error: e.message }), t]);
      throw e;
    }
  });
  authed.get('/admin/jobs', instructorOnly, async (c) => {
    const rows = await db.all('SELECT * FROM generation_jobs ORDER BY id DESC LIMIT 50');
    return c.json({ jobs: rows.map((r) => ({ ...r, report: r.report ? JSON.parse(r.report) : null })) });
  });

  api.route('/', authed);
  app.route('/api', api);
  return { app, bank, auth, exams, practice, stats };
}
