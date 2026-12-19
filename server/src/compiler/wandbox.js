// Wandbox provider (https://wandbox.org): a free public online compiler, used on hosts that cannot run
// g++ themselves (Cloudflare Workers). Wandbox needs no account or key. Its README says it may be used
// "for lectures or commercially" but limits access from one IP address and offers no SLA, so its
// failures are infrastructure errors, handled like any other provider outage (see
// docs/compiler-service.md and docs/cost-audit.md).
//
// Protocol: synchronous. POST /api/compile.json { compiler, code, stdin, ... } compiles AND runs the
// program in one request and answers with the outputs. There is no queue and no token.
// Retry rules (the same as for Judge0, docs/compiler-service.md):
//   - a request is retried only when it certainly did not reach Wandbox (connection refused, DNS) or
//     Wandbox said it is busy or down (HTTP 429 / 503);
//   - a request that timed out or broke after it was sent is reported as "unknown_status" and is not sent again;
//   - student errors (compile, runtime, time limit) are results, never retried.
//
// Limits: Wandbox applies its own sandbox limits but has no per-request time or memory settings. So
// that a student program gets the same limits as with the other providers, a short epilogue appended
// AFTER the student's code defines a static object that sets hard resource limits (CPU time, wall clock,
// address space, output file size) when the program starts, before main() and before the student's own
// static objects (init_priority). Appending keeps compiler messages on the student's own lines.
//
// Observed behaviour of the real service (checked 2026-12-19, see docs/compiler-service.md):
//   - every response carries all fields (empty strings when unused), so a failed build is recognised
//     by the compiler's error text, not by missing fields;
//   - a program killed by a signal is reported as status "128+signal" with an empty "signal" field
//     (e.g. 142 = SIGALRM from the wall-clock limit, 134 = SIGABRT);
//   - Wandbox often fails to start its compile or run container ("OCI runtime error: crun: clone:
//     Resource temporarily unavailable", status 126, in compiler_error OR program_error; 6 of 31
//     requests in one test). Nothing ran, so this is retried, and if it persists it is reported as an
//     infrastructure error, never as the student's error. To tell a real fault from a program that
//     merely prints that text, the limits code first writes a random one-time marker to stderr: no
//     marker means the program never started. The marker is removed from what students see;
//   - about 25 requests in 3 minutes from one address drew HTTP 429 (rate limit);
//   - a 1.3 MB request drew HTTP 413; 300 KB of input worked;
//   - one request takes roughly 2-20 s.
import { InfraError } from './errors.js';

const CERTAIN_NOT_SENT = new Set(['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'ENETUNREACH', 'EHOSTUNREACH', 'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_CONNECT']);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errCode = (e) => e?.cause?.code || e?.code || e?.cause?.cause?.code || null;

/** Epilogue that applies the run limits inside the program's own process (hard limits: cannot be raised). */
export function limitsEpilogue({ timeLimitMs, memoryLimitMb, maxOutputKb, marker = null }) {
  const cpu = Math.max(1, Math.ceil(timeLimitMs / 1000));
  return [
    '',
    '// ---- resource limits added by the exam portal (not part of your code) ----',
    '#include <sys/resource.h>',
    '#include <unistd.h>',
    'namespace oop_portal_limits { struct Apply { Apply() {',
    `  struct rlimit c = { ${cpu}, ${cpu} }; setrlimit(RLIMIT_CPU, &c);`,
    `  struct rlimit m = { ${memoryLimitMb}UL * 1024UL * 1024UL, ${memoryLimitMb}UL * 1024UL * 1024UL }; setrlimit(RLIMIT_AS, &m);`,
    `  struct rlimit f = { ${maxOutputKb}UL * 1024UL, ${maxOutputKb}UL * 1024UL }; setrlimit(RLIMIT_FSIZE, &f);`,
    `  alarm(${cpu + 2});`,
    ...(marker ? [`  { ssize_t w = write(2, "${marker}\\n", ${marker.length + 1}); (void)w; }`] : []),
    '} } apply_limits __attribute__((init_priority(101))); }',
    '',
  ].join('\n');
}

const TIMEOUT_SIGNALS = /CPU time limit|Alarm clock|Killed/i;
// SIGKILL 9, SIGALRM 14, SIGXCPU 24 mean a time limit; SIGXFSZ 25 means too much output.
const SIGNAL_NAMES = { 4: 'Illegal instruction', 6: 'Aborted', 7: 'Bus error', 8: 'Floating point exception', 9: 'Killed', 11: 'Segmentation fault', 13: 'Broken pipe', 14: 'Alarm clock', 24: 'CPU time limit exceeded', 25: 'File size limit exceeded' };
const WANDBOX_FAULT = /OCI runtime error|crun:|Resource temporarily unavailable|cannot allocate memory for container/i;

export function createWandboxProvider({
  url = 'https://wandbox.org', compiler = 'auto',
  timeLimitMs = 3000, memoryLimitMb = 256, maxOutputKb = 64,
  requestTimeoutMs = 45000, submitRetries = 2, sandboxRetries = 4, maxRetryAfterSec = 20, concurrency = 2,
  fetchImpl = (...a) => fetch(...a), sleepImpl = sleep, name = 'wandbox', verified = false,
} = {}) {
  const base = String(url || '').replace(/\/$/, '');
  if (!/^https?:\/\//.test(base)) throw new InfraError('config', 'WANDBOX_URL is not a valid http(s) URL', { provider: name });
  const counters = { requests: 0, retries: 0, sandboxFaults: 0, compilerLookups: 0 };
  // Recognised by Wandbox's own error text (seen with status 126) when the program never started
  // (no start marker), never by the status alone: a student's program may itself return 126.
  const isWandboxFault = (j) => !j.program_output && WANDBOX_FAULT.test(String(j.compiler_error || '') + String(j.program_error || '')) && !/prog\.cc/.test(String(j.compiler_error || ''));
  let active = 0;
  const waiters = [];
  const slot = async () => { while (active >= concurrency) await new Promise((r) => waiters.push(r)); active++; };
  const release = () => { active--; waiters.shift()?.(); };
  let resolved = compiler && compiler !== 'auto' ? compiler : null;
  let resolving = null;

  async function request(method, path, body) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), requestTimeoutMs);
    try {
      const res = await fetchImpl(`${base}${path}`, {
        method, signal: ctrl.signal,
        headers: { accept: 'application/json', ...(body ? { 'content-type': 'application/json' } : {}) },
        body: body ? JSON.stringify(body) : undefined,
      });
      let json = null, text = '';
      try { text = await res.text(); json = text ? JSON.parse(text) : null; } catch { /* non-JSON error page */ }
      return { status: res.status, json, text, retryAfter: Number(res.headers?.get?.('retry-after')) || null };
    } catch (e) {
      if (/bad port/i.test(e?.cause?.message || '')) throw new InfraError('config', `WANDBOX_URL uses a port that HTTP clients refuse (${base})`, { provider: name });
      const aborted = e?.name === 'AbortError' || ctrl.signal.aborted;
      throw Object.assign(new Error(aborted ? 'request timed out' : `network error: ${errCode(e) || e?.message}`), { transport: true, aborted, certainNotSent: !aborted && CERTAIN_NOT_SENT.has(errCode(e)) });
    } finally { clearTimeout(t); }
  }

  const httpError = (r, phase) => {
    if (r.status === 401 || r.status === 403) return new InfraError('auth', `${phase}: HTTP ${r.status} (Wandbox refused this server, possibly its per-IP limit)`, { provider: name, retryAfterSec: r.retryAfter });
    if (r.status === 413) return new InfraError('submission_failed', `${phase}: HTTP 413 – the code and input are larger than Wandbox accepts (about 1 MB)`, { provider: name });
    if (r.status === 400 || r.status === 404 || r.status === 422) return new InfraError('config', `${phase}: HTTP ${r.status} ${String(r.text).slice(0, 120)}`, { provider: name });
    if (r.status === 429) return new InfraError('rate_limit', `${phase}: HTTP 429`, { provider: name, retryAfterSec: r.retryAfter });
    if (r.status === 502 || r.status === 503 || r.status === 504) return new InfraError(/maint/i.test(r.text) ? 'maintenance' : 'unavailable', `${phase}: HTTP ${r.status}`, { provider: name, retryAfterSec: r.retryAfter });
    return null;
  };

  /** Picks the newest released GCC that Wandbox lists for C++ (never a "head" snapshot). */
  async function compilerName() {
    if (resolved) return resolved;
    resolving ||= (async () => {
      counters.compilerLookups++;
      let r;
      try { r = await request('GET', '/api/list.json'); } catch (e) { throw new InfraError(e.certainNotSent ? 'network' : 'timeout', `list: ${e.message}`, { provider: name }); }
      if (r.status !== 200 || !Array.isArray(r.json)) throw httpError(r, 'list') || new InfraError('unavailable', `list: HTTP ${r.status}`, { provider: name });
      const gcc = r.json
        .filter((c) => /^gcc-\d+(\.\d+)*$/.test(c.name) && /c\+\+/i.test(c.language || ''))
        .map((c) => ({ name: c.name, v: c.name.slice(4).split('.').map(Number) }))
        .sort((a, b) => { for (let i = 0; i < 3; i++) { const d = (b.v[i] || 0) - (a.v[i] || 0); if (d) return d; } return 0; });
      if (!gcc.length) throw new InfraError('config', 'Wandbox lists no released GCC for C++', { provider: name });
      resolved = gcc[0].name;
      return resolved;
    })().finally(() => { resolving = null; });
    return resolving;
  }

  /** One compile-and-run request. Retries only when the request certainly was not processed. */
  async function compileRun(code, stdin, limits) {
    const marker = `[[portal-start-${[...crypto.getRandomValues(new Uint8Array(8))].map((b) => b.toString(16).padStart(2, '0')).join('')}]]`;
    const body = {
      compiler: await compilerName(),
      code: code + (code.endsWith('\n') ? '' : '\n') + limitsEpilogue({ ...limits, maxOutputKb, marker }),
      stdin: stdin ?? '',
      options: '',
      'compiler-option-raw': '-std=c++17\n-Wall\n-Wextra',
      save: false,
    };
    let sandboxTries = 0;
    for (let attempt = 0; ; attempt++) {
      let r;
      try {
        r = await request('POST', '/api/compile.json', body);
      } catch (e) {
        if (e.infrastructure) throw e;
        if (e.certainNotSent) {
          if (attempt < submitRetries) { counters.retries++; await sleepImpl(400 * 2 ** attempt); continue; }
          throw new InfraError('network', e.message, { provider: name });
        }
        // Timed out or dropped after sending: it may have run. Not sent again automatically.
        throw new InfraError('unknown_status', e.message, { provider: name });
      }
      counters.requests++;
      if (r.status === 200 && r.json && typeof r.json === 'object' && 'status' in r.json) {
        const j = r.json;
        const err = String(j.program_error || '');
        const started = err.startsWith(marker);
        if (started) j.program_error = err.slice(marker.length + 1);
        // Wandbox could not start its sandbox: the program did not run, so another try is safe.
        if (!started && isWandboxFault(j)) {
          counters.sandboxFaults++;
          if (sandboxTries < sandboxRetries) { sandboxTries++; counters.retries++; attempt--; await sleepImpl(Math.min(1500 * 2 ** (sandboxTries - 1), 8000)); continue; }
          throw new InfraError('unavailable', `compile: Wandbox could not start its sandbox (${(String(j.compiler_error || '') + String(j.program_error || '')).trim().slice(0, 120)})`, { provider: name });
        }
        return j;
      }
      const known = httpError(r, 'compile');
      if (known && (known.code === 'rate_limit' || known.code === 'unavailable' || known.code === 'maintenance')) {
        const wait = Math.min(r.retryAfter ?? 2 ** attempt, maxRetryAfterSec);
        if (attempt < submitRetries && (r.retryAfter == null || r.retryAfter <= maxRetryAfterSec)) { counters.retries++; await sleepImpl(wait * 1000); continue; }
        throw known;
      }
      if (known) throw known;
      if (r.status === 200) throw new InfraError('unavailable', 'compile: Wandbox answered without a result', { provider: name });
      if (r.status >= 500) throw new InfraError('unknown_status', `compile: HTTP ${r.status} (the program may have run)`, { provider: name });
      throw new InfraError('submission_failed', `compile: unexpected response HTTP ${r.status}`, { provider: name });
    }
  }

  // Every field is always present, so a failed build is recognised by the compiler's own error text.
  const compileFailed = (r) => String(r.status) !== '0' && !r.program_output && !r.program_error
    && /(^|\s)(fatal )?error:|undefined reference|ld returned/m.test(String(r.compiler_error || r.compiler_message || ''));

  function toRun(r, limits) {
    const stdoutFull = String(r.program_output || '');
    const max = maxOutputKb * 1024;
    const truncated = stdoutFull.length > max;
    let stderr = String(r.program_error || '');
    const raw = r.status != null && r.status !== '' && !Number.isNaN(Number(r.status)) ? Number(r.status) : null;
    // Status above 128 is the shell's "killed by signal N" (128 + N).
    const sigNo = !r.signal && raw != null && raw > 128 && raw < 160 ? raw - 128 : null;
    const signalName = r.signal ? String(r.signal) : sigNo ? (SIGNAL_NAMES[sigNo] || `Signal ${sigNo}`) : null;
    const exitCode = sigNo ? null : raw;
    let status = 'ok';
    if (signalName && TIMEOUT_SIGNALS.test(signalName)) status = 'timeout';
    else if (signalName && /File size limit/i.test(signalName)) status = 'output_limit';
    else if (truncated) status = 'output_limit';
    else if (signalName) status = 'runtime_error';
    else if (exitCode !== 0) status = 'nonzero_exit';
    if (/std::bad_alloc/.test(stderr) && (status === 'runtime_error' || status === 'nonzero_exit')) {
      status = 'memory_limit';
      stderr += `\nMemory limit (${limits.memoryLimitMb} MB) exceeded.`;
    }
    if (status === 'runtime_error' && !stderr) stderr = signalName;
    if (status === 'timeout') stderr = (stderr ? stderr + '\n' : '') + `Time limit (${limits.timeLimitMs} ms) exceeded.`;
    return {
      status, stdout: truncated ? stdoutFull.slice(0, max) : stdoutFull, stderr, exitCode, signal: sigNo || (signalName ? 1 : 0),
      signalName, timeMs: null, cpuMs: null, memoryKb: null, outputTruncated: truncated || status === 'output_limit',
    };
  }

  async function execOne(code, input, limits) {
    await slot();
    try { return await compileRun(code, input, limits); } finally { release(); }
  }

  /** Same contract as the local runner: { compile: {ok, stderr, timeMs}, runs: [...] }. */
  async function runMany({ code, inputs = [''], timeLimitMs: t = timeLimitMs, memoryLimitMb: m = memoryLimitMb }) {
    const limits = { timeLimitMs: t, memoryLimitMb: m };
    const list = inputs.length ? inputs : [''];
    // The first input also shows whether the code compiles; the others are sent only if it does (saves quota).
    const first = await execOne(code, list[0] ?? '', limits);
    if (compileFailed(first)) return { compile: { ok: false, stderr: String(first.compiler_error || first.compiler_message || ''), timeMs: null }, runs: [] };
    const rest = await Promise.all(list.slice(1).map((inp) => execOne(code, inp ?? '', limits)));
    const all = [first, ...rest];
    const bad = all.find(compileFailed);
    if (bad) return { compile: { ok: false, stderr: String(bad.compiler_error || ''), timeMs: null }, runs: [] };
    return { compile: { ok: true, stderr: String(first.compiler_error || ''), timeMs: null }, runs: all.map((r) => toRun(r, limits)) };
  }

  return {
    name, kind: 'wandbox', verified,
    supportsSanitizers: false,
    isolation: { remote: true, sandbox: 'wandbox (third-party)', network: null, dropPrivileges: null },
    limits: { timeLimitMs, memoryLimitMb, maxOutputKb },
    runMany,
    compilerName,
    counters: () => ({ ...counters, compiler: resolved, active, waiting: waiters.length }),
  };
}
