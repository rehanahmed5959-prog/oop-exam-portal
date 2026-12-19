// Environment-based settings shared by the Node and Workers entry points.
// Must not import Node-only modules: the Worker bundle includes this file.
import { createJudge0Provider } from './compiler/judge0.js';
import { createWandboxProvider } from './compiler/wandbox.js';
import { InfraError } from './compiler/errors.js';

export function readConfig(env) {
  const list = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);
  return {
    appName: env.APP_NAME || 'OOP Exam Prep',
    instructors: list(env.INSTRUCTOR_USERNAMES),
    secureCookies: env.SECURE_COOKIES ? env.SECURE_COOKIES === 'true' : env.NODE_ENV === 'production',
    trustProxy: env.TRUST_PROXY === 'true',
    runner: env.COMPILER_PROVIDER || env.RUNNER || (env.JUDGE0_URL ? 'judge0' : 'local'),
    fallback: env.COMPILER_FALLBACK || 'none',
  };
}

export const runLimits = (env) => ({ timeLimitMs: Number(env.RUN_TIME_LIMIT_MS || 3000), memoryLimitMb: Number(env.RUN_MEMORY_LIMIT_MB || 256) });

// Hosted Judge0 offerings are third-party services whose plans may be paid. Under the project's
// zero-cost policy they are refused unless the operator has confirmed the plan in writing (env).
// A self-hosted Judge0 (your own server) is not affected.
const HOSTED = /(^|\.)(rapidapi\.com|judge0\.com|sulu\.sh)$/i;
export function judge0CostCheck(env) {
  let host = '';
  try { host = new URL(env.JUDGE0_URL).hostname; } catch { return { ok: false, reason: 'JUDGE0_URL is not a valid URL' }; }
  if (HOSTED.test(host) && env.JUDGE0_COST_APPROVED !== 'true') {
    return { ok: false, hosted: true, reason: `${host} is a hosted Judge0 service whose plan and billing have not been confirmed. Set JUDGE0_COST_APPROVED=true only after checking that the plan is free (or that the owner approved the cost). See docs/cost-audit.md.` };
  }
  return { ok: true, hosted: HOSTED.test(host) };
}

export function createJudge0FromEnv(env, { name = 'judge0' } = {}) {
  if (!env.JUDGE0_URL) throw new InfraError('config', 'JUDGE0_URL is not set', { provider: name });
  const cost = judge0CostCheck(env);
  if (!cost.ok) throw new InfraError('config', cost.reason, { provider: name });
  const n = (v, d) => (v != null && v !== '' ? Number(v) : d);
  const provider = createJudge0Provider({
    name, url: env.JUDGE0_URL, apiKey: env.JUDGE0_API_KEY, rapidApiHost: env.JUDGE0_RAPIDAPI_HOST, authToken: env.JUDGE0_AUTH_TOKEN,
    languageId: n(env.JUDGE0_LANGUAGE_ID, 54), ...runLimits(env), concurrency: n(env.RUNNER_CONCURRENCY, 3),
    requestTimeoutMs: n(env.JUDGE0_REQUEST_TIMEOUT_MS, 10000), pollTimeoutMs: n(env.JUDGE0_POLL_TIMEOUT_MS, 45000),
  });
  // A real health check costs one submission, so on a hosted plan it runs rarely (default every 30 min).
  provider.healthTtlMs = n(env.JUDGE0_HEALTH_INTERVAL_MIN, 30) * 60000;
  return provider;
}

// Wandbox: free public compiler, no key. Approved by the project owner for the Cloudflare deployment
// (docs/cost-audit.md). Its per-IP limits are unpublished, so the health check runs rarely.
export function createWandboxFromEnv(env, { name = 'wandbox' } = {}) {
  const n = (v, d) => (v != null && v !== '' ? Number(v) : d);
  const provider = createWandboxProvider({
    name, url: env.WANDBOX_URL || 'https://wandbox.org', compiler: env.WANDBOX_COMPILER || 'auto',
    ...runLimits(env), concurrency: n(env.WANDBOX_CONCURRENCY, 2), requestTimeoutMs: n(env.WANDBOX_REQUEST_TIMEOUT_MS, 45000),
  });
  provider.healthTtlMs = n(env.WANDBOX_HEALTH_INTERVAL_MIN, 30) * 60000;
  return provider;
}

/** Remote providers usable everywhere (Node and Workers). */
export function createRemoteProvider(env, kind) {
  if (kind === 'judge0') return createJudge0FromEnv(env, { name: 'judge0' });
  if (kind === 'wandbox') return createWandboxFromEnv(env, { name: 'wandbox' });
  return null;
}
