// Judge0 adapter (used on Cloudflare Workers) against a fake HTTP endpoint, plus the no-compiler mode.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createJudge0Runner } from '../src/runner/judge0.js';
import { makeApp, registered } from './helpers.js';

const b64 = (s) => Buffer.from(s).toString('base64');
const dec = (s) => Buffer.from(s, 'base64').toString();

function fakeJudge0(handler) {
  const requests = [];
  const fetchImpl = async (url, init) => {
    const body = JSON.parse(init.body);
    requests.push({ url, headers: init.headers, body });
    const out = handler(dec(body.source_code), dec(body.stdin || ''));
    return { ok: true, status: 200, json: async () => out, text: async () => JSON.stringify(out) };
  };
  return { requests, fetchImpl };
}

test('submits base64 C++17 with limits and network disabled; maps results', async () => {
  const f = fakeJudge0((code, stdin) => ({ status: { id: 3, description: 'Accepted' }, stdout: b64(String(Number(stdin) * 2)), stderr: null, compile_output: null, exit_code: 0, time: '0.004', memory: 3200 }));
  const r = createJudge0Runner({ url: 'https://judge0.example/', apiKey: 'k', rapidApiHost: 'judge0.example', fetchImpl: f.fetchImpl });
  const out = await r.runMany({ code: 'int main(){}', inputs: ['2', '5'] });
  assert.equal(out.compile.ok, true);
  assert.deepEqual(out.runs.map((x) => [x.status, x.stdout]), [['ok', '4'], ['ok', '10']]);
  const req = f.requests[0];
  assert.match(req.url, /^https:\/\/judge0\.example\/submissions\?base64_encoded=true&wait=true/);
  assert.equal(req.headers['x-rapidapi-key'], 'k');
  assert.equal(req.body.enable_network, false);
  assert.equal(req.body.cpu_time_limit, 3);
  assert.match(req.body.compiler_options, /-std=c\+\+17/);
  assert.equal(r.supportsSanitizers, false);
});

test('compile errors, time limits and runtime errors are mapped', async () => {
  const statuses = { compile: { status: { id: 6 }, compile_output: b64('main.cpp:1: error: expected ;') }, tle: { status: { id: 5, description: 'Time Limit Exceeded' } }, rte: { status: { id: 11, description: 'Runtime Error (SIGSEGV)' } } };
  for (const [k, resp] of Object.entries(statuses)) {
    const f = fakeJudge0(() => resp);
    const out = await createJudge0Runner({ url: 'https://j', fetchImpl: f.fetchImpl }).runMany({ code: 'x', inputs: [''] });
    if (k === 'compile') { assert.equal(out.compile.ok, false); assert.match(out.compile.stderr, /error/); }
    if (k === 'tle') assert.equal(out.runs[0].status, 'timeout');
    if (k === 'rte') assert.ok(['runtime_error', 'nonzero_exit'].includes(out.runs[0].status));
  }
});

test('Judge0 HTTP errors surface as 502', async () => {
  const fetchImpl = async () => ({ ok: false, status: 429, text: async () => 'quota exceeded' });
  await assert.rejects(createJudge0Runner({ url: 'https://j', fetchImpl }).runMany({ code: 'x', inputs: [''] }), (e) => e.status === 502 && /429/.test(e.message));
});

test('without a compiler service: theory works, programming is refused clearly', async () => {
  const ctx = await makeApp({ withRunner: false });
  const c = await registered(ctx.app);
  assert.equal((await c.post('/api/run', { code: 'int main(){}' })).status, 503);
  assert.equal((await c.post('/api/questions/PRG-OPO-01/submit', { answer: { code: 'int main(){}' } })).status, 503);
  assert.equal((await c.post('/api/exams', { preset: 'mixed' })).status, 503);
  assert.equal((await c.post('/api/questions/MCQ-ABS-01/submit', { answer: 1 })).status, 200);
  assert.equal((await c.post('/api/exams', { preset: 'theory', durationMin: 30 })).status, 201);
});
