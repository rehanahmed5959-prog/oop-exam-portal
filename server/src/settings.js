// Environment-based settings shared by the Node and Workers entry points.
// Must not import Node-only modules: the Worker bundle includes this file.
import { createJudge0Runner } from './runner/judge0.js';

export function readConfig(env) {
  const list = (s) => String(s || '').split(',').map((x) => x.trim()).filter(Boolean);
  return {
    appName: env.APP_NAME || 'OOP Exam Prep',
    instructors: list(env.INSTRUCTOR_USERNAMES),
    secureCookies: env.SECURE_COOKIES ? env.SECURE_COOKIES === 'true' : env.NODE_ENV === 'production',
    trustProxy: env.TRUST_PROXY === 'true',
    runner: env.RUNNER || (env.JUDGE0_URL ? 'judge0' : 'local'),
  };
}

export const runLimits = (env) => ({ timeLimitMs: Number(env.RUN_TIME_LIMIT_MS || 3000), memoryLimitMb: Number(env.RUN_MEMORY_LIMIT_MB || 256) });

export function createJudge0FromEnv(env) {
  if (!env.JUDGE0_URL) throw new Error('RUNNER=judge0 requires JUDGE0_URL');
  return createJudge0Runner({ url: env.JUDGE0_URL, apiKey: env.JUDGE0_API_KEY, rapidApiHost: env.JUDGE0_RAPIDAPI_HOST, authToken: env.JUDGE0_AUTH_TOKEN, ...runLimits(env), concurrency: Number(env.RUNNER_CONCURRENCY || 3) });
}
