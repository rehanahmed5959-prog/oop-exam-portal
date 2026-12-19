// HTTP API integration tests: auth, security, practice, exam lifecycle (incl. timeout auto-submit), analytics.
import { test, before } from 'node:test';
import assert from 'node:assert/strict';
import { CURATED } from '../src/bank/index.js';
import { makeApp, client, registered } from './helpers.js';

let ctx;
before(async () => { ctx = await makeApp(); });
const byId = (id) => CURATED.find((q) => q.id === id);
const SECRET = /referenceSolution|expectedOutput|"keyPoints"|modelAnswer|modelDiagram|"rubric":|"hidden":true,"input":"/;

test('health and meta are public and expose no credentials', async () => {
  const c = client(ctx.app);
  const h = await c.get('/api/health');
  assert.equal(h.json.questions, CURATED.length);
  const m = await c.get('/api/meta');
  assert.equal(m.status, 200);
  assert.ok(!/api[_-]?key|sk-ant|JUDGE0/i.test(JSON.stringify(m.json)));
  assert.equal(m.json.topics.filter((t) => t.track === 'lab').length, 11);
  assert.equal(m.json.topics.filter((t) => t.track === 'theory').length, 15);
  assert.deepEqual(m.json.topics.filter((t) => t.track === 'lab').map((t) => t.lab), [1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12], 'labs in order, Lab 10 (MVC) excluded');
  assert.ok(!/\bMVC\b|model.view.controller/i.test(JSON.stringify(m.json.topics)));
  assert.deepEqual(Object.keys(m.json.examPresets).sort(), ['lab', 'theory']);
});

test('security headers are set', async () => {
  const r = await client(ctx.app).get('/api/health');
  assert.match(r.headers.get('content-security-policy'), /default-src 'self'/);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
});

test('registration validates input and rejects duplicates', async () => {
  const c = client(ctx.app);
  assert.equal((await c.post('/api/auth/register', { username: 'ab', password: 'password123' })).status, 400);
  assert.equal((await c.post('/api/auth/register', { username: 'valid_user', password: 'short' })).status, 400);
  assert.equal((await c.post('/api/auth/register', { username: 'bad name!', password: 'password123' })).status, 400);
  assert.equal((await c.post('/api/auth/register', { username: 'dupe.user', password: 'password123' })).status, 201);
  assert.equal((await client(ctx.app).post('/api/auth/register', { username: 'dupe.user', password: 'password123' })).status, 409);
});

test('login, session cookie flags, logout', async () => {
  const c = client(ctx.app);
  await c.post('/api/auth/register', { username: 'loginuser', password: 'password123' });
  const bad = await client(ctx.app).post('/api/auth/login', { username: 'loginuser', password: 'wrongpass1' });
  assert.equal(bad.status, 401);
  const d = client(ctx.app);
  const r = await d.raw('POST', '/api/auth/login', { username: 'loginuser', password: 'password123' });
  assert.equal(r.status, 200);
  const sc = r.headers.get('set-cookie');
  assert.match(sc, /HttpOnly/i); assert.match(sc, /SameSite=Lax/i);
  assert.equal((await d.get('/api/auth/me')).json.user.username, 'loginuser');
  await d.post('/api/auth/logout');
  assert.equal((await d.get('/api/auth/me')).json.user, null);
  assert.equal((await d.get('/api/stats/dashboard')).status, 401);
});

test('password is stored hashed, never in plain text', async () => {
  const rows = await ctx.db.all("SELECT * FROM users WHERE username = 'loginuser'");
  assert.ok(!JSON.stringify(rows).includes('password123'));
});

test('protected routes require a session', async () => {
  const c = client(ctx.app);
  for (const p of ['/api/stats/dashboard', '/api/questions', '/api/exams', '/api/mistakes', '/api/attempts']) assert.equal((await c.get(p)).status, 401, p);
  assert.equal((await c.post('/api/run', { code: 'int main(){}' })).status, 401);
});

test('CSRF: cross-origin and non-JSON writes are rejected', async () => {
  const c = await registered(ctx.app);
  assert.equal((await c.post('/api/run', { code: 'int main(){}' }, { origin: 'https://evil.example' })).status, 403);
  const r = await ctx.app.request('http://localhost/api/auth/logout', { method: 'POST', headers: { host: 'localhost', 'content-type': 'text/plain', cookie: c.cookie }, body: 'x' });
  assert.equal(r.status, 415);
});

test('students cannot use instructor routes; instructors can', async () => {
  const s = await registered(ctx.app);
  assert.equal((await s.get('/api/admin/questions')).status, 403);
  assert.equal((await s.post('/api/admin/generate', { topic: 'memory-templates', kind: 'mcq' })).status, 403);
  const t = await registered(ctx.app, 'teacher');
  const r = await t.get('/api/admin/questions');
  assert.equal(r.status, 200);
  assert.equal((await t.post('/api/admin/generate', { topic: 'memory-templates', kind: 'mcq' })).status, 503, 'AI disabled reports 503');
});

test('run endpoint compiles real code and validates input', async () => {
  const c = await registered(ctx.app);
  const r = await c.post('/api/run', { code: '#include <iostream>\nint main(){int a;std::cin>>a;std::cout<<a*2;}', inputs: ['4', '10'] });
  assert.deepEqual(r.json.runs.map((x) => x.stdout), ['8', '20']);
  assert.equal((await c.post('/api/run', { code: '' })).status, 400);
  assert.equal((await c.post('/api/run', { code: 'int main(){}', inputs: Array(11).fill('') })).status, 400);
});

test('practice: public views hide answers; marking, reveal rules and history', async () => {
  const c = await registered(ctx.app);
  const q = await c.get('/api/questions/PRG-OPO-01');
  assert.equal(q.status, 200);
  assert.ok(!SECRET.test(JSON.stringify(q.json)), 'no secrets in question view');
  assert.equal((await c.post('/api/questions/PRG-OPO-01/reveal')).status, 409, 'cannot reveal before trying');
  const ref = byId('PRG-OPO-01');
  const wrong = await c.post('/api/questions/PRG-OPO-01/submit', { answer: { code: ref.starterCode }, timeTakenSec: 40 });
  assert.ok(wrong.json.result.score < ref.marks);
  assert.ok(!SECRET.test(JSON.stringify(wrong.json)), 'no solution in feedback');
  for (const t of ref.tests.filter((x) => x.hidden)) {
    const firstLine = t.expected.split('\n')[0];
    assert.ok(!JSON.stringify(wrong.json).includes(firstLine), `hidden test output not quoted: ${firstLine}`);
  }
  const right = await c.post('/api/questions/PRG-OPO-01/submit', { answer: { code: ref.referenceSolution }, timeTakenSec: 400 });
  assert.equal(right.json.result.score, ref.marks);
  const rev = await c.post('/api/questions/PRG-OPO-01/reveal');
  assert.equal(rev.json.solution.referenceSolution, ref.referenceSolution);
  const h = await c.get('/api/attempts');
  assert.equal(h.json.attempts.length, 2);
  assert.equal(h.json.attempts[0].solution_revealed, 1, 'the reveal is recorded on the latest attempt');
});

test('practice: wrong MCQ hides the explanation; written answer keys stay hidden', async () => {
  const c = await registered(ctx.app);
  const m = byId('MCQ-ABS-01');
  const wrong = [0, 1, 2, 3].find((i) => ![].concat(m.answer).includes(i));
  const r = await c.post('/api/questions/MCQ-ABS-01/submit', { answer: wrong });
  assert.equal(r.json.result.score, 0);
  assert.equal(r.json.result.explanation, undefined);
  const s = byId('SHT-ABS-01');
  const r2 = await c.post('/api/questions/SHT-ABS-01/submit', { answer: { text: 'A class.' } });
  assert.equal(r2.json.result.modelAnswer, undefined);
  for (const kp of s.keyPoints) assert.ok(!JSON.stringify(r2.json).includes(kp.point) || r2.json.result.items.find((i) => i.label === kp.point)?.ok);
});

test('practice: invalid answers are rejected with 400', async () => {
  const c = await registered(ctx.app);
  assert.equal((await c.post('/api/questions/PRG-OPO-01/submit', { answer: 'nope' })).status, 400);
  assert.equal((await c.post('/api/questions/DGM-CLS-01/submit', { answer: { nodes: 'x' } })).status, 400);
  assert.equal((await c.get('/api/questions/NOT-A-QUESTION')).status, 404);
});

test('next question avoids repeats and respects filters', async () => {
  const c = await registered(ctx.app);
  const seen = new Set();
  let last = null;
  for (let i = 0; i < 4; i++) {
    const r = await c.post('/api/practice/next', { topic: 'lab09', exclude: last });
    assert.ok(r.json.question.topics.includes('lab09'));
    assert.equal(r.json.question.track, 'lab');
    assert.notEqual(r.json.question.id, last);
    last = r.json.question.id; seen.add(last);
    await c.post(`/api/questions/${last}/submit`, { answer: r.json.question.kind === 'mcq' ? 0 : r.json.question.kind === 'programming' ? { code: 'int main(){}' } : { text: 'x' } });
  }
  assert.ok(seen.size >= 3, 'mostly unseen questions');
  assert.equal((await c.post('/api/practice/next', { topic: 'nonsense' })).status, 400);
  assert.equal((await c.post('/api/practice/next', { track: 'theory', topic: 'lab09' })).status, 400, 'lab topic in theory practice');
  assert.equal((await c.post('/api/practice/next', { track: 'lab', kind: 'mcq' })).status, 400, 'theory kind in lab practice');
  const th = await c.post('/api/practice/next', { track: 'theory' });
  assert.equal(th.json.question.track, 'theory');
  assert.notEqual(th.json.question.kind, 'programming');
});

async function startExam(c, body = { preset: 'lab', durationMin: 30 }) {
  const r = await c.post('/api/exams', body);
  assert.equal(r.status, 201, JSON.stringify(r.json));
  return r.json;
}

test('exam: paper structure, no secrets, marks add up, topics spread', async () => {
  const c = await registered(ctx.app);
  const e = await startExam(c);
  assert.equal(e.track, 'lab');
  assert.equal(e.questions.length, 3);
  assert.ok(e.questions.every((q) => q.kind === 'programming' && q.track === 'lab'), 'lab paper holds only lab tasks');
  assert.equal(e.maxScore, 50);
  assert.equal(e.questions.reduce((s, q) => s + q.marks, 0), 50);
  assert.ok(!SECRET.test(JSON.stringify(e)));
  assert.ok(e.remainingSec > 1790 && e.remainingSec <= 1800);
  assert.ok(e.questions.filter((q) => q.section === 'A').every((q) => ['easy', 'intermediate'].includes(q.difficulty)));
  assert.ok(e.questions.filter((q) => q.section === 'B').every((q) => ['advanced', 'exam'].includes(q.difficulty)));
  assert.ok(new Set(e.questions.flatMap((q) => q.topics)).size >= 2);
  assert.equal(new Set(e.questions.map((q) => q.id)).size, 3, 'no repeated question');
  await c.post(`/api/exams/${e.id}/submit`, {});
  const t = await startExam(c, { preset: 'theory', durationMin: 30 });
  assert.equal(t.track, 'theory');
  assert.equal(t.questions.length, 16);
  assert.equal(t.maxScore, 43);
  assert.ok(t.questions.every((q) => q.kind !== 'programming' && q.track === 'theory'), 'theory paper holds no lab tasks');
  assert.ok(!SECRET.test(JSON.stringify(t)));
});

test('exam: invalid configurations are rejected', async () => {
  const c = await registered(ctx.app);
  assert.equal((await c.post('/api/exams', { preset: 'lab', durationMin: 1 })).status, 400);
  assert.equal((await c.post('/api/exams', { preset: 'mixed' })).status, 400, 'no merged lab+theory paper');
  assert.equal((await c.post('/api/exams', { sections: [{ kinds: ['programming'], count: 40, marks: 10 }] })).status, 400);
  assert.equal((await c.post('/api/exams', { preset: 'lab', sections: [{ kinds: ['programming', 'mcq'], count: 2, marks: 10 }] })).status, 400, 'theory items in a lab paper');
  assert.equal((await c.post('/api/exams', { preset: 'theory', sections: [{ kinds: ['programming'], count: 1, marks: 10 }] })).status, 400, 'lab tasks in a theory paper');
  assert.equal((await c.post('/api/exams', { preset: 'lab', topics: ['furps'] })).status, 400, 'theory topic in a lab paper');
  assert.equal((await c.post('/api/exams', { preset: 'lab', topics: ['lab02'], sections: [{ kinds: ['programming'], count: 15, marks: 50 }] })).status, 422, 'not enough questions');
});

test('exam: autosave, refresh recovery, locking, one active exam, submit, results', async () => {
  const c = await registered(ctx.app);
  const e = await startExam(c);
  const [prog, mcq] = e.questions; // mcq: a second programming task, answered with its reference too
  const full = byId(prog.id);
  assert.equal((await c.post(`/api/questions/${prog.id}/submit`, { answer: { code: 'x' } })).status, 403, 'locked in practice');
  assert.equal((await c.get(`/api/questions/${prog.id}`)).status, 403);
  assert.equal((await c.post('/api/practice/next', {})).status, 409);
  const saved = await c.put(`/api/exams/${e.id}/answers`, { answers: { [mcq.id]: { code: byId(mcq.id).referenceSolution }, [prog.id]: { code: full.referenceSolution } }, flags: { [mcq.id]: true }, visited: { [mcq.id]: true } });
  assert.equal(saved.status, 200);
  const again = await c.get(`/api/exams/${e.id}`);
  assert.deepEqual(again.json.answers[mcq.id], { code: byId(mcq.id).referenceSolution });
  assert.equal(again.json.flags[mcq.id], true);
  assert.equal((await c.post('/api/exams', { preset: 'theory' })).status, 409, 'second exam blocked');
  assert.equal((await c.get(`/api/exams/${e.id}/result`)).status, 409, 'no result before submit');
  assert.equal((await c.put(`/api/exams/${e.id}/answers`, { answers: { 'NOT-IN-EXAM': 1 } })).status, 400);
  const r = await c.post(`/api/exams/${e.id}/submit`, {});
  assert.equal(r.status, 200);
  const res = r.json.result;
  assert.equal(res.submitReason, 'manual');
  assert.equal(res.unanswered, 1);
  assert.equal(res.track, 'lab');
  const progRes = res.questions.find((q) => q.id === prog.id);
  assert.equal(progRes.score, prog.marks, 'reference solution earns full scaled marks');
  assert.equal(res.questions.find((q) => q.id === mcq.id).score, mcq.marks);
  assert.equal(res.score, prog.marks + mcq.marks);
  assert.equal((await c.put(`/api/exams/${e.id}/answers`, { answers: {} })).status, 409, 'no saving after submit');
  const resubmit = await c.post(`/api/exams/${e.id}/submit`, {});
  assert.equal(resubmit.json.result.score, res.score, 'submit is idempotent');
  assert.equal((await c.get(`/api/questions/${prog.id}`)).status, 200, 'unlocked after submit');
});

test('exam: time-out auto-submits with the saved answers, even without a client', async () => {
  const c = await registered(ctx.app);
  const e = await startExam(c, { preset: 'theory', durationMin: 30 });
  const mcq = e.questions.find((q) => q.kind === 'mcq');
  await c.put(`/api/exams/${e.id}/answers`, { answers: { [mcq.id]: byId(mcq.id).answer } });
  // Move the deadline into the past (beyond the grace period).
  await ctx.db.run('UPDATE exams SET ends_at = ? WHERE id = ?', [new Date(Date.now() - 60000).toISOString(), e.id]);
  const late = await c.put(`/api/exams/${e.id}/answers`, { answers: { [mcq.id]: 3 } });
  assert.equal(late.status, 409, 'late saves are refused');
  assert.match(late.json.error, /Time is up/);
  const r = await c.get(`/api/exams/${e.id}/result`);
  assert.equal(r.json.status, 'submitted');
  assert.equal(r.json.result.submitReason, 'timeout');
  assert.equal(r.json.result.questions.find((q) => q.id === mcq.id).score, mcq.marks, 'the saved answer, not the late one, was marked');
});

test('exam: within the grace period a final submit is still accepted', async () => {
  const c = await registered(ctx.app);
  const e = await startExam(c);
  await ctx.db.run('UPDATE exams SET ends_at = ? WHERE id = ?', [new Date(Date.now() - 2000).toISOString(), e.id]);
  const r = await c.post(`/api/exams/${e.id}/submit`, {});
  assert.equal(r.status, 200);
  assert.equal(r.json.result.submitReason, 'manual');
});

test('exam: concurrent submits grade only once', async () => {
  const c = await registered(ctx.app);
  const e = await startExam(c, { preset: 'theory', durationMin: 30 });
  const rs = await Promise.all([c.post(`/api/exams/${e.id}/submit`, {}), c.post(`/api/exams/${e.id}/submit`, {}), c.post(`/api/exams/${e.id}/submit`, {})]);
  assert.ok(rs.every((r) => r.status === 200));
  const n = await ctx.db.get('SELECT COUNT(*) AS n FROM attempts WHERE exam_id = ?', [e.id]);
  assert.equal(n.n, e.questions.length, 'one attempt row per question');
});

test('users cannot read each other\'s exams or attempts', async () => {
  const a = await registered(ctx.app);
  const b = await registered(ctx.app);
  const e = await startExam(a, { preset: 'theory', durationMin: 30 });
  assert.equal((await b.get(`/api/exams/${e.id}`)).status, 404);
  assert.equal((await b.put(`/api/exams/${e.id}/answers`, { answers: {} })).status, 404);
  const free = CURATED.find((q) => q.kind === 'mcq' && !e.questions.some((x) => x.id === q.id));
  assert.equal((await a.post(`/api/questions/${free.id}/submit`, { answer: 0 })).status, 200);
  const att = (await a.get('/api/attempts')).json.attempts[0];
  assert.equal((await b.get(`/api/attempts/${att.id}`)).status, 404);
});

test('dashboard figures are computed from stored attempts', async () => {
  const c = await registered(ctx.app);
  const empty = (await c.get('/api/stats/dashboard')).json;
  assert.equal(empty.totals.attempts, 0);
  assert.equal(empty.tracks.lab.readiness, 0);
  assert.equal(empty.tracks.theory.readiness, 0);
  assert.equal(empty.tracks.lab.topics.length, 11);
  assert.equal(empty.tracks.theory.topics.length, 15);
  assert.ok([...empty.tracks.lab.topics, ...empty.tracks.theory.topics].every((t) => t.level === 'not-started'));
  const t = byId('PRG-TPL-01');
  await c.post('/api/questions/PRG-TPL-01/submit', { answer: { code: t.referenceSolution }, timeTakenSec: 600 });
  await c.post('/api/questions/MCQ-ABS-01/submit', { answer: [0, 1, 2, 3].find((i) => ![].concat(byId('MCQ-ABS-01').answer).includes(i)) });
  const d = (await c.get('/api/stats/dashboard')).json;
  assert.equal(d.totals.attempts, 2);
  assert.equal(d.totals.questionsSolved, 1);
  const { lab, theory } = d.tracks;
  assert.equal(lab.topics.find((x) => x.id === 'lab09').mastery, 100);
  assert.equal(lab.topics.find((x) => x.id === 'lab09').label, 'Lab 09: Dynamic Memory and Templates');
  assert.equal(theory.topics.find((x) => x.id === 'abstract-classes').level, 'weak');
  assert.ok(theory.weakTopics.includes('abstract-classes'));
  assert.ok(!lab.weakTopics.length, 'a theory mistake does not lower lab progress');
  assert.equal(lab.accuracy, 100);
  assert.equal(theory.accuracy, 0);
  assert.equal(lab.attempts, 1);
  assert.equal(theory.attempts, 1);
  assert.ok(theory.recommendations.some((r) => r.topic === 'abstract-classes' && r.track === 'theory'));
  assert.ok(lab.recommendations.every((r) => r.track === 'lab' && (!r.topic || r.topic.startsWith('lab'))));
  assert.equal(d.totals.totalTimeMin, 10);
  assert.ok(lab.readiness > 0);
  const mistakes = (await c.get('/api/mistakes')).json.mistakes;
  assert.deepEqual(mistakes.map((m) => m.questionId), ['MCQ-ABS-01']);
});

test('saved code drafts round-trip and are validated', async () => {
  const c = await registered(ctx.app);
  assert.equal((await c.get('/api/code/ide')).json.code, null);
  await c.put('/api/code/ide', { code: 'int main(){}' });
  assert.equal((await c.get('/api/code/ide')).json.code, 'int main(){}');
  assert.equal((await c.put('/api/code/bad slot!', { code: 'x' })).status, 400);
});

test('login is rate limited', async () => {
  const c = client(ctx.app);
  let last;
  for (let i = 0; i < 22; i++) last = await c.post('/api/auth/login', { username: 'nobody', password: 'password123' }, { 'x-forwarded-for': '203.0.113.9' });
  assert.equal(last.status, 429);
});

test('dashboard: exam questions left blank are not counted as practised or as mistakes', async () => {
  const c = await registered(ctx.app);
  const e = await startExam(c, { preset: 'theory', durationMin: 30 });
  const mcq = e.questions.find((q) => q.kind === 'mcq');
  await c.put(`/api/exams/${e.id}/answers`, { answers: { [mcq.id]: 0 } });
  const res = (await c.post(`/api/exams/${e.id}/submit`, {})).json.result;
  assert.equal(res.unanswered, e.questions.length - 1);
  const d = (await c.get('/api/stats/dashboard')).json;
  assert.equal(d.tracks.theory.questionsAttempted, 1, 'only the answered question counts as attempted');
  assert.ok(d.tracks.theory.readinessBreakdown[0].value <= Math.ceil(100 / 15) * mcq.topics.length, 'coverage reflects answered questions only');
  assert.equal(d.tracks.theory.examsTaken, 1, 'the exam itself still counts, blank answers scoring 0 in it');
  const m = (await c.get('/api/mistakes')).json;
  const list = m.mistakes;
  assert.ok(list.length <= 1, 'blank answers are not listed as mistakes');
});
