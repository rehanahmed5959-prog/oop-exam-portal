import { useState } from 'react';
import { useApi, Loading, ErrorNotice, Meter, fmtScore, fmtDate, useApp, KIND_NAMES } from '../components/common.jsx';
import { Link, navigate } from '../router.jsx';

const LEVEL = { strong: ['strong', 'Strong'], weak: ['weak', 'Weak'], developing: ['developing', 'Developing'], 'not-started': ['', 'Not started'] };

function recAction(r) {
  if (r.type === 'practice') return [`/practice?track=${r.track}&topic=${r.topic}`, 'Practise'];
  if (r.type === 'mistakes') return [`/mistakes?track=${r.track}`, 'Open mistakes'];
  if (r.type === 'exam') return [`/exams?track=${r.track}`, 'Set up exam'];
  return ['/practice', 'Practise'];
}

export default function Dashboard() {
  const { user } = useApp();
  const { data: d, error, loading, reload } = useApi('/stats/dashboard');
  const [track, setTrack] = useState(() => (new URLSearchParams(location.search).get('track') === 'theory' ? 'theory' : 'lab'));
  if (loading && !d) return <Loading />;
  if (error) return <ErrorNotice error={error} onRetry={reload} />;
  const t = d.totals;
  const fresh = t.attempts === 0 && t.examsTaken === 0;
  const maxTrend = Math.max(1, ...d.trend.map((x) => x.attempts));
  const tr = d.tracks[track];

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Hello, {user.username}</h1>
          <p>{fresh ? 'Nothing recorded yet. Every figure on this page comes from your own attempts, so start with a practice question.' : 'Your progress, from every practice attempt and timed exam you have submitted.'}</p>
        </div>
        <div className="row">
          <Link to={`/practice?track=${track}`} className="btn secondary">Practise a topic</Link>
          <Link to={`/exams?track=${track}`} className="btn">Take a timed exam</Link>
        </div>
      </div>

      {t.examInProgress && (
        <div className="notice warn row between" style={{ marginBottom: 16 }}>
          <span>You have a timed exam in progress. The clock keeps running while you are away.</span>
          <button className="btn small" onClick={() => navigate(`/exams/${t.examInProgress}`)}>Return to exam</button>
        </div>
      )}

      <div className="track-pair">
        {['lab', 'theory'].map((id) => <TrackSummary key={id} tr={d.tracks[id]} active={track === id} onOpen={() => setTrack(id)} />)}
      </div>

      <div className="seg track-tabs" role="tablist" aria-label="Exam">
        {['lab', 'theory'].map((id) => (
          <button key={id} type="button" role="tab" aria-selected={track === id} aria-controls="track-panel" onClick={() => setTrack(id)}>{d.tracks[id].name}</button>
        ))}
      </div>

      <div className="grid dash" id="track-panel" role="tabpanel" aria-label={`${tr.name} details`}>
        <div className="stack">
          <section className="sheet" aria-labelledby="topics-h">
            <div className="row between"><h2 id="topics-h" className="section-title">{track === 'lab' ? 'Lab mastery' : 'Theory unit mastery'}</h2><span className="xs muted">Latest score on each question you attempted, averaged per {track === 'lab' ? 'lab' : 'unit'}</span></div>
            <table className="data topic-table">
              <thead><tr><th scope="col">{track === 'lab' ? 'Lab' : 'Unit'}</th><th scope="col" style={{ width: '28%' }}>Mastery</th><th scope="col">Level</th><th scope="col" className="num">Questions</th><th scope="col"><span className="visually-hidden">Action</span></th></tr></thead>
              <tbody>
                {tr.topics.map((tp) => (
                  <tr key={tp.id}>
                    <td>{tp.label}</td>
                    <td><div className="row" style={{ flexWrap: 'nowrap' }}><Meter value={tp.mastery} label={`${tp.label} mastery`} /><span className="xs" style={{ minWidth: 34 }}>{tp.mastery == null ? '–' : `${tp.mastery}%`}</span></div></td>
                    <td><span className={`tag ${LEVEL[tp.level][0]}`}>{LEVEL[tp.level][1]}</span></td>
                    <td className="num">{tp.questionsAttempted}</td>
                    <td><Link to={`/practice?track=${track}&topic=${tp.id}`} className="btn small secondary" aria-label={`Practise ${tp.label}`}>Practise</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {track === 'lab' && <p className="xs muted" style={{ marginBottom: 0 }}>Lab 10 (MVC) is not part of the examination.</p>}
          </section>

          <section className="sheet" aria-labelledby="exams-h">
            <h2 id="exams-h" className="section-title">Previous {track} exams</h2>
            {tr.exams.length === 0 ? <p className="muted small">No timed {track} exams yet. {track === 'lab' ? 'A lab paper takes 2½ hours.' : 'A theory paper takes 1½ hours.'}</p> : (
              <table className="data">
                <thead><tr><th scope="col">Exam</th><th scope="col">Submitted</th><th scope="col" className="num">Score</th><th scope="col"><span className="visually-hidden">Action</span></th></tr></thead>
                <tbody>{tr.exams.map((e) => (
                  <tr key={e.id}>
                    <td>{e.title}{e.submitReason === 'timeout' && <span className="muted xs"> (auto-submitted)</span>}</td>
                    <td className="muted">{fmtDate(e.submittedAt)}</td>
                    <td className="num"><span className="score-line">{fmtScore(e.score)}/{fmtScore(e.maxScore)}</span> <span className="muted xs">{e.pct}%</span></td>
                    <td><Link to={`/exams/${e.id}/result`} className="btn small secondary">Review</Link></td>
                  </tr>
                ))}</tbody>
              </table>
            )}
            {d.unassignedExams > 0 && <p className="xs muted" style={{ marginBottom: 0 }}>{d.unassignedExams} older combined paper{d.unassignedExams === 1 ? '' : 's'} (from before the lab and theory exams were separated) {d.unassignedExams === 1 ? 'is' : 'are'} listed in History but not counted here.</p>}
          </section>
        </div>

        <div className="stack">
          <section className="sheet" aria-labelledby="recs-h">
            <h2 id="recs-h" className="section-title">What to do next for the {track} exam</h2>
            {tr.recommendations.length === 0 ? <p className="muted small">No recommendations yet.</p> : (
              <ul className="recs">
                {tr.recommendations.map((r, i) => {
                  const [to, label] = recAction(r);
                  return <li key={i}><div><div className="small"><b>{r.title}</b></div><div className="xs muted">{r.reason}</div></div><Link to={to} className="btn small secondary">{label}</Link></li>;
                })}
              </ul>
            )}
          </section>

          {tr.repeatedMistakes.length > 0 && (
            <section className="sheet" aria-labelledby="rep-h">
              <h2 id="rep-h" className="section-title">Repeated {track} mistakes</h2>
              <ul className="recs">{tr.repeatedMistakes.map((m, i) => (
                <li key={i}><div><div className="small"><b>{m.issue}</b></div><div className="xs muted">{m.conceptName}, {m.count} times in {m.questions} question{m.questions === 1 ? '' : 's'}</div></div>
                  {m.concept && <Link to={`/practice?track=${track}&topic=${m.concept}`} className="btn small secondary">Practise</Link>}</li>
              ))}</ul>
            </section>
          )}

          <section className="sheet" aria-labelledby="time-h">
            <h2 id="time-h" className="section-title">Time</h2>
            <p className="small" style={{ margin: 0 }}>{t.totalTimeMin} min spent answering, across both exams.</p>
            {Object.keys(d.timePerQuestion).length > 0 && (
              <p className="xs muted" style={{ marginBottom: 0 }}>Average time per question: {Object.entries(d.timePerQuestion).map(([k, v]) => `${KIND_NAMES[k] || k} ${v} min`).join(', ')}.</p>
            )}
          </section>

          <section className="sheet" aria-labelledby="trend-h">
            <h2 id="trend-h" className="section-title">Last 14 days</h2>
            <div className="trend" role="img" aria-label={`Attempts per day over the last 14 days: ${d.trend.map((x) => x.attempts).join(', ')}`}>
              {d.trend.map((x) => <div key={x.date} className={`bar${x.attempts ? ' has' : ''}`} style={{ height: `${(x.attempts / maxTrend) * 100}%` }} title={`${x.date}: ${x.attempts} attempt(s)${x.accuracy != null ? `, ${x.accuracy}%` : ''}`} />)}
            </div>
            <div className="row between xs muted"><span>{d.trend[0].date.slice(5)}</span><span>today</span></div>
          </section>

          <section className="sheet" aria-labelledby="act-h">
            <h2 id="act-h" className="section-title">Recent activity</h2>
            {d.activity.length === 0 ? <p className="muted small">Your practice attempts and exams will appear here.</p> : (
              <ul className="recs">{d.activity.map((a, i) => (
                <li key={i}>
                  <div><div className="small">{a.attemptId ? <Link to={`/attempts/${a.attemptId}`}>{a.text}</Link> : a.examId && a.status === 'submitted' ? <Link to={`/exams/${a.examId}/result`}>{a.text}</Link> : a.text}</div><div className="xs muted">{fmtDate(a.at)}</div></div>
                  {a.score != null && <span className="score-line small">{fmtScore(a.score)}/{fmtScore(a.maxScore)}</span>}
                </li>
              ))}</ul>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

function TrackSummary({ tr, active, onOpen }) {
  const h = `ready-${tr.id}`;
  return (
    <section className={`sheet track-card${active ? ' active' : ''}`} aria-labelledby={h}>
      <div className="row between">
        <h2 id={h} className="section-title">{tr.name} readiness</h2>
        {!active && <button type="button" className="btn small secondary" onClick={onOpen}>Show details</button>}
      </div>
      <div className="readiness">
        <div className="score" aria-label={`${tr.name} readiness ${tr.readiness} out of 100`}>{tr.readiness}<small>/100</small></div>
        <div className="breakdown">
          {tr.readinessBreakdown.map((b) => (
            <div key={b.label} className="line" title={b.detail}>
              <span>{b.label} <span className="muted xs">({b.weight}%)</span></span>
              <Meter value={b.value} label={`${tr.name}: ${b.label}`} />
              <span className="xs" style={{ textAlign: 'right' }}>{b.value}%</span>
            </div>
          ))}
          <p className="xs muted" style={{ margin: 0 }}>{tr.readinessBreakdown.map((b) => b.detail).join('. ')}.</p>
        </div>
      </div>
      <dl className="mini-figures">
        <div><dt>Solved / attempted</dt><dd>{tr.questionsSolved}/{tr.questionsAttempted}</dd></div>
        <div><dt>Marks earned</dt><dd>{tr.accuracy == null ? '–' : `${tr.accuracy}%`}</dd></div>
        <div><dt>Exams (average)</dt><dd>{tr.examsTaken}{tr.averageExamPct != null && <span className="muted xs"> ({tr.averageExamPct}%)</span>}</dd></div>
      </dl>
    </section>
  );
}
