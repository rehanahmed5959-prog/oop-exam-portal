import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from '../api.js';
import { navigate } from '../router.jsx';
import { Loading, ErrorNotice, useConfirm, fmtScore } from '../components/common.jsx';
import { QuestionStatement, AnswerInput, CodeWorkspace, emptyAnswer, isAnswered, QuestionMeta } from '../components/Question.jsx';

const SAVE_DEBOUNCE_MS = 2000;
const fmtClock = (s) => {
  s = Math.max(0, Math.floor(s));
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return `${h ? `${h}:` : ''}${String(m).padStart(h ? 2 : 1, '0')}:${String(sec).padStart(2, '0')}`;
};

export default function ExamRoom({ id }) {
  const [exam, setExam] = useState(null);
  const [loadError, setLoadError] = useState(null);
  const [answers, setAnswers] = useState({});
  const [flags, setFlags] = useState({});
  const [visited, setVisited] = useState({});
  const [idx, setIdx] = useState(0);
  const [remaining, setRemaining] = useState(null);
  const [save, setSave] = useState({ state: 'idle', at: null, error: null });
  const [submitting, setSubmitting] = useState(false);
  const [announce, setAnnounce] = useState('');
  const [confirm, dialog] = useConfirm();

  const endAt = useRef(null);
  const dirty = useRef(new Set());
  const metaDirty = useRef(false);
  const stateRef = useRef({});
  stateRef.current = { answers, flags, visited };
  const saveTimer = useRef(null);
  const saving = useRef(false);
  const finished = useRef(false);

  // ---- load ----
  useEffect(() => {
    api(`/exams/${encodeURIComponent(id)}`).then((e) => {
      if (e.status !== 'in_progress') { navigate(`/exams/${id}/result`, { replace: true }); return; }
      setExam(e);
      setAnswers(e.answers || {});
      setFlags(e.flags || {});
      setVisited(e.visited || {});
      endAt.current = Date.now() + e.remainingSec * 1000;
      setRemaining(e.remainingSec);
      const saved = Number(sessionStorage.getItem(`exam-idx-${id}`));
      setIdx(Number.isInteger(saved) && saved < e.questions.length ? saved : 0);
      document.title = `${e.title} · Exam in progress`;
    }).catch(setLoadError);
  }, [id]);

  const gotoResult = useCallback(() => { finished.current = true; navigate(`/exams/${id}/result`, { replace: true }); }, [id]);

  // ---- saving ----
  const flush = useCallback(async () => {
    if (finished.current || saving.current) return;
    if (!dirty.current.size && !metaDirty.current) return;
    saving.current = true;
    const ids = [...dirty.current];
    dirty.current.clear();
    metaDirty.current = false;
    const { answers: a, flags: f, visited: v } = stateRef.current;
    const payload = { answers: Object.fromEntries(ids.map((k) => [k, a[k] ?? null])), flags: f, visited: v, clientSavedAt: new Date().toISOString() };
    setSave((s) => ({ ...s, state: 'saving' }));
    try {
      const r = await api(`/exams/${encodeURIComponent(id)}/answers`, { method: 'PUT', body: payload });
      endAt.current = Date.now() + r.remainingSec * 1000;
      setSave({ state: 'saved', at: new Date(r.savedAt), error: null });
    } catch (e) {
      if (e.status === 409) { gotoResult(); return; }
      ids.forEach((k) => dirty.current.add(k));
      metaDirty.current = true;
      setSave({ state: 'error', at: null, error: e.status === 0 ? 'Offline: answers kept on this page, retrying' : `Not saved (${e.message}); retrying` });
      clearTimeout(saveTimer.current);
      saveTimer.current = setTimeout(flush, 5000);
    } finally { saving.current = false; }
  }, [id, gotoResult]);

  const schedule = useCallback(() => {
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(flush, SAVE_DEBOUNCE_MS);
  }, [flush]);

  // Periodic safety net and save on leaving the page.
  useEffect(() => {
    const t = setInterval(flush, 15000);
    const onHide = () => {
      if (finished.current || (!dirty.current.size && !metaDirty.current)) return;
      const { answers: a, flags: f, visited: v } = stateRef.current;
      fetch(`/api/exams/${encodeURIComponent(id)}/answers`, {
        method: 'PUT', keepalive: true, credentials: 'same-origin', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: Object.fromEntries([...dirty.current].map((k) => [k, a[k] ?? null])), flags: f, visited: v }),
      }).catch(() => {});
    };
    const onBefore = (e) => { if (!finished.current && (dirty.current.size || saving.current)) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('pagehide', onHide);
    window.addEventListener('beforeunload', onBefore);
    const onVis = () => { if (document.visibilityState === 'hidden') flush(); };
    document.addEventListener('visibilitychange', onVis);
    return () => { clearInterval(t); clearTimeout(saveTimer.current); window.removeEventListener('pagehide', onHide); window.removeEventListener('beforeunload', onBefore); document.removeEventListener('visibilitychange', onVis); };
  }, [id, flush]);

  // ---- submit ----
  const doSubmit = useCallback(async (reason) => {
    if (finished.current) return;
    setSubmitting(reason);
    clearTimeout(saveTimer.current);
    const { answers: a } = stateRef.current;
    const pending = Object.fromEntries([...dirty.current].filter((k) => a[k] != null).map((k) => [k, a[k]]));
    try {
      await api(`/exams/${encodeURIComponent(id)}/submit`, { method: 'POST', body: { answers: pending } });
    } catch (e) {
      if (e.status !== 409 && reason === 'manual') { setSubmitting(false); setSave({ state: 'error', error: `Submission failed: ${e.message}. Try again.` }); return; }
      // On timeout the server submits by itself; the result page will show it.
    }
    gotoResult();
  }, [id, gotoResult]);

  // ---- timer ----
  useEffect(() => {
    if (!exam) return;
    const tick = () => {
      const left = Math.round((endAt.current - Date.now()) / 1000);
      setRemaining(left);
      if ([600, 300, 60].includes(left)) setAnnounce(`${left / 60} minute${left === 60 ? '' : 's'} remaining.`);
      if (left <= 0 && !finished.current) doSubmit('timeout');
    };
    tick();
    const t = setInterval(tick, 1000);
    return () => clearInterval(t);
  }, [exam, doSubmit]);

  // Mark the current question visited.
  const q = exam?.questions[idx];
  useEffect(() => {
    if (!q) return;
    sessionStorage.setItem(`exam-idx-${id}`, String(idx));
    if (!visited[q.id]) { setVisited((v) => ({ ...v, [q.id]: true })); metaDirty.current = true; schedule(); }
    document.getElementById('exam-main')?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [q?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  if (loadError) return <div className="main"><ErrorNotice error={loadError} /><button className="btn" onClick={() => navigate('/exams')}>Back to exams</button></div>;
  if (!exam || !q) return <div className="main"><Loading label="Opening your exam…" /></div>;

  const setAnswer = (value) => {
    setAnswers((a) => ({ ...a, [q.id]: value }));
    dirty.current.add(q.id);
    setSave((s) => ({ ...s, state: 'dirty' }));
    schedule();
  };
  const toggleFlag = () => { setFlags((f) => { const n = { ...f }; if (n[q.id]) delete n[q.id]; else n[q.id] = true; return n; }); metaDirty.current = true; schedule(); };
  const value = answers[q.id] ?? emptyAnswer(q);
  const answeredCount = exam.questions.filter((x) => isAnswered(x, answers[x.id])).length;
  const flaggedList = exam.questions.map((x, i) => (flags[x.id] ? i + 1 : null)).filter(Boolean);
  const sections = exam.config.sections;

  const askSubmit = async () => {
    await flush();
    const unanswered = exam.questions.length - answeredCount;
    const ok = await confirm({
      title: 'Submit your exam?',
      body: (<>
        <p>You have answered <b>{answeredCount} of {exam.questions.length}</b> questions{remaining > 0 ? ` and have ${fmtClock(remaining)} left` : ''}.</p>
        {unanswered > 0 && <p className="notice warn">{unanswered} question{unanswered === 1 ? ' is' : 's are'} unanswered and will score 0.</p>}
        {flaggedList.length > 0 && <p>Flagged for review: question{flaggedList.length === 1 ? '' : 's'} {flaggedList.join(', ')}.</p>}
        <p>You cannot change your answers after submitting.</p>
      </>),
      confirm: 'Submit exam', cancel: 'Keep working',
    });
    if (ok) doSubmit('manual');
  };

  const saveText = { idle: 'Answers are saved automatically', dirty: 'Unsaved changes…', saving: 'Saving…', saved: `All answers saved ${save.at ? save.at.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : ''}`, error: save.error }[save.state];
  const low = remaining != null && remaining <= 300;

  if (submitting) {
    return (
      <div className="main" style={{ maxWidth: 640 }}>
        <h1>{submitting === 'timeout' ? 'Time is up' : 'Submitting your exam'}</h1>
        <p className="muted">{submitting === 'timeout' ? 'Your answers are being submitted automatically.' : 'Your answers are being marked.'} Programming answers are compiled and tested, which can take a moment.</p>
        <Loading label="Marking…" />
      </div>
    );
  }

  return (
    <div className="exam-room">
      {dialog}
      <header className="exam-bar">
        <h1>{exam.title}</h1>
        <span className="small muted">{answeredCount}/{exam.questions.length} answered · {fmtScore(exam.maxScore)} marks</span>
        <span style={{ flex: 1 }} />
        <span className={`save-state${save.state === 'error' ? ' error' : ''}`} role="status">{saveText}</span>
        <span className={`timer${low ? ' low' : ''}`} role="timer" aria-label={`Time remaining ${fmtClock(remaining)}`}>{fmtClock(remaining)}</span>
        <button className="btn" onClick={askSubmit}>Submit exam</button>
      </header>
      <div className="visually-hidden" aria-live="assertive">{announce}</div>
      <div className="exam-body">
        <nav className="palette" aria-label="Questions">
          {sections.map((s) => (
            <div key={s.id}>
              <h2>{s.name}</h2>
              <div className="cells">
                {exam.questions.map((x, i) => x.section !== s.id ? null : (
                  <button key={x.id} type="button"
                    className={`cell${isAnswered(x, answers[x.id]) ? ' answered' : ''}${visited[x.id] ? ' visited' : ''}${i === idx ? ' current' : ''}${flags[x.id] ? ' flagged' : ''}`}
                    aria-current={i === idx ? 'step' : undefined}
                    aria-label={`Question ${i + 1}, ${fmtScore(x.marks)} marks, ${isAnswered(x, answers[x.id]) ? 'answered' : visited[x.id] ? 'seen, not answered' : 'not seen'}${flags[x.id] ? ', flagged' : ''}`}
                    onClick={() => setIdx(i)}>{i + 1}</button>
                ))}
              </div>
            </div>
          ))}
          <div className="legend" aria-hidden="true">
            <div><span className="a" />Answered</div>
            <div><span className="v" />Seen, not answered</div>
            <div><span />Not seen</div>
            <div><span className="f" />Flagged for review</div>
          </div>
        </nav>
        <main id="exam-main" className="exam-main" tabIndex={-1}>
          <div className="exam-q-head">
            <h2>Question {idx + 1} <span className="muted small" style={{ fontFamily: 'var(--sans)' }}>of {exam.questions.length} · {sections.find((s) => s.id === q.section)?.name}</span></h2>
            <span className="marks-label">[{fmtScore(q.marks)} mark{q.marks === 1 ? '' : 's'}]</span>
          </div>
          <h3 style={{ marginTop: 4 }}>{q.title}</h3>
          <QuestionMeta q={q} exam />
          {q.kind === 'programming' ? (
            <div className="workspace">
              <div className="sheet statement"><QuestionStatement q={q} /></div>
              <CodeWorkspace q={q} code={value?.code ?? ''} onChange={(code) => setAnswer({ code })}
                extraActions={<><span className="spacer" /><button type="button" className="btn small ghost" onClick={async () => { if (await confirm({ title: 'Reset this answer?', body: 'Your code for this question is replaced with the starter code.', confirm: 'Reset', danger: true })) setAnswer({ code: q.starterCode || '' }); }}>Reset to starter code</button></>} />
            </div>
          ) : (
            <div className="sheet">
              <QuestionStatement q={q} />
              <div style={{ marginTop: 16 }}><AnswerInput q={q} value={value} onChange={setAnswer} /></div>
              {q.kind === 'mcq' && value != null && <button type="button" className="btn small ghost" onClick={() => setAnswer(null)}>Clear selection</button>}
            </div>
          )}
          <div className="exam-nav">
            <button className="btn secondary" onClick={() => setIdx(idx - 1)} disabled={idx === 0}>Previous</button>
            <button className="btn ghost" aria-pressed={!!flags[q.id]} onClick={toggleFlag}>{flags[q.id] ? 'Remove flag' : 'Flag for review'}</button>
            {idx < exam.questions.length - 1
              ? <button className="btn" onClick={() => setIdx(idx + 1)}>Next question</button>
              : <button className="btn" onClick={askSubmit}>Review and submit</button>}
          </div>
        </main>
      </div>
    </div>
  );
}
