// Wandbox provider, tested against a Wandbox API TEST DOUBLE (test/wandbox-double.js). The double speaks
// Wandbox's HTTP API and executes code with the real local sandboxed runner, so outputs are real and the
// provider's resource-limit prelude really runs; it is NOT wandbox.org. Faults are injected to check
// outages, per-IP refusals, dropped connections and the "never resubmit" rule.
import { test, before, after, beforeEach } from 'node:test';
import net from 'node:net';
import assert from 'node:assert/strict';
import { createWandboxProvider, limitsEpilogue } from '../src/compiler/wandbox.js';
import { createCompilerService } from '../src/compiler/service.js';
import { createRemoteProvider, readConfig } from '../src/settings.js';
import { startWandboxDouble } from './wandbox-double.js';
import { runner, makeApp, registered } from './helpers.js';

let wb, deadUrl;
const sleeps = [];
const fastSleep = (ms) => { sleeps.push(ms); return new Promise((r) => setTimeout(r, Math.min(ms, 30))); };
// The provider's limits code runs inside each program, so the double only needs a generous safety net.
const provider = (opts = {}) => createWandboxProvider({ url: wb.url, sleepImpl: fastSleep, requestTimeoutMs: 15000, ...opts });
const HELLO = '#include <iostream>\nint main(){ std::cout << "Hello, World!" << std::endl; }';
const SUM = '#include <iostream>\nint main(){ int a,b; std::cin>>a>>b; std::cout<<a+b<<"\\n"; }';

before(async () => {
  wb = await startWandboxDouble({ runner: runner() });
  const srv = net.createServer();
  await new Promise((r) => srv.listen(0, '127.0.0.1', r));
  deadUrl = `http://127.0.0.1:${srv.address().port}`;
  await new Promise((r) => srv.close(r));
});
after(() => wb.close());
beforeEach(() => { wb.reset(); sleeps.length = 0; });

test('Wandbox protocol: one compile-and-run request per input, real results, newest released GCC chosen', async () => {
  const p = provider();
  const r = await p.runMany({ code: SUM, inputs: ['2 3', '-5 5', '100 1'] });
  assert.equal(r.compile.ok, true);
  assert.deepEqual(r.runs.map((x) => [x.status, x.stdout.trim()]), [['ok', '5'], ['ok', '0'], ['ok', '101']]);
  assert.equal(wb.counters.posts, 3);
  assert.equal(wb.counters.lists, 1, 'the compiler list is fetched once and cached');
  assert.equal(wb.seen[0].compiler, 'gcc-13.2.0', 'not gcc-head, not a C compiler, not clang');
  assert.equal(wb.seen[0].save, false, 'programs are not saved as public permalinks');
  assert.match(wb.seen[0]['compiler-option-raw'], /-std=c\+\+17/);
  await p.runMany({ code: HELLO, inputs: [''] });
  assert.equal(wb.counters.lists, 1);
});

test('a fixed WANDBOX_COMPILER skips the list lookup', async () => {
  await provider({ compiler: 'gcc-9.3.0' }).runMany({ code: HELLO, inputs: [''] });
  assert.equal(wb.counters.lists, 0);
  assert.equal(wb.seen[0].compiler, 'gcc-9.3.0');
});

test('a compilation error is a student result showing the student\'s own lines; other inputs not sent', async () => {
  const r = await provider().runMany({ code: '#include <iostream>\nint main() {\n  int x = 5\n  return x;\n}', inputs: ['1', '2', '3'] });
  assert.equal(r.compile.ok, false);
  assert.match(r.compile.stderr, /:[34]:\d+: error/, 'line numbers are the student\'s');
  assert.match(r.compile.stderr, /return x;/, 'the quoted source line is the student\'s, not the limits code');
  assert.doesNotMatch(r.compile.stderr, /rlimit/);
  assert.equal(wb.counters.posts, 1);
});

test('runtime error, non-zero exit and an infinite loop are student results; the prelude enforces the time limit', async () => {
  const seg = await provider().runMany({ code: 'int main(){ int* volatile p = nullptr; return *p; }', inputs: [''] });
  assert.equal(seg.runs[0].status, 'runtime_error');
  const exit3 = await provider().runMany({ code: 'int main(){ return 3; }', inputs: [''] });
  assert.equal(exit3.runs[0].status, 'nonzero_exit');
  assert.equal(exit3.runs[0].exitCode, 3);
  const t0 = Date.now();
  const loop = await provider({ timeLimitMs: 1000 }).runMany({ code: 'int main(){ volatile unsigned long x = 0; for(;;) x++; }', inputs: [''] });
  assert.equal(loop.runs[0].status, 'timeout');
  assert.match(loop.runs[0].stderr, /Time limit/);
  assert.ok(Date.now() - t0 < 6000, 'stopped by the 1 s CPU limit, not by the double\'s 8 s safety net');
  assert.equal(loop.runs[0].exitCode, null, 'a signal, reported by Wandbox as status 128+N, is not an exit code');
});

test('a sleeping program is stopped by the wall-clock alarm', async () => {
  const r = await provider({ timeLimitMs: 1000 }).runMany({ code: '#include <unistd.h>\nint main(){ sleep(30); }', inputs: [''] });
  assert.equal(r.runs[0].status, 'timeout');
});

test('memory beyond the limit is reported as a memory limit, not a crash of the service', async () => {
  const code = '#include <vector>\n#include <iostream>\nint main(){ std::vector<char> v; v.resize(400UL*1024*1024, 1); std::cout << v[5]; }';
  const r = await provider({ memoryLimitMb: 128 }).runMany({ code, inputs: [''] });
  assert.ok(['memory_limit', 'runtime_error'].includes(r.runs[0].status), r.runs[0].status);
});

test('the limits epilogue sets hard limits and is appended after the student code', async () => {
  const p = limitsEpilogue({ timeLimitMs: 2500, memoryLimitMb: 64, maxOutputKb: 32 });
  assert.match(p, /RLIMIT_CPU, &c/);
  assert.match(p, /\{ 3, 3 \}/);
  assert.match(p, /alarm\(5\)/);
  await provider().runMany({ code: 'int main(){}', inputs: [''] });
  assert.ok(wb.seen[0].code.startsWith('int main(){}\n'), 'student code first, unchanged');
  const ok = await provider().runMany({ code: '#include <iostream>\nint main(){ std::cerr << "e"; }', inputs: [''] });
  assert.equal(ok.runs[0].stderr, 'e', 'the start marker never reaches the student');
  assert.equal(ok.compile.stderr, '', 'the limits code compiles without warnings');
});

test('a Wandbox sandbox start failure is retried (nothing ran), then reported as infrastructure, never as a student error', async () => {
  wb.faults.sandboxFault = 1;
  const r = await provider().runMany({ code: HELLO, inputs: [''] });
  assert.equal(r.runs[0].stdout, 'Hello, World!\n');
  assert.equal(wb.counters.posts, 2);
  wb.reset();
  wb.faults.runFault = 2;
  const r2 = await provider().runMany({ code: HELLO, inputs: [''] });
  assert.equal(r2.runs[0].status, 'ok', 'a run-container failure is not the student\'s runtime error');
  assert.equal(wb.counters.posts, 3);
  wb.reset();
  wb.faults.sandboxFault = 9;
  await assert.rejects(provider().runMany({ code: HELLO, inputs: [''] }), (e) => e.infrastructure && e.code === 'unavailable' && /sandbox/.test(e.detail));
  assert.equal(wb.counters.posts, 5, 'one request and at most four retries');
});

test('a program that PRINTS Wandbox\'s fault text cannot pass itself off as an outage', async () => {
  const code = '#include <cstdio>\nint main(){ std::fputs("Error: OCI runtime error: crun: clone: Resource temporarily unavailable\\n", stderr); return 126; }';
  const r = await provider().runMany({ code, inputs: [''] });
  assert.equal(r.runs[0].status, 'nonzero_exit');
  assert.match(r.runs[0].stderr, /^Error: OCI runtime error/, 'the start marker is removed from what the student sees');
  assert.equal(wb.counters.posts, 1, 'not retried');
});

test('HTTP 413 (request too large) is reported clearly and not retried', async () => {
  wb.faults.postStatus.push({ status: 413 });
  await assert.rejects(provider().runMany({ code: HELLO, inputs: [''] }), (e) => e.infrastructure && e.code === 'submission_failed' && /413/.test(e.detail));
  assert.equal(wb.counters.posts, 1);
});

test('a student program that itself returns 126 is a normal result, not a Wandbox fault', async () => {
  const r = await provider().runMany({ code: 'int main(){ return 126; }', inputs: [''] });
  assert.equal(r.runs[0].status, 'nonzero_exit');
  assert.equal(r.runs[0].exitCode, 126);
  assert.equal(wb.counters.posts, 1);
});

test('connection refused: retried with backoff, then a network error (nothing ran)', async () => {
  await assert.rejects(provider({ url: deadUrl, compiler: 'gcc-13.2.0' }).runMany({ code: HELLO, inputs: [''] }), (e) => e.infrastructure && e.code === 'network');
  assert.deepEqual(sleeps, [400, 800]);
});

test('a dropped connection after sending is unknown_status and is NOT sent again', async () => {
  wb.faults.postDrop = 1;
  await assert.rejects(provider().runMany({ code: HELLO, inputs: [''] }), (e) => e.code === 'unknown_status');
  assert.equal(wb.counters.posts, 1);
});

test('429 with Retry-After is retried after waiting; a persistent 503 becomes unavailable', async () => {
  wb.faults.postStatus.push({ status: 429, retryAfter: 2 });
  const r = await provider().runMany({ code: HELLO, inputs: [''] });
  assert.equal(r.runs[0].stdout, 'Hello, World!\n');
  assert.deepEqual(sleeps, [2000]);
  wb.reset(); sleeps.length = 0;
  wb.faults.postStatus.push({ status: 503 }, { status: 503 }, { status: 503 });
  await assert.rejects(provider().runMany({ code: HELLO, inputs: [''] }), (e) => e.code === 'maintenance' || e.code === 'unavailable');
  assert.equal(wb.counters.posts, 3);
});

test('a per-IP refusal (403) is reported as an infrastructure error and pauses the provider', async () => {
  wb.faults.forbidden = true;
  const svc = createCompilerService({ primary: provider({ compiler: 'gcc-13.2.0' }) });
  await assert.rejects(svc.runMany({ code: HELLO, inputs: [''] }), (e) => e.infrastructure && e.code === 'auth');
  const st = await svc.status();
  assert.equal(st.status, 'configuration_error');
  assert.equal(wb.counters.posts, 0, 'a 403 is not counted as a processed request');
});

test('a 200 answer without a result (HTML page) is an infrastructure error, not a student error', async () => {
  wb.faults.garbage = 1;
  await assert.rejects(provider().runMany({ code: HELLO, inputs: [''] }), (e) => e.infrastructure && e.code === 'unavailable');
});

test('compiler service on Wandbox: health check compiles for real; status available', async () => {
  const svc = createCompilerService({ primary: provider() });
  const st = await svc.status();
  assert.equal(st.status, 'available');
  assert.equal(st.provider, 'wandbox');
  assert.ok(wb.counters.posts >= 1);
});

test('settings: COMPILER_PROVIDER=wandbox builds the provider; the health check is rare', () => {
  const p = createRemoteProvider({ COMPILER_PROVIDER: 'wandbox', WANDBOX_URL: 'https://wandbox.org' }, 'wandbox');
  assert.equal(p.kind, 'wandbox');
  assert.equal(p.healthTtlMs, 30 * 60000);
  assert.throws(() => createRemoteProvider({ WANDBOX_URL: 'ftp://x' }, 'wandbox'), (e) => e.code === 'config');
  assert.equal(readConfig({ COMPILER_PROVIDER: 'wandbox' }).runner, 'wandbox');
});

test('end to end: the Run endpoint executes code on the Wandbox double', async () => {
  const svc = createCompilerService({ primary: provider() });
  const { app } = await makeApp({ runner: svc });
  const c = await registered(app);
  const run = await c.post('/api/run', { code: SUM, stdin: '20 22' });
  assert.equal(run.status, 200, JSON.stringify(run.json));
  assert.equal(run.json.runs[0].stdout.trim(), '42');
});
