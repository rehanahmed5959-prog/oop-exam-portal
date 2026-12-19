import { useApi, Loading, ErrorNotice, Meter, fmtScore, fmtDate, useApp, KIND_NAMES } from '../components/common.jsx';
import { Link, navigate } from '../router.jsx';

const LEVEL = { strong: ['strong', 'Strong'], weak: ['weak', 'Weak'], developing: ['developing', 'Developing'], 'not-started': ['', 'Not started'] };

function recAction(r) {
  if (r.type === 'practice') return [`/practice?topic=${r.topic}`, 'Practise'];
  if (r.type === 'mistakes') return ['/mistakes', 'Open mistakes'];
  if (r.type === 'area') return [`/practice?area=${r.area}`, 'Practise'];
  if (r.type === 'exam') return ['/exams', 'Set up exam'];
  return ['/practice', 'Practise'];
}

export default function Dashboard() {
  const { user } = useApp();
  const { data: d, error, loading, reload } = useApi('/stats/dashboard');
  if (loading && !d) return <Loading />;
  if (error) return <ErrorNotice error={error} onRetry={reload} />;
  const t = d.totals;
  const fresh = t.attempts === 0 && t.examsTaken === 0;
  const maxTrend = Math.max(1, ...d.trend.map((x) => x.attempts));

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Hello, {user.username}</h1>
          <p>{fresh ? 'Nothing recorded yet. Every figure on this page comes from your own attempts, so start with a practice question.' : 'Your progress, from every practice attempt and timed exam you have submitted.'}</p>
        </div>
        <div className="row">
          <Link to="/practice" className="btn secondary">Practise a topic</Link>
          <Link to="/exams" className="btn">Take a timed exam</Link>
        </div>
      </div>

      {t.examInProgress && (
        <div className="notice warn row between" style={{ marginBottom: 16 }}>
          <span>You have a timed exam in progress. The clock keeps running while you are away.</span>
          <button className="btn small" onClick={() => navigate(`/exams/${t.examInProgress}`)}>Return to exam</button>
        </div>
      )}

      <div className="grid dash">
        <div className="stack">
          <section className="sheet" aria-labelledby="ready-h">
            <h2 id="ready-h" className="section-title">Exam readiness</h2>
            <div className="readiness">
              <div className="score" aria-label={`Readiness ${d.readiness} out of 100`}>{d.readiness}<small>/100</small></div>
              <div className="breakdown">
                {d.readinessBreakdown.map((b) => (
                  <div key={b.label} className="line" title={b.detail}>
                    <span>{b.label} <span className="muted xs">({b.weight}%)</span></span>
                    <Meter value={b.value} label={b.label} />
                    <span className="xs" style={{ textAlign: 'right' }}>{b.value}%</span>
                  </div>
                ))}
                <p className="xs muted" style={{ margin: 0 }}>{d.readinessBreakdown.map((b) => b.detail).join(' · ')}</p>
              </div>
            </div>
          </section>

          <div className="figures" role="list">
            <div role="listitem"><div className="v">{t.questionsSolved}<span className="muted" style={{ fontSize: '1rem' }}>/{t.questionsAttempted}</span></div><div className="l">Questions fully solved / attempted</div></div>
            <div role="listitem"><div className="v">{d.averages.practicePct == null ? '–' : `${d.averages.practicePct}%`}</div><div className="l">Average practice score</div></div>
            <div role="listitem"><div className="v">{d.averages.examPct == null ? '–' : `${d.averages.examPct}%`}</div><div className="l">Average exam score ({t.examsTaken} taken)</div></div>
            <div role="listitem"><div className="v">{t.totalTimeMin} min</div><div className="l">Time spent answering</div></div>
          </div>

          <section className="sheet" aria-labelledby="topics-h">
            <div className="row between"><h2 id="topics-h" className="section-title">Topic mastery</h2><span className="xs muted">Latest score on each question you attempted, averaged per topic</span></div>
            <table className="data topic-table">
              <thead><tr><th scope="col">Topic</th><th scope="col">Area</th><th scope="col" style={{ width: '28%' }}>Mastery</th><th scope="col">Level</th><th scope="col" className="num">Questions</th><th scope="col"><span className="visually-hidden">Action</span></th></tr></thead>
              <tbody>
                {d.topics.map((tp) => (
                  <tr key={tp.id}>
                    <td>{tp.name}</td>
                    <td className="muted">{tp.area === 'programming' ? 'Programming' : 'Theory'}</td>
                    <td><div className="row" style={{ flexWrap: 'nowrap' }}><Meter value={tp.mastery} label={`${tp.name} mastery`} /><span className="xs" style={{ minWidth: 34 }}>{tp.mastery == null ? '–' : `${tp.mastery}%`}</span></div></td>
                    <td><span className={`tag ${LEVEL[tp.level][0]}`}>{LEVEL[tp.level][1]}</span></td>
                    <td className="num">{tp.questionsAttempted}</td>
                    <td><Link to={`/practice?topic=${tp.id}`} className="btn small secondary" aria-label={`Practise ${tp.name}`}>Practise</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section className="sheet" aria-labelledby="exams-h">
            <h2 id="exams-h" className="section-title">Previous exams</h2>
            {d.exams.length === 0 ? <p className="muted small">No timed exams yet. A full paper takes 2 hours; a theory paper takes 1 hour.</p> : (
              <table className="data">
                <thead><tr><th scope="col">Exam</th><th scope="col">Submitted</th><th scope="col" className="num">Score</th><th scope="col"><span className="visually-hidden">Action</span></th></tr></thead>
                <tbody>{d.exams.map((e) => (
                  <tr key={e.id}>
                    <td>{e.title}{e.submitReason === 'timeout' && <span className="muted xs"> (auto-submitted)</span>}</td>
                    <td className="muted">{fmtDate(e.submittedAt)}</td>
                    <td className="num"><span className="score-line">{fmtScore(e.score)}/{fmtScore(e.maxScore)}</span> <span className="muted xs">{e.pct}%</span></td>
                    <td><Link to={`/exams/${e.id}/result`} className="btn small secondary">Review</Link></td>
                  </tr>
                ))}</tbody>
              </table>
            )}
          </section>
        </div>

        <div className="stack">
          <section className="sheet" aria-labelledby="recs-h">
            <h2 id="recs-h" className="section-title">What to do next</h2>
            {d.recommendations.length === 0 ? <p className="muted small">No recommendations yet.</p> : (
              <ul className="recs">
                {d.recommendations.map((r, i) => {
                  const [to, label] = recAction(r);
                  return <li key={i}><div><div className="small"><b>{r.title}</b></div><div className="xs muted">{r.reason}</div></div><Link to={to} className="btn small secondary">{label}</Link></li>;
                })}
              </ul>
            )}
          </section>

          <section className="sheet" aria-labelledby="areas-h">
            <h2 id="areas-h" className="section-title">Programming and theory</h2>
            {[['Programming', d.areas.programming], ['Theory', d.areas.theory]].map(([n, a]) => (
              <div key={n} style={{ marginBottom: 10 }}>
                <div className="row between small"><span>{n}</span><span className="muted xs">{a.accuracy == null ? 'no attempts' : `${a.accuracy}% of marks over ${a.attempts} attempt${a.attempts === 1 ? '' : 's'}`}</span></div>
                <Meter value={a.accuracy} label={`${n} accuracy`} />
              </div>
            ))}
            {Object.keys(d.timePerQuestion).length > 0 && (
              <p className="xs muted" style={{ marginTop: 10 }}>Average time per question: {Object.entries(d.timePerQuestion).map(([k, v]) => `${KIND_NAMES[k] || k} ${v} min`).join(', ')}.</p>
            )}
          </section>

          {d.repeatedMistakes.length > 0 && (
            <section className="sheet" aria-labelledby="rep-h">
              <h2 id="rep-h" className="section-title">Repeated mistakes</h2>
              <ul className="recs">{d.repeatedMistakes.map((m, i) => (
                <li key={i}><div><div className="small"><b>{m.issue}</b></div><div className="xs muted">{m.conceptName} · {m.count} times in {m.questions} question{m.questions === 1 ? '' : 's'}</div></div>
                  {m.concept && <Link to={`/practice?topic=${m.concept}`} className="btn small secondary">Practise</Link>}</li>
              ))}</ul>
            </section>
          )}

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
