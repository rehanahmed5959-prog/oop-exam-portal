import { useState } from 'react';
import { api } from '../api.js';
import { useApi, useApp, Loading, ErrorNotice, Empty, fmtDate, fmtScore, KIND_NAMES, DIFF_NAMES } from '../components/common.jsx';
import { QuestionStatement, QuestionMeta, SolutionView } from '../components/Question.jsx';

const GEN_KINDS = ['programming', 'mcq', 'output', 'short', 'furps'];

function Detail({ id, onClose, onChanged }) {
  const { data, error, loading, reload } = useApi(`/admin/questions/${encodeURIComponent(id)}`);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  if (loading && !data) return <Loading />;
  if (error) return <ErrorNotice error={error} onRetry={reload} />;
  const setStatus = async (status) => {
    setBusy(true); setErr(null);
    try { await api(`/admin/questions/${encodeURIComponent(id)}/status`, { method: 'POST', body: { status } }); reload(); onChanged(); } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  const v = data.validation;
  return (
    <section className="sheet" aria-label={`Question ${id}`}>
      <div className="row between">
        <div><h2 style={{ margin: 0 }}>{data.question.title}</h2><p className="small muted">{id} · version {data.version} · {data.origin} · status <b>{data.status}</b> · updated {fmtDate(data.updatedAt)}</p></div>
        <div className="row">
          {data.status === 'validated' && <button className="btn small danger" disabled={busy} onClick={() => setStatus('retired')}>Retire question</button>}
          {data.status === 'retired' && <button className="btn small" disabled={busy || !v?.ok} onClick={() => setStatus('validated')}>Restore question</button>}
          <button className="btn small secondary" onClick={onClose}>Close</button>
        </div>
      </div>
      {err && <div className="notice error">{err.message}</div>}
      <QuestionMeta q={data.question} />
      <div className="grid two">
        <div><QuestionStatement q={data.question} /></div>
        <div className="stack">
          <h3 style={{ margin: 0 }}>Validation</h3>
          {!v ? <p className="muted small">Not validated yet.</p> : (<>
            <p className={`notice ${v.ok ? 'ok' : 'error'}`}>{v.ok ? 'Passed every check' : `${v.errors.length} problem(s)`} · {fmtDate(v.validatedAt)}</p>
            <ul className="criteria small">{(v.checks || []).map((c, i) => <li key={i}><span className={c.ok ? 'tick' : 'cross'}>{c.ok ? '✓' : '✗'}</span><div>{c.name}<div className="detail">{c.detail}</div></div><span /></li>)}</ul>
            {v.errors?.length > 0 && <ul className="small" style={{ color: 'var(--red)' }}>{v.errors.map((e, i) => <li key={i}>{e}</li>)}</ul>}
            {v.warnings?.length > 0 && <ul className="small muted">{v.warnings.map((e, i) => <li key={i}>{e}</li>)}</ul>}
          </>)}
          <h3 style={{ margin: 0 }}>Answer key</h3>
          <SolutionView q={data.question} solution={data.solution} />
        </div>
      </div>
    </section>
  );
}

function Generate({ onDone }) {
  const { meta } = useApp();
  const [f, setF] = useState({ topic: 'lab09', kind: 'programming', difficulty: 'intermediate', marks: 10 });
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState(null);
  const [err, setErr] = useState(null);
  const topicsFor = (kind) => meta.topics.filter((t) => t.track === meta.kindTrack[kind] && (kind === 'furps' ? t.id === 'furps' : t.id !== 'furps'));
  const topics = topicsFor(f.kind);
  const run = async () => {
    setBusy(true); setErr(null); setOut(null);
    try { const r = await api('/admin/generate', { method: 'POST', body: { ...f, marks: Number(f.marks) } }); setOut(r); onDone(); } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  if (!meta.features.ai) return <div className="notice info">AI question generation is off: {meta.features.aiReason || 'no API key configured'} Practice, exams, marking and template generation all work without it.</div>;
  return (
    <section className="sheet" aria-labelledby="gen-h">
      <h2 id="gen-h" className="section-title">Generate a question with AI</h2>
      <p className="small muted">The model ({meta.features.aiModel}) writes an original scenario, rubric, reference solution and tests. The validator then compiles and runs the solution, checks the marking scheme and rejects anything off-syllabus, ambiguous or duplicated. Only questions that pass are added to practice and exams.</p>
      <div className="filters" style={{ gridTemplateColumns: 'repeat(4, minmax(0,1fr)) auto' }}>
        <label className="field">Type<select value={f.kind} onChange={(e) => { const kind = e.target.value; setF({ ...f, kind, topic: topicsFor(kind)[0].id }); }}>{GEN_KINDS.map((k) => <option key={k} value={k}>{KIND_NAMES[k]}</option>)}</select></label>
        <label className="field">Topic<select value={f.topic} onChange={(e) => setF({ ...f, topic: e.target.value })}>{topics.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
        <label className="field">Difficulty<select value={f.difficulty} onChange={(e) => setF({ ...f, difficulty: e.target.value })}>{meta.difficulties.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
        <label className="field">Marks<input type="number" min={1} max={30} value={f.marks} onChange={(e) => setF({ ...f, marks: e.target.value })} /></label>
        <div className="field"><button className="btn" onClick={run} disabled={busy}>{busy ? 'Generating…' : 'Generate'}</button></div>
      </div>
      {busy && <Loading label="Running the 12-step pipeline: drafting, compiling the reference solution, running tests and validating. This can take a minute." />}
      {err && <div className="notice error">{err.message}</div>}
      {out && (
        <div className="stack">
          <p className={`notice ${out.accepted ? 'ok' : 'error'}`}>{out.accepted ? `Accepted and added to the bank as ${out.questionId}.` : `Rejected (${out.questionId}). It was stored as rejected and will not appear to students.`}</p>
          <ol className="small">{out.steps.map((s) => <li key={s.step}><b>{s.name}</b>{s.detail ? ` — ${s.detail}` : ''}</li>)}</ol>
          {out.errors?.length > 0 && <ul className="small" style={{ color: 'var(--red)' }}>{out.errors.map((e, i) => <li key={i}>{e}</li>)}</ul>}
        </div>
      )}
    </section>
  );
}

function TemplateGenerate({ onDone }) {
  const { meta } = useApp();
  const fams = useApi('/admin/templates');
  const [f, setF] = useState({ kind: 'output', topic: '', seed: '' });
  const [busy, setBusy] = useState(false);
  const [out, setOut] = useState(null);
  const [err, setErr] = useState(null);
  const list = fams.data?.families?.[f.kind] || [];
  const label = (id) => meta.topics.find((t) => t.id === id)?.label || id;
  const run = async () => {
    setBusy(true); setErr(null); setOut(null);
    try {
      const r = await api('/admin/generate-template', { method: 'POST', body: { kind: f.kind, topic: f.topic || list[0]?.topics[0], ...(f.seed !== '' ? { seed: Number(f.seed) } : {}) } });
      setOut(r); onDone();
    } catch (e) { setErr(e); } finally { setBusy(false); }
  };
  return (
    <section className="sheet" aria-labelledby="tgen-h">
      <h2 id="tgen-h" className="section-title">Generate from a template</h2>
      <p className="small muted">Free and always available: a hand-written C++ template is varied by a seed, the program is compiled and run to obtain the real output, and the result goes through the same validation as every curated question. No AI service is used.</p>
      <div className="filters" style={{ gridTemplateColumns: 'repeat(3, minmax(0,1fr)) auto' }}>
        <label className="field">Type<select value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value, topic: '' })}><option value="output">{KIND_NAMES.output} (theory)</option><option value="programming">{KIND_NAMES.programming} (lab)</option></select></label>
        <label className="field">Topic<select value={f.topic || list[0]?.topics[0] || ''} onChange={(e) => setF({ ...f, topic: e.target.value })}>{list.map((x) => <option key={x.family} value={x.topics[0]}>{label(x.topics[0])}</option>)}</select></label>
        <label className="field">Seed (optional)<input type="number" min={0} max={16777215} value={f.seed} placeholder="random" onChange={(e) => setF({ ...f, seed: e.target.value })} /></label>
        <div className="field"><button className="btn" onClick={run} disabled={busy || !list.length}>{busy ? 'Building…' : 'Build and validate'}</button></div>
      </div>
      {busy && <Loading label="Compiling the template, running it and validating the question…" />}
      {err && <div className="notice error">{err.message}</div>}
      {out && (
        <div className="stack">
          <p className={`notice ${out.accepted ? 'ok' : 'error'}`}>{out.accepted ? `Accepted and added to the bank as ${out.questionId} (seed ${out.template.seed}).` : `Rejected (${out.questionId}): stored as rejected, never shown to students. Try another seed.`}</p>
          <ul className="small">{out.checks.map((c) => <li key={c.name}>{c.ok ? 'Passed' : 'Failed'}: <b>{c.name}</b>{c.detail ? ` — ${c.detail}` : ''}</li>)}</ul>
          {out.errors?.length > 0 && <ul className="small" style={{ color: 'var(--red)' }}>{out.errors.map((e, i) => <li key={i}>{e}</li>)}</ul>}
        </div>
      )}
    </section>
  );
}

export default function Bank() {
  const [status, setStatus] = useState('validated');
  const [kind, setKind] = useState('');
  const [selected, setSelected] = useState(null);
  const { data, error, loading, reload } = useApi(`/admin/questions?status=${status}${kind ? `&kind=${kind}` : ''}`);
  const jobs = useApi('/admin/jobs');
  const counts = (data?.counts || []).reduce((m, c) => { m[c.status] = (m[c.status] || 0) + c.n; return m; }, {});
  return (
    <>
      <div className="page-head">
        <div><h1>Question bank</h1><p>Curated, template-built and AI-generated questions with their validation status. Students only ever see validated questions.</p></div>
        <div className="small muted">{Object.entries(counts).map(([k, n]) => `${n} ${k}`).join(' · ')}</div>
      </div>
      <div className="stack">
        <TemplateGenerate onDone={() => { reload(); jobs.reload(); }} />
        <Generate onDone={() => { reload(); jobs.reload(); }} />
        {selected && <Detail id={selected} onClose={() => setSelected(null)} onChanged={reload} />}
        <section className="sheet" aria-labelledby="list-h">
          <div className="row between">
            <h2 id="list-h" className="section-title">Questions</h2>
            <div className="row">
              <div className="seg" role="group" aria-label="Status">{['validated', 'pending', 'rejected', 'retired', 'any'].map((s) => <button key={s} type="button" aria-pressed={status === s} onClick={() => setStatus(s)}>{s === 'any' ? 'All' : s[0].toUpperCase() + s.slice(1)}</button>)}</div>
              <select aria-label="Type" value={kind} onChange={(e) => setKind(e.target.value)} style={{ width: 'auto' }}><option value="">All types</option>{Object.keys(KIND_NAMES).map((k) => <option key={k} value={k}>{KIND_NAMES[k]}</option>)}</select>
            </div>
          </div>
          {loading && !data ? <Loading /> : error ? <ErrorNotice error={error} onRetry={reload} /> : data.questions.length === 0 ? <Empty title="No questions with this status" /> : (
            <table className="data">
              <thead><tr><th scope="col">ID</th><th scope="col">Title</th><th scope="col">Type</th><th scope="col">Difficulty</th><th scope="col" className="num">Marks</th><th scope="col">Origin</th><th scope="col">Status</th></tr></thead>
              <tbody>{data.questions.map((q) => (
                <tr key={q.id}>
                  <td className="small"><button className="linklike" onClick={() => { setSelected(q.id); window.scrollTo(0, 0); }}>{q.id}</button></td>
                  <td>{q.title}</td><td className="small">{KIND_NAMES[q.kind]}</td><td className="small">{DIFF_NAMES[q.difficulty]}</td>
                  <td className="num">{fmtScore(q.marks)}</td><td className="small">{q.origin}</td>
                  <td><span className={`tag ${q.status === 'validated' ? 'strong' : q.status === 'rejected' ? 'weak' : ''}`}>{q.status}</span></td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </section>
        <section className="sheet" aria-labelledby="jobs-h">
          <h2 id="jobs-h" className="section-title">Generation log</h2>
          {jobs.loading && !jobs.data ? <Loading /> : jobs.data?.jobs.length ? (
            <table className="data"><tbody>{jobs.data.jobs.map((j) => (
              <tr key={j.id}><td className="small muted">{fmtDate(j.created_at)}</td><td className="small">{KIND_NAMES[j.kind]} · {j.topic} · {DIFF_NAMES[j.difficulty]}</td>
                <td><span className={`tag ${j.status === 'accepted' ? 'strong' : 'weak'}`}>{j.status}</span></td>
                <td className="small">{j.question_id ? <button className="linklike" onClick={() => setSelected(j.question_id)}>{j.question_id}</button> : '–'}{j.report?.errors?.length ? <div className="xs muted">{j.report.errors[0]}</div> : null}</td></tr>
            ))}</tbody></table>
          ) : <p className="small muted">No questions generated yet.</p>}
        </section>
      </div>
    </>
  );
}
