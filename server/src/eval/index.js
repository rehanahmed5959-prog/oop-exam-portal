import { evaluateProgramming } from './programming.js';
import { gradeMcq, gradeOutput, gradeShort, gradeFurps, gradeDiagram } from './theory.js';

/** Evaluate any question kind. Returns {score, maxScore, items, ...}. */
export async function evaluate(q, answer, { runner, aiJudge } = {}) {
  switch (q.kind) {
    case 'programming': return evaluateProgramming(q, typeof answer === 'string' ? answer : answer?.code ?? '', runner);
    case 'mcq': return gradeMcq(q, answer);
    case 'output': return gradeOutput(q, typeof answer === 'string' ? answer : answer?.text ?? '');
    case 'short': return gradeShort(q, typeof answer === 'string' ? answer : answer?.text ?? '', { aiJudge });
    case 'furps': return gradeFurps(q, answer || {});
    case 'diagram': return gradeDiagram(q, answer || { nodes: [], edges: [] });
    default: throw new Error(`Unknown question kind ${q.kind}`);
  }
}
