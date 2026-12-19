// Graders: correct answers score full marks, incorrect ones lose marks, blank answers score zero.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CURATED } from '../src/bank/index.js';
import { evaluate } from '../src/eval/index.js';
import { gradeMcq, gradeOutput, gradeShort, gradeFurps, gradeDiagram } from '../src/eval/theory.js';
import { compareOutput, evalCheck, sourceViews, memoryHeuristic } from '../src/eval/code.js';
import { runner } from './helpers.js';

const byId = (id) => { const q = CURATED.find((x) => x.id === id); assert.ok(q, `question ${id} exists`); return q; };
const ofKind = (k) => CURATED.filter((q) => q.kind === k);

test('compareOutput: exact, trailing whitespace, first difference', () => {
  assert.equal(compareOutput('a\nb\n', 'a\nb').pass, true);
  assert.equal(compareOutput('a  \nb', 'a\nb').pass, true);
  const r = compareOutput('a\nc', 'a\nb');
  assert.equal(r.pass, false);
  assert.deepEqual(r.firstDiff, { line: 2, expected: 'b', actual: 'c' });
});

test('rubric checks ignore comments and string literals', () => {
  const views = sourceViews('// virtual void f() = 0;\nconst char* s = "delete[] p";\nint main(){}');
  assert.equal(evalCheck({ type: 'regex', pattern: 'virtual\\s+void' }, { views, testResults: {}, memory: {} }), false);
  assert.equal(evalCheck({ type: 'regex', pattern: 'delete\\s*\\[\\s*\\]' }, { views, testResults: {}, memory: {} }), false);
  const real = sourceViews('class A { virtual void f() = 0; };');
  assert.equal(evalCheck({ type: 'regex', pattern: 'virtual\\s+void' }, { views: real, testResults: {}, memory: {} }), true);
});

test('static memory heuristic counts new[]/delete[] pairs', () => {
  assert.equal(memoryHeuristic('int* a = new int[3]; delete[] a;').ok, true);
  assert.equal(memoryHeuristic('int* a = new int[3];').ok, false);
});

test('MCQ: correct answer full marks, wrong answer zero, blank zero', () => {
  for (const q of ofKind('mcq')) {
    assert.equal(gradeMcq(q, q.answer).score, q.marks, q.id);
    const wrong = [0, 1, 2, 3].find((i) => ![].concat(q.answer).includes(i));
    assert.equal(gradeMcq(q, wrong).score, 0, q.id);
    assert.equal(gradeMcq(q, null).score, 0, q.id);
  }
});

test('output prediction: exact output full marks, partial credit per line, blank zero', () => {
  for (const q of ofKind('output')) {
    assert.equal(gradeOutput(q, q.expectedOutput).score, q.marks, q.id);
    assert.equal(gradeOutput(q, '').score, 0, q.id);
  }
  const q = ofKind('output').find((x) => x.expectedOutput.trim().split('\n').length >= 3 && x.partialCredit !== false);
  const lines = q.expectedOutput.trim().split('\n');
  const partial = gradeOutput(q, [...lines.slice(0, -1), 'WRONG'].join('\n'));
  assert.ok(partial.score > 0 && partial.score < q.marks, `partial ${partial.score}`);
});

test('written answers: model answer full marks, blank and "I do not know" zero', async () => {
  for (const q of ofKind('short')) {
    assert.equal((await gradeShort(q, q.modelAnswer)).score, q.marks, q.id);
    assert.equal((await gradeShort(q, '')).score, 0, q.id);
    assert.equal((await gradeShort(q, 'I do not know.')).score, 0, q.id);
  }
});

test('written answers: AI judge decisions are used when available, keyword marking otherwise', async () => {
  const q = ofKind('short')[0];
  const allMet = async () => q.keyPoints.map(() => ({ met: true, reason: 'stated' }));
  const r = await gradeShort(q, 'some paraphrased answer', { aiJudge: allMet });
  assert.equal(r.score, q.marks);
  assert.equal(r.markedBy, 'ai');
  const failing = async () => { throw new Error('API down'); };
  const r2 = await gradeShort(q, q.modelAnswer, { aiJudge: failing });
  assert.equal(r2.score, q.marks, 'falls back to keyword marking');
});

test('FURPS+: all correct full marks, one wrong loses that item', () => {
  for (const q of ofKind('furps')) {
    const right = Object.fromEntries(q.items.map((it, i) => [i, it.answer]));
    assert.equal(gradeFurps(q, right).score, q.marks, q.id);
    const oneWrong = { ...right, 0: q.items[0].answer === 'Usability' ? 'Performance' : 'Usability' };
    const r = gradeFurps(q, oneWrong);
    assert.ok(r.score < q.marks && r.score > 0, `${q.id}: ${r.score}`);
    assert.equal(gradeFurps(q, {}).score, 0);
  }
});

test('diagrams: model diagram full marks, empty diagram zero', () => {
  for (const q of ofKind('diagram')) {
    assert.equal(gradeDiagram(q, q.modelDiagram).score, q.marks, q.id);
    assert.equal(gradeDiagram(q, { nodes: [], edges: [] }).score, 0, q.id);
  }
});

test('diagrams: associations count in either direction; generalisation direction matters', () => {
  const q = byId('DGM-CLS-01');
  const flipped = { ...q.modelDiagram, edges: q.modelDiagram.edges.map((e) => (e.type === 'association' ? { from: e.to, to: e.from, type: e.type, fromMult: e.toMult } : e)) };
  assert.equal(gradeDiagram(q, flipped).score, q.marks);
  const g = byId('DGM-CLS-02');
  const reversed = { ...g.modelDiagram, edges: g.modelDiagram.edges.map((e) => (e.type === 'generalization' ? { ...e, from: e.to, to: e.from } : e)) };
  assert.ok(gradeDiagram(g, reversed).score < g.marks);
});

test('diagrams: missing classes and wrong relationship types lose marks', () => {
  const q = byId('DGM-CLS-01');
  const partial = { nodes: q.modelDiagram.nodes.slice(0, 1), edges: [] };
  const r = gradeDiagram(q, partial);
  assert.ok(r.score > 0 && r.score < q.marks / 2, String(r.score));
  const wrongType = { ...q.modelDiagram, edges: q.modelDiagram.edges.map((e) => ({ ...e, type: 'association' })) };
  assert.ok(gradeDiagram(q, wrongType).score < q.marks);
});

test('programming: reference solutions score full marks, starter code does not', async () => {
  const sample = ['PRG-ABS-01', 'PRG-DMA-03', 'PRG-EXC-02', 'PRG-HID-01', 'PRG-MIX-01', 'PRG-MIX-03', 'PRG-TPL-05'];
  for (const id of sample) {
    const q = byId(id);
    const full = await evaluate(q, q.referenceSolution, { runner: runner() });
    assert.equal(full.score, q.marks, `${id} reference: ${JSON.stringify(full.items.filter((i) => !i.ok))}`);
    const starter = await evaluate(q, q.starterCode, { runner: runner() });
    assert.ok(starter.score <= q.marks / 2, `${id} starter scored ${starter.score}`);
  }
});

test('programming: code that compiles but ignores the requirements does not get full marks', async () => {
  const q = byId('PRG-ABS-01');
  const r = await evaluate(q, '#include <iostream>\nint main(){ return 0; }', { runner: runner() });
  assert.equal(r.compiled, true);
  assert.ok(r.score < q.marks * 0.25, `scored ${r.score}`);
});

test('programming: hard-coding the sample output fails hidden tests and concept checks', async () => {
  const q = CURATED.find((x) => x.kind === 'programming' && x.tests.some((t) => t.hidden) && x.tests.some((t) => !t.hidden));
  const sample = q.tests.find((t) => !t.hidden);
  const cheat = `#include <iostream>\nint main(){ std::cout << ${JSON.stringify(sample.expected)}; }`;
  const r = await evaluate(q, cheat, { runner: runner() });
  assert.ok(r.tests.some((t) => t.hidden && !t.ok), 'a hidden test fails');
  assert.ok(r.score < q.marks / 2, `scored ${r.score}`);
});

test('programming: compile error scores no test marks and reports the error', async () => {
  const q = byId('PRG-ABS-01');
  const r = await evaluate(q, q.referenceSolution.replace(/;/, ''), { runner: runner() });
  assert.equal(r.compiled, false);
  assert.ok(r.items.filter((i) => i.kind === 'test').every((i) => i.marks === 0));
  assert.match(r.summary.next[0], /compilation error/i);
});

test('programming: memory leak loses the memory criterion', { skip: !runner().supportsSanitizers && 'no sanitizers' }, async () => {
  const q = CURATED.find((x) => x.kind === 'programming' && JSON.stringify(x.rubric).includes('"memory"') && /delete\s*\[\s*\]/.test(x.referenceSolution));
  const leaky = q.referenceSolution.replace(/delete\s*\[\s*\]\s*[\w.\->]+\s*;/g, '');
  const r = await evaluate(q, leaky, { runner: runner() });
  const mem = r.items.find((i) => i.kind === 'rubric' && /memory|leak|delete/i.test(i.label + i.detail) && !i.ok);
  assert.ok(mem, `${q.id}: memory criterion should fail`);
  assert.ok(r.score < q.marks);
});

test('programming: an empty program earns no memory marks', async () => {
  const q = byId('PRG-ABS-04');
  const r = await evaluate(q, '#include <iostream>\nint main(){ return 0; }', { runner: runner() });
  const mem = r.items.find((i) => i.kind === 'rubric' && i.id === 'memory');
  assert.equal(mem.ok, false);
  assert.equal(r.score, 0);
});

test('programming: fixing some bugs of the debugging question earns partial marks', async () => {
  const q = byId('PRG-MIX-03');
  const fixed = q.starterCode.replace('    int bill() const { return days * 3000; }', '    virtual int bill() const { return days * 3000; }')
    .replace('    ~Ward() { delete[] beds; }', '    Ward(const Ward& o) : beds(new string[o.capacity]), capacity(o.capacity), used(o.used) {\n        for (int i = 0; i < used; i++) beds[i] = o.beds[i];\n    }\n    ~Ward() { delete[] beds; }');
  assert.notEqual(fixed, q.starterCode);
  const r = await evaluate(q, fixed, { runner: runner() });
  assert.ok(r.score > 0 && r.score < q.marks, `scored ${r.score}`);
  assert.equal(r.items.find((i) => i.id === 'catch-order').ok, false);
});
