import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { Link } from '../router.jsx';
import { Loading, ErrorNotice, Mark, Meter, EvaluationView, RunErrorNotice, fmtScore, fmtDate, KIND_NAMES } from '../components/common.jsx';
import { QuestionStatement, AnswerReview } from '../components/Question.jsx';

const fmtDur = (s) => `${Math.floor(s / 60)} min ${s % 60 ? `${s % 60} s` : ''}`.trim();

export default function ExamResult({ id }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [open, setOpen] = useState({});
  const [remark, setRemark] = useState({ busy: false, error: null, note: '' });
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let stop = false, timer;
    const load = () => api(`/exams/${encodeURIComponent(id)}/result`).then((r) => {
      if (stop) return;
      setData(r);
      if (r.grading) timer = setTimeout(load, 2000);
    }).catch((e) => !stop && setError(e));
    load();
    return () => { stop = true; clearTimeout(timer); };
  }, [id, reloadKey]);

  const retryMarking = async () => {
    setRemark({ busy: true, error: null, note: '' });
    try {
      const r = await api(`/exams/${encodeURIComponent(id)}/remark`, { method: 'POST', body: {} });
      setRemark({ busy: false, error: null, note: r.stillPending ? `${r.remarked} answer${r.remarked === 1 ? '' : 's'} marked; ${r.stillPending} still waiting.` : 'All answers are now marked.' });
      setReloadKey((k) => k + 1);
    } catch (e) { setRemark({ busy: false, error: e, note: '' }); }
  };

  if (error) return <><ErrorNotice error={error} />{error.status === 409 && <Link to={`/exams/${id}`} className="btn">Return to the exam</Link>}</>;
  if (!data) return <Loading />;
  if (data.grading) return <><h1>{data.title}</h1><Loading label="Marking your answers. Programming answers are compiled and run against every test case…" /></>;

  const r = data.result;
  return (
    <>
      <div className="page-head" style={{ alignItems: 'center' }}>
        <div>
          <p className="small"><Link to="/exams">Exams</Link> / result</p>
          <h1>{data.title}</h1>
          <p>Submitted {fmtDate(data.submittedAt)}{r.submitReason === 'timeout' ? ' automatically when time ran out' : ''} · time used {fmtDur(r.durationSec)} · {r.unanswered} unanswered</p>
        </div>
        <Mark score={r.score} max={r.maxScore} big label={`${r.provisional ? 'Provisional total' : 'Total'} ${fmtScore(r.score)} out of ${fmtScore(r.maxScore)}, ${r.percentage} percent of the marked questions`} />
      </div>

      {r.provisional && (
        <div className="notice warn" role="status" style={{ marginBottom: 16 }}>
          <b>{r.pending.length} answer{r.pending.length === 1 ? ' is' : 's are'} waiting to be marked ({fmtScore(r.pendingMarks)} marks).</b>{' '}
          The compiler service failed while marking {r.pending.length === 1 ? 'it' : 'them'}. This is not counted against you: the score above covers only the marked questions, and the percentage is out of {fmtScore(r.maxScore - r.pendingMarks)} marks. Your answers are saved exactly as submitted.
          <div className="row" style={{ marginTop: 8 }}>
            <button className="btn small" onClick={retryMarking} disabled={remark.busy}>{remark.busy ? 'Marking…' : 'Retry marking'}</button>
            {remark.note && <span className="small">{remark.note}</span>}
          </div>
          {remark.error && <div style={{ marginTop: 8 }}><RunErrorNotice error={remark.error} /></div>}
        </div>
      )}
      {!r.provisional && remark.note && <div className="notice ok" role="status" style={{ marginBottom: 16 }}>{remark.note}</div>}

      <div className="grid two">
        <section className="sheet" aria-labelledby="sec-h">
          <h2 id="sec-h" className="section-title">Sections</h2>
          <table className="data"><tbody>{r.sections.map((s) => (
            <tr key={s.id}><td>{s.name}</td><td style={{ width: '35%' }}><Meter value={s.max ? (s.score / s.max) * 100 : 0} label={s.name} /></td><td className="num"><span className="score-line">{fmtScore(s.score)}/{fmtScore(s.max)}</span></td></tr>
          ))}</tbody></table>
          <p className="small" style={{ marginTop: 12 }}><b>{r.percentage}%</b> overall.</p>
        </section>
        <section className="sheet" aria-labelledby="top-h">
          <h2 id="top-h" className="section-title">By topic</h2>
          <table className="data"><tbody>{r.topics.map((t) => (
            <tr key={t.topic}><td>{t.name}</td><td style={{ width: '35%' }}><Meter value={t.pct} label={t.name} /></td><td className="num small">{t.pct}%</td>
              <td>{t.pct < 60 && <Link to={`/practice?topic=${t.topic}`} className="btn small secondary">Practise</Link>}</td></tr>
          ))}</tbody></table>
          {r.revise.length > 0 && <p className="small" style={{ marginTop: 12 }}>Revise first: <b>{r.revise.join(', ')}</b>.</p>}
        </section>
      </div>

      <section className="page-section" aria-labelledby="q-h">
        <div className="row between">
          <h2 id="q-h" className="section-title">Question by question</h2>
          <div className="row">
            <button className="btn small ghost" onClick={() => setOpen(Object.fromEntries(r.questions.map((q) => [q.id, true])))}>Expand all</button>
            <button className="btn small ghost" onClick={() => setOpen({})}>Collapse all</button>
          </div>
        </div>
        <div className="sheet">
          {r.questions.map((x, i) => (
            <div key={x.id} className={i ? 'result-q' : ''}>
              <div className="row between">
                <div>
                  <b>Question {i + 1}.</b> {x.title} <span className="muted small">· {KIND_NAMES[x.kind]}{!x.answered ? ' · not answered' : ''}{x.pending ? ' · awaiting marking' : x.kind === 'programming' && x.answered ? (x.compiled ? ' · compiled' : ' · did not compile') : ''}</span>
                </div>
                <div className="row">
                  {x.pending ? <span className="score-line pending" title="Not yet marked because the compiler service failed">–/{fmtScore(x.marks)}</span> : <span className="score-line">{fmtScore(x.score)}/{fmtScore(x.marks)}</span>}
                  <button className="btn small secondary" aria-expanded={!!open[x.id]} onClick={() => setOpen({ ...open, [x.id]: !open[x.id] })}>{open[x.id] ? 'Hide feedback' : 'Show feedback'}</button>
                </div>
              </div>
              {open[x.id] && (
                <div className="grid two" style={{ marginTop: 14 }}>
                  <div className="stack">
                    <details className="reveal"><summary>Question text</summary><QuestionStatement q={x.question} /></details>
                    <h4 className="small" style={{ margin: '8px 0 4px' }}>Your answer</h4>
                    <AnswerReview q={x.question} answer={x.answer} />
                  </div>
                  <div className="stack">
                    {x.evaluation && <EvaluationView result={x.evaluation} kind={x.kind} compact />}
                    {x.marks !== x.evaluation?.maxScore && x.evaluation && <p className="xs muted">Marked out of {fmtScore(x.evaluation.maxScore)} and scaled to this paper's {fmtScore(x.marks)} marks.</p>}
                    <div className="row"><Link to={`/practice/${x.id}`} className="btn small">Retry in practice</Link></div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </section>
    </>
  );
}
