// Judge0 provider and compiler service, tested against a Judge0 API TEST DOUBLE (test/judge0-double.js).
// The double speaks the Judge0 CE HTTP protocol and executes code with the real local sandboxed runner,
// so outputs are real; it is NOT Judge0 and proves nothing about a real deployment. Faults are injected
// to check outages, rate limits, dropped connections, polling failures and the "never resubmit" rule.
import { test, before, after, beforeEach } from 'node:test';
import net from 'node:net';
import assert from 'node:assert/strict';
import { createJudge0Provider } from '../src/compiler/judge0.js';
import { createCompilerService } from '../src/compiler/service.js';
import { createLocalRunner } from '../src/runner/local.js';
import { judge0CostCheck } from '../src/settings.js';
import { startJudge0Double } from './judge0-double.js';
import { makeApp, registered, runner } from './helpers.js';

let j0, deadUrl;
const sleeps = [];
const fastSleep = (ms) => { sleeps.push(ms); return new Promise((r) => setTimeout(r, Math.min(ms, 40))); };
const provider = (opts = {}) => createJudge0Provider({ url: j0.url, pollStartMs: 20, pollMaxMs: 60, pollTimeoutMs: 3000, requestTimeoutMs: 3000, sleepImpl: fastSleep, ...opts });
const HELLO = '#include <iostream>\nint main(){ std::cout << "Hello, World!" << std::endl; }';
const SUM = '#include <iostream>\nint main(){ int a,b; std::cin>>a>>b; std::cout<<a+b<<"\\n"; }';

before(async () => {
  j0 = await startJudge0Double({ runner: runner() });
  // A port that was just free: connecting to it is refused, like a provider that is down.
  const srv = net.createServer();
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  deadUrl = `http://127.0.0.1:${srv.address().port}`;
  await new Promise((r) => srv.close(r));
});
after(async () => { await j0.close(); });
beforeEach(() => { j0.reset(); sleeps.length = 0; });

test('Judge0 protocol: async submit, token, polling; real results through the double', async () => {
  const r = await provider().runMany({ code: SUM, inputs: ['2 3', '-5 5', '100 1'] });
  assert.equal(r.compile.ok, true);
  assert.deepEqual(r.runs.map((x) => [x.status, x.stdout.trim()]), [['ok', '5'], ['ok', '0'], ['ok', '101']]);
  assert.equal(j0.counters.posts, 3);
  assert.ok(j0.counters.gets >= 3, 'results come from polling, not from the POST answer');
});

test('a compilation error is a student result: one submission, no retry, diagnostics kept', async () => {
  const r = await provider().runMany({ code: 'int main( { return 0 }', inputs: ['1', '2', '3'] });
  assert.equal(r.compile.ok, false);
  assert.match(r.compile.stderr, /error/);
  assert.equal(j0.counters.posts, 1, 'other inputs are not submitted once compilation fails');
});

test('runtime error and time limit are student results, not infrastructure errors', async () => {
  const seg = await provider().runMany({ code: 'int main(){ int* p = nullptr; return *p; }', inputs: [''] });
  assert.equal(seg.runs[0].status, 'runtime_error');
  const loop = await provider({ timeLimitMs: 1000 }).runMany({ code: 'int main(){ volatile long x=0; for(;;) x++; }', inputs: [''] });
  assert.equal(loop.runs[0].status, 'timeout');
  assert.equal(j0.counters.posts, 2);
});

test('a token is not a result: work stuck in "Processing" ends as a provider timeout', async () => {
  j0.faults.stuck = true;
  await assert.rejects(provider({ pollTimeoutMs: 300 }).runMany({ code: HELLO, inputs: [''] }), (e) => e.infrastructure && e.code === 'timeout');
  assert.equal(j0.counters.posts, 1);
});

test('provider down (connection refused): retried with backoff, then reported as network', async () => {
  const p = createJudge0Provider({ url: deadUrl, submitRetries: 2, sleepImpl: fastSleep });
  await assert.rejects(p.runMany({ code: HELLO, inputs: [''] }), (e) => e.code === 'network' && e.infrastructure);
  assert.equal(p.counters().submitRetries, 2);
  assert.deepEqual(sleeps.slice(0, 2), [400, 800], 'exponential backoff');
});

test('a JUDGE0_URL on a port fetch refuses is a configuration error, not an unknown outcome', async () => {
  await assert.rejects(createJudge0Provider({ url: 'http://127.0.0.1:1', sleepImpl: fastSleep }).runMany({ code: HELLO, inputs: [''] }), (e) => e.code === 'config');
});

test('HTTP 500 on submit may mean "accepted": never resubmitted, reported as unknown_status', async () => {
  j0.faults.postStatus.push({ status: 500 });
  await assert.rejects(provider().runMany({ code: HELLO, inputs: [''] }), (e) => e.code === 'unknown_status');
  assert.equal(j0.counters.posts, 1);
});

test('network interruption after the code was accepted: no blind resubmission', async () => {
  j0.faults.postDrop = 1;
  await assert.rejects(provider().runMany({ code: HELLO, inputs: [''] }), (e) => e.code === 'unknown_status');
  assert.equal(j0.counters.posts, 1);
  assert.equal(j0.counters.accepted, 1, 'the double did receive it, so resubmitting would run it twice');
});

test('rate limit: Retry-After is honoured and the submission retried', async () => {
  j0.faults.postStatus.push({ status: 429, retryAfter: 1 });
  const r = await provider().runMany({ code: HELLO, inputs: [''] });
  assert.equal(r.runs[0].stdout, 'Hello, World!\n');
  assert.equal(j0.counters.posts, 2);
  assert.ok(sleeps.includes(1000));
});

test('rate limit that persists, maintenance and bad credentials are reported precisely', async () => {
  j0.faults.postStatus.push({ status: 429 }, { status: 429 }, { status: 429 });
  await assert.rejects(provider({ submitRetries: 2 }).runMany({ code: HELLO, inputs: [''] }), (e) => e.code === 'rate_limit');
  j0.reset();
  j0.faults.postStatus.push({ status: 503 }, { status: 503 }, { status: 503 });
  await assert.rejects(provider({ submitRetries: 2 }).runMany({ code: HELLO, inputs: [''] }), (e) => e.code === 'maintenance');
  j0.reset();
  j0.faults.auth = true;
  await assert.rejects(provider().runMany({ code: HELLO, inputs: [''] }), (e) => e.code === 'auth');
  assert.equal(j0.counters.posts, 0, 'auth fails before the submission is counted');
});

test('polling failures: transient GET errors are retried, persistent ones end as polling_failed', async () => {
  j0.faults.getFail = 2; j0.faults.getDrop = 1;
  const p = provider();
  const r = await p.runMany({ code: HELLO, inputs: [''] });
  assert.equal(r.runs[0].status, 'ok');
  assert.equal(p.counters().pollRetries, 3);
  assert.equal(j0.counters.posts, 1, 'polling retries never resubmit');
  j0.reset();
  j0.faults.getStatusAlways = 502;
  await assert.rejects(provider({ pollTimeoutMs: 300 }).runMany({ code: HELLO, inputs: [''] }), (e) => e.code === 'polling_failed');
  j0.reset();
  j0.faults.forgetTokens = true;
  await assert.rejects(provider().runMany({ code: HELLO, inputs: [''] }), (e) => e.code === 'polling_failed');
});

test('Judge0 "Internal Error" (status 13) is an infrastructure failure, not a student error', async () => {
  j0.faults.internalError = true;
  await assert.rejects(provider().runMany({ code: HELLO, inputs: [''] }), (e) => e.code === 'unavailable' && e.infrastructure);
});

// ---------- compiler service layer ----------

test('service: identical concurrent requests execute once; a quick repeat reuses the result', async () => {
  const svc = createCompilerService({ primary: provider() });
  const [a, b] = await Promise.all([svc.runMany({ code: HELLO, inputs: [''] }), svc.runMany({ code: HELLO, inputs: [''] })]);
  assert.deepEqual(a, b);
  await svc.runMany({ code: HELLO, inputs: [''] });
  assert.equal(j0.counters.posts, 1);
  const m = svc.metrics().judge0;
  assert.equal(m.dedupedInFlight, 1);
  assert.equal(m.reusedRecent, 1);
});

test('service: status is "available" only after a real compile-and-run; outages and bad config are distinguished', async () => {
  const svc = createCompilerService({ primary: provider() });
  const ok = await svc.status();
  assert.equal(ok.status, 'available');
  assert.ok(j0.counters.executed >= 1, 'the health check really ran code');
  j0.faults.postStatus.push({ status: 503 }, { status: 503 }, { status: 503 });
  assert.equal((await svc.status({ refresh: true })).status, 'temporarily_unavailable');
  j0.reset(); j0.faults.auth = true;
  assert.equal((await createCompilerService({ primary: provider() }).status()).status, 'configuration_error');
});

test('service: circuit breaker pauses a failing provider and recovers after the cooldown', async () => {
  let t = 1_000_000;
  const svc = createCompilerService({ primary: provider({ submitRetries: 0 }), breakerThreshold: 3, breakerCooldownMs: 30000, now: () => t });
  for (let i = 0; i < 3; i++) {
    j0.faults.postStatus.push({ status: 503 });
    await assert.rejects(svc.runMany({ code: HELLO + `// ${i}`, inputs: [''] }));
  }
  const posts = j0.counters.posts;
  await assert.rejects(svc.runMany({ code: HELLO + '// paused', inputs: [''] }), (e) => e.code === 'unavailable' && e.retryAfterSec > 0);
  assert.equal(j0.counters.posts, posts, 'no request reaches a paused provider');
  t += 31000;
  const r = await svc.runMany({ code: HELLO + '// recovered', inputs: [''] });
  assert.equal(r.runs[0].status, 'ok');
});

test('service: falls back only to a verified provider, and never after an unknown outcome', async () => {
  const local = createLocalRunner({ timeLimitMs: 2000, memoryLimitMb: 256 });
  local.name = 'local-fallback';
  const svc = createCompilerService({ primary: createJudge0Provider({ url: deadUrl, submitRetries: 0, sleepImpl: fastSleep }), fallback: local });
  const r = await svc.runMany({ code: HELLO, inputs: [''] });
  assert.equal(r.provider, 'local-fallback');
  assert.equal(r.runs[0].stdout, 'Hello, World!\n');
  assert.equal(svc.metrics().judge0.fallbackUsed, 1);

  j0.faults.postStatus.push({ status: 500 });
  const svc2 = createCompilerService({ primary: provider(), fallback: local });
  await assert.rejects(svc2.runMany({ code: HELLO, inputs: [''] }), (e) => e.code === 'unknown_status');

  const broken = { name: 'unverified', async runMany() { throw new Error('not a working compiler'); } };
  const svc3 = createCompilerService({ primary: createJudge0Provider({ url: deadUrl, submitRetries: 0, sleepImpl: fastSleep }), fallback: broken });
  await assert.rejects(svc3.runMany({ code: HELLO, inputs: [''] }), (e) => e.code === 'network', 'an unverified fallback is not used');
});

// ---------- cost gate and app behaviour ----------

test('cost gate: hosted Judge0 endpoints are refused until the cost is approved', () => {
  assert.equal(judge0CostCheck({ JUDGE0_URL: 'https://judge0-ce.p.rapidapi.com' }).ok, false);
  assert.equal(judge0CostCheck({ JUDGE0_URL: 'https://ce.judge0.com' }).ok, false);
  assert.equal(judge0CostCheck({ JUDGE0_URL: 'https://ce.judge0.com', JUDGE0_COST_APPROVED: 'true' }).ok, true);
  assert.equal(judge0CostCheck({ JUDGE0_URL: 'http://judge0.internal:2358' }).ok, true, 'self-hosted is allowed');
});

test('exam: an infrastructure failure leaves the answer pending (not wrong); re-marking scores it after recovery', async () => {
  let down = true;
  const real = runner();
  const flaky = createCompilerService({ primary: { name: 'flaky', supportsSanitizers: real.supportsSanitizers, isolation: real.isolation, limits: real.limits, async runMany(job) { if (down) throw Object.assign(new Error('connect ECONNREFUSED'), {}); return real.runMany(job); } }, breakerThreshold: 99, recentReuseMs: 0 });
  const ctx = await makeApp({ runner: flaky });
  const c = await registered(ctx.app);
  const e = (await c.post('/api/exams', { preset: 'lab', durationMin: 30 })).json;
  const ref = async (id) => (await ctx.bank.get(id)).referenceSolution;
  const answers = {};
  for (const q of e.questions) answers[q.id] = { code: await ref(q.id) };
  assert.equal((await c.put(`/api/exams/${e.id}/answers`, { answers })).status, 200);
  const res = (await c.post(`/api/exams/${e.id}/submit`, {})).json.result;
  assert.equal(res.provisional, true);
  assert.equal(res.pending.length, 3);
  assert.equal(res.pendingMarks, 50);
  assert.equal(res.score, 0);
  assert.ok(res.questions.every((q) => q.pending && q.infrastructure), 'not marked as incorrect');
  const admin = await registered(ctx.app, 'teacher');
  const events = (await admin.get('/api/admin/compiler')).json.events;
  assert.ok(events.some((x) => x.exam_id === e.id && !x.resolved_at), 'failure recorded separately for review');

  assert.equal((await c.post(`/api/exams/${e.id}/remark`, {})).status, 503, 'still down: nothing lost, retry later');
  down = false;
  const rm = await c.post(`/api/exams/${e.id}/remark`, {});
  assert.equal(rm.status, 200, JSON.stringify(rm.json));
  const after = (await c.get(`/api/exams/${e.id}/result`)).json.result;
  assert.equal(after.provisional, false);
  assert.equal(after.score, 50, 'reference solutions earn full marks once marked');
});

test('without a compiler service: theory works, programming is refused clearly', async () => {
  const ctx = await makeApp({ withRunner: false });
  const c = await registered(ctx.app);
  assert.equal((await c.post('/api/run', { code: 'int main(){}' })).status, 503);
  assert.equal((await c.post('/api/questions/PRG-OPO-01/submit', { answer: { code: 'int main(){}' } })).status, 503);
  assert.equal((await c.post('/api/exams', { preset: 'lab' })).status, 503);
  assert.equal((await c.post('/api/questions/MCQ-ABS-01/submit', { answer: 1 })).status, 200);
  assert.equal((await c.post('/api/exams', { preset: 'theory', durationMin: 30 })).status, 201);
});
