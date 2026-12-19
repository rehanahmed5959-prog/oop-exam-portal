// TEST DOUBLE – not Wandbox. A small HTTP server that implements the two Wandbox endpoints the provider
// uses (GET /api/list.json, POST /api/compile.json) with the request/response shapes observed on the
// real service on 2026-12-19: every field always present (empty strings when unused), a program killed
// by a signal reported as status "128+N" with an empty "signal", and occasional sandbox start failures.
// Code really is compiled and run, by the local sandboxed runner, so outputs are genuine, and the
// provider's resource-limit prelude really runs inside the program. Faults can be injected.
// It cannot prove anything about the real wandbox.org (see docs/compiler-service.md).
import http from 'node:http';

export const DOUBLE_COMPILERS = [
  { name: 'gcc-head', language: 'C++', version: '15.0.0 20240101 (experimental)' },
  { name: 'gcc-13.2.0', language: 'C++', version: '13.2.0' },
  { name: 'gcc-9.3.0', language: 'C++', version: '9.3.0' },
  { name: 'gcc-13.2.0-c', language: 'C', version: '13.2.0' },
  { name: 'clang-17.0.1', language: 'C++', version: '17.0.1' },
];

export async function startWandboxDouble({ runner, port = 0, runnerTimeLimitMs = 8000 } = {}) {
  const counters = { lists: 0, posts: 0, executed: 0 };
  const seen = [];
  const faults = {
    postStatus: [],   // e.g. [{ status: 429, retryAfter: 1 }] consumed one per POST
    postDrop: 0,      // run the program, then drop the connection without answering (ambiguous)
    garbage: 0,       // answer 200 with an HTML page
    forbidden: false, // every request answers 403 (per-IP block)
    sandboxFault: 0,  // next N requests: Wandbox cannot start its compile container (as seen on the real service)
    runFault: 0,      // next N requests: compiles, but the run container cannot start (message in program_error)
  };

  const server = http.createServer((req, res) => {
    let raw = '';
    req.on('data', (c) => { raw += c; });
    req.on('end', async () => {
      const send = (status, obj, headers = {}) => { res.writeHead(status, { 'content-type': 'application/json', ...headers }); res.end(typeof obj === 'string' ? obj : JSON.stringify(obj)); };
      if (faults.forbidden) return send(403, '<html>Forbidden</html>');
      if (req.method === 'GET' && req.url === '/api/list.json') { counters.lists++; return send(200, DOUBLE_COMPILERS); }
      if (req.method === 'POST' && req.url === '/api/compile.json') {
        counters.posts++;
        const f = faults.postStatus.shift();
        if (f) return send(f.status, f.status === 503 ? 'Service Unavailable (maintenance)' : 'error', f.retryAfter != null ? { 'retry-after': String(f.retryAfter) } : {});
        if (faults.garbage > 0) { faults.garbage--; return send(200, '<html>Oops</html>'); }
        let body;
        try { body = JSON.parse(raw); } catch { return send(400, 'bad json'); }
        if (!DOUBLE_COMPILERS.some((c) => c.name === body.compiler)) return send(400, `unknown compiler: ${body.compiler}`);
        seen.push(body);
        const empty = { status: '0', signal: '', compiler_output: '', compiler_error: '', compiler_message: '', program_output: '', program_error: '', program_message: '', permlink: '', url: '' };
        if (faults.sandboxFault > 0) {
          faults.sandboxFault--;
          const msg = 'Error: OCI runtime error: crun: clone: Resource temporarily unavailable\n';
          return send(200, { ...empty, status: '126', compiler_error: msg, compiler_message: msg });
        }
        if (faults.runFault > 0) {
          faults.runFault--;
          const msg = 'Error: OCI runtime error: crun: clone: Resource temporarily unavailable\n';
          return send(200, { ...empty, status: '126', program_error: msg, program_message: msg });
        }
        const r = await runner.runMany({ code: body.code, inputs: [body.stdin || ''], timeLimitMs: runnerTimeLimitMs });
        counters.executed++;
        if (faults.postDrop > 0) { faults.postDrop--; req.socket.destroy(); return; }
        if (!r.compile.ok) return send(200, { ...empty, status: '1', compiler_error: r.compile.stderr, compiler_message: r.compile.stderr });
        const run = r.runs[0];
        const sig = run.signal || (run.status === 'timeout' ? 9 : 0);
        const out = { ...empty, status: String(sig ? 128 + sig : run.exitCode ?? 0), compiler_error: r.compile.stderr, compiler_message: r.compile.stderr, program_output: run.stdout, program_error: run.stderr, program_message: run.stdout + run.stderr };
        return send(200, out);
      }
      send(404, 'Not Found');
    });
  });
  await new Promise((r) => server.listen(port, '127.0.0.1', r));
  const actualPort = server.address().port;
  return {
    url: `http://127.0.0.1:${actualPort}`,
    faults, counters, seen,
    reset() { Object.assign(faults, { postStatus: [], postDrop: 0, garbage: 0, forbidden: false, sandboxFault: 0, runFault: 0 }); for (const k of Object.keys(counters)) counters[k] = 0; seen.length = 0; },
    close: () => new Promise((r) => { server.closeAllConnections?.(); server.close(() => r()); }),
  };
}
