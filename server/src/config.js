// Node-side configuration: adds the local g++ runner to the shared settings.
import { createLocalRunner } from './runner/local.js';
import { readConfig, runLimits, createJudge0FromEnv } from './settings.js';

export { readConfig };

/** Builds the configured runner. `local` is only possible where g++ exists (Node/Docker), never on Workers. */
export function createRunner(env, kind) {
  if (kind === 'judge0') return createJudge0FromEnv(env);
  if (kind === 'none') return null;
  return createLocalRunner({ ...runLimits(env), concurrency: env.RUNNER_CONCURRENCY });
}
