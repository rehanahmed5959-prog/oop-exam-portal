import { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { EditorView, basicSetup } from 'codemirror';
import { EditorState } from '@codemirror/state';
import { keymap } from '@codemirror/view';
import { indentWithTab } from '@codemirror/commands';
import { cpp } from '@codemirror/lang-cpp';
import { api } from '../api.js';

export const AppContext = createContext(null);
export const useApp = () => useContext(AppContext);

/** Load data from the API with loading/error state. */
export function useApi(path, deps = []) {
  const [state, setState] = useState({ data: null, error: null, loading: !!path });
  const load = useCallback(() => {
    if (!path) return;
    const ctrl = new AbortController();
    setState((s) => ({ ...s, loading: true, error: null }));
    api(path, { signal: ctrl.signal }).then((data) => setState({ data, error: null, loading: false }))
      .catch((e) => { if (e.name !== 'AbortError') setState({ data: null, error: e, loading: false }); });
    return () => ctrl.abort();
  }, [path]);
  useEffect(load, [load, ...deps]);
  return { ...state, reload: load, setData: (data) => setState((s) => ({ ...s, data })) };
}

export function Loading({ label = 'Loading…' }) {
  return <div className="loading" role="status"><span className="spinner" aria-hidden="true" />{label}</div>;
}
export function ErrorNotice({ error, onRetry }) {
  if (!error) return null;
  return (
    <div className="notice error" role="alert">
      {error.message || String(error)} {onRetry && <button className="btn small secondary" onClick={onRetry} style={{ marginLeft: 8 }}>Try again</button>}
    </div>
  );
}
export function Empty({ title, children, action }) {
  return <div className="empty"><h3>{title}</h3><div className="muted">{children}</div>{action && <div style={{ marginTop: 14 }}>{action}</div>}</div>;
}

export const fmtScore = (x) => {
  if (x == null) return '–';
  const r = Math.round(x * 100) / 100;
  return Number.isInteger(r) ? String(r) : String(r).replace(/\.(\d)0$/, '.$1');
};
export const fmtDate = (s) => (s ? new Date(s).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');
export const KIND_NAMES = { programming: 'Programming', mcq: 'Multiple choice', short: 'Written answer', output: 'Output prediction', furps: 'FURPS+ classification', diagram: 'Diagram' };
export const DIFF_NAMES = { easy: 'Easy', intermediate: 'Intermediate', advanced: 'Advanced', exam: 'Examination level' };

/** Examiner's red circled mark. */
export function Mark({ score, max, big = false, label }) {
  return (
    <div className={`mark${big ? ' big' : ''}`} role="img" aria-label={label || `Marked ${fmtScore(score)} out of ${fmtScore(max)}`}>
      <svg viewBox="0 0 120 70" preserveAspectRatio="none" aria-hidden="true">
        <path d="M14 38 C10 14, 58 4, 92 10 C116 15, 118 50, 84 61 C52 70, 12 64, 8 42 C6 30, 20 20, 34 16" fill="none" stroke="#B3122E" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      <span className="value">{fmtScore(score)}<span className="of">/{fmtScore(max)}</span></span>
    </div>
  );
}

export function Meter({ value, label }) {
  const v = value == null ? 0 : Math.max(0, Math.min(100, value));
  return (
    <div className={`meter${value == null ? '' : v < 50 ? ' low' : v >= 80 ? ' high' : ''}`} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={value ?? 0} aria-label={label}>
      <span style={{ width: `${v}%` }} />
    </div>
  );
}

/** C++ editor (CodeMirror 6). */
export function CodeEditor({ value, onChange, readOnly = false, tall = false, label = 'C++ code editor' }) {
  const host = useRef(null), view = useRef(null), cb = useRef(onChange);
  cb.current = onChange;
  useEffect(() => {
    const v = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: value || '',
        extensions: [basicSetup, keymap.of([indentWithTab]), cpp(), EditorState.readOnly.of(readOnly), EditorView.editable.of(!readOnly),
          EditorView.contentAttributes.of({ 'aria-label': label }),
          EditorView.updateListener.of((u) => { if (u.docChanged) cb.current?.(u.state.doc.toString()); })],
      }),
    });
    view.current = v;
    return () => v.destroy();
  }, [readOnly]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const v = view.current;
    if (v && value != null && value !== v.state.doc.toString()) v.dispatch({ changes: { from: 0, to: v.state.doc.length, insert: value } });
  }, [value]);
  return <div className={`editor${tall ? ' tall' : ''}`} ref={host} />;
}

/** Modal confirmation using the native <dialog> (focus trap + Esc for free). */
export function useConfirm() {
  const [cfg, setCfg] = useState(null);
  const ref = useRef(null);
  useEffect(() => { if (cfg && ref.current && !ref.current.open) ref.current.showModal(); }, [cfg]);
  const ask = (opts) => new Promise((resolve) => setCfg({ ...opts, resolve }));
  const close = (v) => { ref.current?.close(); cfg?.resolve(v); setCfg(null); };
  const dialog = cfg && (
    <dialog ref={ref} onCancel={(e) => { e.preventDefault(); close(false); }} aria-labelledby="dlg-title">
      <div className="dlg">
        <h2 id="dlg-title">{cfg.title}</h2>
        <div className="muted" style={{ marginBottom: 18 }}>{cfg.body}</div>
        <div className="row end">
          <button className="btn secondary" onClick={() => close(false)} autoFocus>{cfg.cancel || 'Cancel'}</button>
          <button className={`btn${cfg.danger ? ' danger' : ''}`} onClick={() => close(true)}>{cfg.confirm || 'Confirm'}</button>
        </div>
      </div>
    </dialog>
  );
  return [ask, dialog];
}

/** Marked evaluation: score, criteria with ticks/crosses, compiler output, tests, feedback. */
export function EvaluationView({ result, kind, compact = false }) {
  if (!result) return null;
  const items = result.items || [];
  const testItems = items.filter((i) => i.kind === 'test');
  const otherItems = items.filter((i) => i.kind !== 'test');
  return (
    <div className="stack" aria-live="polite">
      <div className="row between" style={{ alignItems: 'center' }}>
        <div>
          <h3 style={{ marginBottom: 4 }}>{result.score >= result.maxScore - 0.001 ? 'Full marks' : result.score === 0 ? 'No marks yet' : 'Partly correct'}</h3>
          {kind === 'programming' && (
            <div className="small muted">
              {result.compiled ? 'Compiled successfully' : 'Did not compile'}
              {result.memory?.checked && (result.memory.ok ? ' · no memory errors detected' : ' · memory problem detected')}
            </div>
          )}
        </div>
        <Mark score={result.score} max={result.maxScore} />
      </div>
      {result.compile && !result.compiled && result.compile.stderr && (
        <div>
          <h4 className="small" style={{ margin: '0 0 6px' }}>Compiler messages</h4>
          <div className="console"><span className="err">{result.compile.stderr}</span></div>
        </div>
      )}
      {testItems.length > 0 && (
        <div>
          <h4 className="small" style={{ margin: '6px 0' }}>Test cases</h4>
          <ul className="criteria">
            {result.tests?.map((t, i) => (
              <li key={i}>
                <span className={t.ok ? 'tick' : 'cross'} aria-label={t.ok ? 'passed' : 'failed'}>{t.ok ? '✓' : '✗'}</span>
                <div>
                  <div>{testItems[i]?.label?.replace(/^Test: /, '') || t.name}</div>
                  <div className="detail">{t.ok ? (t.detail || 'Output matches.') : t.detail}{t.timeMs != null && <span className="muted"> · {t.timeMs} ms</span>}</div>
                  {!t.hidden && !t.ok && t.actual != null && !compact && (
                    <div className="io" style={{ marginTop: 6 }}>
                      <div><div className="xs muted">Expected</div><pre>{t.expected}</pre></div>
                      <div><div className="xs muted">Your output</div><pre>{t.actual || '(no output)'}</pre></div>
                    </div>
                  )}
                </div>
                <span className="pts">{fmtScore(t.marks)}/{fmtScore(t.max)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {otherItems.length > 0 && (
        <div>
          {kind === 'programming' && <h4 className="small" style={{ margin: '6px 0' }}>Required concepts and quality</h4>}
          <ul className="criteria">
            {otherItems.map((i, n) => (
              <li key={n}>
                <span className={i.ok ? 'tick' : 'cross'} aria-label={i.ok ? 'correct' : 'not correct'}>{i.ok ? '✓' : '✗'}</span>
                <div><div>{i.label}</div>{i.detail && <div className="detail">{i.detail}</div>}</div>
                <span className="pts">{fmtScore(i.marks)}/{fmtScore(i.max)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {result.summary && (
        <div className="feedback-block">
          {result.summary.correct?.length > 0 && (<><h4>What you got right</h4><ul>{result.summary.correct.map((x, i) => <li key={i}>{x}</li>)}</ul></>)}
          {result.summary.incorrect?.length > 0 && (<><h4>What to fix</h4><ul>{result.summary.incorrect.map((x, i) => <li key={i}>{typeof x === 'string' ? x : <><b>{x.label}</b>{x.why ? ` — ${x.why}` : ''}</>}</li>)}</ul></>)}
          {result.summary.concepts?.length > 0 && (<><h4>Concepts to revise</h4><ul>{result.summary.concepts.map((x, i) => <li key={i}>{x}</li>)}</ul></>)}
          {[].concat(result.summary.next || []).length > 0 && (<><h4>What to do next</h4><ul>{[].concat(result.summary.next).map((x, i) => <li key={i}>{x}</li>)}</ul></>)}
        </div>
      )}
      {result.markedBy === 'ai' && <p className="xs muted">Key points were judged by the AI examiner; marks come from the published marking scheme.</p>}
      {result.aiFeedback && (
        <div className="sheet" style={{ background: '#F7F9FC' }}>
          <h4 style={{ marginTop: 0 }}>Tutor feedback (AI)</h4>
          <p className="small">{result.aiFeedback.summary}</p>
          {result.aiFeedback.strengths?.length > 0 && <><div className="small"><b>Strengths</b></div><ul className="small">{result.aiFeedback.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul></>}
          {result.aiFeedback.issues?.length > 0 && <><div className="small"><b>Issues</b></div><ul className="small">{result.aiFeedback.issues.map((s, i) => <li key={i}><b>{s.problem}</b> — {s.why} <span className="muted">(revise: {s.concept})</span></li>)}</ul></>}
          {result.aiFeedback.nextSteps?.length > 0 && <><div className="small"><b>Try next</b></div><ul className="small">{result.aiFeedback.nextSteps.map((s, i) => <li key={i}>{s}</li>)}</ul></>}
        </div>
      )}
      {result.aiFeedbackError && <div className="notice warn">{result.aiFeedbackError}</div>}
      {result.explanation && <div className="notice info"><b>Explanation.</b> {result.explanation}</div>}
    </div>
  );
}

// ---------- Compiler service status ----------
const STATUS_TEXT = {
  available: ['ok', 'Compiler available'],
  processing: ['busy', 'Compiler busy'],
  temporarily_unavailable: ['down', 'Compiler temporarily unavailable'],
  configuration_error: ['config', 'Compiler not configured'],
};

/** Polls /api/compiler/status. The server reports "available" only after a real compile-and-run check. */
export function useCompilerStatus(intervalMs = 60000) {
  const [status, setStatus] = useState(null);
  const refresh = useCallback(() => api('/compiler/status').then(setStatus).catch(() => setStatus((s) => s && { ...s, stale: true })), []);
  useEffect(() => {
    refresh();
    const t = setInterval(() => { if (document.visibilityState === 'visible') refresh(); }, intervalMs);
    return () => clearInterval(t);
  }, [refresh, intervalMs]);
  return [status, refresh];
}

export function CompilerBadge({ status, compact = false }) {
  if (!status) return <span className="cstatus" role="status"><span className="cdot" aria-hidden="true" />Checking compiler…</span>;
  const [cls, label] = STATUS_TEXT[status.status] || STATUS_TEXT.temporarily_unavailable;
  const title = [
    status.checkedAt ? `Last checked ${fmtDate(status.checkedAt)}` : null,
    status.responseMs != null ? `health check took ${status.responseMs} ms` : null,
    status.usingFallback ? `using the verified backup ${status.fallback?.name}` : null,
    status.retryAfterSec ? `retry in about ${status.retryAfterSec} s` : null,
    status.provider === 'wandbox' ? 'code runs on Wandbox, a free online compiler: each run can take 10–60 seconds' : null,
  ].filter(Boolean).join('; ');
  const slow = status.provider === 'wandbox' && status.status !== 'configuration_error';
  return (
    <span className={`cstatus ${cls}`} role="status" title={title}>
      <span className="cdot" aria-hidden="true" />{label}{!compact && status.usingFallback ? ' (backup)' : ''}
      {slow && !compact && <span className="cstatus-note">Free online compiler: a run can take up to a minute</span>}
    </span>
  );
}

/** Error from /run or a submission. Infrastructure failures say so plainly; the code is never touched. */
export function RunErrorNotice({ error, onRetry }) {
  if (!error) return null;
  const infra = error.data?.infrastructure;
  if (!infra) return <ErrorNotice error={error} />;
  return (
    <div className="notice warn" role="alert">
      <b>The compiler service had a problem — this is not an error in your code.</b>
      <div style={{ marginTop: 4 }}>{error.message}</div>
      {onRetry && <button className="btn small secondary" style={{ marginTop: 8 }} onClick={onRetry}>Try again</button>}
    </div>
  );
}
