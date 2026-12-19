// Local sandboxed C++ runner (Node only). Compiles with g++ and executes the
// binary through the runwrap launcher (limits, unprivileged uid, no network).
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createQueue } from './queue.js';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const MAX_OUTPUT = 64 * 1024;
const UID_BASE = Number(process.env.RUNNER_UID_BASE || 61000); // one uid per concurrent job slot

function exists(cmd) {
  try { execFileSync('which', [cmd], { stdio: 'ignore' }); return true; } catch { return false; }
}

/** Run a process, feed stdin, capture capped output. */
function exec(cmd, args, { stdin = '', cwd, env, timeoutMs = 20000 } = {}) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { cwd, env, stdio: ['pipe', 'pipe', 'pipe'] });
    let stdout = '', stderr = '', truncated = false, killed = false;
    const add = (which, chunk) => {
      const s = chunk.toString('utf8');
      if (which === 'out') {
        if (stdout.length + s.length > MAX_OUTPUT) { stdout += s.slice(0, MAX_OUTPUT - stdout.length); truncated = true; child.kill('SIGKILL'); }
        else stdout += s;
      } else if (stderr.length < MAX_OUTPUT) stderr += s.slice(0, MAX_OUTPUT - stderr.length);
    };
    child.stdout.on('data', (c) => add('out', c));
    child.stderr.on('data', (c) => add('err', c));
    // Safety net above runwrap's own wall timeout.
    const t = setTimeout(() => { killed = true; child.kill('SIGKILL'); }, timeoutMs);
    child.on('error', (e) => { clearTimeout(t); resolve({ code: -1, stdout, stderr: stderr + String(e), truncated, killed }); });
    child.on('close', (code, signal) => { clearTimeout(t); resolve({ code, signal, stdout, stderr, truncated, killed }); });
    child.stdin.on('error', () => {});
    child.stdin.end(stdin);
  });
}

function parseReport(file) {
  try {
    const txt = fs.readFileSync(file, 'utf8');
    const o = {};
    for (const kv of txt.trim().split(/\s+/)) { const [k, v] = kv.split('='); o[k] = Number(v); }
    return o;
  } catch { return null; }
}

/**
 * Jobs run under unprivileged per-slot uids, so files are protected by ordinary permissions.
 * Removes "other" access from the given paths (e.g. the application directory, which contains
 * the reference solutions, and the data directory with the database) so student programs and the
 * compiler cannot read them. Only meaningful when jobs drop privileges.
 */
export function restrictForJobs(paths, log = () => {}) {
  const changed = [], problems = [];
  for (const p of paths.filter(Boolean)) {
    try {
      const st = fs.statSync(p);
      if (st.mode & 0o007) { fs.chmodSync(p, st.mode & ~0o007); changed.push(p); }
    } catch (e) { if (e.code !== 'ENOENT') problems.push(`${p}: ${e.code || e.message}`); }
  }
  if (changed.length) log(`Runner isolation: removed access for other users from ${changed.join(', ')}`);
  if (problems.length) log(`WARNING: could not restrict ${problems.join('; ')}`);
  return { changed, problems };
}

export function createLocalRunner(opts = {}) {
  const cfg = {
    compiler: opts.compiler || process.env.CXX || 'g++',
    compileTimeoutMs: Number(opts.compileTimeoutMs || 20000),
    timeLimitMs: Number(opts.timeLimitMs || 3000),
    memoryLimitMb: Number(opts.memoryLimitMb || 256),
    concurrency: Number(opts.concurrency || process.env.RUNNER_CONCURRENCY || Math.max(2, os.cpus().length)),
    workRoot: opts.workRoot || path.join(os.tmpdir(), 'oop-runner'),
  };
  fs.mkdirSync(cfg.workRoot, { recursive: true, mode: 0o711 });
  const isRoot = typeof process.getuid === 'function' && process.getuid() === 0;
  if (!exists(cfg.compiler)) throw new Error(`C++ compiler '${cfg.compiler}' not found`);

  // Build the launcher once.
  const wrapSrc = path.join(HERE, 'runwrap.c');
  const wrapBin = path.join(cfg.workRoot, 'runwrap');
  if (!fs.existsSync(wrapBin) || fs.statSync(wrapBin).mtimeMs < fs.statSync(wrapSrc).mtimeMs) {
    execFileSync('gcc', ['-O2', '-o', wrapBin, wrapSrc]);
  }
  fs.chmodSync(wrapBin, 0o755);

  // Probe whether network isolation is permitted in this environment.
  let canUnshare = false;
  if (isRoot) {
    const rep = path.join(cfg.workRoot, 'probe.rep');
    try {
      execFileSync(wrapBin, ['--report', rep, '--nonet', '--', '/bin/true'], { stdio: 'ignore' });
      canUnshare = parseReport(rep)?.exit === 0;
    } catch { canUnshare = false; }
  }
  const isolation = { dropPrivileges: isRoot, network: canUnshare };
  const queue = createQueue(cfg.concurrency);
  const freeSlots = Array.from({ length: cfg.concurrency }, (_, i) => UID_BASE + i);
  let compilerPath = execFileSync('which', [cfg.compiler]).toString().trim();

  async function compile(dir, code, { sanitize, uid }) {
    fs.writeFileSync(path.join(dir, 'main.cpp'), code);
    const args = ['-std=c++17', '-Wall', '-Wextra', '-O0', '-pipe', '-o', 'prog', 'main.cpp'];
    if (sanitize) args.splice(4, 0, '-g', '-fsanitize=address,undefined', '-fno-omit-frame-pointer', '-fno-sanitize-recover=undefined');
    const started = Date.now();
    // The compiler also runs unprivileged: #include "/etc/shadow" must not leak files.
    const wrapArgs = ['--report', path.join(dir, 'compile.rep'), '--wall', String(cfg.compileTimeoutMs), '--mem', '2048', '--fsize', String(64 * 1024)];
    if (isolation.dropPrivileges) wrapArgs.push('--uid', String(uid), '--gid', String(uid));
    if (isolation.network) wrapArgs.push('--nonet');
    const r = await exec(wrapBin, [...wrapArgs, '--', compilerPath, ...args], {
      cwd: dir, env: { PATH: '/usr/local/bin:/usr/bin:/bin', HOME: dir, TMPDIR: dir, LANG: 'C.UTF-8' }, timeoutMs: cfg.compileTimeoutMs + 5000,
    });
    const rep = parseReport(path.join(dir, 'compile.rep')) || {};
    const ok = rep.exit === 0 && fs.existsSync(path.join(dir, 'prog'));
    let stderr = (r.stderr || '').replaceAll(dir + '/', '');
    if (rep.timeout) stderr += '\nCompilation timed out.';
    return { ok, stderr: stderr.trim(), timeMs: Date.now() - started };
  }

  async function runOne(dir, stdin, { timeLimitMs, memoryLimitMb, sanitize, uid }) {
    const rep = path.join(dir, `run-${crypto.randomUUID()}.rep`);
    const cpu = Math.ceil(timeLimitMs / 1000) + 1;
    const args = ['--report', rep, '--wall', String(timeLimitMs), '--cpu', String(cpu), '--fsize', '1024', '--nproc', '64'];
    // AddressSanitizer reserves terabytes of virtual memory, so RLIMIT_AS cannot be used with it.
    if (!sanitize) args.push('--mem', String(memoryLimitMb));
    if (isolation.dropPrivileges) args.push('--uid', String(uid), '--gid', String(uid));
    if (isolation.network) args.push('--nonet');
    const env = { PATH: '/usr/bin:/bin', LANG: 'C.UTF-8' };
    if (sanitize) {
      env.ASAN_OPTIONS = `detect_leaks=1:halt_on_error=1:exitcode=86:hard_rss_limit_mb=${memoryLimitMb}:allocator_may_return_null=1`;
      env.UBSAN_OPTIONS = 'print_stacktrace=1:exitcode=87';
      env.LSAN_OPTIONS = 'exitcode=86';
    }
    const r = await exec(wrapBin, [...args, '--', path.join(dir, 'prog')], { cwd: dir, stdin, env, timeoutMs: timeLimitMs + 5000 });
    const info = parseReport(rep) || {};
    let status = 'ok';
    if (info.timeout || r.killed) status = 'timeout';
    else if (r.truncated) status = 'output_limit';
    else if (info.signal) status = info.signal === 9 && info.cpu_ms >= (cpu * 1000 - 50) ? 'timeout' : 'runtime_error';
    else if (sanitize && (info.exit === 86 || info.exit === 87)) status = 'memory_error';
    else if (info.exit !== 0) status = 'nonzero_exit';
    const signalNames = { 6: 'SIGABRT (abort, e.g. uncaught exception)', 8: 'SIGFPE (arithmetic error, e.g. integer division by zero)', 9: 'SIGKILL (limit exceeded)', 11: 'SIGSEGV (invalid memory access)', 24: 'SIGXCPU (CPU time limit exceeded)', 25: 'SIGXFSZ (output file too large)' };
    return {
      status,
      stdout: r.stdout,
      stderr: (r.stderr || '').replaceAll(dir + '/', '').trim(),
      exitCode: info.exit ?? r.code,
      signal: info.signal || 0,
      signalName: info.signal ? (signalNames[info.signal] || `signal ${info.signal}`) : null,
      timeMs: info.wall_ms ?? null,
      cpuMs: info.cpu_ms ?? null,
      memoryKb: info.maxrss_kb ?? null,
      outputTruncated: !!r.truncated,
    };
  }

  /**
   * Compile once and run against several stdin inputs.
   * @returns {{compile:{ok,stderr,timeMs}, runs: Array}}
   */
  async function runMany({ code, inputs = [''], timeLimitMs = cfg.timeLimitMs, memoryLimitMb = cfg.memoryLimitMb, sanitize = false }) {
    return queue.add(async () => {
      const dir = fs.mkdtempSync(path.join(cfg.workRoot, 'job-'));
      const uid = freeSlots.shift();
      try {
        if (isolation.dropPrivileges) { fs.chownSync(dir, uid, uid); }
        fs.chmodSync(dir, 0o700);
        const c = await compile(dir, code, { sanitize, uid });
        if (!c.ok) return { compile: c, runs: [] };
        const runs = [];
        for (const input of inputs) runs.push(await runOne(dir, input ?? '', { timeLimitMs, memoryLimitMb, sanitize, uid }));
        return { compile: c, runs };
      } finally {
        freeSlots.push(uid);
        fs.rmSync(dir, { recursive: true, force: true });
      }
    });
  }

  return {
    name: 'local',
    supportsSanitizers: true,
    isolation,
    limits: { timeLimitMs: cfg.timeLimitMs, memoryLimitMb: cfg.memoryLimitMb },
    runMany,
    async run({ code, stdin = '', ...rest }) {
      const r = await runMany({ code, inputs: [stdin], ...rest });
      return { compile: r.compile, run: r.runs[0] || null };
    },
    stats: () => queue.stats(),
  };
}
