// Practice service: question selection, attempt recording, explicit solution reveal, mistakes.
import { evaluate } from '../eval/index.js';
import { publicView, redactResult, solutionView } from './bank.js';
import { TOPIC_IDS, KINDS, TRACK_IDS, KIND_TRACK, topicById } from '../syllabus.js';

const now = () => new Date().toISOString();
const err = (status, message) => Object.assign(new Error(message), { status });

export function validateAnswer(kind, answer) {
  const tooBig = JSON.stringify(answer ?? null).length > 70000;
  if (tooBig) throw err(413, 'Answer is too large');
  switch (kind) {
    case 'programming': if (typeof answer?.code !== 'string') throw err(400, 'answer.code (string) is required'); break;
    case 'mcq': if (![].concat(answer ?? []).every((n) => Number.isInteger(Number(n)))) throw err(400, 'answer must be an option index or an array of indices'); break;
    case 'output': case 'short': if (typeof answer?.text !== 'string') throw err(400, 'answer.text (string) is required'); break;
    case 'furps': if (!answer || typeof answer !== 'object') throw err(400, 'answer must map item index to category'); break;
    case 'diagram': if (!Array.isArray(answer?.nodes) || !Array.isArray(answer?.edges) || answer.nodes.length > 80 || answer.edges.length > 200) throw err(400, 'answer must be a diagram {nodes, edges} (max 80 nodes, 200 edges)'); break;
    default: throw err(400, 'Unknown question kind');
  }
}

export function createPracticeService(db, { bank, runner, ai }) {
  return {
    /** Pick the next question: unattempted first, then lowest-scored, never the same one twice in a row. */
    async next(userId, { track, topic, kind, difficulty, category, exclude } = {}) {
      if (track && !TRACK_IDS.includes(track)) throw err(400, 'Unknown track: choose lab or theory');
      if (topic && !TOPIC_IDS.includes(topic)) throw err(400, 'Unknown topic');
      if (track && topic && topicById[topic].track !== track) throw err(400, 'That topic belongs to the other exam');
      if (track && kind && KIND_TRACK[kind] !== track) throw err(400, 'That question type belongs to the other exam');
      if (kind && !KINDS.includes(kind)) throw err(400, 'Unknown kind');
      const candidates = await bank.list({ track: track || (topic ? topicById[topic].track : undefined), topic, kind, difficulty, category });
      if (!candidates.length) return null;
      const stats = await db.all(`SELECT question_id, COUNT(*) AS n, MAX(score / max_score) AS best, MAX(created_at) AS last
        FROM attempts WHERE user_id = ? GROUP BY question_id`, [userId]);
      const byQ = Object.fromEntries(stats.map((s) => [s.question_id, s]));
      const recent = new Set((await db.all('SELECT question_id FROM attempts WHERE user_id = ? ORDER BY id DESC LIMIT 3', [userId])).map((r) => r.question_id));
      if (exclude) recent.add(exclude);
      const scored = candidates.map((c) => {
        const s = byQ[c.id];
        let rank = s ? 1 + (s.best ?? 0) * 2 + Math.min(s.n, 5) * 0.1 : 0; // unattempted = 0 (best)
        if (recent.has(c.id)) rank += 10;
        return { c, rank: rank + Math.random() * 0.5 };
      }).sort((a, b) => a.rank - b.rank);
      const pick = scored[0].c;
      const q = await bank.get(pick.id);
      return { question: publicView(q), attempts: byQ[pick.id]?.n || 0, poolSize: candidates.length };
    },

    async question(userId, id) {
      const q = await bank.get(id);
      if (!q || q._status !== 'validated') throw err(404, 'Question not found');
      const attempts = await db.all('SELECT id, score, max_score, created_at, solution_revealed FROM attempts WHERE user_id = ? AND question_id = ? ORDER BY id DESC LIMIT 20', [userId, id]);
      return { question: publicView(q), attempts };
    },

    async submit(userId, id, { answer, timeTakenSec, aiFeedback = false }) {
      const q = await bank.get(id);
      if (!q || q._status !== 'validated') throw err(404, 'Question not found');
      validateAnswer(q.kind, answer);
      if (q.kind === 'programming' && !runner) throw err(503, 'Programming answers cannot be marked: no compiler service is configured on this server.');
      const result = await evaluate(q, q.kind === 'programming' ? answer.code : answer, { runner, aiJudge: ai?.judgeShort });
      if (aiFeedback && ai?.enabled && (q.kind === 'programming' || q.kind === 'short')) {
        try { result.aiFeedback = await ai.feedback(q, answer, result); } catch (e) { result.aiFeedbackError = 'AI feedback unavailable: ' + e.message; }
      }
      const revealed = !!(await db.get('SELECT 1 AS x FROM attempts WHERE user_id = ? AND question_id = ? AND solution_revealed = 1 LIMIT 1', [userId, id]));
      const r = await db.run(`INSERT INTO attempts (user_id, question_id, question_version, mode, answer, score, max_score, result, time_taken_sec, solution_revealed, created_at)
        VALUES (?, ?, ?, 'practice', ?, ?, ?, ?, ?, ?, ?)`,
      [userId, id, q.version, JSON.stringify(answer), result.score, result.maxScore, JSON.stringify(result), clampTime(timeTakenSec), revealed ? 1 : 0, now()]);
      return { attemptId: r.lastId, result: redactResult(q, result, revealed), solutionRevealed: revealed };
    },

    /** Explicit request to see the solution. Requires at least one attempt first, so students try before looking. */
    async reveal(userId, id) {
      const q = await bank.get(id);
      if (!q) throw err(404, 'Question not found');
      const attempted = await db.get('SELECT id FROM attempts WHERE user_id = ? AND question_id = ? ORDER BY id DESC LIMIT 1', [userId, id]);
      if (!attempted) throw err(409, 'Submit an attempt before revealing the solution');
      await db.run('UPDATE attempts SET solution_revealed = 1 WHERE id = ?', [attempted.id]);
      return { solution: solutionView(q) };
    },

    async history(userId, { limit = 50, offset = 0, mode } = {}) {
      const rows = await db.all(`SELECT a.id, a.question_id, a.mode, a.exam_id, a.score, a.max_score, a.time_taken_sec, a.solution_revealed, a.created_at, q.title, q.kind, q.topics, q.difficulty
        FROM attempts a LEFT JOIN questions q ON q.id = a.question_id WHERE a.user_id = ? ${mode ? 'AND a.mode = ?' : ''} ORDER BY a.id DESC LIMIT ? OFFSET ?`,
      mode ? [userId, mode, Math.min(limit, 200), offset] : [userId, Math.min(limit, 200), offset]);
      return rows.map((r) => ({ ...r, track: KIND_TRACK[r.kind] || null, topics: r.topics ? JSON.parse(r.topics) : [] }));
    },

    async attempt(userId, attemptId) {
      const a = await db.get('SELECT * FROM attempts WHERE id = ? AND user_id = ?', [attemptId, userId]);
      if (!a) throw err(404, 'Attempt not found');
      const exam = a.exam_id ? await db.get('SELECT status FROM exams WHERE id = ?', [a.exam_id]) : null;
      if (exam && exam.status === 'in_progress') throw err(403, 'Results are available after the exam is submitted');
      const q = await bank.get(a.question_id, a.question_version);
      const revealed = !!(await db.get('SELECT 1 AS x FROM attempts WHERE user_id = ? AND question_id = ? AND solution_revealed = 1 LIMIT 1', [userId, a.question_id]));
      return { ...a, answer: JSON.parse(a.answer), result: redactResult(q, JSON.parse(a.result), revealed), question: publicView(q) };
    },

    /** Questions whose LATEST attempt is not full marks: the student's open mistakes, with concepts to revise. */
    async mistakes(userId) {
      const rows = await db.all(`SELECT a.* FROM attempts a JOIN (SELECT question_id, MAX(id) AS mid FROM attempts WHERE user_id = ? AND result NOT LIKE '%"kind":"unanswered"%' GROUP BY question_id) l ON l.mid = a.id
        WHERE a.score < a.max_score - 0.001 ORDER BY a.id DESC`, [userId]);
      const out = [];
      for (const a of rows) {
        if (a.exam_id) {
          const e = await db.get('SELECT status FROM exams WHERE id = ?', [a.exam_id]);
          if (e?.status === 'in_progress') continue;
        }
        const q = await bank.get(a.question_id, a.question_version);
        if (!q) continue;
        const result = JSON.parse(a.result);
        if (result.pending) continue; // awaiting re-marking after a service failure: not a mistake
        const failed = (result.items || []).filter((i) => !i.ok && i.max > 0);
        const tries = await db.get('SELECT COUNT(*) AS n FROM attempts WHERE user_id = ? AND question_id = ?', [userId, a.question_id]);
        out.push({
          attemptId: a.id, questionId: q.id, title: q.title, kind: q.kind, track: KIND_TRACK[q.kind], topics: q.topics, difficulty: q.difficulty, mode: a.mode,
          score: a.score, maxScore: a.max_score, attempts: tries.n, createdAt: a.created_at,
          concepts: [...new Set(failed.map((i) => i.concept).filter(Boolean))],
          issues: failed.slice(0, 4).map((i) => (q.kind === 'short' || q.kind === 'mcq' ? `Lost ${i.max - i.marks} mark(s)` : i.label)),
        });
      }
      return out;
    },

    async savedCode(userId, slot) {
      const r = await db.get('SELECT code, updated_at FROM saved_code WHERE user_id = ? AND slot = ?', [userId, slot]);
      return r || { code: null, updated_at: null };
    },
    async saveCode(userId, slot, code) {
      if (typeof code !== 'string' || code.length > 64 * 1024) throw err(400, 'code must be a string up to 64 KB');
      if (!/^[\w.-]{1,64}$/.test(slot)) throw err(400, 'invalid slot');
      const t = now();
      await db.run('INSERT INTO saved_code (user_id, slot, code, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, slot) DO UPDATE SET code = excluded.code, updated_at = excluded.updated_at', [userId, slot, code, t]);
      return { updated_at: t };
    },
  };
}

export const clampTime = (t) => (Number.isFinite(Number(t)) ? Math.max(0, Math.min(Math.round(Number(t)), 6 * 3600)) : null);
