// Learning analytics: every number here is computed from the user's stored attempts and exams.
import { TRACKS, KIND_TRACK, topicsOfTrack, topicById } from '../syllabus.js';
import { examTrack } from './exams.js';

const round1 = (x) => Math.round(x * 10) / 10;

export function createStatsService(db) {
  return {
    async dashboard(userId) {
      const rows = await db.all(`SELECT a.id, a.question_id, a.mode, a.exam_id, a.score, a.max_score, a.time_taken_sec, a.created_at, a.result, q.kind, q.topics, q.title
        FROM attempts a JOIN questions q ON q.id = a.question_id
        LEFT JOIN exams e ON e.id = a.exam_id
        WHERE a.user_id = ? AND (a.exam_id IS NULL OR e.status = 'submitted') ORDER BY a.id`, [userId]);
      // Answers awaiting re-marking after a compiler outage are not results, and exam questions left blank
      // were not attempted: leave both out of coverage, mastery and mistakes. (A blank answer still scores 0
      // in that exam's own total, which feeds the exam component of readiness.)
      const isUnanswered = (r) => (r.items || []).length > 0 && r.items.every((i) => i.kind === 'unanswered');
      const attempts = rows.filter((a) => { const r = JSON.parse(a.result); return !r.pending && !isUnanswered(r); });
      const exams = await db.all("SELECT id, title, config, result, status, submit_reason, started_at, submitted_at, score, max_score FROM exams WHERE user_id = ? ORDER BY started_at DESC", [userId]);
      const submitted = exams.filter((e) => e.status === 'submitted');

      // ---- per-question latest result ----
      const latest = new Map();
      for (const a of attempts) latest.set(a.question_id, a);
      for (const a of attempts) a.track = KIND_TRACK[a.kind];
      const examPctOf = (e) => (e.max_score ? (e.score / e.max_score) * 100 : 0);
      const conceptFails = collectMistakes(attempts);

      // ---- the lab and theory exams are tracked separately ----
      const tracks = {};
      for (const tr of TRACKS) {
        const own = attempts.filter((a) => a.track === tr.id);
        const ownLatest = [...latest.values()].filter((a) => a.track === tr.id);
        const syllabus = topicsOfTrack(tr.id);
        const topics = topicMastery(syllabus, own, ownLatest);
        const max = own.reduce((s, a) => s + a.max_score, 0);
        const accuracy = max ? Math.round((own.reduce((s, a) => s + a.score, 0) / max) * 100) : null;
        const practice = own.filter((a) => a.mode === 'practice');
        const pMax = practice.reduce((s, a) => s + a.max_score, 0);
        const trExams = submitted.filter((e) => examTrack(JSON.parse(e.config || '{}')) === tr.id && !JSON.parse(e.result || '{}').provisional);
        const examPcts = trExams.map(examPctOf);
        const openMistakes = ownLatest.filter((a) => a.score < a.max_score - 0.001).length;

        // readiness (explained, 0–100), over this exam's syllabus only
        const started = topics.filter((t) => t.mastery != null);
        const coverage = started.length / syllabus.length;
        const masteryAll = topics.reduce((s, t) => s + (t.mastery ?? 0), 0) / syllabus.length / 100;
        const recentExam = examPcts.slice(0, 3);
        const examComponent = recentExam.length ? recentExam.reduce((s, x) => s + x, 0) / recentExam.length / 100 : 0;
        const unit = tr.id === 'lab' ? 'labs' : 'units';
        const readinessBreakdown = [
          { label: 'Syllabus coverage', weight: 25, value: Math.round(coverage * 100), detail: `${started.length} of ${syllabus.length} ${unit} practised` },
          { label: 'Average topic mastery', weight: 50, value: Math.round(masteryAll * 100), detail: `Latest score on each question, averaged per ${tr.id === 'lab' ? 'lab' : 'unit'} (unpractised count as 0)` },
          { label: `Recent ${tr.id} exams`, weight: 25, value: Math.round(examComponent * 100), detail: recentExam.length ? `Average of your last ${recentExam.length} ${tr.id} exam(s)` : `No timed ${tr.id} exam taken yet` },
        ];
        const readiness = Math.round((coverage * 0.25 + masteryAll * 0.5 + examComponent * 0.25) * 100);

        const repeatedMistakes = Object.values(conceptFails).filter((x) => x.count >= 2 && x.track === tr.id)
          .sort((a, b) => b.count - a.count).slice(0, 6)
          .map((x) => ({ track: tr.id, concept: x.concept, conceptName: topicById[x.concept]?.name || x.concept, issue: x.issue, count: x.count, questions: x.questions.size, last: x.last }));

        // recommendations (each one is actionable in the UI)
        const recs = [];
        const weak = topics.filter((t) => t.level === 'weak').sort((a, b) => a.mastery - b.mastery);
        for (const t of weak.slice(0, 3)) recs.push({ type: 'practice', track: tr.id, topic: t.id, priority: 1, title: `Strengthen ${t.label}`, reason: `Mastery ${t.mastery}% over ${t.questionsAttempted} question(s).` });
        if (openMistakes) recs.push({ type: 'mistakes', track: tr.id, priority: 2, title: `Retry ${openMistakes} ${tr.id} question${openMistakes === 1 ? '' : 's'} not yet solved fully`, reason: 'Re-attempting mistakes is the fastest way to improve.' });
        for (const m of repeatedMistakes.slice(0, 2)) if (m.concept && topicById[m.concept]?.track === tr.id) recs.push({ type: 'practice', track: tr.id, topic: m.concept, priority: 2, title: `Repeated mistake: ${m.issue}`, reason: `Missed ${m.count} times in ${m.questions} question(s).` });
        for (const t of topics.filter((x) => x.level === 'not-started').slice(0, 3)) recs.push({ type: 'practice', track: tr.id, topic: t.id, priority: 3, title: `Start ${t.label}`, reason: `Not practised yet – it is part of the ${tr.name.toLowerCase()} syllabus.` });
        if (!trExams.length && own.length >= 5) recs.push({ type: 'exam', track: tr.id, priority: 2, title: `Take a timed ${tr.id} exam`, reason: 'Practise under exam conditions to measure readiness.' });
        else if (trExams.length && Date.now() - Date.parse(trExams[0].submitted_at) > 5 * 864e5) recs.push({ type: 'exam', track: tr.id, priority: 3, title: `Take another timed ${tr.id} exam`, reason: `Your last ${tr.id} exam was more than 5 days ago.` });
        recs.sort((a, b) => a.priority - b.priority);

        tracks[tr.id] = {
          id: tr.id, name: tr.name, readiness, readinessBreakdown, topics,
          attempts: own.length, accuracy, practicePct: pMax ? Math.round((practice.reduce((s, a) => s + a.score, 0) / pMax) * 100) : null,
          questionsAttempted: ownLatest.length, questionsSolved: ownLatest.filter((a) => a.score >= a.max_score - 0.001).length, openMistakes,
          examsTaken: trExams.length, averageExamPct: examPcts.length ? Math.round(examPcts.reduce((s, x) => s + x, 0) / examPcts.length) : null,
          bestExamPct: examPcts.length ? Math.round(Math.max(...examPcts)) : null,
          exams: trExams.slice(0, 10).map((e) => ({ id: e.id, title: e.title, submittedAt: e.submitted_at, score: e.score, maxScore: e.max_score, pct: Math.round(examPctOf(e)), submitReason: e.submit_reason })),
          weakTopics: weak.map((t) => t.id), strongTopics: topics.filter((t) => t.level === 'strong').map((t) => t.id),
          repeatedMistakes, recommendations: recs.slice(0, 5),
        };
      }

      // ---- time ----
      const timed = attempts.filter((a) => a.time_taken_sec != null);
      const totalTimeSec = timed.reduce((s, a) => s + a.time_taken_sec, 0) + submitted.reduce((s, e) => s + Math.max(0, (Date.parse(e.submitted_at) - Date.parse(e.started_at)) / 1000), 0);
      const timeByKind = {};
      for (const a of timed) { (timeByKind[a.kind] ||= { n: 0, sec: 0 }); timeByKind[a.kind].n++; timeByKind[a.kind].sec += a.time_taken_sec; }

      const practiceAttempts = attempts.filter((a) => a.mode === 'practice');
      const openMistakes = tracks.lab.openMistakes + tracks.theory.openMistakes;

      // ---- trend: last 14 days ----
      const days = [];
      for (let i = 13; i >= 0; i--) {
        const d = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
        const xs = attempts.filter((a) => a.created_at.slice(0, 10) === d);
        const max = xs.reduce((s, a) => s + a.max_score, 0);
        days.push({ date: d, attempts: xs.length, accuracy: max ? Math.round((xs.reduce((s, a) => s + a.score, 0) / max) * 100) : null });
      }

      const recent = attempts.slice(-10).reverse().map((a) => ({ id: a.id, track: a.track, questionId: a.question_id, title: a.title, kind: a.kind, mode: a.mode, examId: a.exam_id, score: a.score, maxScore: a.max_score, createdAt: a.created_at }));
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
        timePerQuestion: Object.fromEntries(Object.entries(timeByKind).map(([k, v]) => [k, round1(v.sec / v.n / 60)])),
        tracks,
        unassignedExams: submitted.filter((e) => !examTrack(JSON.parse(e.config || '{}'))).length,
        recentAttempts: recent,
        activity,
        trend: days,
      };
    },
  };
}

function topicMastery(syllabus, own, ownLatest) {
  const agg = Object.fromEntries(syllabus.map((t) => [t.id, { questions: 0, fracSum: 0, attempts: 0, scoreSum: 0, maxSum: 0, last: null }]));
  for (const a of own) for (const t of JSON.parse(a.topics)) {
    const g = agg[t]; if (!g) continue;
    g.attempts++; g.scoreSum += a.score; g.maxSum += a.max_score; g.last = a.created_at;
  }
  for (const a of ownLatest) for (const t of JSON.parse(a.topics)) {
    const g = agg[t]; if (!g) continue;
    g.questions++; g.fracSum += a.max_score ? a.score / a.max_score : 0;
  }
  return syllabus.map((t) => {
    const g = agg[t.id];
    const mastery = g.questions ? Math.round((g.fracSum / g.questions) * 100) : null;
    let level = 'not-started';
    if (mastery != null) level = mastery >= 80 && g.questions >= 2 ? 'strong' : mastery < 50 ? 'weak' : 'developing';
    const label = t.lab ? `Lab ${String(t.lab).padStart(2, '0')}: ${t.name}` : t.name;
    return { id: t.id, track: t.track, lab: t.lab ?? null, week: t.week ?? null, name: t.name, label, mastery, questionsAttempted: g.questions, attempts: g.attempts, accuracy: g.maxSum ? Math.round((g.scoreSum / g.maxSum) * 100) : null, lastPracticed: g.last, level };
  });
}

// Repeated mistakes: concepts failed in 2+ separate attempts, kept per track.
function collectMistakes(attempts) {
  const fails = {};
  for (const a of attempts) {
    const r = JSON.parse(a.result);
    if (r.infrastructureError) continue; // a service failure is not a student mistake
    const seen = new Set();
    for (const i of r.items || []) if (!i.ok && i.max > 0) {
      const issue = issueLabel(i);
      if (!issue) continue;
      const key = `${a.track}|${i.concept || ''}|${issue}`;
      if (seen.has(key)) continue; seen.add(key);
      (fails[key] ||= { track: a.track, concept: i.concept, issue, count: 0, questions: new Set(), last: a.created_at });
      fails[key].count++; fails[key].questions.add(a.question_id); fails[key].last = a.created_at;
    }
  }
  return fails;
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
