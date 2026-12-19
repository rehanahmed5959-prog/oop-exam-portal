import { useState } from 'react';
import { api } from '../api.js';
import { navigate, Link } from '../router.jsx';
import { useApi, useApp, Loading, ErrorNotice, useConfirm, fmtScore, fmtDate, KIND_NAMES } from '../components/common.jsx';

export default function Exams() {
  const { meta } = useApp();
  const presets = meta.examPresets;
  const [preset, setPreset] = useState(() => (new URLSearchParams(location.search).get('track') === 'theory' ? 'theory' : 'lab'));
  const [duration, setDuration] = useState(presets[preset]?.durationMin ?? 90);
  const [topics, setTopics] = useState([]);
  const [difficulties, setDifficulties] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const { data, error: listError, loading, reload } = useApi('/exams');
  const [confirm, dialog] = useConfirm();
  const p = presets[preset];
  const total = p.sections.reduce((s, x) => s + x.marks, 0);
  const active = data?.exams.find((e) => e.status === 'in_progress');

  const choosePreset = (k) => { setPreset(k); setDuration(presets[k].durationMin); setTopics([]); };
  const trackTopics = meta.topics.filter((t) => t.track === p.track);
  const toggle = (list, set, v) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  const start = async () => {
    const ok = await confirm({
      title: `Start “${p.title}”?`,
      body: (<>
        <p>You will have <b>{duration} minutes</b> for {p.sections.reduce((s, x) => s + x.count, 0)} questions worth {total} marks.</p>
        <ul className="small">
          <li>The timer starts now and keeps running if you close the page. You can come back to the exam from the dashboard.</li>
          <li>Answers are saved automatically every few seconds.</li>
          <li>No hints or solutions are shown during the exam. You may compile and run your code.</li>
          <li>When time runs out the exam is submitted automatically.</li>
        </ul>
      </>),
      confirm: 'Start the exam',
    });
    if (!ok) return;
    setBusy(true); setError(null);
    try {
      const body = { preset, durationMin: Number(duration), topics, difficulties };
      const e = await api('/exams', { method: 'POST', body });
      navigate(`/exams/${e.id}`);
    } catch (e) { setError(e); setBusy(false); }
  };

  return (
    <>
      {dialog}
      <div className="page-head">
        <div>
          <h1>Timed exams</h1>
          <p>The lab exam and the theory exam are separate papers with separate syllabi. Each paper is assembled from validated questions, preferring ones you have not seen and spreading the topics.</p>
        </div>
      </div>

      {active && (
        <div className="notice warn row between" style={{ marginBottom: 16 }}>
          <span>“{active.title}” is in progress (started {fmtDate(active.started_at)}).</span>
          <button className="btn small" onClick={() => navigate(`/exams/${active.id}`)}>Return to exam</button>
        </div>
      )}

      <div className="grid dash">
        <section className="sheet" aria-labelledby="setup-h">
          <h2 id="setup-h" className="section-title">Set up a paper</h2>
          <fieldset className="options">
            <legend className="small"><b>Exam</b></legend>
            {Object.entries(presets).map(([k, v]) => (
              <label key={k} className={`option${preset === k ? ' selected' : ''}`}>
                <input type="radio" name="preset" checked={preset === k} onChange={() => choosePreset(k)} />
                <div>
                  <div><b>{v.title}</b> <span className="muted small">({v.durationMin} min, {v.sections.reduce((s, x) => s + x.marks, 0)} marks)</span></div>
                  <div className="xs muted">{meta.tracks.find((t) => t.id === v.track)?.summary}</div>
                  <ul className="small muted" style={{ margin: '4px 0 0', paddingLeft: 18 }}>
                    {v.sections.map((s) => <li key={s.id}>{s.name}: {s.count} question{s.count === 1 ? '' : 's'}, {s.marks} marks ({s.kinds.map((x) => KIND_NAMES[x]).join(', ')}{s.difficulties ? `; ${s.difficulties.join('/')}` : ''})</li>)}
                  </ul>
                </div>
              </label>
            ))}
          </fieldset>

          <div className="grid two" style={{ marginTop: 12 }}>
            <label className="field">Duration (minutes)
              <input type="number" min={5} max={240} value={duration} onChange={(e) => setDuration(e.target.value)} />
              <span className="hint">Between 5 and 240. The real paper length is {p.durationMin} minutes.</span>
            </label>
            <fieldset className="field" style={{ border: 0, padding: 0, margin: 0 }}>
              <legend className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Difficulty (optional)</legend>
              <div className="row">{meta.difficulties.map((d) => (
                <label key={d.id} className="check small"><input type="checkbox" checked={difficulties.includes(d.id)} onChange={() => toggle(difficulties, setDifficulties, d.id)} /> {d.name}</label>
              ))}</div>
            </fieldset>
          </div>

          <fieldset className="field" style={{ border: 0, padding: 0 }}>
            <legend className="small" style={{ fontWeight: 700, marginBottom: 4 }}>Limit to {p.track === 'lab' ? 'labs' : 'theory units'} (optional, leave empty for the whole {p.track} syllabus)</legend>
            <div className="grid two" style={{ gap: 4 }}>{trackTopics.map((t) => (
              <label key={t.id} className="check small"><input type="checkbox" checked={topics.includes(t.id)} onChange={() => toggle(topics, setTopics, t.id)} /> {t.label}</label>
            ))}</div>
            {p.track === 'lab' && <p className="xs muted" style={{ margin: '6px 0 0' }}>Lab 10 (MVC) is excluded from the examination.</p>}
          </fieldset>

          {error && <div className="notice error" role="alert" style={{ marginBottom: 12 }}>
            {error.message}
            {error.data?.examId && <> <button className="btn small" style={{ marginLeft: 8 }} onClick={() => navigate(`/exams/${error.data.examId}`)}>Return to exam</button></>}
          </div>}
          <button className="btn" onClick={start} disabled={busy || !!active}>{busy ? 'Preparing paper…' : 'Start exam'}</button>
          {active && <span className="xs muted" style={{ marginLeft: 10 }}>Finish your running exam first.</span>}
        </section>

        <section className="sheet" aria-labelledby="hist-h">
          <h2 id="hist-h" className="section-title">Your exams</h2>
          {loading && !data ? <Loading /> : listError ? <ErrorNotice error={listError} onRetry={reload} /> : data.exams.length === 0 ? (
            <p className="muted small">You have not taken an exam yet. Results, section marks and topic breakdowns appear here.</p>
          ) : (
            <ul className="recs">{data.exams.map((e) => (
              <li key={e.id}>
                <div>
                  <div className="small"><b>{e.title}</b> {e.track ? <span className="track-badge">{e.track === 'lab' ? 'Lab' : 'Theory'}</span> : <span className="track-badge">Combined (older)</span>}</div>
                  <div className="xs muted">{fmtDate(e.started_at)} · {e.status === 'in_progress' ? 'in progress' : e.status === 'grading' ? 'being marked' : e.submit_reason === 'timeout' ? 'auto-submitted' : 'submitted'}</div>
                </div>
                {e.status === 'submitted' ? (
                  <div className="row"><span className="score-line">{fmtScore(e.score)}/{fmtScore(e.max_score)}</span><Link to={`/exams/${e.id}/result`} className="btn small secondary">Review</Link></div>
                ) : e.status === 'in_progress' ? <Link to={`/exams/${e.id}`} className="btn small">Resume</Link> : <Link to={`/exams/${e.id}/result`} className="btn small secondary">View</Link>}
              </li>
            ))}</ul>
          )}
        </section>
      </div>
    </>
  );
}
