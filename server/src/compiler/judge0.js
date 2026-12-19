// Judge0 provider (CE API, self-hosted or hosted). Asynchronous protocol:
//   1. POST /submissions?wait=false            -> { token }   (a token means "received", NOT "compiled")
//   2. GET  /submissions/{token} until status.id >= 3, with backoff and a polling deadline
// Retry rules (see docs/compiler-service.md):
//   - POST is retried only when the request was certainly NOT accepted: connection refused / DNS failure,
//     HTTP 429 (rate limited) and HTTP 503 (unavailable / maintenance). Any other failure after the request
//     may have reached Judge0 is reported as "unknown_status" and is never resubmitted automatically.
//   - GET is idempotent and is retried on network errors, 429 and 5xx until the polling deadline.
//   - Student errors (compile, runtime, time limit) are results, never retried.
import { InfraError } from './errors.js';

// Judge0 status ids: 1 In Queue, 2 Processing, 3 Accepted, 4 Wrong Answer, 5 Time Limit Exceeded,
// 6 Compilation Error, 7 SIGSEGV, 8 SIGXFSZ, 9 SIGFPE, 10 SIGABRT, 11 NZEC, 12 Other runtime error,
// 13 Internal Error, 14 Exec Format Error.
const RUN_STATUS = { 3: 'ok', 4: 'ok', 5: 'timeout', 7: 'runtime_error', 8: 'output_limit', 9: 'runtime_error', 10: 'runtime_error', 11: 'nonzero_exit', 12: 'runtime_error' };
const CERTAIN_NOT_SENT = new Set(['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'ENETUNREACH', 'EHOSTUNREACH', 'UND_ERR_CONNECT_TIMEOUT', 'UND_ERR_CONNECT']);

const b64 = (s) => {
  const bytes = new TextEncoder().encode(s ?? '');
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
};
const unb64 = (s) => {
  if (!s) return '';
  try { return new TextDecoder().decode(Uint8Array.from(atob(s), (c) => c.charCodeAt(0))); } catch { return ''; }
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errCode = (e) => e?.cause?.code || e?.code || e?.cause?.cause?.code || null;

export function createJudge0Provider({
  url, apiKey, rapidApiHost, authToken, languageId = 54,
  timeLimitMs = 3000, memoryLimitMb = 256, maxOutputKb = 64,
  requestTimeoutMs = 10000, pollTimeoutMs = 45000, pollStartMs = 300, pollMaxMs = 2500,
  submitRetries = 2, maxRetryAfterSec = 20, concurrency = 3,
  fetchImpl = (...a) => fetch(...a), sleepImpl = sleep, name = 'judge0', verified = false,
} = {}) {
  if (!url) throw new InfraError('config', 'JUDGE0_URL is not set', { provider: name });
  const base = url.replace(/\/$/, '');
  const headers = { 'content-type': 'application/json', accept: 'application/json' };
  if (apiKey) headers['x-rapidapi-key'] = apiKey;
  if (rapidApiHost) headers['x-rapidapi-host'] = rapidApiHost;
  if (authToken) headers['x-auth-token'] = authToken;
  const counters = { submissions: 0, submitRetries: 0, polls: 0, pollRetries: 0 };
  let active = 0;
  const waiters = [];
  const slot = async () => { while (active >= concurrency) await new Promise((r) => waiters.push(r)); active++; };
  const release = () => { active--; waiters.shift()?.(); };

  async function request(method, path, body) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), requestTimeoutMs);
    try {
      const res = await fetchImpl(`${base}${path}`, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: ctrl.signal });
      let json = null, text = '';
      try { text = await res.text(); json = text ? JSON.parse(text) : null; } catch { /* non-JSON error page */ }
      return { status: res.status, json, text, retryAfter: Number(res.headers?.get?.('retry-after')) || null };
    } catch (e) {
      // fetch refuses some ports outright ("bad port"): nothing was sent, and retrying cannot help.
      if (/bad port/i.test(e?.cause?.message || '')) throw new InfraError('config', `JUDGE0_URL uses a port that HTTP clients refuse (${base})`, { provider: name });
      const aborted = e?.name === 'AbortError' || ctrl.signal.aborted;
      throw Object.assign(new Error(aborted ? 'request timed out' : `network error: ${errCode(e) || e?.message}`), { transport: true, aborted, certainNotSent: !aborted && CERTAIN_NOT_SENT.has(errCode(e)) });
    } finally { clearTimeout(t); }
  }

  const httpError = (r, phase) => {
    if (r.status === 401 || r.status === 403) return new InfraError('auth', `${phase}: HTTP ${r.status}`, { provider: name });
    if (r.status === 400 || r.status === 404 || r.status === 422) return new InfraError('config', `${phase}: HTTP ${r.status} ${String(r.json?.error || r.text).slice(0, 120)}`, { provider: name });
    if (r.status === 429) return new InfraError('rate_limit', `${phase}: HTTP 429`, { provider: name, retryAfterSec: r.retryAfter });
    if (r.status === 503) return new InfraError(/maint/i.test(r.text) ? 'maintenance' : 'unavailable', `${phase}: HTTP 503`, { provider: name, retryAfterSec: r.retryAfter });
    return null;
  };

  /** Submit once; returns a token. Retries only when the submission was certainly not accepted. */
  async function submit(code, stdin, limits) {
    const body = {
      language_id: Number(languageId), source_code: b64(code), stdin: b64(stdin),
      compiler_options: '-std=c++17 -Wall -Wextra',
      cpu_time_limit: limits.timeLimitMs / 1000, wall_time_limit: limits.timeLimitMs / 1000 + 2,
      memory_limit: limits.memoryLimitMb * 1024, max_file_size: maxOutputKb,
      enable_network: false, number_of_runs: 1, redirect_stderr_to_stdout: false,
    };
    for (let attempt = 0; ; attempt++) {
      let r;
      try {
        r = await request('POST', '/submissions?base64_encoded=true&wait=false', body);
      } catch (e) {
        if (e.infrastructure) throw e;
        if (e.certainNotSent) {
          if (attempt < submitRetries) { counters.submitRetries++; await sleepImpl(400 * 2 ** attempt); continue; }
          throw new InfraError('network', e.message, { provider: name });
        }
        // Timed out or connection dropped after sending: Judge0 may already have the code. Do not resubmit.
        throw new InfraError('unknown_status', e.message, { provider: name });
      }
      if ((r.status === 201 || r.status === 200) && r.json?.token) { counters.submissions++; return r.json.token; }
      const known = httpError(r, 'submit');
      if (known && (known.code === 'rate_limit' || known.code === 'unavailable' || known.code === 'maintenance')) {
        const wait = Math.min(r.retryAfter ?? 2 ** attempt, maxRetryAfterSec);
        if (attempt < submitRetries && (r.retryAfter == null || r.retryAfter <= maxRetryAfterSec)) { counters.submitRetries++; await sleepImpl(wait * 1000); continue; }
        throw known;
      }
      if (known) throw known;
      if (r.status >= 500) throw new InfraError('unknown_status', `submit: HTTP ${r.status} (the submission may have been accepted)`, { provider: name });
      throw new InfraError('submission_failed', `submit: unexpected response HTTP ${r.status}`, { provider: name });
    }
  }

  /** Poll a token until it finishes, with exponential backoff and a hard deadline. */
  async function poll(token) {
    const deadline = Date.now() + pollTimeoutMs;
    const fields = 'status,stdout,stderr,compile_output,message,exit_code,exit_signal,time,memory';
    let delay = pollStartMs, failures = 0;
    while (true) {
      await sleepImpl(delay);
      delay = Math.min(pollMaxMs, Math.round(delay * 1.6));
      counters.polls++;
      let r = null, transient = null;
      try { r = await request('GET', `/submissions/${encodeURIComponent(token)}?base64_encoded=true&fields=${fields}`); } catch (e) { transient = e.message; }
      if (r) {
        if (r.status === 200 && r.json?.status) {
          failures = 0;
          if (r.json.status.id >= 3) return r.json;
        } else if (r.status === 401 || r.status === 403) throw new InfraError('auth', `poll: HTTP ${r.status}`, { provider: name });
        else if (r.status === 404) throw new InfraError('polling_failed', 'poll: submission token not found (expired or lost)', { provider: name });
        else transient = `HTTP ${r.status}`;
      }
      if (transient) { failures++; counters.pollRetries++; if (r?.retryAfter) delay = Math.min(r.retryAfter * 1000, pollMaxMs * 4); }
      if (Date.now() > deadline) {
        throw transient || failures
          ? new InfraError('polling_failed', `poll: no result before the deadline (${failures} failed polls, last: ${transient})`, { provider: name })
          : new InfraError('timeout', 'poll: the submission was still queued or processing at the deadline', { provider: name });
      }
    }
  }

  function toRun(r, limits) {
    const id = r.status.id;
    if (id === 13) throw new InfraError('unavailable', `Judge0 internal error: ${unb64(r.message) || r.status.description}`, { provider: name });
    if (id === 14) throw new InfraError('config', `Judge0 exec format error: ${unb64(r.message)}`, { provider: name });
    const memoryKb = r.memory ?? null;
    let status = RUN_STATUS[id] || 'runtime_error';
    let stderr = unb64(r.stderr);
    if (status === 'runtime_error' && memoryKb != null && memoryKb >= limits.memoryLimitMb * 1024 * 0.95) { status = 'memory_limit'; stderr = (stderr ? stderr + '\n' : '') + `Memory limit (${limits.memoryLimitMb} MB) exceeded.`; }
    if (status === 'runtime_error' && !stderr) stderr = r.status.description || 'Runtime error';
    const ms = r.time != null ? Math.round(Number(r.time) * 1000) : null;
    return {
      status, stdout: unb64(r.stdout), stderr, exitCode: r.exit_code ?? null, signal: r.exit_signal || 0,
      signalName: r.exit_signal ? `signal ${r.exit_signal}` : null, timeMs: ms, cpuMs: ms, memoryKb, outputTruncated: id === 8,
    };
  }

  async function execOne(code, input, limits) {
    await slot();
    try { return await poll(await submit(code, input, limits)); } finally { release(); }
  }

  /** Same contract as the local runner: { compile: {ok, stderr, timeMs}, runs: [...] }. */
  async function runMany({ code, inputs = [''], timeLimitMs: t = timeLimitMs, memoryLimitMb: m = memoryLimitMb }) {
    const limits = { timeLimitMs: t, memoryLimitMb: m };
    const list = inputs.length ? inputs : [''];
    // The first input also tells us whether the code compiles; only then are the others submitted (saves quota).
    const first = await execOne(code, list[0] ?? '', limits);
    if (first.status?.id === 6) return { compile: { ok: false, stderr: unb64(first.compile_output), timeMs: null }, runs: [] };
    const rest = await Promise.all(list.slice(1).map((inp) => execOne(code, inp ?? '', limits)));
    const all = [first, ...rest];
    if (all.some((r) => r.status?.id === 6)) return { compile: { ok: false, stderr: unb64(all.find((r) => r.status.id === 6).compile_output), timeMs: null }, runs: [] };
    return { compile: { ok: true, stderr: unb64(first.compile_output), timeMs: null }, runs: all.map((r) => toRun(r, limits)) };
  }

  return {
    name, kind: 'judge0', verified,
    supportsSanitizers: false, // the isolate sandbox does not reliably support AddressSanitizer
    isolation: { remote: true, sandbox: 'judge0-isolate', network: true, dropPrivileges: true },
    limits: { timeLimitMs, memoryLimitMb, maxOutputKb, pollTimeoutMs },
    runMany,
    counters: () => ({ ...counters, active, waiting: waiters.length }),
    /** Cheap reachability probe that executes nothing (GET /about). */
    async ping() {
      try {
        const r = await request('GET', '/about');
        if (r.status === 200) return { ok: true };
        throw httpError(r, 'about') || new InfraError('unavailable', `about: HTTP ${r.status}`, { provider: name });
      } catch (e) {
        if (e.infrastructure) throw e;
        throw new InfraError(e.certainNotSent ? 'network' : 'timeout', e.message, { provider: name });
      }
    },
  };
}
