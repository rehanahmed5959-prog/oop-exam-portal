// The validation gate: unvalidated, off-syllabus, ambiguous or duplicate questions never reach students.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CURATED } from '../src/bank/index.js';
import { validateQuestion } from '../src/bank/validator.js';
import { runner } from './helpers.js';

const clone = (x) => JSON.parse(JSON.stringify(x));
const base = (id) => clone(CURATED.find((q) => q.id === id));
const others = (id) => CURATED.filter((q) => q.id !== id).map((q) => ({ id: q.id, data: q }));

test('a curated programming question passes', async () => {
  const v = await validateQuestion(base('PRG-TPL-01'), { runner: runner(), existing: others('PRG-TPL-01') });
  assert.equal(v.ok, true, v.errors.join('\n'));
});

test('off-syllabus constructs (STL containers) are rejected', async () => {
  const q = base('PRG-TPL-01');
  q.id = 'NEG-STL-01';
  q.referenceSolution = '#include <vector>\n' + q.referenceSolution;
  const v = await validateQuestion(q, { runner: runner(), existing: others('PRG-TPL-01') });
  assert.equal(v.ok, false);
  assert.match(v.errors.join(' '), /STL/);
});

test('smart pointers and move semantics are rejected', async () => {
  for (const extra of ['#include <memory>\n', 'void f(std::string&& s){ auto t = std::move(s); }\n']) {
    const q = base('PRG-TPL-01'); q.id = 'NEG-SYL-02';
    q.referenceSolution = extra + q.referenceSolution;
    const v = await validateQuestion(q, { runner: runner(), skipExecution: true, existing: [] });
    assert.equal(v.ok, false, extra);
  }
});

test('marks that do not add up are rejected', async () => {
  const q = base('PRG-TPL-01'); q.id = 'NEG-MRK-01';
  q.marks += 5;
  const v = await validateQuestion(q, { runner: runner(), skipExecution: true, existing: [] });
  assert.equal(v.ok, false);
});

test('a reference solution that does not produce the expected output is rejected', async () => {
  const q = base('PRG-TPL-01'); q.id = 'NEG-REF-01';
  q.tests[0].expected += '\nextra line';
  const v = await validateQuestion(q, { runner: runner(), existing: [] });
  assert.equal(v.ok, false);
  assert.ok(v.checks.some((c) => !c.ok), 'a failed check is recorded');
});

test('incomplete questions (no tests, no requirements, no sources) are rejected', async () => {
  const q = base('PRG-TPL-01'); q.id = 'NEG-INC-01';
  q.tests = []; q.requirements = []; q.sources = [];
  const v = await validateQuestion(q, { runner: runner(), skipExecution: true, existing: [] });
  assert.equal(v.ok, false);
  assert.ok(v.errors.length >= 2, v.errors.join('\n'));
});

test('starter code that already earns most marks is rejected (question gives away the answer)', async () => {
  const q = base('PRG-TPL-01'); q.id = 'NEG-STR-01';
  q.starterCode = q.referenceSolution;
  const v = await validateQuestion(q, { runner: runner(), existing: [] });
  assert.equal(v.ok, false);
});

test('near-duplicates of existing questions are rejected', async () => {
  const q = base('PRG-TPL-01'); q.id = 'NEG-DUP-01';
  const v = await validateQuestion(q, { runner: runner(), skipExecution: true, existing: CURATED.map((x) => ({ id: x.id, data: x })) });
  assert.equal(v.ok, false);
  assert.match(v.errors.join(' '), /duplicate|similar/i);
});

test('an output question whose stated output differs from real execution is rejected', async () => {
  const q = base(CURATED.find((x) => x.kind === 'output').id); q.id = 'NEG-OUT-01';
  q.expectedOutput = 'definitely not the output';
  const v = await validateQuestion(q, { runner: runner(), existing: [] });
  assert.equal(v.ok, false);
});

test('MCQ with an out-of-range answer or duplicate options is rejected', async () => {
  const q = base(CURATED.find((x) => x.kind === 'mcq').id); q.id = 'NEG-MCQ-01';
  q.answer = 7;
  assert.equal((await validateQuestion(q, { existing: [] })).ok, false);
  const q2 = base(CURATED.find((x) => x.kind === 'mcq').id); q2.id = 'NEG-MCQ-02';
  q2.options[1] = q2.options[0];
  assert.equal((await validateQuestion(q2, { existing: [] })).ok, false);
});

test('a written question whose key points accept a blank answer is rejected', async () => {
  const q = base(CURATED.find((x) => x.kind === 'short').id); q.id = 'NEG-SHT-01';
  q.keyPoints[0].keywords = [['']];
  const v = await validateQuestion(q, { existing: [] });
  assert.equal(v.ok, false);
});

test('a diagram whose model does not satisfy its own marking criteria is rejected', async () => {
  const q = base('DGM-CLS-01'); q.id = 'NEG-DGM-01';
  q.modelDiagram.edges = [];
  assert.equal((await validateQuestion(q, { existing: [] })).ok, false);
});
