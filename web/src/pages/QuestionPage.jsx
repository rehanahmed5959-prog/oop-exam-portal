import { useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { navigate, Link } from '../router.jsx';
import { useApi, useApp, Loading, ErrorNotice, EvaluationView, useConfirm, fmtScore, fmtDate } from '../components/common.jsx';
import { QuestionMeta, QuestionStatement, AnswerInput, CodeWorkspace, SolutionView, emptyAnswer, isAnswered } from '../components/Question.jsx';

export default function QuestionPage({ id }) {
  const { meta } = useApp();
  const { data, error, loading, reload } = useApi(`/questions/${encodeURIComponent(id)}`);
  const q = data?.question;
  const [answer, setAnswer] = useState(null);
  const [result, setResult] = useState(null);
  const [solution, setSolution] = useState(null);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState(null);
  const [note, setNote] = useState('');
  const [aiFeedback, setAiFeedback] = useState(false);
  const [history, setHistory] = useState([]);
  const started = useRef(Date.now());
  const [confirm, dialog] = useConfirm();
  const slot = `q-${id}`;

  // Reset per question; restore a saved code draft for programming questions.
  useEffect(() => {
    if (!q) return;
    setResult(null); setSolution(null); setActionError(null); setNote('');
    setHistory(data.attempts || []);
    started.current = Date.now();
    setAnswer(emptyAnswer(q));
    if (q.kind === 'programming') {
      api(`/code/${encodeURIComponent(slot)}`).then((r) => { if (r.code) { setAnswer({ code: r.code }); setNote(`Restored your draft saved ${fmtDate(r.updated_at)}.`); } }).catch(() => {});
    }
  }, [q?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loading && !data) return <Loading />;
  if (error) return <><ErrorNotice error={error} onRetry={reload} /><p><Link to="/practice">Back to practice</Link></p></>;
  if (!q || answer === undefined) return null;

  const submit = async () => {
    setBusy(true); setActionError(null);
    try {
      const timeTakenSec = Math.round((Date.now() - started.current) / 1000);
      const r = await api(`/questions/${encodeURIComponent(q.id)}/submit`, { method: 'POST', body: { answer, timeTakenSec, aiFeedback } });
      setResult(r.result);
      setHistory((h) => [{ id: r.attemptId, score: r.result.score, max_score: r.result.maxScore, created_at: new Date().toISOString() }, ...h]);
      if (r.result.solution) setSolution(r.result.solution);
      setTimeout(() => document.getElementById('result')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    } catch (e) { setActionError(e); } finally { setBusy(false); }
  };
  const reveal = async () => {
    const ok = await confirm({ title: 'Show the solution?', body: 'Try to fix your answer first: you learn more from a second attempt. Once revealed, the solution stays visible for this question and the reveal is recorded in your history.', confirm: 'Show solution' });
    if (!ok) return;
    try { const r = await api(`/questions/${encodeURIComponent(q.id)}/reveal`, { method: 'POST', body: {} }); setSolution(r.solution); } catch (e) { setActionError(e); }
  };
  const next = async () => {
    setBusy(true); setActionError(null);
    try {
      const r = await api('/practice/next', { method: 'POST', body: { topic: q.topics[0], exclude: q.id } });
      navigate(`/practice/${r.question.id}`);
    } catch (e) { setActionError(e); } finally { setBusy(false); }
  };
  const saveDraft = async () => {
    try { await api(`/code/${encodeURIComponent(slot)}`, { method: 'PUT', body: { code: answer.code } }); setNote('Draft saved.'); } catch (e) { setActionError(e); }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(answer.code); setNote('Code copied to the clipboard.'); } catch { setNote('Copy failed: your browser blocked clipboard access.'); }
  };
  const resetCode = async () => {
    if (await confirm({ title: 'Reset the code?', body: 'This replaces your code with the starter code. Your saved draft is not changed until you save again.', confirm: 'Reset code', danger: true })) setAnswer({ code: q.starterCode || '' });
  };

  const canAi = meta.features.ai && (q.kind === 'programming' || q.kind === 'short');
  const answered = isAnswered(q, answer);
  const best = history.length ? Math.max(...history.map((h) => h.score / h.max_score)) : null;

  const actions = (
    <div className="row" style={{ marginTop: 4 }}>
      <button className="btn" onClick={submit} disabled={busy || !answered}>{busy ? 'Marking…' : result ? 'Submit again' : 'Submit for marking'}</button>
      {canAi && <label className="check small"><input type="checkbox" checked={aiFeedback} onChange={(e) => setAiFeedback(e.target.checked)} /> Add AI tutor feedback</label>}
      {!answered && !result && <span className="xs muted">{q.kind === 'programming' ? 'Change the starter code to submit.' : 'Answer the question to submit.'}</span>}
    </div>
  );

  const resultBlock = result && (
    <section id="result" className="sheet" aria-label="Marking result">
      <EvaluationView result={result} kind={q.kind} />
      <div className="row" style={{ marginTop: 16 }}>
        <button className="btn secondary" onClick={() => { setResult(null); started.current = Date.now(); }}>Try again</button>
        {!solution && <button className="btn ghost" onClick={reveal}>Show solution…</button>}
        <button className="btn" onClick={next} disabled={busy}>Next question</button>
      </div>
    </section>
  );
  const solutionBlock = solution && <section className="sheet" aria-label="Solution"><h3>Solution</h3><SolutionView q={q} solution={solution} /></section>;

  const header = (
    <div className="page-head" style={{ alignItems: 'flex-start' }}>
      <div>
        <p className="small"><Link to="/practice">Topic practice</Link> / {q.id}</p>
        <h1>{q.title}</h1>
        <QuestionMeta q={q} />
      </div>
      <div className="small muted" style={{ textAlign: 'right' }}>
        {history.length ? <>Attempts: {history.length} · best {Math.round(best * 100)}%</> : 'Not attempted yet'}
        {history.length > 0 && <div><Link to={`/attempts/${history[0].id}`}>Last attempt</Link></div>}
      </div>
    </div>
  );

  return (
    <>
      {dialog}
      {header}
      {actionError && <div className="notice error" role="alert" style={{ marginBottom: 12 }}>{actionError.message}</div>}
      {q.kind === 'programming' ? (
        <div className="workspace">
          <div className="sheet statement"><QuestionStatement q={q} /></div>
          <div className="stack">
            <CodeWorkspace q={q} code={answer?.code || ''} onChange={(code) => setAnswer({ code })}
              extraActions={<>
                <span className="spacer" />
                <button type="button" className="btn small ghost" onClick={saveDraft}>Save draft</button>
                <button type="button" className="btn small ghost" onClick={copy}>Copy</button>
                <button type="button" className="btn small ghost" onClick={resetCode}>Reset</button>
              </>} />
            {note && <p className="xs muted" role="status">{note}</p>}
            {actions}
            {resultBlock}
            {solutionBlock}
          </div>
        </div>
      ) : (
        <div className="stack">
          <div className="sheet">
            <QuestionStatement q={q} />
            <div style={{ marginTop: 16 }}><AnswerInput q={q} value={answer} onChange={setAnswer} /></div>
            {actions}
          </div>
          {resultBlock}
          {solutionBlock}
        </div>
      )}
      {history.length > 1 && (
        <section className="page-section">
          <h2 className="section-title">Your attempts at this question</h2>
          <table className="data"><tbody>{history.slice(0, 8).map((h) => (
            <tr key={h.id}><td className="muted">{fmtDate(h.created_at)}</td><td className="num"><span className="score-line">{fmtScore(h.score)}/{fmtScore(h.max_score)}</span></td><td><Link to={`/attempts/${h.id}`}>View</Link></td></tr>
          ))}</tbody></table>
        </section>
      )}
    </>
  );
}
