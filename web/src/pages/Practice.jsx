import { useMemo, useState } from 'react';
import { api } from '../api.js';
import { navigate, useRoute, Link } from '../router.jsx';
import { useApi, useApp, Loading, ErrorNotice, Empty, KIND_NAMES, DIFF_NAMES, fmtScore } from '../components/common.jsx';

export default function Practice() {
  const { meta } = useApp();
  const { query } = useRoute();
  const [f, setF] = useState({ track: query.track === 'theory' ? 'theory' : 'lab', topic: query.topic || '', category: query.category || '', difficulty: query.difficulty || '', kind: query.kind || '' });
  const qs = new URLSearchParams(Object.entries({ track: f.track, topic: f.topic, category: f.category, difficulty: f.difficulty, kind: f.kind }).filter(([, v]) => v)).toString();
  const { data, error, loading, reload } = useApi(`/questions${qs ? `?${qs}` : ''}`);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState(null);

  const topicName = useMemo(() => Object.fromEntries(meta.topics.map((t) => [t.id, t.label])), [meta]);
  const topics = meta.topics.filter((t) => t.track === f.track);
  const kinds = meta.kinds.filter((k) => meta.kindTrack[k] === f.track);
  const categories = meta.categories.filter((c) => c.tracks.includes(f.track));
  const list = (data?.questions || []).filter((q) => q.track === f.track);

  const set = (k, v) => {
    const next = { ...f, [k]: v };
    if (k === 'track') { next.topic = ''; next.kind = ''; if (next.category && !meta.categories.find((c) => c.id === next.category)?.tracks.includes(v)) next.category = ''; }
    setF(next);
    const p = new URLSearchParams(Object.entries(next).filter(([, x]) => x)).toString();
    history.replaceState(null, '', `/practice${p ? `?${p}` : ''}`);
  };

  const start = async () => {
    setStarting(true); setStartError(null);
    try {
      // The server chooses within this exam's syllabus: unattempted first, then lowest score.
      const r = await api('/practice/next', { method: 'POST', body: { track: f.track, topic: f.topic || undefined, category: f.category || undefined, difficulty: f.difficulty || undefined, kind: f.kind || undefined } });
      navigate(`/practice/${r.question.id}`);
    } catch (e) { setStartError(e); setStarting(false); }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Topic practice</h1>
          <p>Choose the exam you are preparing for, then a {f.track === 'lab' ? 'lab' : 'theory unit'}, category and difficulty. You get unattempted questions first, then the ones you scored lowest on. Solutions stay hidden until you have tried and ask to see them.</p>
        </div>
      </div>

      <div className="sheet">
        <div className="row" style={{ marginBottom: 14 }}>
          <div className="seg" role="group" aria-label="Exam">
            {meta.tracks.map((t) => (
              <button key={t.id} type="button" aria-pressed={f.track === t.id} onClick={() => set('track', t.id)}>{t.name}</button>
            ))}
          </div>
          <span className="xs muted">{meta.tracks.find((t) => t.id === f.track)?.summary}</span>
        </div>
        <div className="filters">
          <label className="field">{f.track === 'lab' ? 'Lab' : 'Theory unit'}
            <select value={f.topic} onChange={(e) => set('topic', e.target.value)}><option value="">{f.track === 'lab' ? 'Any lab' : 'Any unit'}</option>{topics.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</select></label>
          <label className="field">Category
            <select value={f.category} onChange={(e) => set('category', e.target.value)}><option value="">Any category</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label className="field">Difficulty
            <select value={f.difficulty} onChange={(e) => set('difficulty', e.target.value)}><option value="">Any difficulty</option>{meta.difficulties.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
          <label className="field">Question type
            <select value={f.kind} onChange={(e) => set('kind', e.target.value)}><option value="">Any type</option>{kinds.map((k) => <option key={k} value={k}>{KIND_NAMES[k]}</option>)}</select></label>
          <div className="field"><button className="btn" onClick={start} disabled={starting || !list.length}>{starting ? 'Choosing…' : 'Start a question'}</button></div>
        </div>
        {f.topic && <p className="small muted" style={{ margin: 0 }}>{meta.topics.find((t) => t.id === f.topic)?.summary}</p>}
        {startError && <div className="notice error" role="alert" style={{ marginTop: 10 }}>{startError.message}</div>}
      </div>

      <section className="page-section" aria-labelledby="list-h">
        <div className="row between"><h2 id="list-h" className="section-title">Matching questions</h2>{data && <span className="small muted">{list.length} validated question{list.length === 1 ? '' : 's'}</span>}</div>
        {loading && !data ? <Loading /> : error ? <ErrorNotice error={error} onRetry={reload} /> : list.length === 0 ? (
          <Empty title="No questions match these filters">Clear one of the filters, for example the difficulty or question type.</Empty>
        ) : (
          <div className="sheet" style={{ padding: 0 }}>
            <table className="data">
              <thead><tr><th scope="col">Question</th><th scope="col">Type</th><th scope="col">Topics</th><th scope="col">Difficulty</th><th scope="col" className="num">Marks</th><th scope="col" className="num">Your best</th></tr></thead>
              <tbody>{list.map((q) => (
                <tr key={q.id}>
                  <td><Link to={`/practice/${q.id}`}>{q.title}</Link>{q.origin === 'ai' && <span className="tag ai" style={{ marginLeft: 6 }}>AI</span>}</td>
                  <td className="muted">{KIND_NAMES[q.kind]}</td>
                  <td className="small">{q.topics.map((t) => topicName[t] || t).join(', ')}</td>
                  <td className="small">{DIFF_NAMES[q.difficulty]}</td>
                  <td className="num">{fmtScore(q.marks)}</td>
                  <td className="num">{q.best == null ? <span className="muted">–</span> : <span className={q.best === 100 ? '' : 'score-line'}>{q.best}%</span>} {q.attempts > 0 && <span className="xs muted">({q.attempts})</span>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
