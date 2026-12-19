// Question validation gate. Every question — curated or AI-generated — must
// pass before its status becomes "validated" and it can appear in practice or exams.
import { CATEGORIES, CATEGORY_IDS, DIFFICULTY_IDS, KINDS, FURPS_CATEGORIES, FORBIDDEN_CODE, FORBIDDEN_TEXT, forbiddenHits, trackOf, topicIdsOfTrack } from '../syllabus.js';
import { evaluateProgramming } from '../eval/programming.js';
import { gradeShort, gradeDiagram } from '../eval/theory.js';
import { compareOutput } from '../eval/code.js';

const near = (a, b) => Math.abs(a - b) < 0.011;
const STOP = new Set('a an the of to and or in on for with is are be by this that it as at from your you each every must should will which'.split(' '));
export function tokenSet(text) {
  return new Set(String(text || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').split(' ').filter((w) => w.length > 2 && !STOP.has(w)));
}
export function jaccard(a, b) {
  let inter = 0;
  for (const x of a) if (b.has(x)) inter++;
  return inter / (a.size + b.size - inter || 1);
}
export function similarityText(q) {
  return [q.title, q.scenario, q.prompt, ...(q.requirements || []), q.code, ...(q.items || []).map((i) => i.text)].filter(Boolean).join(' ');
}

/**
 * @param {object} q question
 * @param {object} opts { runner, existing: [{id, data}] for duplicate detection, skipExecution }
 * @returns {Promise<{ok:boolean, errors:string[], warnings:string[], checks:Array}>}
 */
export async function validateQuestion(q, { runner, existing = [], skipExecution = false } = {}) {
  const errors = [], warnings = [], checks = [];
  const check = (name, ok, detail = '') => { checks.push({ name, ok, detail }); if (!ok) errors.push(`${name}: ${detail}`); return ok; };
  const need = (cond, msg) => { if (!cond) errors.push(msg); return cond; };

  // ---- common schema ----
  need(typeof q.id === 'string' && /^[A-Z0-9-]{4,40}$/.test(q.id), 'id must be 4–40 chars of A-Z, 0-9, -');
  need(KINDS.includes(q.kind), `kind must be one of ${KINDS.join(', ')}`);
  need(CATEGORY_IDS.includes(q.category), `category must be one of ${CATEGORY_IDS.join(', ')}`);
  need(DIFFICULTY_IDS.includes(q.difficulty), `difficulty must be one of ${DIFFICULTY_IDS.join(', ')}`);
  need(typeof q.title === 'string' && q.title.trim().length >= 5, 'title is required');
  need(typeof q.marks === 'number' && q.marks > 0 && q.marks <= 50, 'marks must be a number in (0, 50]');
  need(Array.isArray(q.sources) && q.sources.length > 0, 'sources (traceability to course material) are required');
  // Lab and theory syllabi are separate: a question's topics must all come from its own track.
  const track = trackOf(q);
  if (q.track !== undefined) need(q.track === track, `track must be "${track}" for ${q.kind} questions`);
  const allowed = track ? topicIdsOfTrack(track) : [];
  const topicsOk = Array.isArray(q.topics) && q.topics.length > 0 && q.topics.every((t) => allowed.includes(t));
  check('syllabus-topics', topicsOk, topicsOk ? `${track}: ${q.topics.join(', ')}` : `topics must be from the ${track || '?'} syllabus (${allowed.join(', ')}): ${JSON.stringify(q.topics)}`);
  const cat = CATEGORIES.find((c) => c.id === q.category);
  if (cat && track) need(cat.tracks.includes(track), `category "${q.category}" is not used in the ${track} exam`);
  if (q.kind === 'programming') for (const r of q.rubric || []) if (r.concept) need(allowed.includes(r.concept), `rubric ${r.id} concept "${r.concept}" is not a lab topic`);
  if (q.category === 'mixed' && Array.isArray(q.topics) && q.topics.length < 2) errors.push('mixed-topic questions need at least two topics');

  // ---- out-of-syllabus content ----
  const codeBlobs = [q.referenceSolution, q.starterCode, q.code].filter(Boolean).join('\n');
  const codeHits = forbiddenHits(FORBIDDEN_CODE, q, codeBlobs);
  const textBlob = [q.title, q.scenario, q.prompt, ...(q.requirements || [])].filter(Boolean).join('\n');
  const textHits = forbiddenHits(FORBIDDEN_TEXT, q, textBlob);
  check('out-of-syllabus', codeHits.length + textHits.length === 0, [...new Set([...codeHits, ...textHits])].join('; ') || 'none');

  // ---- duplicates ----
  const mine = tokenSet(similarityText(q));
  let worst = { id: null, sim: 0 };
  for (const e of existing) {
    if (e.id === q.id) continue;
    const sim = jaccard(mine, tokenSet(similarityText(e.data || e)));
    if (sim > worst.sim) worst = { id: e.id, sim };
  }
  check('duplicate', worst.sim < 0.8, worst.id ? `closest: ${worst.id} (similarity ${worst.sim.toFixed(2)})` : 'bank empty');
  if (worst.sim >= 0.6 && worst.sim < 0.8) warnings.push(`Similar to ${worst.id} (${worst.sim.toFixed(2)})`);

  // ---- kind-specific ----
  if (q.kind === 'programming') await validateProgramming(q, { runner, skipExecution, check, need, warnings });
  if (q.kind === 'mcq') {
    need(typeof q.prompt === 'string' && q.prompt.length > 10, 'prompt is required');
    need(Array.isArray(q.options) && q.options.length >= 3 && q.options.length <= 6, 'mcq needs 3–6 options');
    need(new Set((q.options || []).map((o) => o.trim().toLowerCase())).size === (q.options || []).length, 'mcq options must be distinct');
    const ans = [].concat(q.answer);
    need(ans.length >= 1 && ans.every((i) => Number.isInteger(i) && i >= 0 && i < (q.options || []).length), 'answer must index into options');
    need(typeof q.explanation === 'string' && q.explanation.length > 10, 'explanation is required');
  }
  if (q.kind === 'output') {
    need(typeof q.code === 'string' && /int\s+main\s*\(/.test(q.code), 'output questions need a complete program');
    need(typeof q.expectedOutput === 'string', 'expectedOutput is required');
    need(typeof q.explanation === 'string' && q.explanation.length > 10, 'explanation is required');
    if (!skipExecution && runner && q.code) {
      const r = await runner.run({ code: q.code, stdin: q.stdin || '' });
      if (!r.compile.ok) check('output-verified', false, `program does not compile: ${r.compile.stderr.split('\n').find((l) => l.includes('error')) || ''}`);
      else {
        const cmp = compareOutput(r.run.stdout, q.expectedOutput);
        check('output-verified', cmp.pass && cmp.mode === 'exact', cmp.pass ? (cmp.mode === 'exact' ? 'expectedOutput matches real execution' : 'differs in whitespace — make expectedOutput exact') : `real output differs at line ${cmp.firstDiff?.line}: expected "${cmp.firstDiff?.expected}" got "${cmp.firstDiff?.actual}"`);
      }
    }
  }
  if (q.kind === 'short') {
    need(typeof q.prompt === 'string' && q.prompt.length > 10, 'prompt is required');
    need(Array.isArray(q.keyPoints) && q.keyPoints.length >= 1, 'keyPoints are required');
    const sum = (q.keyPoints || []).reduce((s, k) => s + k.marks, 0);
    check('marks-sum', near(sum, q.marks), `keyPoints sum ${sum} vs marks ${q.marks}`);
    need(typeof q.modelAnswer === 'string' && q.modelAnswer.length > 20, 'modelAnswer is required');
    if (q.keyPoints && q.modelAnswer) {
      const g = await gradeShort(q, q.modelAnswer);
      check('model-answer-self-check', near(g.score, q.marks), `model answer scores ${g.score}/${q.marks} against its own key points${g.items.filter((i) => !i.ok).map((i) => ` [missing: ${i.label}]`).join('')}`);
      const blank = await gradeShort(q, 'I do not know.');
      check('key-points-discriminate', blank.score === 0, `an empty answer scores ${blank.score}`);
    }
  }
  if (q.kind === 'furps') {
    need(Array.isArray(q.items) && q.items.length >= 3, 'furps needs at least 3 requirements');
    need((q.items || []).every((i) => FURPS_CATEGORIES.includes(i.answer) && i.text), `each item needs text and an answer from: ${FURPS_CATEGORIES.join(', ')}`);
  }
  if (q.kind === 'diagram') {
    need(['class', 'usecase'].includes(q.diagramType), 'diagramType must be class or usecase');
    need(typeof q.scenario === 'string' && q.scenario.length > 40, 'scenario is required');
    need(q.expected && typeof q.expected === 'object', 'expected model is required');
    need(q.modelDiagram && Array.isArray(q.modelDiagram.nodes), 'modelDiagram is required');
    if (q.expected && q.modelDiagram) {
      const g = gradeDiagram(q, q.modelDiagram);
      check('model-diagram-self-check', near(g.score, q.marks), `model diagram scores ${g.score}/${q.marks}${g.items.filter((i) => !i.ok && i.max > 0).map((i) => ` [${i.label}: ${i.detail}]`).join('')}`);
      const empty = gradeDiagram(q, { nodes: [], edges: [] });
      check('criteria-discriminate', empty.score === 0, `an empty diagram scores ${empty.score}`);
    }
  }

  return { ok: errors.length === 0, errors, warnings, checks, validatedAt: new Date().toISOString() };
}

async function validateProgramming(q, { runner, skipExecution, check, need, warnings }) {
  need(typeof q.scenario === 'string' && q.scenario.trim().length >= 60, 'scenario must describe a realistic situation (≥60 chars)');
  need(Array.isArray(q.requirements) && q.requirements.length >= 2, 'at least two explicit requirements are required');
  need(Array.isArray(q.constraints), 'constraints array is required (may be empty)');
  need(typeof q.outputFormat === 'string' && q.outputFormat.length > 5, 'outputFormat must state the expected output');
  need(typeof q.referenceSolution === 'string' && /int\s+main\s*\(/.test(q.referenceSolution), 'referenceSolution must be a complete program');
  const tests = q.tests || [];
  need(tests.length >= 2, 'at least two test cases are required');
  need(tests.some((t) => !t.hidden), 'at least one visible (sample) test is required');
  need(tests.some((t) => t.hidden), 'at least one hidden test is required');
  need(new Set(tests.map((t) => t.name)).size === tests.length, 'test names must be unique');
  need(tests.every((t) => typeof t.expected === 'string' && t.expected.trim().length > 0 && t.marks > 0), 'every test needs non-empty expected output and marks > 0');
  const rubric = q.rubric || [];
  need(rubric.length >= 2, 'at least two rubric criteria are required (required OOP constructs)');
  need(rubric.every((r) => r.id && r.criterion && r.marks > 0 && r.check && r.concept), 'each rubric criterion needs id, criterion, marks, check, concept');
  const total = tests.reduce((s, t) => s + t.marks, 0) + rubric.reduce((s, r) => s + r.marks, 0);
  check('marks-sum', near(total, q.marks), `tests + rubric = ${total}, marks = ${q.marks}`);
  const testShare = tests.reduce((s, t) => s + t.marks, 0) / q.marks;
  if (testShare > 0.75) warnings.push('More than 75% of marks come from output tests');
  if (testShare < 0.3) warnings.push('Less than 30% of marks come from output tests');
  for (const r of rubric) {
    try { if (r.check.pattern) new RegExp(r.check.pattern, r.check.flags ?? 'm'); } catch (e) { need(false, `rubric ${r.id} has an invalid regex: ${e.message}`); }
    if (r.check.type === 'tests') need((r.check.names || []).every((n) => tests.some((t) => t.name === n)), `rubric ${r.id} references unknown tests`);
  }
  if (skipExecution || !runner) return;

  // The reference solution must earn full marks through the real grader.
  const ref = await evaluateProgramming(q, q.referenceSolution, runner);
  check('reference-compiles', ref.compiled, ref.compiled ? 'ok' : ref.compile.stderr.split('\n').filter((l) => l.includes('error')).slice(0, 2).join(' | '));
  const warn = ref.compile?.stderr && /warning:/.test(ref.compile.stderr);
  if (warn) warnings.push(`reference solution has compiler warnings: ${ref.compile.stderr.split('\n').find((l) => l.includes('warning:'))}`);
  check('reference-full-marks', near(ref.score, q.marks), `reference scores ${ref.score}/${q.marks}${ref.items.filter((i) => !i.ok).map((i) => ` [${i.label}: ${i.detail}]`).join('')}`);
  // Visible sample I/O in the statement must be consistent with the tests.
  for (const s of q.sampleIO || []) {
    const t = tests.find((x) => (x.input || '') === (s.input || '') && !x.hidden);
    check('sample-consistent', !!t && compareOutput(t.expected, s.output).pass, t ? 'sample matches a visible test' : 'sample I/O has no matching visible test');
  }
  // Tests must discriminate: the starter code (or an empty program) must not pass.
  const baseline = q.starterCode && q.starterCode.trim() ? q.starterCode : '#include <iostream>\nint main() { return 0; }\n';
  const base = await evaluateProgramming(q, baseline, runner);
  check('tests-discriminate', base.score <= q.marks * 0.5, `starter/empty program scores ${base.score}/${q.marks}`);
}
