// Node-side configuration: builds the compiler service from the local g++ runner and/or Judge0.
import { createLocalRunner } from './runner/local.js';
import { createCompilerService } from './compiler/service.js';
import { brokenProvider } from './compiler/broken.js';
import { readConfig, runLimits, createRemoteProvider } from './settings.js';

export { readConfig };

function provider(env, kind, log) {
  if (kind === 'judge0' || kind === 'wandbox') return createRemoteProvider(env, kind);
  if (kind === 'local') return Object.assign(createLocalRunner({ ...runLimits(env), concurrency: env.RUNNER_CONCURRENCY }), { kind: 'local' });
  if (kind && kind !== 'none') log(`Unknown compiler provider "${kind}" ignored`);
  return null;
}

/**
 * Builds the compiler service. `local` exists only where g++ exists (Node/Docker), never on Workers.
 * A misconfigured provider does not crash the server: it reports "configuration error" in the UI.
 */
export function createRunner(env, kind, { fallback = 'none', log = () => {} } = {}) {
  if (kind === 'none') return null;
  let primary;
  try { primary = provider(env, kind || 'local', log); } catch (e) { log(`Compiler provider ${kind}: ${e.detail || e.message}`); primary = brokenProvider(kind, e); }
  if (!primary) return null;
  let fb = null;
  if (fallback && fallback !== 'none' && fallback !== kind) {
    try { fb = provider(env, fallback, log); } catch (e) { log(`Fallback compiler ${fallback} not used: ${e.detail || e.message}`); }
  }
  return createCompilerService({ primary, fallback: fb, log });
}
