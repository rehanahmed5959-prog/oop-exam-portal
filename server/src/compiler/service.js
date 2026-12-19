// Compiler service layer. Wraps one primary provider and, optionally, ONE verified fallback.
// It exposes the runner contract used by the graders (run / runMany) and adds:
//   - classification: provider failures become InfraError; student errors stay ordinary results
//   - duplicate protection: identical in-flight requests share one execution; a repeat within a
//     few seconds (double click, re-sent request) reuses the result instead of executing again
//   - a circuit breaker: after repeated infrastructure failures the provider rests for a cooldown
//   - health monitoring and a status the UI can show (never "available" without a real check)
//   - fallback only to a provider whose real compile-and-run health check has passed
import { InfraError, isInfraError } from './errors.js';

const HELLO = '#include <iostream>\nint main() { std::string s; std::cin >> s; std::cout << "ok " << s << std::endl; return 0; }\n';
const sha = async (s) => {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((b) => b.toString(16).padStart(2, '0')).join('');
};

function newStats() {
  return {
    requests: 0, compiled: 0, compileErrors: 0, executions: 0, runtimeErrors: 0, studentTimeouts: 0,
    infraFailures: 0, infraByCode: {}, rateLimited: 0, providerTimeouts: 0, dedupedInFlight: 0, reusedRecent: 0, fallbackUsed: 0,
    latencyMsAvg: null, latencyMsLast: null, lastOkAt: null, lastFailAt: null, lastError: null, consecutiveFailures: 0,
  };
}

export function createCompilerService({
  primary, fallback = null, log = () => {},
  breakerThreshold = 3, breakerCooldownMs = 30000, recentReuseMs = 5000,
  healthTtlMs = 60000, now = () => Date.now(),
} = {}) {
  const providers = [primary, fallback].filter(Boolean);
  const state = new Map(providers.map((p) => [p.name, { stats: newStats(), openUntil: 0, health: null, checking: null }]));
  const inFlight = new Map();
  const recent = new Map();
  let active = 0;

  const st = (p) => state.get(p.name);
  function recordInfra(p, e) {
    const s = st(p).stats;
    s.infraFailures++; s.infraByCode[e.code] = (s.infraByCode[e.code] || 0) + 1;
    if (e.code === 'rate_limit') s.rateLimited++;
    if (e.code === 'timeout' || e.code === 'polling_failed') s.providerTimeouts++;
    s.lastFailAt = new Date(now()).toISOString(); s.lastError = { code: e.code, detail: e.detail, at: s.lastFailAt };
    s.consecutiveFailures++;
    // Configuration and credential errors will not fix themselves: no point hammering the provider.
    if (s.consecutiveFailures >= breakerThreshold || e.code === 'auth' || e.code === 'config') {
      st(p).pauseCode = e.code === 'auth' || e.code === 'config' ? e.code : 'unavailable';
      st(p).openUntil = now() + (e.retryAfterSec ? Math.max(e.retryAfterSec * 1000, breakerCooldownMs) : breakerCooldownMs);
      log(`compiler: ${p.name} paused for ${Math.round((st(p).openUntil - now()) / 1000)} s after ${e.code}`);
    }
  }
  function recordOk(p, result, ms) {
    const s = st(p).stats;
    s.consecutiveFailures = 0; st(p).openUntil = 0;
    s.lastOkAt = new Date(now()).toISOString();
    s.latencyMsLast = ms; s.latencyMsAvg = s.latencyMsAvg == null ? ms : Math.round(s.latencyMsAvg * 0.8 + ms * 0.2);
    if (result.compile.ok) s.compiled++; else s.compileErrors++;
    for (const r of result.runs) {
      s.executions++;
      if (r.status === 'timeout') s.studentTimeouts++;
      else if (r.status !== 'ok') s.runtimeErrors++;
    }
  }

  async function callProvider(p, job) {
    const s = st(p);
    if (s.openUntil > now()) throw new InfraError(s.pauseCode || 'unavailable', s.pauseCode === 'auth' || s.pauseCode === 'config' ? `${p.name} is paused: ${s.stats.lastError?.detail || 'its configuration was rejected'}` : `${p.name} paused after repeated failures`, { provider: p.name, retryAfterSec: Math.ceil((s.openUntil - now()) / 1000) });
    s.stats.requests++;
    const t0 = now();
    let result;
    try {
      result = await p.runMany(job);
      if (!result || !result.compile || !Array.isArray(result.runs)) throw new InfraError('unavailable', 'provider returned no result', { provider: p.name });
    } catch (e) {
      const ie = isInfraError(e) ? e : new InfraError(e?.status === 503 ? 'rate_limit' : 'unavailable', e?.message, { provider: p.name, cause: e });
      if (!ie.provider) ie.provider = p.name;
      recordInfra(p, ie);
      throw ie;
    }
    recordOk(p, result, now() - t0);
    return { ...result, provider: p.name };
  }

  // A fallback is used only if the request certainly did not execute on the primary and the
  // fallback has passed a real compile-and-run check. Never after "unknown_status".
  const FALLBACK_OK = new Set(['unavailable', 'maintenance', 'network', 'rate_limit', 'auth', 'config', 'submission_failed']);
  async function execute(job) {
    try {
      return await callProvider(primary, job);
    } catch (e) {
      if (!fallback || !FALLBACK_OK.has(e.code)) throw e;
      const h = await ensureHealth(fallback);
      if (!h.ok) throw e;
      log(`compiler: ${primary.name} failed (${e.code}); using verified fallback ${fallback.name}`);
      st(primary).stats.fallbackUsed++;
      return callProvider(fallback, job);
    }
  }

  async function runMany(job) {
    const key = await sha(JSON.stringify([job.code, job.inputs, job.sanitize || false, job.timeLimitMs || null, job.memoryLimitMb || null]));
    const r = recent.get(key);
    if (r && now() - r.at < recentReuseMs) { st(primary).stats.reusedRecent++; return r.result; }
    if (inFlight.has(key)) { st(primary).stats.dedupedInFlight++; return inFlight.get(key); }
    active++;
    const p = execute(job).then((result) => {
      recent.set(key, { at: now(), result });
      if (recent.size > 200) recent.delete(recent.keys().next().value);
      return result;
    }).finally(() => { inFlight.delete(key); active--; });
    inFlight.set(key, p);
    return p;
  }

  /** Real compile-and-run of a tiny program; cached. "Available" is only ever reported from this. */
  async function check(p) {
    const t0 = now();
    try {
      const r = await callProvider(p, { code: HELLO, inputs: ['health'] });
      const ok = r.compile.ok && r.runs[0]?.status === 'ok' && r.runs[0].stdout.trim() === 'ok health';
      return { ok, at: now(), ms: now() - t0, error: ok ? null : { code: 'config', detail: r.compile.ok ? `unexpected output: ${(r.runs[0]?.stdout || r.runs[0]?.status || '').slice(0, 80)}` : 'the health-check program did not compile' } };
    } catch (e) {
      return { ok: false, at: now(), ms: now() - t0, error: { code: e.code || 'unavailable', detail: e.detail || e.message } };
    }
  }
  async function ensureHealth(p, { force = false } = {}) {
    const s = st(p);
    const ttl = p.healthTtlMs ?? healthTtlMs;
    if (!force && s.health && now() - s.health.at < ttl) return s.health;
    s.checking ||= check(p).then((h) => { s.health = h; if (h.ok) p.verified = true; return h; }).finally(() => { s.checking = null; });
    return s.checking;
  }

  /** Status for the workspace badge: available | processing | temporarily_unavailable | configuration_error. */
  async function status({ refresh = false } = {}) {
    const h = await ensureHealth(primary, { force: refresh });
    const s = st(primary);
    let fb = null;
    if (fallback) fb = st(fallback).health ? { name: fallback.name, verified: !!st(fallback).health.ok, checkedAt: new Date(st(fallback).health.at).toISOString() } : { name: fallback.name, verified: false, checkedAt: null };
    let value;
    if (!h.ok && (h.error?.code === 'auth' || h.error?.code === 'config')) value = 'configuration_error';
    else if (!h.ok || s.openUntil > now()) value = fb?.verified ? (active > 0 ? 'processing' : 'available') : 'temporarily_unavailable';
    else value = active > 0 ? 'processing' : 'available';
    return {
      status: value,
      provider: primary.name,
      usingFallback: value !== 'temporarily_unavailable' && (!h.ok || s.openUntil > now()) && !!fb?.verified,
      checkedAt: new Date(h.at).toISOString(),
      responseMs: h.ms,
      lastError: h.ok ? null : h.error?.code,
      retryAfterSec: s.openUntil > now() ? Math.ceil((s.openUntil - now()) / 1000) : null,
      activeJobs: active,
      fallback: fb,
    };
  }

  return {
    name: primary.name,
    get supportsSanitizers() { return !!primary.supportsSanitizers; },
    isolation: primary.isolation,
    limits: primary.limits,
    providers: providers.map((p) => p.name),
    runMany,
    async run({ code, stdin = '', ...rest }) {
      const r = await runMany({ code, inputs: [stdin], ...rest });
      return { compile: r.compile, run: r.runs[0] || null, provider: r.provider };
    },
    status,
    health: (opts) => ensureHealth(primary, opts),
    /** Detailed monitoring figures (instructors only). */
    metrics() {
      return Object.fromEntries(providers.map((p) => [p.name, { ...st(p).stats, pausedForSec: st(p).openUntil > now() ? Math.ceil((st(p).openUntil - now()) / 1000) : 0, health: st(p).health, verified: !!p.verified, provider: p.counters ? p.counters() : undefined }]));
    },
  };
}
