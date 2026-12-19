import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { useApp, CodeEditor, useConfirm, fmtDate, useCompilerStatus, CompilerBadge, RunErrorNotice } from '../components/common.jsx';
import { RunResult } from '../components/Question.jsx';

const TEMPLATE = `#include <iostream>
#include <string>
using namespace std;

class Shape {
public:
    virtual double area() const = 0;   // pure virtual: Shape is abstract
    virtual ~Shape() {}
};

class Rectangle : public Shape {
    double w, h;
public:
    Rectangle(double w, double h) : w(w), h(h) {}
    double area() const override { return w * h; }
};

int main() {
    double w, h;
    cin >> w >> h;
    Shape* s = new Rectangle(w, h);
    cout << "Area: " << s->area() << endl;
    delete s;
    return 0;
}
`;

export default function IDE() {
  const { meta } = useApp();
  const [code, setCode] = useState(null);
  const [savedAt, setSavedAt] = useState(null);
  const [cases, setCases] = useState([{ stdin: '3 4', expected: '' }]);
  const [memoryCheck, setMemoryCheck] = useState(false);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [note, setNote] = useState('');
  const [confirm, dialog] = useConfirm();
  const f = meta.features;
  const [cstatus, refreshStatus] = useCompilerStatus();

  useEffect(() => {
    api('/code/ide').then((r) => { setCode(r.code ?? TEMPLATE); setSavedAt(r.updated_at); }).catch(() => setCode(TEMPLATE));
  }, []);

  const run = async () => {
    if (!code?.trim()) return;
    setBusy(true); setError(null); setNote('');
    try {
      const r = await api('/run', { method: 'POST', body: { code, inputs: cases.map((c) => c.stdin), memoryCheck } });
      setResult({ ...r, cases: cases.map((c, i) => ({ label: `Test case ${i + 1}`, expected: c.expected.trim() ? c.expected : null })) });
    } catch (e) { setError(e); if (e.data?.infrastructure) refreshStatus(); } finally { setBusy(false); }
  };
  const save = async () => {
    try { const r = await api('/code/ide', { method: 'PUT', body: { code } }); setSavedAt(r.updated_at); setNote('Saved.'); } catch (e) { setError(e); }
  };
  const copy = async () => { try { await navigator.clipboard.writeText(code); setNote('Copied to the clipboard.'); } catch { setNote('Copy failed: your browser blocked clipboard access.'); } };
  const clear = async () => { if (await confirm({ title: 'Clear the editor?', body: 'This empties the editor. Your saved copy is kept until you save again.', confirm: 'Clear editor', danger: true })) { setCode(''); setResult(null); } };
  const reset = async () => { if (await confirm({ title: 'Load the example program?', body: 'This replaces the editor contents with the example program.', confirm: 'Load example' })) { setCode(TEMPLATE); setCases([{ stdin: '3 4', expected: 'Area: 12' }]); setResult(null); } };
  const setCase = (i, patch) => setCases(cases.map((c, k) => (k === i ? { ...c, ...patch } : c)));

  return (
    <>
      {dialog}
      <div className="page-head">
        <div>
          <h1>C++ editor {f.runner && <CompilerBadge status={cstatus} />}</h1>
          <p>Code is compiled with g++ ({'-std=c++17'}) by the compiler service and run once per test case, inside a sandbox{f.runnerLimits ? ` limited to ${f.runnerLimits.timeLimitMs / 1000} s and ${f.runnerLimits.memoryLimitMb} MB per run` : ''}. Press Ctrl+Enter to run.</p>
        </div>
      </div>
      {!f.runner && <div className="notice error" style={{ marginBottom: 12 }}>No compiler service is configured on this server, so code cannot be run. Ask the administrator to set one up.</div>}
      <div className="workspace" style={{ gridTemplateColumns: 'minmax(0, 1.3fr) minmax(0, 1fr)' }}>
        <div onKeyDown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); run(); } }}>
          {code === null ? <div className="editor" style={{ height: 460 }} /> : <CodeEditor value={code} onChange={setCode} tall label="C++ source code" />}
          <div className="toolbar">
            <button className="btn" onClick={run} disabled={busy || !code?.trim() || !f.runner}>{busy ? 'Compiling…' : 'Compile and run'}</button>
            {f.memoryCheck && <label className="check small" title="Rebuilds with AddressSanitizer and LeakSanitizer to find leaks, double deletes and invalid accesses"><input type="checkbox" checked={memoryCheck} onChange={(e) => setMemoryCheck(e.target.checked)} /> Check memory (leaks, invalid access)</label>}
            <span className="spacer" />
            <button className="btn small ghost" onClick={save} disabled={code === null}>Save</button>
            <button className="btn small ghost" onClick={copy} disabled={!code}>Copy</button>
            <button className="btn small ghost" onClick={clear} disabled={!code}>Clear</button>
            <button className="btn small ghost" onClick={reset}>Load example</button>
          </div>
          <p className="xs muted" role="status">{note || (savedAt ? `Last saved ${fmtDate(savedAt)}` : 'Not saved yet')}</p>
        </div>
        <div className="stack">
          <section className="sheet" aria-labelledby="cases-h">
            <div className="row between"><h2 id="cases-h" className="section-title" style={{ margin: 0 }}>Test cases</h2>
              <button className="btn small secondary" onClick={() => setCases([...cases, { stdin: '', expected: '' }])} disabled={cases.length >= 10}>Add test case</button></div>
            <div className="case-list" style={{ marginTop: 10 }}>
              {cases.map((c, i) => (
                <div key={i} className="case">
                  <div className="row between"><b className="small">Test case {i + 1}</b>{cases.length > 1 && <button className="btn small ghost" onClick={() => setCases(cases.filter((_, k) => k !== i))} aria-label={`Remove test case ${i + 1}`}>Remove</button>}</div>
                  <div className="grid two" style={{ gap: 8 }}>
                    <label className="field" style={{ margin: 0 }}><span className="xs">Input (stdin)</span><textarea className="mono" rows={3} value={c.stdin} spellCheck={false} onChange={(e) => setCase(i, { stdin: e.target.value })} /></label>
                    <label className="field" style={{ margin: 0 }}><span className="xs">Expected output (optional)</span><textarea className="mono" rows={3} value={c.expected} spellCheck={false} onChange={(e) => setCase(i, { expected: e.target.value })} /></label>
                  </div>
                </div>
              ))}
            </div>
          </section>
          <section aria-label="Output" aria-live="polite">
            <RunErrorNotice error={error} onRetry={run} />
            {busy && <div className="loading"><span className="spinner" aria-hidden="true" />Compiling and running {cases.length} test case{cases.length === 1 ? '' : 's'}{memoryCheck ? ' with the memory checker' : ''}…</div>}
            {!busy && result && (<>
              <div className="runstat"><span>Compiled in {result.compile.timeMs} ms</span>{result.memoryCheck && <span>Memory checker on</span>}</div>
              <RunResult result={result} cases={result.cases} />
            </>)}
            {!busy && !result && !error && <div className="console"><span className="meta">Program output appears here after you run it.</span></div>}
          </section>
        </div>
      </div>
    </>
  );
}
