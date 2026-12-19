// The 20 mandatory compiler acceptance cases (Section 16), run against BOTH providers:
//   - "local": the real sandboxed g++ runner behind the compiler service
//   - "judge0-double": the Judge0 provider talking HTTP to the Judge0 API test double (test/judge0-double.js),
//     which executes with the same real local runner. It checks our Judge0 client, not a real Judge0 server.
//   - "wandbox-double": the Wandbox provider talking HTTP to the Wandbox API test double (test/wandbox-double.js),
//     with the provider's resource-limit prelude running inside each program. Not the real wandbox.org.
// Cases 18-20 inject provider faults. Nothing here simulates program output.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createCompilerService } from '../src/compiler/service.js';
import { createJudge0Provider } from '../src/compiler/judge0.js';
import { restrictForJobs } from '../src/runner/local.js';
import { startJudge0Double } from './judge0-double.js';
import { createWandboxProvider } from '../src/compiler/wandbox.js';
import { startWandboxDouble } from './wandbox-double.js';
import { runner } from './helpers.js';

const fast = (ms) => new Promise((r) => setTimeout(r, Math.min(ms, 40)));
let j0, wb;
const services = {};
before(async () => {
  j0 = await startJudge0Double({ runner: runner() });
  services.local = () => createCompilerService({ primary: runner(), recentReuseMs: 0 });
  wb = await startWandboxDouble({ runner: runner() });
  services['wandbox-double'] = () => createCompilerService({ primary: createWandboxProvider({ url: wb.url, sleepImpl: fast, timeLimitMs: 2000 }), recentReuseMs: 0 });
  services['judge0-double'] = () => createCompilerService({ primary: createJudge0Provider({ url: j0.url, pollStartMs: 20, pollMaxMs: 80, pollTimeoutMs: 8000, sleepImpl: fast, timeLimitMs: 2000 }), recentReuseMs: 0 });
});
after(async () => { await j0.close(); await wb.close(); });

const inc = '#include <iostream>\n#include <string>\nusing namespace std;\n';
const CASES = [
  ['01 hello world', inc + 'int main(){ cout << "Hello, World!" << endl; }', [''], (r) => r.runs[0].stdout === 'Hello, World!\n'],
  ['02 stdin/stdout', inc + 'int main(){ string n; int a; cin >> n >> a; cout << n << " " << a * 2 << "\\n"; }', ['Ali 21'], (r) => r.runs[0].stdout === 'Ali 42\n'],
  ['03 multiple test cases', inc + 'int main(){ int a,b; cin>>a>>b; cout<<a+b; }', ['1 2', '10 -3', '0 0'], (r) => r.runs.map((x) => x.stdout).join(',') === '3,7,0'],
  ['04 classes', inc + 'class Box { int w, h; public: Box(int a, int b): w(a), h(b) {} int area() const { return w*h; } };\nint main(){ Box b(3,4); cout << b.area(); }', [''], (r) => r.runs[0].stdout === '12'],
  ['05 constructors/destructors', inc + 'struct T { string n; T(string s): n(s) { cout << "+" << n; } ~T() { cout << "-" << n; } };\nint main(){ T a("a"); { T b("b"); } }', [''], (r) => r.runs[0].stdout === '+a+b-b-a'],
  ['06 inheritance', inc + 'class P { protected: string name; public: P(string n): name(n) {} };\nclass S : public P { int roll; public: S(string n, int r): P(n), roll(r) {} void show(){ cout << name << ":" << roll; } };\nint main(){ S s("Sara", 7); s.show(); }', [''], (r) => r.runs[0].stdout === 'Sara:7'],
  ['07 virtual functions', inc + 'struct Shape { virtual double area() const = 0; virtual ~Shape() {} };\nstruct Sq : Shape { double s; Sq(double x): s(x) {} double area() const override { return s*s; } };\nstruct Ci : Shape { double area() const override { return 3; } };\nint main(){ Shape* a[2] = { new Sq(2), new Ci() }; for (auto* p : a) { cout << p->area() << " "; delete p; } }', [''], (r) => r.runs[0].stdout === '4 3 '],
  ['08 operator overloading', inc + 'struct V { int x, y; V operator+(const V& o) const { return {x+o.x, y+o.y}; } bool operator==(const V& o) const { return x==o.x && y==o.y; } };\nostream& operator<<(ostream& os, const V& v) { return os << "(" << v.x << "," << v.y << ")"; }\nint main(){ V a{1,2}, b{3,4}; cout << a + b << (a == a); }', [''], (r) => r.runs[0].stdout === '(4,6)1'],
  ['09 dynamic memory', inc + 'int main(){ int n; cin >> n; int* a = new int[n]; long s = 0; for (int i = 0; i < n; i++) { a[i] = i * i; s += a[i]; } delete[] a; cout << s; }', ['10'], (r) => r.runs[0].stdout === '285'],
  ['10 templates', inc + 'template <typename T> T maxOf(T a, T b) { return a > b ? a : b; }\ntemplate <typename T> class Pair { T a, b; public: Pair(T x, T y): a(x), b(y) {} T sum() const { return a + b; } };\nint main(){ cout << maxOf(3, 9) << maxOf<string>("ab", "b") << Pair<double>(1.5, 2).sum(); }', [''], (r) => r.runs[0].stdout === '9b3.5'],
  ['11 STL', inc + '#include <vector>\n#include <map>\n#include <algorithm>\nint main(){ vector<int> v{5,1,4}; sort(v.begin(), v.end()); map<string,int> m{{"x",1}}; m["y"] = 2; for (int x : v) cout << x; for (auto& [k, val] : m) cout << k << val; }', [''], (r) => r.runs[0].stdout === '145x1y2'],
  ['12 copy constructors', inc + 'class Buf { int* d; int n; public: Buf(int k): d(new int[k]), n(k) { for (int i=0;i<n;i++) d[i]=i; }\n Buf(const Buf& o): d(new int[o.n]), n(o.n) { for (int i=0;i<n;i++) d[i]=o.d[i]; cout << "copy "; }\n Buf& operator=(const Buf& o) { if (this != &o) { delete[] d; n = o.n; d = new int[n]; for (int i=0;i<n;i++) d[i]=o.d[i]; } return *this; }\n ~Buf() { delete[] d; } void set(int i,int v){ d[i]=v; } int get(int i) const { return d[i]; } };\nint main(){ Buf a(3); Buf b = a; b.set(0, 9); cout << a.get(0) << b.get(0); }', [''], (r) => r.runs[0].stdout === 'copy 09'],
  ['13 exceptions', inc + '#include <stdexcept>\ndouble divide(int a, int b) { if (b == 0) throw invalid_argument("divide by zero"); return double(a) / b; }\nint main(){ try { divide(1, 0); } catch (const invalid_argument& e) { cout << "caught: " << e.what(); } }', [''], (r) => r.runs[0].stdout === 'caught: divide by zero'],
  ['14 syntax error', 'int main() { int x = 5 return x; }', ['', ''], (r) => !r.compile.ok && /error/.test(r.compile.stderr) && r.runs.length === 0],
  ['15 runtime error', inc + 'int main(){ int* p = nullptr; cout << *p; }', [''], (r) => r.runs[0].status === 'runtime_error' || r.runs[0].status === 'memory_error'],
  ['16 infinite loop', 'int main(){ volatile unsigned long x = 0; while (true) x++; }', [''], (r) => r.runs[0].status === 'timeout'],
  ['17 large input', inc + 'int main(){ ios::sync_with_stdio(false); long long s = 0, x; int n = 0; while (cin >> x) { s += x; n++; } cout << n << " " << s; }',
    [Array.from({ length: 200000 }, (_, i) => i).join(' ')], (r) => r.runs[0].stdout === '200000 19999900000'],
];

for (const name of ['local', 'judge0-double', 'wandbox-double']) {
  for (const [label, code, inputs, check] of CASES) {
    test(`[${name}] ${label}`, async () => {
      const r = await services[name]().runMany({ code, inputs });
      assert.ok(check(r), `unexpected result: ${JSON.stringify({ compile: r.compile, runs: r.runs.map((x) => ({ status: x.status, stdout: x.stdout.slice(0, 200), stderr: x.stderr.slice(0, 200) })) })}`);
    });
  }
}

const HELLO = inc + 'int main(){ cout << "hi"; }';

test('[judge0-double] 18 provider downtime: an infrastructure error, never a student error', async () => {
  const svc = createCompilerService({ primary: createJudge0Provider({ url: j0.url, submitRetries: 1, sleepImpl: fast }) });
  j0.reset(); j0.faults.postStatus.push({ status: 503 }, { status: 503 });
  await assert.rejects(svc.runMany({ code: HELLO, inputs: [''] }), (e) => e.infrastructure === true && e.status === 503 && ['unavailable', 'maintenance'].includes(e.code));
  j0.reset();
});

test('[local] 18 provider downtime: a crashed runner is reported as infrastructure', async () => {
  const svc = createCompilerService({ primary: { name: 'local', async runMany() { throw new Error('spawn g++ ENOENT'); } } });
  await assert.rejects(svc.runMany({ code: HELLO, inputs: [''] }), (e) => e.infrastructure === true && e.status === 503);
  assert.equal((await svc.status()).status, 'temporarily_unavailable');
});

test('[judge0-double] 19 network interruption: no blind resubmission, outcome reported as unknown', async () => {
  j0.reset(); j0.faults.postDrop = 1;
  const svc = createCompilerService({ primary: createJudge0Provider({ url: j0.url, sleepImpl: fast }) });
  await assert.rejects(svc.runMany({ code: HELLO, inputs: [''] }), (e) => e.code === 'unknown_status');
  assert.equal(j0.counters.posts, 1);
  j0.reset();
});

test('[judge0-double] 20 polling failures: retried within the deadline, then polling_failed', async () => {
  j0.reset(); j0.faults.getFail = 3;
  const p = createJudge0Provider({ url: j0.url, pollStartMs: 20, pollMaxMs: 60, pollTimeoutMs: 4000, sleepImpl: fast });
  assert.equal((await p.runMany({ code: HELLO, inputs: [''] })).runs[0].stdout, 'hi');
  j0.reset(); j0.faults.getStatusAlways = 500;
  const p2 = createJudge0Provider({ url: j0.url, pollStartMs: 20, pollMaxMs: 60, pollTimeoutMs: 300, sleepImpl: fast });
  await assert.rejects(p2.runMany({ code: HELLO, inputs: [''] }), (e) => e.code === 'polling_failed');
  assert.equal(j0.counters.posts, 1);
  j0.reset();
});

test('sandbox: student code cannot read server files once access is restricted', { skip: !(process.getuid?.() === 0) && 'needs root (per-job users)' }, async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'oop-secret-'));
  fs.chmodSync(dir, 0o755);
  const secret = path.join(dir, 'reference-solutions.db');
  fs.writeFileSync(secret, 'TOP-SECRET-REFERENCE', { mode: 0o644 });
  const code = `#include <fstream>\n#include <iostream>\n#include <string>\nint main(){ std::ifstream f("${secret}"); std::string s; if (f >> s) std::cout << "READ " << s; else std::cout << "DENIED"; }`;
  const before = await runner().runMany({ code, inputs: [''] });
  assert.equal(before.runs[0].stdout, 'READ TOP-SECRET-REFERENCE', 'precondition: a world-readable file is readable');
  const r = restrictForJobs([dir]);
  assert.deepEqual(r.changed, [dir]);
  const afterRun = await runner().runMany({ code: code + '\n// after', inputs: [''] });
  assert.equal(afterRun.runs[0].stdout, 'DENIED');
  fs.rmSync(dir, { recursive: true, force: true });
});
