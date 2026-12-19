import { useState } from 'react';
import { Link } from '../router.jsx';
import { useApi, useApp, Loading, ErrorNotice, Empty, fmtScore, fmtDate, KIND_NAMES } from '../components/common.jsx';

export default function Mistakes() {
  const { meta } = useApp();
  const { data, error, loading, reload } = useApi('/mistakes');
  const topicName = Object.fromEntries(meta.topics.map((t) => [t.id, t.label]));
  const [track, setTrack] = useState(() => new URLSearchParams(location.search).get('track') || '');
  const rows = (data?.mistakes || []).filter((m) => !track || m.track === track);
  return (
    <>
      <div className="page-head">
        <div>
          <h1>Mistakes to retry</h1>
          <p>Questions where your latest attempt did not get full marks, from practice and from submitted exams. A question leaves this list when you retry it and get full marks.</p>
        </div>
      </div>
      <div className="seg" role="group" aria-label="Exam" style={{ marginBottom: 14 }}>
        {[['', 'Both exams'], ['lab', 'Lab exam'], ['theory', 'Theory exam']].map(([v, l]) => (
          <button key={v} type="button" aria-pressed={track === v} onClick={() => setTrack(v)}>{l}</button>
        ))}
      </div>
      {loading && !data ? <Loading /> : error ? <ErrorNotice error={error} onRetry={reload} /> : rows.length === 0 ? (
        <Empty title="No open mistakes" action={<Link to="/practice" className="btn">Practise a topic</Link>}>Every question you have attempted has full marks on its latest attempt.</Empty>
      ) : (
        <div className="sheet" style={{ padding: 0 }}>
          <table className="data">
            <thead><tr><th scope="col">Question</th><th scope="col">What went wrong</th><th scope="col">Revise</th><th scope="col" className="num">Latest</th><th scope="col"><span className="visually-hidden">Actions</span></th></tr></thead>
            <tbody>{rows.map((m) => (
              <tr key={m.attemptId}>
                <td><b>{m.title}</b> <span className="track-badge">{m.track === 'lab' ? 'Lab' : 'Theory'}</span><div className="xs muted">{KIND_NAMES[m.kind]} · {m.mode === 'exam' ? 'from an exam' : 'practice'} · {m.attempts} attempt{m.attempts === 1 ? '' : 's'} · {fmtDate(m.createdAt)}</div></td>
                <td className="small"><ul style={{ margin: 0, paddingLeft: 16 }}>{m.issues.map((x, i) => <li key={i}>{x}</li>)}</ul></td>
                <td className="small">{m.concepts.map((c) => topicName[c] || c).join(', ') || '–'}</td>
                <td className="num"><span className="score-line">{fmtScore(m.score)}/{fmtScore(m.maxScore)}</span></td>
                <td><div className="row" style={{ flexWrap: 'nowrap' }}><Link to={`/practice/${m.questionId}`} className="btn small">Retry</Link><Link to={`/attempts/${m.attemptId}`} className="btn small secondary">Feedback</Link></div></td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      )}
    </>
  );
}
