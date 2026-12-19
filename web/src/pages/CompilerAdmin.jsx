import { useState } from 'react';
import { api } from '../api.js';
import { Link } from '../router.jsx';
import { useApi, Loading, ErrorNotice, Empty, CompilerBadge, RunErrorNotice, fmtDate } from '../components/common.jsx';

const CODE_TEXT = {
  unavailable: 'Service unavailable', maintenance: 'Maintenance', network: 'Network failure', rate_limit: 'Rate limited',
  timeout: 'Timed out in the queue', polling_failed: 'Result could not be fetched', submission_failed: 'Submission failed',
  unknown_status: 'Outcome unknown (not resubmitted)', auth: 'Credentials rejected', config: 'Configuration error', grading_error: 'Marking error',
};

/** Instructor view: compiler health, provider figures and every recorded infrastructure failure, with re-marking. */
export default function CompilerAdmin() {
  const { data, error, loading, reload } = useApi('/admin/compiler');
  const [busy, setBusy] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [note, setNote] = useState('');

  if (loading && !data) return <Loading />;
  if (error) return <ErrorNotice error={error} onRetry={reload} />;
  const { status, metrics, events } = data;
  const open = events.filter((e) => !e.resolved_at);
  const examIds = [...new Set(open.filter((e) => e.exam_id).map((e) => e.exam_id))];

  const recheck = async () => {
    setBusy('check'); setActionError(null);
    try { await api('/compiler/status?refresh=1'); reload(); } catch (e) { setActionError(e); } finally { setBusy(null); }
  };
  const remark = async (examId) => {
    setBusy(examId); setActionError(null); setNote('');
    try { const r = await api(`/admin/exams/${encodeURIComponent(examId)}/remark`, { method: 'POST', body: {} }); setNote(`Exam ${examId}: ${r.remarked} answer(s) marked, ${r.stillPending} still waiting.`); reload(); } catch (e) { setActionError(e); } finally { setBusy(null); }
  };

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Compiler service</h1>
          <p>Health of the code execution service and every failure it caused. Students never lose marks for these: affected exam answers wait here until they are re-marked.</p>
        </div>
        <button className="btn secondary" onClick={recheck} disabled={busy === 'check'}>{busy === 'check' ? 'Checking…' : 'Run a health check now'}</button>
      </div>
      {actionError && <div style={{ marginBottom: 12 }}><RunErrorNotice error={actionError} /></div>}
      {note && <div className="notice ok" role="status" style={{ marginBottom: 12 }}>{note}</div>}

      <div className="grid two">
        <section className="sheet" aria-labelledby="st-h">
          <h2 id="st-h" className="section-title">Status</h2>
          {!status ? <p>No compiler service is configured.</p> : (
            <table className="data"><tbody>
              <tr><td>Status</td><td><CompilerBadge status={status} /></td></tr>
              <tr><td>Provider</td><td>{status.provider}{status.usingFallback ? ` (serving from backup ${status.fallback?.name})` : ''}</td></tr>
              <tr><td>Last health check</td><td>{status.checkedAt ? `${fmtDate(status.checkedAt)}, ${status.responseMs} ms` : 'never'}</td></tr>
              <tr><td>Last error</td><td>{status.lastError ? CODE_TEXT[status.lastError] || status.lastError : 'none'}</td></tr>
              <tr><td>Running jobs</td><td>{status.activeJobs}</td></tr>
              <tr><td>Backup provider</td><td>{status.fallback ? `${status.fallback.name}: ${status.fallback.verified ? 'verified by a real compile' : 'not verified, so not used'}` : 'none configured'}</td></tr>
            </tbody></table>
          )}
        </section>
        <section className="sheet" aria-labelledby="m-h">
          <h2 id="m-h" className="section-title">Since the server started</h2>
          {!metrics ? <p>No figures.</p> : Object.entries(metrics).map(([name, m]) => (
            <div key={name} style={{ marginBottom: 12 }}>
              <b>{name}</b>
              <table className="data small"><tbody>
                <tr><td>Requests</td><td className="num">{m.requests}</td><td>Compile errors (student)</td><td className="num">{m.compileErrors}</td></tr>
                <tr><td>Runs</td><td className="num">{m.executions}</td><td>Runtime errors / time limits (student)</td><td className="num">{m.runtimeErrors} / {m.studentTimeouts}</td></tr>
                <tr><td>Infrastructure failures</td><td className="num">{m.infraFailures}</td><td>Rate limited / provider timeouts</td><td className="num">{m.rateLimited} / {m.providerTimeouts}</td></tr>
                <tr><td>Duplicates avoided</td><td className="num">{m.dedupedInFlight + m.reusedRecent}</td><td>Average latency</td><td className="num">{m.latencyMsAvg != null ? `${m.latencyMsAvg} ms` : '–'}</td></tr>
              </tbody></table>
              {m.pausedForSec > 0 && <p className="small">Paused for {m.pausedForSec} s after repeated failures.</p>}
            </div>
          ))}
        </section>
      </div>

      <section className="page-section" aria-labelledby="ev-h">
        <div className="row between">
          <h2 id="ev-h" className="section-title">Failures to review ({open.length} open)</h2>
          {examIds.length > 0 && <span className="small muted">{examIds.length} exam(s) have answers waiting</span>}
        </div>
        {events.length === 0 ? <Empty title="No failures recorded">The compiler service has not failed on any request.</Empty> : (
          <div className="sheet" style={{ overflowX: 'auto' }}>
            <table className="data">
              <thead><tr><th>When</th><th>Student</th><th>Where</th><th>Problem</th><th>Detail</th><th>State</th><th /></tr></thead>
              <tbody>{events.map((e) => (
                <tr key={e.id}>
                  <td className="small">{fmtDate(e.created_at)}</td>
                  <td>{e.username || '–'}</td>
                  <td className="small">{e.context}{e.question_id ? ` · ${e.question_id}` : ''}</td>
                  <td>{CODE_TEXT[e.code] || e.code}{e.provider ? <span className="muted small"> ({e.provider})</span> : null}</td>
                  <td className="small" style={{ maxWidth: 320 }}>{e.detail}</td>
                  <td className="small">{e.resolved_at ? `${e.resolution || 'resolved'} ${fmtDate(e.resolved_at)}` : <b>open</b>}</td>
                  <td>{e.exam_id && !e.resolved_at && <button className="btn small" onClick={() => remark(e.exam_id)} disabled={!!busy}>{busy === e.exam_id ? 'Marking…' : 'Re-mark exam'}</button>}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
        <p className="small muted" style={{ marginTop: 8 }}>See <Link to="/exams">Exams</Link> for students' papers. Run and practice failures record nothing against the student; they are listed for monitoring only.</p>
      </section>
    </>
  );
}
