// Learning analytics: every number here is computed from the user's stored attempts and exams.
import { TOPICS, topicById } from '../syllabus.js';

const round1 = (x) => Math.round(x * 10) / 10;
const PROGRAMMING_KINDS = new Set(['programming']);

export function createStatsService(db) {
  return {
    async dashboard(userId) {
      const attempts = await db.all(`SELECT a.id, a.question_id, a.mode, a.exam_id, a.score, a.max_score, a.time_taken_sec, a.created_at, a.result, q.kind, q.topics, q.title
        FROM attempts a JOIN questions q ON q.id = a.question_id
        LEFT JOIN exams e ON e.id = a.exam_id
        WHERE a.user_id = ? AND (a.exam_id IS NULL OR e.status = 'submitted') ORDER BY a.id`, [userId]);
      const exams = await db.all("SELECT id, title, status, submit_reason, started_at, submitted_at, score, max_score FROM exams WHERE user_id = ? ORDER BY started_at DESC", [userId]);
      const submitted = exams.filter((e) => e.status === 'submitted');

      // ---- per-question latest result, per-topic mastery ----
      const latest = new Map();
      for (const a of attempts) latest.set(a.question_id, a);
      const topicAgg = Object.fromEntries(TOPICS.map((t) => [t.id, { questions: 0, fracSum: 0, attempts: 0, scoreSum: 0, maxSum: 0, last: null }]));
      for (const a of attempts) for (const t of JSON.parse(a.topics)) {
        const g = topicAgg[t]; if (!g) continue;
        g.attempts++; g.scoreSum += a.score; g.maxSum += a.max_score; g.last = a.created_at;
      }
      for (const a of latest.values()) for (const t of JSON.parse(a.topics)) {
        const g = topicAgg[t]; if (!g) continue;
        g.questions++; g.fracSum += a.max_score ? a.score / a.max_score : 0;
      }
      const topics = TOPICS.map((t) => {
        const g = topicAgg[t.id];
        const mastery = g.questions ? Math.round((g.fracSum / g.questions) * 100) : null;
        let level = 'not-started';
        if (mastery != null) level = mastery >= 80 && g.questions >= 2 ? 'strong' : mastery < 50 ? 'weak' : 'developing';
        return { id: t.id, name: t.name, area: t.area, mastery, questionsAttempted: g.questions, attempts: g.attempts, accuracy: g.maxSum ? Math.round((g.scoreSum / g.maxSum) * 100) : null, lastPracticed: g.last, level };
      });

      // ---- accuracy by area ----
      const acc = (pred) => {
        const xs = attempts.filter(pred);
        const max = xs.reduce((s, a) => s + a.max_score, 0);
        return { attempts: xs.length, accuracy: max ? Math.round((xs.reduce((s, a) => s + a.score, 0) / max) * 100) : null };
      };
      const programming = acc((a) => PROGRAMMING_KINDS.has(a.kind));
      const theory = acc((a) => !PROGRAMMING_KINDS.has(a.kind));

      // ---- time ----
      const timed = attempts.filter((a) => a.time_taken_sec != null);
      const totalTimeSec = timed.reduce((s, a) => s + a.time_taken_sec, 0) + submitted.reduce((s, e) => s + Math.max(0, (Date.parse(e.submitted_at) - Date.parse(e.started_at)) / 1000), 0);
      const timeByKind = {};
      for (const a of timed) { (timeByKind[a.kind] ||= { n: 0, sec: 0 }); timeByKind[a.kind].n++; timeByKind[a.kind].sec += a.time_taken_sec; }

      // ---- repeated mistakes: concepts failed in 2+ separate attempts ----
      const conceptFails = {};
      for (const a of attempts) {
        const r = JSON.parse(a.result);
        const seen = new Set();
        for (const i of r.items || []) if (!i.ok && i.max > 0) {
          const issue = issueLabel(i);
          if (!issue) continue;
          const key = `${i.concept || ''}|${issue}`;
          if (seen.has(key)) continue; seen.add(key);
          (conceptFails[key] ||= { concept: i.concept, issue, count: 0, questions: new Set(), last: a.created_at });
          conceptFails[key].count++; conceptFails[key].questions.add(a.question_id); conceptFails[key].last = a.created_at;
        }
      }
      const repeatedMistakes = Object.values(conceptFails).filter((x) => x.count >= 2)
        .sort((a, b) => b.count - a.count).slice(0, 6)
        .map((x) => ({ concept: x.concept, conceptName: topicById[x.concept]?.name || x.concept, issue: x.issue, count: x.count, questions: x.questions.size, last: x.last }));

      const openMistakes = [...latest.values()].filter((a) => a.score < a.max_score - 0.001).length;

      // ---- exams ----
      const examPcts = submitted.map((e) => (e.max_score ? (e.score / e.max_score) * 100 : 0));
      const averageExamPct = examPcts.length ? Math.round(examPcts.reduce((s, x) => s + x, 0) / examPcts.length) : null;
      const practiceAttempts = attempts.filter((a) => a.mode === 'practice');
      const practiceMax = practiceAttempts.reduce((s, a) => s + a.max_score, 0);
      const averagePracticePct = practiceMax ? Math.round((practiceAttempts.reduce((s, a) => s + a.score, 0) / practiceMax) * 100) : null;

      // ---- readiness (explained, 0–100) ----
      const started = topics.filter((t) => t.mastery != null);
      const coverage = started.length / TOPICS.length;
      const masteryAll = topics.reduce((s, t) => s + (t.mastery ?? 0), 0) / TOPICS.length / 100;
      const recentExam = examPcts.slice(0, 3);
      const examComponent = recentExam.length ? recentExam.reduce((s, x) => s + x, 0) / recentExam.length / 100 : 0;
      const readiness = Math.round((coverage * 0.25 + masteryAll * 0.5 + examComponent * 0.25) * 100);
      const readinessBreakdown = [
        { label: 'Syllabus coverage', weight: 25, value: Math.round(coverage * 100), detail: `${started.length} of ${TOPICS.length} topics practised` },
        { label: 'Average topic mastery', weight: 50, value: Math.round(masteryAll * 100), detail: 'Latest score on each question, averaged per topic (unpractised topics count as 0)' },
        { label: 'Recent timed exams', weight: 25, value: Math.round(examComponent * 100), detail: recentExam.length ? `Average of your last ${recentExam.length} exam(s)` : 'No timed exam taken yet' },
      ];

      // ---- recommendations (each one is actionable in the UI) ----
      const recs = [];
      const weak = topics.filter((t) => t.level === 'weak').sort((a, b) => a.mastery - b.mastery);
      for (const t of weak.slice(0, 3)) recs.push({ type: 'practice', topic: t.id, priority: 1, title: `Strengthen ${t.name}`, reason: `Mastery ${t.mastery}% over ${t.questionsAttempted} question(s).` });
      if (openMistakes) recs.push({ type: 'mistakes', priority: 2, title: `Retry ${openMistakes} question${openMistakes === 1 ? '' : 's'} you have not yet solved fully`, reason: 'Re-attempting mistakes is the fastest way to improve.' });
      for (const m of repeatedMistakes.slice(0, 2)) if (m.concept && topicById[m.concept]) recs.push({ type: 'practice', topic: m.concept, priority: 2, title: `Repeated mistake: ${m.issue}`, reason: `Missed ${m.count} times in ${m.questions} question(s).` });
      const untouched = topics.filter((t) => t.level === 'not-started');
      for (const t of untouched.slice(0, 3)) recs.push({ type: 'practice', topic: t.id, priority: 3, title: `Start ${t.name}`, reason: 'Not practised yet – it is part of the exam syllabus.' });
      if (programming.attempts && theory.attempts && Math.abs(programming.accuracy - theory.accuracy) >= 20) {
        const lower = programming.accuracy < theory.accuracy ? 'programming' : 'theory';
        recs.push({ type: 'area', area: lower, priority: 2, title: `Balance your preparation: ${lower} accuracy is ${Math.abs(programming.accuracy - theory.accuracy)} points lower`, reason: `Programming ${programming.accuracy}% vs theory ${theory.accuracy}%.` });
      }
      if (!submitted.length && attempts.length >= 5) recs.push({ type: 'exam', priority: 2, title: 'Take a timed exam', reason: 'Practise under exam conditions to measure readiness.' });
      else if (submitted.length && Date.now() - Date.parse(submitted[0].submitted_at) > 5 * 864e5) recs.push({ type: 'exam', priority: 3, title: 'Take another timed exam', reason: 'Your last exam was more than 5 days ago.' });
      recs.sort((a, b) => a.priority - b.priority);

      // ---- trend: last 14 days ----
      const days = [];
      for (let i = 13; i >= 0; i--) {
        const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
        const xs = attempts.filter((a) => a.created_at.slice(0, 10) === d);
        const max = xs.reduce((s, a) => s + a.max_score, 0);
        days.push({ date: d, attempts: xs.length, accuracy: max ? Math.round((xs.reduce((s, a) => s + a.score, 0) / max) * 100) : null });
      }

      const recent = attempts.slice(-10).reverse().map((a) => ({ id: a.id, questionId: a.question_id, title: a.title, kind: a.kind, mode: a.mode, examId: a.exam_id, score: a.score, maxScore: a.max_score, createdAt: a.created_at }));
      const activity = [
        ...recent.filter((a) => a.mode === 'practice').map((a) => ({ type: 'practice', at: a.createdAt, text: `Practised "${a.title}"`, score: a.score, maxScore: a.maxScore, questionId: a.questionId, attemptId: a.id })),
        ...exams.slice(0, 10).map((e) => ({ type: 'exam', at: e.submitted_at || e.started_at, text: e.status === 'submitted' ? `Completed "${e.title}"${e.submit_reason === 'timeout' ? ' (auto-submitted)' : ''}` : `Started "${e.title}"`, score: e.score, maxScore: e.max_score, examId: e.id, status: e.status })),
      ].sort((a, b) => (a.at < b.at ? 1 : -1)).slice(0, 10);

      return {
        totals: {
          attempts: attempts.length, practiceAttempts: practiceAttempts.length, questionsAttempted: latest.size,
          questionsSolved: [...latest.values()].filter((a) => a.score >= a.max_score - 0.001).length,
          examsTaken: submitted.length, examInProgress: exams.find((e) => e.status === 'in_progress')?.id || null,
          totalTimeMin: Math.round(totalTimeSec / 60), openMistakes,
        },
        averages: { practicePct: averagePracticePct, examPct: averageExamPct, bestExamPct: examPcts.length ? Math.round(Math.max(...examPcts)) : null },
        areas: { programming, theory },
        timePerQuestion: Object.fromEntries(Object.entries(timeByKind).map(([k, v]) => [k, round1(v.sec / v.n / 60)])),
        topics,
        weakTopics: weak.map((t) => t.id),
        strongTopics: topics.filter((t) => t.level === 'strong').map((t) => t.id),
        repeatedMistakes,
        readiness, readinessBreakdown,
        recommendations: recs.slice(0, 6),
        exams: submitted.slice(0, 10).map((e) => ({ id: e.id, title: e.title, submittedAt: e.submitted_at, score: e.score, maxScore: e.max_score, pct: e.max_score ? Math.round((e.score / e.max_score) * 100) : 0, submitReason: e.submit_reason })),
        recentAttempts: recent,
        activity,
        trend: days,
      };
    },
  };
}

// Mistake categories. Labels that would reveal an answer key (written key points, MCQ options, FURPS answers) are generalised.
const KIND_ISSUES = {
  compile: 'Program does not compile', keypoint: 'Incomplete written answers', mcq: 'Incorrect multiple-choice answers',
  output: 'Incorrect output predictions', furps: 'FURPS+ misclassification', class: 'Missing or wrongly marked UML classes',
  member: 'UML attribute/operation notation (visibility, types)', relationship: 'UML relationship type, direction or multiplicity',
  actor: 'Missing use case actors', usecase: 'Missing use cases', link: 'Use case associations, «include» and «extend»',
};
function issueLabel(i) {
  if (i.kind === 'rubric') return String(i.label).slice(0, 90);
  return KIND_ISSUES[i.kind] || null; // test-case failures are question-specific, so they are not grouped
}
