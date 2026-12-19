// TEST DOUBLE – not Judge0. A small HTTP server that implements the parts of the Judge0 CE API the
// provider uses (POST /submissions?wait=false, GET /submissions/{token}, GET /about) with the same
// request/response shapes, base64 fields, status ids and asynchronous queue -> processing -> done
// lifecycle. Code really is compiled and run, by the local sandboxed runner, so outputs are genuine.
// Faults can be injected to test outages, rate limits, dropped connections and polling failures.
// It cannot prove anything about a real Judge0 deployment (see docs/compiler-service.md).
import http from 'node:http';
import crypto from 'node:crypto';

const enc = (s) => Buffer.from(s ?? '', 'utf8').toString('base64');
const dec = (s) => Buffer.from(s ?? '', 'base64').toString('utf8');
const DESC = { 1: 'In Queue', 2: 'Processing', 3: 'Accepted', 5: 'Time Limit Exceeded', 6: 'Compilation Error', 7: 'Runtime Error (SIGSEGV)', 8: 'Runtime Error (SIGXFSZ)', 9: 'Runtime Error (SIGFPE)', 10: 'Runtime Error (SIGABRT)', 11: 'Runtime Error (NZEC)', 12: 'Runtime Error (Other)', 13: 'Internal Error' };

export async function startJudge0Double({ runner, port = 0, processingDelayMs = 30 } = {}) {
  const subs = new Map();
  const counters = { posts: 0, accepted: 0, gets: 0, executed: 0 };
  const faults = {
    postStatus: [],        // e.g. [{ status: 429, retryAfter: 1 }] consumed one per POST
    postDrop: 0,           // accept the submission, then drop the connection without answering (ambiguous)
    getFail: 0,            // next N GETs fail with 500
    getDrop: 0,            // next N GETs drop the connection
    getStatusAlways: null, // every GET answers this HTTP status
    stuck: false,          // submissions never leave "Processing"
    internalError: false,  // submissions finish with status 13
    auth: false,           // every request answers 401
    forgetTokens: false,   // GET answers 404
  };

  function execute(token, body) {
    const sub = subs.get(token);
    setTimeout(async () => {
      sub.status = 2;
      if (faults.stuck) return;
      if (faults.internalError) { Object.assign(sub, { status: 13, message: enc('isolate failed') }); return; }
      const r = await runner.runMany({ code: dec(body.source_code), inputs: [dec(body.stdin)], timeLimitMs: Math.round((body.cpu_time_limit || 3) * 1000), memoryLimitMb: Math.round((body.memory_limit || 262144) / 1024) });
      counters.executed++;
      if (!r.compile.ok) { Object.assign(sub, { status: 6, compile_output: enc(r.compile.stderr) }); return; }
      const run = r.runs[0];
      const id = { ok: 3, timeout: 5, output_limit: 8, nonzero_exit: 11 }[run.status]
        ?? (run.status === 'runtime_error' ? ({ 11: 7, 8: 9, 6: 10, 25: 8 }[run.signal] || 12) : 12);
      Object.assign(sub, {
        status: id, stdout: enc(run.stdout), stderr: enc(run.stderr), compile_output: enc(r.compile.stderr),
        exit_code: run.exitCode, exit_signal: run.signal || null, time: run.timeMs != null ? String(run.timeMs / 1000) : null, memory: run.memoryKb,
      });
    }, processingDelayMs);
  }

  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', () => {
      const url = new URL(req.url, 'http://x');
      const send = (status, obj, headers = {}) => { res.writeHead(status, { 'content-type': 'application/json', ...headers }); res.end(JSON.stringify(obj)); };
      if (faults.auth) return send(401, { error: 'Authentication failed' });
      if (req.method === 'GET' && url.pathname === '/about') return send(200, { version: 'test-double', homepage: 'n/a' });
      if (req.method === 'POST' && url.pathname === '/submissions') {
        counters.posts++;
        const f = faults.postStatus.shift();
        if (f) return send(f.status, { error: f.status === 503 ? 'maintenance' : 'error' }, f.retryAfter != null ? { 'retry-after': String(f.retryAfter) } : {});
        let body;
        try { body = JSON.parse(raw); } catch { return send(400, { error: 'bad json' }); }
        if (body.language_id !== 54) return send(422, { language_id: ['language with id ' + body.language_id + ' doesn\'t exist'] });
        if (url.searchParams.get('wait') === 'true') return send(400, { error: 'this double only supports wait=false' });
        const token = crypto.randomUUID();
        subs.set(token, { status: 1 });
        counters.accepted++;
        execute(token, body);
        if (faults.postDrop > 0) { faults.postDrop--; req.socket.destroy(); return; }
        return send(201, { token });
      }
      const m = url.pathname.match(/^\/submissions\/([\w-]+)$/);
      if (req.method === 'GET' && m) {
        counters.gets++;
        if (faults.getDrop > 0) { faults.getDrop--; req.socket.destroy(); return; }
        if (faults.getFail > 0) { faults.getFail--; return send(500, { error: 'internal' }); }
        if (faults.getStatusAlways) return send(faults.getStatusAlways, { error: 'unavailable' });
        const sub = subs.get(m[1]);
        if (!sub || faults.forgetTokens) return send(404, { error: 'Not Found' });
        const { status, ...rest } = sub;
        return send(200, { status: { id: status, description: DESC[status] }, stdout: null, stderr: null, compile_output: null, message: null, exit_code: null, exit_signal: null, time: null, memory: null, ...rest });
      }
      send(404, { error: 'Not Found' });
    });
  });
  await new Promise((r) => server.listen(port, '127.0.0.1', r));
  const actualPort = server.address().port;
  return {
    url: `http://127.0.0.1:${actualPort}`,
    port: actualPort,
    faults, counters, subs,
    reset() { Object.assign(faults, { postStatus: [], postDrop: 0, getFail: 0, getDrop: 0, getStatusAlways: null, stuck: false, internalError: false, auth: false, forgetTokens: false }); for (const k of Object.keys(counters)) counters[k] = 0; },
    close: () => new Promise((r) => { server.closeAllConnections?.(); server.close(() => r()); }),
  };
}
