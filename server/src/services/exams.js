// Exam simulator service: paper generation, autosave, server-enforced deadline, grading and results.
import { evaluate } from '../eval/index.js';
import { publicView, redactResult } from './bank.js';
import { validateAnswer } from './practice.js';
import { TOPIC_IDS, topicById } from '../syllabus.js';

const now = () => new Date().toISOString();
const err = (status, message, extra = {}) => Object.assign(new Error(message), { status, ...extra });
const round = (x) => Math.round(x * 100) / 100;
const GRACE_MS = 5000;           // network latency allowance for the final autosave
const STUCK_GRADING_MS = 120000; // re-grade if a server restart interrupted grading

export const PRESETS = {
  mixed: {
    title: 'Full examination (programming + theory)', durationMin: 120,
    sections: [
      { id: 'A', name: 'Section A – Theory: multiple choice', kinds: ['mcq'], count: 6, marks: 6 },
      { id: 'B', name: 'Section B – Theory: written, output and design', kinds: ['short', 'output', 'furps', 'diagram'], count: 3, marks: 14 },
      { id: 'C', name: 'Section C – Programming', kinds: ['programming'], count: 2, marks: 30 },
    ],
  },
  programming: {
    title: 'Programming paper', durationMin: 120,
    sections: [{ id: 'A', name: 'Programming', kinds: ['programming'], count: 3, marks: 50 }],
  },
  theory: {
    title: 'Theory paper', durationMin: 60,
    sections: [
      { id: 'A', name: 'Section A – Multiple choice', kinds: ['mcq'], count: 10, marks: 10 },
      { id: 'B', name: 'Section B – Output prediction', kinds: ['output'], count: 2, marks: 8 },
      { id: 'C', name: 'Section C – Written answers and FURPS+', kinds: ['short', 'furps'], count: 2, marks: 12 },
      { id: 'D', name: 'Section D – UML and use case diagrams', kinds: ['diagram'], count: 1, marks: 10 },
    ],
  },
};

function normalizeConfig(input = {}) {
  const preset = PRESETS[input.preset] || PRESETS.mixed;
  const durationMin = Math.round(Number(input.durationMin ?? preset.durationMin));
  if (!(durationMin >= 5 && durationMin <= 240)) throw err(400, 'Duration must be between 5 and 240 minutes');
  const topics = (input.topics || []).filter((t) => TOPIC_IDS.includes(t));
  const sections = (input.sections || preset.sections).map((s, i) => {
    const count = Math.round(Number(s.count));
    const marks = Number(s.marks);
    if (!(count >= 1 && count <= 15)) throw err(400, 'Each section needs 1–15 questions');
    if (!(marks > 0 && marks <= 200)) throw err(400, 'Section marks must be between 1 and 200');
    const kinds = (s.kinds || []).filter((k) => ['programming', 'mcq', 'short', 'output', 'furps', 'diagram'].includes(k));
    if (!kinds.length) throw err(400, 'Each section needs at least one question type');
    return { id: s.id || String.fromCharCode(65 + i), name: String(s.name || `Section ${String.fromCharCode(65 + i)}`).slice(0, 80), kinds, count, marks };
  });
  if (sections.length > 6) throw err(400, 'At most 6 sections');
  const difficulties = (input.difficulties || []).filter((d) => ['easy', 'intermediate', 'advanced', 'exam'].includes(d));
  return { preset: input.preset || 'mixed', title: String(input.title || preset.title).slice(0, 100), durationMin, topics, difficulties, sections };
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
        try {
          result = await evaluate(q, q.kind === 'programming' ? answer.code : answer, { runner, aiJudge: ai?.judgeShort });
        } catch (ex) {
          log(`Grading error exam ${e.id} q ${item.id}: ${ex.message}`);
          result = { score: 0, maxScore: q.marks, gradingError: true, items: [{ kind: 'error', label: 'Grading error', ok: false, marks: 0, max: q.marks, detail: 'This answer could not be graded automatically (service error). Ask your instructor to re-mark it.', concept: q.topics[0] }] };
        }
      }
      const scaled = round((result.score / (result.maxScore || q.marks)) * item.marks);
      const ins = await db.run(`INSERT INTO attempts (user_id, question_id, question_version, mode, exam_id, answer, score, max_score, result, time_taken_sec, solution_revealed, created_at)
        VALUES (?, ?, ?, 'exam', ?, ?, ?, ?, ?, NULL, 0, ?)`, [userId, q.id, q.version, e.id, JSON.stringify(answer ?? null), result.score, result.maxScore, JSON.stringify(result), submittedAt]);
      questionResults.push({ id: q.id, title: q.title, kind: q.kind, section: item.section, topics: q.topics, marks: item.marks, score: scaled, answered, attemptId: ins.lastId, compiled: result.compiled ?? null, gradingError: !!result.gradingError });
    }
    const score = round(questionResults.reduce((s, r) => s + r.score, 0));
    const sections = fresh.config.sections.map((s) => {
      const qs = questionResults.filter((r) => r.section === s.id);
      return { id: s.id, name: s.name, score: round(qs.reduce((a, r) => a + r.score, 0)), max: round(qs.reduce((a, r) => a + r.marks, 0)) };
    });
    const topicAgg = {};
    for (const r of questionResults) for (const t of r.topics) {
      topicAgg[t] ||= { topic: t, name: topicById[t]?.name || t, score: 0, max: 0 };
      topicAgg[t].score += r.score / r.topics.length; topicAgg[t].max += r.marks / r.topics.length;
    }
    const topics = Object.values(topicAgg).map((x) => ({ ...x, score: round(x.score), max: round(x.max), pct: x.max ? Math.round((x.score / x.max) * 100) : 0 })).sort((a, b) => a.pct - b.pct);
    const result = {
      score, maxScore: fresh.max_score, percentage: Math.round((score / fresh.max_score) * 100), sections, topics, questions: questionResults,
      durationSec: Math.round((Date.parse(submittedAt) - Date.parse(fresh.started_at)) / 1000), submitReason: reason,
      unanswered: questionResults.filter((r) => !r.answered).length,
      revise: topics.filter((t) => t.pct < 60).map((t) => t.name),
    };
    await db.run("UPDATE exams SET status = 'submitted', submitted_at = ?, score = ?, result = ? WHERE id = ?", [submittedAt, score, JSON.stringify(result), e.id]);
  }

  function view(e) {
    const remainingSec = e.status === 'in_progress' ? Math.max(0, Math.round((Date.parse(e.ends_at) - Date.now()) / 1000)) : 0;
    return {
      id: e.id, title: e.title, status: e.status, submitReason: e.submit_reason, config: e.config, startedAt: e.started_at, endsAt: e.ends_at,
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
      if (!runner && cfg.sections.some((s) => s.kinds.includes('programming'))) throw err(503, 'Programming questions need a compiler service, which is not configured on this server. Choose the theory paper.');
      // Questions this user has already seen in exams or practice are used last.
      const seen = new Map((await db.all('SELECT question_id, COUNT(*) AS n FROM attempts WHERE user_id = ? GROUP BY question_id', [userId])).map((r) => [r.question_id, r.n]));
      const chosen = [];
      const usedTopics = new Map();
      for (const s of cfg.sections) {
        let pool = await bank.list({ kinds: s.kinds });
        if (cfg.topics.length) pool = pool.filter((q) => q.topics.some((t) => cfg.topics.includes(t)));
        if (cfg.difficulties.length) {
          const filtered = pool.filter((q) => cfg.difficulties.includes(q.difficulty));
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
      const rows = await db.all('SELECT id, title, status, submit_reason, started_at, ends_at, submitted_at, score, max_score FROM exams WHERE user_id = ? ORDER BY started_at DESC LIMIT 100', [userId]);
      const out = [];
      for (const r of rows) {
        if (r.status !== 'submitted') {
          const e = await enforce(userId, await load(userId, r.id));
          out.push({ id: e.id, title: e.title, status: e.status, submit_reason: e.submit_reason, started_at: e.started_at, ends_at: e.ends_at, submitted_at: e.submitted_at, score: e.score, max_score: e.max_score });
        } else out.push(r);
      }
      return out;
    },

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
