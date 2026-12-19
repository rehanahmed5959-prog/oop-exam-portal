import { useState } from 'react';
import { Link } from '../router.jsx';
import { useApi, useApp, Loading, ErrorNotice, Empty, EvaluationView, fmtScore, fmtDate, KIND_NAMES } from '../components/common.jsx';
import { QuestionStatement, QuestionMeta, AnswerReview, SolutionView } from '../components/Question.jsx';

export default function History() {
  const { meta } = useApp();
  const [mode, setMode] = useState('');
  const { data, error, loading, reload } = useApi(`/attempts?limit=200${mode ? `&mode=${mode}` : ''}`);
  const topicName = Object.fromEntries(meta.topics.map((t) => [t.id, t.label]));
  return (
    <>
      <div className="page-head">
        <div><h1>Attempt history</h1><p>Every answer you have submitted, newest first. Open one to see its marked feedback again.</p></div>
        <div className="seg" role="group" aria-label="Show">
          {[['', 'All'], ['practice', 'Practice'], ['exam', 'Exams']].map(([v, l]) => <button key={v} type="button" aria-pressed={mode === v} onClick={() => setMode(v)}>{l}</button>)}
        </div>
      </div>
      {loading && !data ? <Loading /> : error ? <ErrorNotice error={error} onRetry={reload} /> : data.attempts.length === 0 ? (
        <Empty title="No attempts yet" action={<Link to="/practice" className="btn">Practise a topic</Link>}>Submitted answers appear here with their marks.</Empty>
      ) : (
        <div className="sheet" style={{ padding: 0 }}>
          <table className="data">
            <thead><tr><th scope="col">When</th><th scope="col">Question</th><th scope="col">Type</th><th scope="col">Topics</th><th scope="col">Mode</th><th scope="col" className="num">Time</th><th scope="col" className="num">Score</th></tr></thead>
            <tbody>{data.attempts.map((a) => (
              <tr key={a.id}>
                <td className="muted small">{fmtDate(a.created_at)}</td>
                <td><Link to={`/attempts/${a.id}`}>{a.title || a.question_id}</Link>{a.solution_revealed ? <span className="xs muted"> · solution viewed</span> : null}</td>
                <td className="small">{KIND_NAMES[a.kind] || a.kind}</td>
                <td className="small">{a.topics.map((t) => topicName[t] || t).join(', ')}</td>
                <td className="small">{a.mode === 'exam' ? <Link to={`/exams/${a.exam_id}/result`}>Exam</Link> : 'Practice'}</td>
                <td className="num small">{a.time_taken_sec != null ? `${Math.max(1, Math.round(a.time_taken_sec / 60))} min` : '–'}</td>
                <td className="num"><span className="score-line">{fmtScore(a.score)}/{fmtScore(a.max_score)}</span></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </>
  );
}

export function AttemptDetail({ id }) {
  const { data: a, error, loading, reload } = useApi(`/attempts/${encodeURIComponent(id)}`);
  if (loading && !a) return <Loading />;
  if (error) return <ErrorNotice error={error} onRetry={reload} />;
  const q = a.question;
  return (
    <>
      <div className="page-head" style={{ alignItems: 'flex-start' }}>
        <div>
          <p className="small"><Link to="/history">Attempt history</Link> / attempt {a.id}</p>
          <h1>{q.title}</h1>
          <QuestionMeta q={q} />
          <p className="small muted">{a.mode === 'exam' ? 'Exam answer' : 'Practice attempt'} · {fmtDate(a.created_at)}</p>
        </div>
        <Link to={`/practice/${q.id}`} className="btn">Try this question again</Link>
      </div>
      <div className="grid two">
        <div className="stack">
          <section className="sheet"><h2 className="section-title">Question</h2><QuestionStatement q={q} /></section>
          <section className="sheet"><h2 className="section-title">Your answer</h2><AnswerReview q={q} answer={a.answer} /></section>
        </div>
        <div className="stack">
          <section className="sheet"><EvaluationView result={a.result} kind={q.kind} /></section>
          {a.result.solution && <section className="sheet"><h2 className="section-title">Solution</h2><SolutionView q={q} solution={a.result.solution} /></section>}
        </div>
      </div>
    </>
  );
}
