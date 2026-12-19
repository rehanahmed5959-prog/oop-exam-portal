// Remote runner for Judge0 CE (self-hosted or RapidAPI). Used by the
// Cloudflare Worker deployment, where processes cannot be spawned.
// API: https://ce.judge0.com  (POST /submissions?wait=true)
import { createQueue } from './queue.js';

const STATUS = { 3: 'ok', 4: 'ok', 5: 'timeout', 6: 'compile_error', 7: 'runtime_error', 8: 'runtime_error', 9: 'runtime_error', 10: 'runtime_error', 11: 'nonzero_exit', 12: 'runtime_error', 13: 'internal_error', 14: 'internal_error' };

const b64 = (s) => {
  const bytes = new TextEncoder().encode(s ?? '');
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin);
};
const unb64 = (s) => {
  if (!s) return '';
  const bin = atob(s);
  return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
};

export function createJudge0Runner({ url, apiKey, rapidApiHost, authToken, languageId = 54, timeLimitMs = 3000, memoryLimitMb = 256, concurrency = 3, fetchImpl = fetch } = {}) {
  if (!url) throw new Error('JUDGE0_URL is required for the judge0 runner');
  const base = url.replace(/\/$/, '');
  const headers = { 'content-type': 'application/json' };
  if (apiKey) headers['x-rapidapi-key'] = apiKey;
  if (rapidApiHost) headers['x-rapidapi-host'] = rapidApiHost;
  if (authToken) headers['x-auth-token'] = authToken;
  const queue = createQueue(concurrency);

  async function submit(code, stdin, limits) {
    const body = {
      language_id: Number(languageId),
      source_code: b64(code),
      stdin: b64(stdin),
      compiler_options: '-std=c++17 -Wall -Wextra',
      cpu_time_limit: limits.timeLimitMs / 1000,
      wall_time_limit: limits.timeLimitMs / 1000 + 2,
      memory_limit: limits.memoryLimitMb * 1024,
      max_file_size: 1024,
      enable_network: false,
    };
    const res = await fetchImpl(`${base}/submissions?base64_encoded=true&wait=true&fields=*`, { method: 'POST', headers, body: JSON.stringify(body) });
    if (!res.ok) throw Object.assign(new Error(`Judge0 error ${res.status}: ${(await res.text()).slice(0, 200)}`), { status: 502 });
    return res.json();
  }

  async function runMany({ code, inputs = [''], timeLimitMs: t = timeLimitMs, memoryLimitMb: m = memoryLimitMb }) {
    return queue.add(async () => {
      const runs = [];
      let compile = { ok: true, stderr: '', timeMs: null };
      for (const input of inputs) {
        const r = await submit(code, input ?? '', { timeLimitMs: t, memoryLimitMb: m });
        const statusId = r.status?.id;
        if (statusId === 6) return { compile: { ok: false, stderr: unb64(r.compile_output), timeMs: null }, runs: [] };
        if (r.compile_output) compile.stderr = unb64(r.compile_output);
        runs.push({
          status: STATUS[statusId] || 'internal_error',
          stdout: unb64(r.stdout),
          stderr: unb64(r.stderr) || (statusId >= 7 && statusId <= 12 ? r.status.description : ''),
          exitCode: r.exit_code ?? null,
          signal: r.exit_signal || 0,
          signalName: r.exit_signal ? `signal ${r.exit_signal}` : null,
          timeMs: r.time != null ? Math.round(Number(r.time) * 1000) : null,
          cpuMs: r.time != null ? Math.round(Number(r.time) * 1000) : null,
          memoryKb: r.memory ?? null,
          outputTruncated: false,
        });
      }
      return { compile, runs };
    });
  }

  return {
    name: 'judge0',
    supportsSanitizers: false, // Judge0's isolate sandbox does not reliably support ASan
    isolation: { remote: true },
    limits: { timeLimitMs, memoryLimitMb },
    runMany,
    async run({ code, stdin = '', ...rest }) {
      const r = await runMany({ code, inputs: [stdin], ...rest });
      return { compile: r.compile, run: r.runs[0] || null };
    },
    stats: () => queue.stats(),
  };
}
