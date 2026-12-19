// Evaluates a C++ submission against a programming question:
// compilation, test cases (objective), rubric checks (required OOP constructs),
// and a memory check (AddressSanitizer/LeakSanitizer when the runner supports it).
import { sourceViews, compareOutput, evalCheck, isDynamicCheck, memoryHeuristic } from './code.js';
import { topicById } from '../syllabus.js';

const round = (x) => Math.round(x * 100) / 100;
const MAX_CODE = 64 * 1024;

function statusMessage(run) {
  switch (run.status) {
    case 'timeout': return 'Time limit exceeded: the program did not finish (check loops and input reading).';
    case 'runtime_error': return `Runtime error${run.signalName ? `: ${run.signalName}` : ''}.`;
    case 'nonzero_exit': return `Program exited with code ${run.exitCode}.`;
    case 'output_limit': return 'Output limit exceeded (64 KB): possible infinite loop printing output.';
    case 'memory_error': return 'Memory error detected while running.';
    case 'memory_limit': return run.stderr || 'Memory limit exceeded.';
    default: return null;
  }
}

function summarizeSanitizer(stderr) {
  const lines = String(stderr || '').split('\n');
  const err = lines.find((l) => /ERROR: (AddressSanitizer|LeakSanitizer)|runtime error:/.test(l)) || '';
  const sum = lines.find((l) => l.startsWith('SUMMARY:')) || '';
  return (err.replace(/^==\d+==/, '').trim() + (sum ? ` — ${sum.replace('SUMMARY: ', '')}` : '')).trim();
}

/**
 * @param {object} q full question (with tests and rubric)
 * @param {string} code student source
 * @param {object} runner runner adapter
 */
export async function evaluateProgramming(q, code, runner) {
  if (typeof code !== 'string' || !code.trim()) {
    return { score: 0, maxScore: q.marks, compiled: false, items: [{ kind: 'compile', label: 'Submission', ok: false, marks: 0, max: q.marks, detail: 'No code was submitted.' }], summary: summaryFrom([], q, false), tests: [] };
  }
  if (code.length > MAX_CODE) throw Object.assign(new Error('Code is larger than 64 KB'), { status: 413 });

  const tests = q.tests || [];
  const exec = await runner.runMany({ code, inputs: tests.map((t) => t.input || ''), timeLimitMs: q.timeLimitMs });
  const compiled = exec.compile.ok;
  const items = [];
  const testResults = {};
  const testReports = [];

  // 1. Objective test cases
  tests.forEach((t, i) => {
    const run = exec.runs[i];
    let ok = false, detail;
    if (!compiled) detail = 'Not run: the program did not compile.';
    else if (run.status !== 'ok' && run.status !== 'nonzero_exit') detail = statusMessage(run);
    else {
      const cmp = compareOutput(run.stdout, t.expected);
      ok = cmp.pass;
      // Hidden tests never quote their expected output, or students could reconstruct it line by line.
      if (!ok) detail = t.hidden
        ? `Output does not match the expected output${cmp.firstDiff ? ` (first difference on line ${cmp.firstDiff.line})` : ''}. Check edge cases the samples do not show.`
        : cmp.firstDiff ? `Line ${cmp.firstDiff.line}: expected "${cmp.firstDiff.expected}" but got "${cmp.firstDiff.actual}".` : 'Output does not match.';
      else if (run.status === 'nonzero_exit') detail = `Output correct (exit code ${run.exitCode}).`;
    }
    testResults[t.name] = ok;
    testReports.push({
      name: t.name, hidden: !!t.hidden, ok, marks: ok ? t.marks : 0, max: t.marks,
      input: t.hidden ? null : t.input, expected: t.hidden ? null : t.expected,
      actual: t.hidden ? null : run?.stdout ?? null, stderr: run?.stderr ? run.stderr.slice(0, 2000) : '',
      status: run?.status ?? 'not_run', timeMs: run?.timeMs ?? null, memoryKb: run?.memoryKb ?? null, detail,
    });
    items.push({ kind: 'test', label: `Test: ${t.label || t.name}${t.hidden ? ' (hidden)' : ''}`, ok, marks: ok ? t.marks : 0, max: t.marks, detail: ok ? (detail || 'Output matches.') : detail, concept: t.concept });
  });

  // 2. Memory check
  let memory = { ok: false, checked: false, detail: 'Not checked' };
  const needsMemory = (q.rubric || []).some((r) => JSON.stringify(r.check).includes('"memory"'));
  if (needsMemory && compiled) {
    if (runner.supportsSanitizers) {
      const memInputs = tests.filter((t) => t.memory !== false).map((t) => t.input || '');
      const san = await runner.runMany({ code, inputs: memInputs.length ? memInputs : [''], sanitize: true, timeLimitMs: (q.timeLimitMs || 3000) * 3 });
      const bad = san.runs.find((r) => r.status === 'memory_error');
      const crashed = san.runs.find((r) => r.status === 'runtime_error');
      memory = bad
        ? { ok: false, checked: true, detail: summarizeSanitizer(bad.stderr) || 'Sanitizer reported a memory error.' }
        : crashed ? { ok: false, checked: true, detail: `Program crashed under the memory checker: ${summarizeSanitizer(crashed.stderr) || crashed.signalName || 'runtime error'}` }
          : { ok: true, checked: true, detail: 'No leaks, double deletes or invalid accesses detected by AddressSanitizer/LeakSanitizer.' };
    } else {
      const h = memoryHeuristic(code);
      memory = { ok: h.ok, checked: true, heuristic: true, detail: `Static check only (sanitizers unavailable on this compiler service): ${h.detail}` };
    }
  }

  // A program that passes no test (for example an empty main) trivially has no leaks; that is not evidence of
  // correct memory management, so it earns no memory marks.
  if (memory.ok && tests.length && !Object.values(testResults).some(Boolean)) {
    memory = { ...memory, ok: false, detail: 'Memory marks need a working program: no test passed, so a clean memory check proves nothing yet.' };
  }

  // 3. Rubric (required constructs / requirements that output alone cannot prove)
  const views = sourceViews(code);
  for (const r of q.rubric || []) {
    const dynamic = isDynamicCheck(r.check);
    let ok = false, earned = 0;
    try { ok = evalCheck(r.check, { views, testResults, memory }); } catch { ok = false; }
    if (ok) earned = compiled ? r.marks : (dynamic ? 0 : r.marks * 0.5);
    let detail = ok ? (r.feedbackPass || 'Requirement met.') : (r.feedbackFail || 'Requirement not met.');
    if (ok && !compiled && !dynamic) detail += ' (half credit: the program does not compile)';
    if (JSON.stringify(r.check).includes('"memory"')) detail = `${detail} ${memory.detail}`.trim();
    items.push({ kind: 'rubric', id: r.id, label: r.criterion, ok, marks: round(earned), max: r.marks, detail, concept: r.concept });
  }

  const score = round(items.reduce((s, it) => s + it.marks, 0));
  return {
    score: Math.min(score, q.marks), maxScore: q.marks, compiled,
    compile: { ok: compiled, stderr: exec.compile.stderr, timeMs: exec.compile.timeMs },
    memory, tests: testReports, items,
    summary: summaryFrom(items, q, compiled, exec.compile.stderr),
  };
}

/** Plain-language feedback built from rubric and test results (deterministic, no AI). */
export function summaryFrom(items, q, compiled, compileStderr = '') {
  const correct = items.filter((i) => i.ok).map((i) => i.label);
  const incorrect = items.filter((i) => !i.ok).map((i) => ({ label: i.label, why: i.detail, concept: i.concept }));
  const concepts = [...new Set(incorrect.map((i) => i.concept).filter(Boolean))].map((id) => topicById[id]?.name || id);
  const next = [];
  if (!compiled) {
    const firstErr = String(compileStderr).split('\n').find((l) => /error:/.test(l));
    next.push(`Fix the compilation error first${firstErr ? `: ${firstErr.trim()}` : ''}. Code that does not compile cannot earn test marks.`);
  }
  const failedTests = items.filter((i) => i.kind === 'test' && !i.ok);
  if (compiled && failedTests.length) next.push('Compare your output with the expected output format character by character (labels, spacing, line order).');
  if (incorrect.some((i) => i.label && /memory|leak|delete/i.test(i.label))) next.push('Match every new with delete and every new[] with delete[]; give classes that own memory a destructor (and a deep copy constructor/assignment if they are copied).');
  if (concepts.length) next.push(`Revise: ${concepts.join(', ')} — then retry this question or a similar one.`);
  if (!incorrect.length) next.push('Full marks. Try a harder difficulty or an Examination Level question on this topic.');
  return { correct, incorrect, concepts, next };
}
