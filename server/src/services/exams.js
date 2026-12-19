// Exam simulator service: paper generation, autosave, server-enforced deadline, grading and results.
import { evaluate } from '../eval/index.js';
import { publicView, redactResult } from './bank.js';
import { validateAnswer } from './practice.js';
import { topicById, topicIdsOfTrack, KINDS, KIND_TRACK } from '../syllabus.js';
import { isInfraError } from '../compiler/errors.js';

const now = () => new Date().toISOString();
const err = (status, message, extra = {}) => Object.assign(new Error(message), { status, ...extra });
const round = (x) => Math.round(x * 100) / 100;
const GRACE_MS = 5000;           // network latency allowance for the final autosave
const STUCK_GRADING_MS = 120000; // re-grade if a server restart interrupted grading

// Examination blueprints. The lab and theory exams are separate papers with
// separate syllabi: a paper never mixes programming tasks with theory items.
export const PRESETS = {
  lab: {
    track: 'lab', title: 'Lab examination', durationMin: 150,
    sections: [
      { id: 'A', name: 'Section A – Programming tasks', kinds: ['programming'], count: 2, marks: 20, difficulties: ['easy', 'intermediate'] },
      { id: 'B', name: 'Section B – Examination-level task', kinds: ['programming'], count: 1, marks: 30, difficulties: ['advanced', 'exam'] },
    ],
  },
  theory: {
    track: 'theory', title: 'Theory examination', durationMin: 90,
    sections: [
      { id: 'A', name: 'Section A – Multiple choice', kinds: ['mcq'], count: 10, marks: 10 },
      { id: 'B', name: 'Section B – Output prediction', kinds: ['output'], count: 2, marks: 8 },
      { id: 'C', name: 'Section C – Written answers and FURPS+', kinds: ['short', 'furps'], count: 3, marks: 15 },
      { id: 'D', name: 'Section D – UML and use case diagrams', kinds: ['diagram'], count: 1, marks: 10 },
    ],
  },
};
// Exams created before the syllabi were separated used these presets.
const LEGACY_TRACK = { programming: 'lab', theory: 'theory', mixed: null };
export const examTrack = (config = {}) => config.track ?? (config.preset in PRESETS ? PRESETS[config.preset].track : LEGACY_TRACK[config.preset] ?? null);

const DIFF = ['easy', 'intermediate', 'advanced', 'exam'];
function normalizeConfig(input = {}) {
  if (input.preset && !PRESETS[input.preset]) throw err(400, 'Choose the lab paper or the theory paper: the two exams are separate.');
  const preset = PRESETS[input.preset] || PRESETS[input.track] || PRESETS.lab;
  const track = preset.track;
  const durationMin = Math.round(Number(input.durationMin ?? preset.durationMin));
  if (!(durationMin >= 5 && durationMin <= 240)) throw err(400, 'Duration must be between 5 and 240 minutes');
  const trackTopics = topicIdsOfTrack(track);
  const other = (input.topics || []).filter((t) => !trackTopics.includes(t));
  if (other.length) throw err(400, `Not part of the ${track} syllabus: ${other.join(', ')}. The lab and theory exams have separate topics.`);
  const topics = [...new Set(input.topics || [])];
  const sections = (input.sections || preset.sections).map((s, i) => {
    const count = Math.round(Number(s.count));
    const marks = Number(s.marks);
    if (!(count >= 1 && count <= 15)) throw err(400, 'Each section needs 1–15 questions');
    if (!(marks > 0 && marks <= 200)) throw err(400, 'Section marks must be between 1 and 200');
    const kinds = (s.kinds || []).filter((k) => KINDS.includes(k));
    if (!kinds.length) throw err(400, 'Each section needs at least one question type');
    if (kinds.some((k) => KIND_TRACK[k] !== track)) throw err(400, `The ${track} paper can only contain ${track === 'lab' ? 'programming tasks' : 'theory question types'}.`);
    const difficulties = (s.difficulties || []).filter((d) => DIFF.includes(d));
    return { id: s.id || String.fromCharCode(65 + i), name: String(s.name || `Section ${String.fromCharCode(65 + i)}`).slice(0, 80), kinds, count, marks, ...(difficulties.length ? { difficulties } : {}) };
  });
  if (sections.length > 6) throw err(400, 'At most 6 sections');
  const difficulties = (input.difficulties || []).filter((d) => DIFF.includes(d));
  return { preset: input.preset || track, track, title: String(input.title || preset.title).slice(0, 100), durationMin, topics, difficulties, sections };
}

/** Split section marks across questions in half-mark steps, proportional to each question's own weight. */
function allocateMarks(total, weights) {
  const sum = weights.reduce((s, w) => s + w, 0);
  const raw = weights.map((w) => (total * w) / sum);
  const out = raw.map((x) => Math.floor(x * 2) / 2);
  let left = round(total - out.reduce((s, x) => s + x, 0));
  const order = raw.map((x, i) => [x - out[i], i]).sort((a, b) => b[0] - a[0]);
  for (let k = 0; left > 0.001 && k < order.length * 4; k++) { out[order[k % order.length][1]] += 0.5; left = round(left - 0.5); }
  return out;
}

export function createExamService(db, { bank, runner, ai, log = () => {} }) {
  async function load(userId, id) {
    const e = await db.get('SELECT * FROM exams WHERE id = ? AND user_id = ?', [id, userId]);
    if (!e) throw err(404, 'Exam not found');
    return { ...e, config: JSON.parse(e.config), questions: JSON.parse(e.questions), answers: JSON.parse(e.answers), flags: JSON.parse(e.flags), visited: JSON.parse(e.visited), result: e.result ? JSON.parse(e.result) : null };
  }

  /** Lazily enforce the deadline and recover interrupted grading. Returns the up-to-date exam. */
  async function enforce(userId, e) {
    const t = Date.now();
    if (e.status === 'in_progress' && t > Date.parse(e.ends_at) + GRACE_MS) {
      await finalize(userId, e, 'timeout');
      return load(userId, e.id);
    }
    if (e.status === 'grading' && t - Date.parse(e.saved_at || e.started_at) > STUCK_GRADING_MS) {
      await db.run("UPDATE exams SET status = 'in_progress' WHERE id = ? AND status = 'grading'", [e.id]);
      await finalize(userId, { ...e, status: 'in_progress' }, e.submit_reason || 'timeout');
      return load(userId, e.id);
    }
    return e;
  }

  async function finalize(userId, e, reason) {
    // Atomic state change: only one request can move an exam into grading.
    const claim = await db.run("UPDATE exams SET status = 'grading', submit_reason = ?, saved_at = ? WHERE id = ? AND status = 'in_progress'", [reason, now(), e.id]);
    if (!claim.changes) return;
    const fresh = await load(userId, e.id);
    const submittedAt = reason === 'timeout' ? new Date(Math.min(Date.now(), Date.parse(fresh.ends_at))).toISOString() : now();
    const questionResults = [];
    await db.run('DELETE FROM attempts WHERE exam_id = ?', [e.id]); // idempotent if a previous grading run was interrupted
    for (const item of fresh.questions) {
      const q = await bank.get(item.id, item.version);
      const answer = fresh.answers[item.id];
      let result;
      const answered = answer != null && !(typeof answer === 'object' && !Array.isArray(answer) && Object.keys(answer).length === 0)
        && !(q.kind === 'programming' && (!answer.code || answer.code.trim() === (q.starterCode || '').trim()))
        && !((q.kind === 'short' || q.kind === 'output') && !String(answer.text || '').trim())
        && !(q.kind === 'diagram' && !(answer.nodes || []).length);
      if (!answered) {
        result = { score: 0, maxScore: q.marks, items: [{ kind: 'unanswered', label: 'Not answered', ok: false, marks: 0, max: q.marks, detail: 'No answer was submitted for this question.', concept: q.topics[0] }] };
      } else {
        result = await gradeOrPend(userId, e.id, q, answer);
      }
      const scaled = round((result.score / (result.maxScore || q.marks)) * item.marks);
      const ins = await db.run(`INSERT INTO attempts (user_id, question_id, question_version, mode, exam_id, answer, score, max_score, result, time_taken_sec, solution_revealed, created_at)
        VALUES (?, ?, ?, 'exam', ?, ?, ?, ?, ?, NULL, 0, ?)`, [userId, q.id, q.version, e.id, JSON.stringify(answer ?? null), result.score, result.maxScore, JSON.stringify(result), submittedAt]);
      questionResults.push({ id: q.id, title: q.title, kind: q.kind, section: item.section, topics: q.topics, marks: item.marks, score: result.pending ? 0 : scaled, answered, attemptId: ins.lastId, compiled: result.compiled ?? null, pending: !!result.pending, infrastructure: result.infrastructureError || null });
    }
    const result = summarize(fresh, questionResults, submittedAt, reason);
    await db.run("UPDATE exams SET status = 'submitted', submitted_at = ?, score = ?, result = ? WHERE id = ?", [submittedAt, result.score, JSON.stringify(result), e.id]);
  }

  /**
   * Grade one answer. If the compiler service (or the grader) fails, the answer is NOT marked wrong:
   * it is stored as "pending re-marking", recorded as an infrastructure event, and excluded from the score.
   */
  async function gradeOrPend(userId, examId, q, answer) {
    try {
      return await evaluate(q, q.kind === 'programming' ? answer.code : answer, { runner, aiJudge: ai?.judgeShort });
    } catch (ex) {
      const infra = isInfraError(ex);
      log(`Exam ${examId} q ${q.id}: ${infra ? `compiler ${ex.provider || ''} ${ex.code} ${ex.detail}` : `grading error ${ex.message}`}`);
      const code = infra ? ex.code : 'grading_error';
      await db.run('INSERT INTO infra_events (user_id, exam_id, question_id, context, provider, code, detail, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [userId, examId, q.id, 'exam', infra ? ex.provider : null, code, String(infra ? ex.detail : ex.message).slice(0, 300), now()]);
      return {
        score: 0, maxScore: q.marks, pending: true, infrastructureError: { code, provider: infra ? ex.provider : null, at: now() },
        items: [{ kind: 'pending', label: 'Awaiting marking', ok: false, marks: 0, max: q.marks, concept: q.topics[0],
          detail: `${infra ? ex.message : 'The marking service failed.'} Your answer is saved and will be marked when the service recovers. This is not counted against you.` }],
      };
    }
  }

  /** Totals, sections and topics. Questions awaiting marking are excluded until they are marked. */
  function summarize(fresh, questionResults, submittedAt, reason) {
    const marked = questionResults.filter((r) => !r.pending);
    const score = round(marked.reduce((s, r) => s + r.score, 0));
    const pendingMarks = round(questionResults.filter((r) => r.pending).reduce((s, r) => s + r.marks, 0));
    const sections = fresh.config.sections.map((s) => {
      const qs = questionResults.filter((r) => r.section === s.id);
      return { id: s.id, name: s.name, score: round(qs.filter((r) => !r.pending).reduce((a, r) => a + r.score, 0)), max: round(qs.reduce((a, r) => a + r.marks, 0)), pendingMarks: round(qs.filter((r) => r.pending).reduce((a, r) => a + r.marks, 0)) };
    });
    const topicAgg = {};
    for (const r of marked) for (const t of r.topics) {
      topicAgg[t] ||= { topic: t, name: topicById[t]?.name || t, score: 0, max: 0 };
      topicAgg[t].score += r.score / r.topics.length; topicAgg[t].max += r.marks / r.topics.length;
    }
    const topics = Object.values(topicAgg).map((x) => ({ ...x, score: round(x.score), max: round(x.max), pct: x.max ? Math.round((x.score / x.max) * 100) : 0 })).sort((a, b) => a.pct - b.pct);
    const markedMax = round(fresh.max_score - pendingMarks);
    return {
      track: examTrack(fresh.config), score, maxScore: fresh.max_score,
      percentage: markedMax > 0 ? Math.round((score / markedMax) * 100) : 0,
      provisional: pendingMarks > 0, pendingMarks, pending: questionResults.filter((r) => r.pending).map((r) => r.id),
      sections, topics, questions: questionResults,
      durationSec: Math.round((Date.parse(submittedAt) - Date.parse(fresh.started_at)) / 1000), submitReason: reason,
      unanswered: questionResults.filter((r) => !r.answered).length,
      revise: topics.filter((t) => t.pct < 60).map((t) => t.name),
    };
  }

  /** Re-mark answers that are pending because of an earlier service failure. Safe to call repeatedly. */
  async function remark(userId, id) {
    const e = await load(userId, id);
    if (e.status !== 'submitted' || !e.result?.pending?.length) return { remarked: 0, stillPending: e.result?.pending?.length || 0 };
    const questionResults = e.result.questions.map((r) => ({ ...r }));
    let remarked = 0, lastError = null;
    for (const r of questionResults.filter((x) => x.pending)) {
      const a = await db.get('SELECT * FROM attempts WHERE id = ?', [r.attemptId]);
      const q = await bank.get(r.id, a.question_version);
      let result;
      try {
        result = await evaluate(q, q.kind === 'programming' ? JSON.parse(a.answer).code : JSON.parse(a.answer), { runner, aiJudge: ai?.judgeShort });
      } catch (ex) { lastError = ex; break; } // still down: stop, keep the rest pending
      await db.run('UPDATE attempts SET score = ?, max_score = ?, result = ? WHERE id = ?', [result.score, result.maxScore, JSON.stringify(result), a.id]);
      await db.run("UPDATE infra_events SET resolved_at = ?, resolution = 'remarked' WHERE exam_id = ? AND question_id = ? AND resolved_at IS NULL", [now(), id, r.id]);
      Object.assign(r, { pending: false, infrastructure: null, compiled: result.compiled ?? null, score: round((result.score / (result.maxScore || q.marks)) * r.marks), remarkedAt: now() });
      remarked++;
    }
    const summary = summarize(e, questionResults, e.submitted_at, e.submit_reason);
    await db.run('UPDATE exams SET score = ?, result = ? WHERE id = ?', [summary.score, JSON.stringify(summary), id]);
    if (lastError && !remarked) throw lastError;
    return { remarked, stillPending: summary.pending.length };
  }

  function view(e) {
    const remainingSec = e.status === 'in_progress' ? Math.max(0, Math.round((Date.parse(e.ends_at) - Date.now()) / 1000)) : 0;
    return {
      id: e.id, title: e.title, track: examTrack(e.config), status: e.status, submitReason: e.submit_reason, config: e.config, startedAt: e.started_at, endsAt: e.ends_at,
      submittedAt: e.submitted_at, serverNow: now(), remainingSec, maxScore: e.max_score, score: e.score, savedAt: e.saved_at,
      answers: e.answers, flags: e.flags, visited: e.visited,
    };
  }

  return {
    PRESETS,
    async create(userId, input) {
      const active = await db.get("SELECT id, ends_at FROM exams WHERE user_id = ? AND status = 'in_progress' ORDER BY started_at DESC LIMIT 1", [userId]);
      if (active) {
        const e = await enforce(userId, await load(userId, active.id));
        if (e.status === 'in_progress') throw err(409, 'You already have an exam in progress. Finish or submit it first.', { examId: e.id });
      }
      const cfg = normalizeConfig(input);
      if (!runner && cfg.sections.some((s) => s.kinds.includes('programming'))) throw err(503, 'Programming questions need a compiler service, which is not configured on this server. Practise for the theory exam instead.');
      // Questions this user has already seen in exams or practice are used last.
      const seen = new Map((await db.all('SELECT question_id, COUNT(*) AS n FROM attempts WHERE user_id = ? GROUP BY question_id', [userId])).map((r) => [r.question_id, r.n]));
      const chosen = [];
      const usedTopics = new Map();
      for (const s of cfg.sections) {
        let pool = await bank.list({ kinds: s.kinds });
        if (cfg.topics.length) pool = pool.filter((q) => q.topics.some((t) => cfg.topics.includes(t)));
        // Paper-wide difficulty choice wins over the blueprint's per-section default; either is relaxed if too few questions match.
        const wanted = cfg.difficulties.length ? cfg.difficulties : s.difficulties || [];
        if (wanted.length) {
          const filtered = pool.filter((q) => wanted.includes(q.difficulty) && !chosen.some((c) => c.id === q.id));
          if (filtered.length >= s.count) pool = filtered;
        }
        pool = pool.filter((q) => !chosen.some((c) => c.id === q.id));
        if (pool.length < s.count) throw err(422, `Not enough validated questions for "${s.name}" with the chosen topics (need ${s.count}, found ${pool.length}). Choose more topics or fewer questions.`);
        const picked = [];
        const sectionTopics = new Set();
        while (picked.length < s.count) {
          // Greedy: prefer unseen questions and topics not yet covered by this paper; random tie-break.
          let best = null, bestScore = Infinity;
          for (const q of pool) {
            if (picked.includes(q)) continue;
            const topicRepeat = q.topics.reduce((a, t) => a + (usedTopics.get(t) || 0), 0) / q.topics.length;
            // A question that adds no new topic to its own section is a strong last resort.
            const addsNothing = q.topics.every((t) => sectionTopics.has(t)) ? 4 : 0;
            const sc = (seen.get(q.id) || 0) * 3 + addsNothing + topicRepeat * 2 + Math.random() * 1.5;
            if (sc < bestScore) { bestScore = sc; best = q; }
          }
          picked.push(best);
          for (const t of best.topics) { usedTopics.set(t, (usedTopics.get(t) || 0) + 1); sectionTopics.add(t); }
        }
        const marks = allocateMarks(s.marks, picked.map((q) => q.marks));
        picked.forEach((q, i) => chosen.push({ id: q.id, version: q.version, kind: q.kind, section: s.id, marks: marks[i] }));
      }
      const id = crypto.randomUUID();
      const started = new Date();
      const ends = new Date(started.getTime() + cfg.durationMin * 60000);
      const maxScore = round(cfg.sections.reduce((a, s) => a + s.marks, 0));
      await db.run(`INSERT INTO exams (id, user_id, title, config, questions, answers, flags, visited, status, started_at, ends_at, max_score, saved_at)
        VALUES (?, ?, ?, ?, ?, '{}', '{}', '{}', 'in_progress', ?, ?, ?, ?)`,
      [id, userId, cfg.title, JSON.stringify(cfg), JSON.stringify(chosen), started.toISOString(), ends.toISOString(), maxScore, started.toISOString()]);
      return this.get(userId, id);
    },

    async get(userId, id) {
      const e = await enforce(userId, await load(userId, id));
      const questions = [];
      for (const item of e.questions) {
        const q = await bank.get(item.id, item.version);
        questions.push({ ...publicView(q), marks: item.marks, originalMarks: q.marks, section: item.section });
      }
      return { ...view(e), questions };
    },

    async save(userId, id, { answers = {}, flags, visited, clientSavedAt } = {}) {
      const e = await enforce(userId, await load(userId, id));
      if (e.status !== 'in_progress') throw err(409, e.submit_reason === 'timeout' ? 'Time is up: the exam was submitted automatically.' : 'This exam has already been submitted.', { examStatus: e.status });
      const ids = new Map(e.questions.map((q) => [q.id, q.kind]));
      const merged = { ...e.answers };
      for (const [qid, ans] of Object.entries(answers || {})) {
        if (!ids.has(qid)) throw err(400, `Question ${qid} is not part of this exam`);
        if (ans === null) { delete merged[qid]; continue; }
        validateAnswer(ids.get(qid), ans);
        merged[qid] = ans;
      }
      const keep = (obj) => Object.fromEntries(Object.entries(obj || {}).filter(([k, v]) => ids.has(k) && v === true));
      const t = now();
      await db.run("UPDATE exams SET answers = ?, flags = ?, visited = ?, saved_at = ? WHERE id = ? AND status = 'in_progress'",
        [JSON.stringify(merged), JSON.stringify(flags ? keep(flags) : e.flags), JSON.stringify(visited ? { ...e.visited, ...keep(visited) } : e.visited), t, id]);
      return { savedAt: t, remainingSec: Math.max(0, Math.round((Date.parse(e.ends_at) - Date.now()) / 1000)), clientSavedAt: clientSavedAt ?? null };
    },

    async submit(userId, id, { answers } = {}) {
      let e = await enforce(userId, await load(userId, id));
      if (e.status === 'in_progress') {
        if (answers && Object.keys(answers).length) { await this.save(userId, id, { answers }); e = await load(userId, id); }
        await finalize(userId, e, 'manual');
      }
      return this.result(userId, id);
    },

    async result(userId, id) {
      const e = await enforce(userId, await load(userId, id));
      if (e.status === 'in_progress') throw err(409, 'Submit the exam to see the result');
      if (e.status === 'grading') return { ...view(e), grading: true };
      const details = [];
      for (const r of e.result.questions) {
        const a = await db.get('SELECT * FROM attempts WHERE id = ?', [r.attemptId]);
        const q = await bank.get(r.id, a?.question_version);
        const revealed = !!(await db.get('SELECT 1 AS x FROM attempts WHERE user_id = ? AND question_id = ? AND solution_revealed = 1 LIMIT 1', [userId, r.id]));
        details.push({ ...r, question: publicView(q), answer: a ? JSON.parse(a.answer) : null, evaluation: a ? redactResult(q, JSON.parse(a.result), revealed) : null, solutionRevealed: revealed });
      }
      return { ...view(e), result: { ...e.result, questions: details } };
    },

    async list(userId) {
      const rows = await db.all('SELECT id, title, config, status, submit_reason, started_at, ends_at, submitted_at, score, max_score FROM exams WHERE user_id = ? ORDER BY started_at DESC LIMIT 100', [userId]);
      const out = [];
      for (const r of rows) {
        if (r.status !== 'submitted') {
          const e = await enforce(userId, await load(userId, r.id));
          out.push({ id: e.id, title: e.title, track: examTrack(e.config), status: e.status, submit_reason: e.submit_reason, started_at: e.started_at, ends_at: e.ends_at, submitted_at: e.submitted_at, score: e.score, max_score: e.max_score });
        } else { const { config, ...rest } = r; out.push({ ...rest, track: examTrack(JSON.parse(config)) }); }
      }
      return out;
    },

    remark,

    /** Question ids locked because they are in this user's running exam. */
    async lockedQuestionIds(userId) {
      const rows = await db.all("SELECT id, questions, ends_at FROM exams WHERE user_id = ? AND status = 'in_progress'", [userId]);
      const ids = new Set();
      for (const r of rows) if (Date.now() <= Date.parse(r.ends_at) + GRACE_MS) for (const q of JSON.parse(r.questions)) ids.add(q.id);
      return ids;
    },
  };
}

export { allocateMarks, normalizeConfig };
