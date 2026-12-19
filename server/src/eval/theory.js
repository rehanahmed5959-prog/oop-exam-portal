// Grading for non-programming question kinds.
import { normalizeOutput } from './code.js';

const round = (x) => Math.round(x * 100) / 100;
const norm = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const words = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9+#]+/g, ' ').trim();

// ---------------- MCQ ----------------
export function gradeMcq(q, answer) {
  const expected = [].concat(q.answer).sort();
  const given = [].concat(answer ?? []).map(Number).filter((n) => !Number.isNaN(n)).sort();
  const ok = given.length === expected.length && given.every((v, i) => v === expected[i]);
  return {
    score: ok ? q.marks : 0, maxScore: q.marks,
    items: [{ kind: 'mcq', label: 'Selected answer', ok, marks: ok ? q.marks : 0, max: q.marks, detail: ok ? 'Correct.' : `Correct answer: ${expected.map((i) => q.options[i]).join('; ')}`, concept: q.topics[0] }],
    explanation: q.explanation,
  };
}

// ---------------- Output prediction ----------------
export function gradeOutput(q, answer) {
  const a = normalizeOutput(answer).split('\n').map((l) => l.trim()).filter((l, i, arr) => l || i < arr.length - 1);
  const e = normalizeOutput(q.expectedOutput).split('\n').map((l) => l.trim());
  const exact = a.join('\n') === e.join('\n');
  // Partial credit per correct line in the correct position (lab tasks mark line by line).
  let correctLines = 0;
  e.forEach((l, i) => { if ((a[i] ?? '') === l) correctLines++; });
  const frac = exact ? 1 : (q.partialCredit === false ? 0 : correctLines / Math.max(e.length, a.length));
  const score = round(q.marks * frac);
  return {
    score, maxScore: q.marks,
    items: [{ kind: 'output', label: 'Predicted output', ok: exact, marks: score, max: q.marks, detail: exact ? 'Exactly right.' : `${correctLines} of ${e.length} lines correct.`, concept: q.topics[0] }],
    expectedOutput: q.expectedOutput, explanation: q.explanation,
  };
}

// ---------------- Written answers ----------------
function matchesAlt(text, alt, raw = '') {
  if (alt.startsWith('/') && alt.lastIndexOf('/') > 0) {
    const last = alt.lastIndexOf('/');
    return new RegExp(alt.slice(1, last), alt.slice(last + 1) || 'i').test(text);
  }
  const w = words(alt);
  // Symbol-only keywords (::, <<, &, %) vanish when normalised: match them against the raw answer instead.
  if (!w) return alt.trim().length > 0 && raw.toLowerCase().includes(alt.trim().toLowerCase());
  return (' ' + text + ' ').includes(' ' + w + ' ') || text.includes(w);
}

/**
 * keyPoints: [{ point, marks, keywords: [[alt, alt], [alt]] }] — a point is
 * awarded when every keyword group has at least one alternative present.
 * An optional `aiJudge` may supply per-point decisions; marks still come from keyPoints.
 */
export async function gradeShort(q, answer, { aiJudge } = {}) {
  const text = words(answer);
  const raw = String(answer ?? '');
  let decisions = null, aiUsed = false;
  if (aiJudge && text.length > 0) {
    try { decisions = await aiJudge(q, String(answer)); aiUsed = Array.isArray(decisions); } catch { decisions = null; }
  }
  const items = q.keyPoints.map((kp, i) => {
    const kw = kp.keywords.every((group) => group.some((alt) => matchesAlt(text, alt, raw)));
    const ok = aiUsed ? !!decisions[i]?.met : kw;
    return { kind: 'keypoint', label: kp.point, ok, marks: ok ? kp.marks : 0, max: kp.marks, detail: aiUsed ? (decisions[i]?.reason || '') : (ok ? 'Point covered.' : 'Point missing or not stated clearly.'), concept: kp.concept || q.topics[0] };
  });
  const score = round(Math.min(q.marks, items.reduce((s, it) => s + it.marks, 0)));
  return { score, maxScore: q.marks, items, modelAnswer: q.modelAnswer, markedBy: aiUsed ? 'ai' : 'keypoints' };
}

// ---------------- FURPS+ classification ----------------
export function gradeFurps(q, answer) {
  const per = q.marks / q.items.length;
  const items = q.items.map((it, i) => {
    const given = answer?.[i] ?? answer?.[String(i)];
    const ok = given === it.answer;
    return { kind: 'furps', label: it.text, ok, marks: ok ? per : 0, max: per, detail: ok ? `Correct: ${it.answer}.` : `You chose ${given || 'nothing'}; correct: ${it.answer}. ${it.why || ''}`.trim(), concept: 'furps' };
  });
  return { score: round(items.reduce((s, x) => s + x.marks, 0)), maxScore: q.marks, items: items.map((x) => ({ ...x, marks: round(x.marks), max: round(x.max) })) };
}

// ---------------- Diagrams ----------------
function parseMember(line) {
  const s = String(line || '').trim();
  if (!s) return null;
  const m = s.match(/^([+\-#~])?\s*(\/)?\s*([A-Za-z_~][\w~]*)\s*(\(([^)]*)\))?\s*(:\s*(.+))?$/);
  if (!m) return { raw: s, name: norm(s.replace(/[+\-#~]/, '').split(/[(:]/)[0]), visibility: s[0] === '+' || s[0] === '-' || s[0] === '#' ? s[0] : null, isMethod: s.includes('(') };
  return { raw: s, visibility: m[1] || null, name: norm(m[3]), isMethod: !!m[4], params: m[5] || '', type: m[7] ? norm(m[7].replace(/\{.*\}/, '')) : null, abstract: /\{abstract\}/i.test(s) };
}

function nameMatches(actual, exp) {
  const a = norm(actual);
  return [exp.name, ...(exp.aliases || [])].some((n) => norm(n) === a);
}

const STOP = new Set(['a', 'an', 'the', 'to', 'of', 'for', 'and', 'or', 'in', 'on', 'by', 'with']);
const tokens = (s) => words(s).split(' ').filter((w) => w && !STOP.has(w)).map((w) => w.replace(/(ing|es|s)$/, ''));
function useCaseMatches(actual, exp) {
  if (nameMatches(actual, exp)) return true;
  const a = new Set(tokens(actual));
  const candidates = [exp.name, ...(exp.aliases || [])];
  return candidates.some((c) => {
    const e = tokens(c);
    if (!e.length) return false;
    const hit = e.filter((t) => a.has(t)).length;
    return hit / e.length >= 0.75 && a.size <= e.length + 2;
  });
}

export function gradeClassDiagram(q, diagram) {
  const exp = q.expected;
  const w = q.weights || { classes: 0.25, members: 0.35, relationships: 0.4 };
  const nodes = (diagram?.nodes || []).filter((n) => n.kind === 'class');
  const edges = diagram?.edges || [];
  const items = [];
  const mapping = {}; // expected class name -> node
  for (const ec of exp.classes) {
    const node = nodes.find((n) => nameMatches(n.name, ec));
    if (node) mapping[ec.name] = node;
  }
  // classes
  const classMarks = q.marks * w.classes / exp.classes.length;
  for (const ec of exp.classes) {
    const node = mapping[ec.name];
    let ok = !!node, detail = node ? 'Class present.' : `Missing class ${ec.name}.`;
    if (node && ec.abstract !== undefined && !!node.abstract !== !!ec.abstract) { ok = false; detail = ec.abstract ? `${ec.name} should be marked abstract ({abstract} / italic name).` : `${ec.name} should not be abstract.`; }
    items.push({ kind: 'class', label: `Class ${ec.name}${ec.abstract ? ' (abstract)' : ''}`, ok, marks: ok ? (classMarks) : (node ? (classMarks / 2) : 0), max: (classMarks), detail, concept: 'uml-class' });
  }
  // members
  const allMembers = exp.classes.flatMap((ec) => [...(ec.attributes || []).map((m) => ({ ...m, cls: ec.name, isMethod: false })), ...(ec.methods || []).map((m) => ({ ...m, cls: ec.name, isMethod: true }))]);
  const memberMarks = allMembers.length ? q.marks * w.members / allMembers.length : 0;
  for (const em of allMembers) {
    const node = mapping[em.cls];
    const list = node ? (em.isMethod ? node.methods : node.attributes) || [] : [];
    const parsed = list.map(parseMember).filter(Boolean);
    const found = parsed.find((p) => [em.name, ...(em.aliases || [])].some((n) => norm(n) === p.name));
    let frac = 0, detail;
    if (!found) detail = `Missing ${em.isMethod ? 'operation' : 'attribute'} ${em.name} in ${em.cls}.`;
    else {
      frac = 1; const probs = [];
      if (em.visibility && found.visibility !== em.visibility) { frac -= 0.5; probs.push(`visibility should be ${em.visibility}`); }
      if (em.type && found.type && norm(em.type) !== found.type) { frac -= 0.25; probs.push(`type should be ${em.type}`); }
      if (em.type && !found.type && !em.isMethod) { frac -= 0.25; probs.push(`write the type (${em.name} : ${em.type})`); }
      detail = probs.length ? `Present, but ${probs.join(', ')}.` : 'Correct.';
    }
    items.push({ kind: 'member', label: `${em.cls}: ${em.visibility || ''}${em.name}${em.isMethod ? '()' : ''}`, ok: frac === 1, marks: (memberMarks * Math.max(frac, 0)), max: (memberMarks), detail, concept: 'uml-class' });
  }
  // relationships
  const relMarks = q.marks * w.relationships / exp.relationships.length;
  const idToNode = Object.fromEntries(nodes.map((n) => [n.id, n]));
  for (const er of exp.relationships) {
    const fromNode = mapping[er.from], toNode = mapping[er.to];
    const candidates = edges.filter((e) => {
      const f = idToNode[e.from], t = idToNode[e.to];
      return f && t && ((f === fromNode && t === toNode) || (f === toNode && t === fromNode));
    });
    const undirected = er.type === 'association';
    const exact = candidates.find((e) => e.type === er.type && (idToNode[e.from] === fromNode || undirected));
    const reversed = candidates.find((e) => e.type === er.type && idToNode[e.from] === toNode);
    const wrongType = candidates[0];
    let frac = 0, detail;
    const relName = { generalization: 'generalisation (hollow triangle at the base class)', aggregation: 'aggregation (hollow diamond at the whole)', composition: 'composition (filled diamond at the whole)', association: 'association (solid line)', dependency: 'dependency (dashed arrow)' }[er.type];
    if (exact) {
      frac = 1; detail = 'Correct.';
      const multAtTo = idToNode[exact.from] === fromNode ? exact.toMult : exact.fromMult;
      if (er.multiplicity && norm(multAtTo) !== norm(er.multiplicity)) { frac = 0.75; detail = `Correct type; multiplicity at ${er.to} should be ${er.multiplicity}.`; }
    } else if (reversed) { frac = 0.5; detail = `Right relationship type but drawn in the wrong direction: ${relName}.`; }
    else if (wrongType) { frac = 0.25; detail = `${er.from}–${er.to} should be ${relName}, not ${wrongType.type}.`; }
    else detail = `Missing ${relName} between ${er.from} and ${er.to}.`;
    items.push({ kind: 'relationship', label: `${er.from} → ${er.to}: ${er.type}`, ok: frac === 1, marks: (relMarks * frac), max: (relMarks), detail, concept: er.type === 'generalization' ? 'inheritance' : 'relationships' });
  }
  return finishDiagram(q, items);
}

export function gradeUseCaseDiagram(q, diagram) {
  const exp = q.expected;
  const nodes = diagram?.nodes || [];
  const edges = diagram?.edges || [];
  const actors = nodes.filter((n) => n.kind === 'actor');
  const ucs = nodes.filter((n) => n.kind === 'usecase');
  const systems = nodes.filter((n) => n.kind === 'system');
  const w = q.weights || { actors: 0.2, useCases: 0.35, links: 0.45 };
  const items = [];
  const aMap = {}, uMap = {};
  for (const ea of exp.actors) { const n = actors.find((x) => nameMatches(x.name, ea)); if (n) aMap[ea.name] = n; }
  for (const eu of exp.useCases) { const n = ucs.find((x) => useCaseMatches(x.name, eu)); if (n) uMap[eu.name] = n; }
  const am = q.marks * w.actors / exp.actors.length;
  for (const ea of exp.actors) items.push({ kind: 'actor', label: `Actor: ${ea.name}`, ok: !!aMap[ea.name], marks: aMap[ea.name] ? (am) : 0, max: (am), detail: aMap[ea.name] ? 'Present.' : `Missing actor ${ea.name}.`, concept: 'use-case' });
  const um = q.marks * w.useCases / exp.useCases.length;
  for (const eu of exp.useCases) items.push({ kind: 'usecase', label: `Use case: ${eu.name}`, ok: !!uMap[eu.name], marks: uMap[eu.name] ? (um) : 0, max: (um), detail: uMap[eu.name] ? 'Present.' : `Missing use case "${eu.name}" (verb–noun phrase).`, concept: 'use-case' });
  const links = [
    ...(exp.associations || []).map((l) => ({ ...l, type: 'association', a: aMap[l.actor], b: uMap[l.useCase], label: `${l.actor} — ${l.useCase}`, directional: false })),
    ...(exp.includes || []).map((l) => ({ ...l, type: 'include', a: uMap[l.from], b: uMap[l.to], label: `${l.from} «include» ${l.to}`, directional: true })),
    ...(exp.extends || []).map((l) => ({ ...l, type: 'extend', a: uMap[l.from], b: uMap[l.to], label: `${l.from} «extend» ${l.to}`, directional: true })),
    ...(exp.generalizations || []).map((l) => ({ ...l, type: 'generalization', a: aMap[l.from] || uMap[l.from], b: aMap[l.to] || uMap[l.to], label: `${l.from} ▷ ${l.to}`, directional: true })),
  ];
  const lm = links.length ? q.marks * w.links / links.length : 0;
  for (const l of links) {
    const forward = edges.find((e) => e.from === l.a?.id && e.to === l.b?.id);
    const backward = edges.find((e) => e.from === l.b?.id && e.to === l.a?.id);
    let frac = 0, detail;
    if (!l.a || !l.b) detail = 'Cannot connect: an element is missing.';
    else if (forward && forward.type === l.type) { frac = 1; detail = 'Correct.'; }
    else if (backward && backward.type === l.type) { frac = l.directional ? 0.5 : 1; detail = l.directional ? 'Correct type but wrong direction.' : 'Correct.'; }
    else if (forward || backward) { frac = 0.25; detail = `Should be ${l.type}, not ${(forward || backward).type}.`; }
    else detail = `Missing ${l.type}.`;
    items.push({ kind: 'link', label: l.label, ok: frac === 1, marks: (lm * frac), max: (lm), detail, concept: 'use-case' });
  }
  if (exp.system) {
    const inside = systems.length > 0;
    items.push({ kind: 'system', label: 'System boundary', ok: inside, marks: 0, max: 0, detail: inside ? 'System boundary drawn.' : 'Draw the system boundary (rectangle named after the system) around the use cases.', concept: 'use-case' });
  }
  return finishDiagram(q, items);
}

function finishDiagram(q, items) {
  // Marks are awarded for required elements only (lab marking style); extra elements are not penalised.
  // Item marks are summed unrounded and rounded once, so many small items cannot drift from the total.
  const score = round(Math.min(q.marks, items.reduce((s, i) => s + i.marks, 0)));
  const shown = items.map((i) => ({ ...i, marks: round(i.marks), max: round(i.max) }));
  return { score, maxScore: q.marks, items: shown, modelDiagram: q.modelDiagram || null, explanation: q.explanation };
}

export function gradeDiagram(q, answer) {
  return q.diagramType === 'usecase' ? gradeUseCaseDiagram(q, answer) : gradeClassDiagram(q, answer);
}
