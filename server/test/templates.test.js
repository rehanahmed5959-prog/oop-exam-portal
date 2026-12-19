// Zero-cost template generator: every template family must produce questions that pass the full
// validation gate, with outputs taken from real execution. No AI and no external service is used.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildFromTemplate, TEMPLATE_FAMILIES, rng } from '../src/generator/templates.js';
import { validateQuestion } from '../src/bank/validator.js';
import { makeApp, registered, runner } from './helpers.js';

test('seeded generator is deterministic', () => {
  const a = rng(42), b = rng(42);
  assert.deepEqual([a.int(0, 999), a.int(0, 999), a.pick(['x', 'y', 'z'])], [b.int(0, 999), b.int(0, 999), b.pick(['x', 'y', 'z'])]);
});

for (const kind of ['output', 'programming']) {
  for (const fam of TEMPLATE_FAMILIES[kind]) {
    test(`template ${kind}/${fam.family} (${fam.topics.join(', ')}) passes validation for several seeds`, async () => {
      for (const seed of [1, 777, 4242]) {
        const { question } = await buildFromTemplate({ kind, topic: fam.topics[0], seed, runner: runner() });
        const again = await buildFromTemplate({ kind, topic: fam.topics[0], seed, runner: runner() });
        assert.deepEqual(again.question, question, 'same seed, same question');
        const v = await validateQuestion(question, { runner: runner(), existing: [] });
        assert.ok(v.ok, `${question.id}: ${v.errors.join('; ')}`);
        assert.equal(question.origin, 'template');
      }
    });
  }
}

test('unknown topic for a template is refused with a clear message', async () => {
  await assert.rejects(buildFromTemplate({ kind: 'output', topic: 'furps', runner: runner() }), (e) => e.status === 422 && /No template/.test(e.message));
});

test('API: instructors generate validated template questions with no AI configured', async () => {
  const ctx = await makeApp({ ai: { enabled: false, reason: 'cost not approved' } });
  const t = await registered(ctx.app, 'teacher');
  const s = await registered(ctx.app);
  assert.equal((await s.post('/api/admin/generate-template', { kind: 'output', topic: 'exceptions' })).status, 403);
  const r = await t.post('/api/admin/generate-template', { kind: 'output', topic: 'exceptions', seed: 99 });
  assert.equal(r.status, 200, JSON.stringify(r.json));
  assert.equal(r.json.accepted, true, r.json.errors?.join('; '));
  assert.ok(r.json.checks.some((c) => c.name === 'output-verified' && c.ok));
  assert.ok(!('expectedOutput' in r.json.question), 'the answer is not exposed');
  const p = await t.post('/api/admin/generate-template', { kind: 'programming', topic: 'lab02', seed: 5 });
  assert.equal(p.json.accepted, true, p.json.errors?.join('; '));
  assert.equal((await s.get(`/api/questions/${p.json.questionId}`)).status, 200, 'accepted questions join the bank');
  const dup = await t.post('/api/admin/generate-template', { kind: 'output', topic: 'exceptions', seed: 99 });
  assert.equal(dup.status, 200);
  assert.equal((await t.post('/api/admin/generate-template', { kind: 'mcq' })).status, 400);
});
