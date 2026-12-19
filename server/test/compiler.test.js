// Mandatory compiler cases (real g++, real sandbox). No output is simulated.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runner } from './helpers.js';

const run = async (code, input = '', opts = {}) => {
  const r = await runner().runMany({ code, inputs: [input], ...opts });
  return { compile: r.compile, run: r.runs[0] };
};

test('hello world', async () => {
  const r = await run('#include <iostream>\nint main(){ std::cout << "Hello, World!" << std::endl; }');
  assert.equal(r.compile.ok, true);
  assert.equal(r.run.status, 'ok');
  assert.equal(r.run.stdout, 'Hello, World!\n');
  assert.ok(r.run.timeMs >= 0 && r.run.memoryKb > 0, 'reports time and memory');
});

test('input and output with several test cases', async () => {
  const r = await runner().runMany({ code: '#include <iostream>\nint main(){ int a,b; std::cin>>a>>b; std::cout<<a+b<<"\\n"; }', inputs: ['2 3', '-5 5', '100 1'] });
  assert.deepEqual(r.runs.map((x) => x.stdout.trim()), ['5', '0', '101']);
});

test('classes and constructors', async () => {
  const code = `#include <iostream>
#include <string>
using namespace std;
class Student { string name; int roll; public:
  Student() : name("none"), roll(0) { cout << "default\\n"; }
  Student(string n, int r) : name(n), roll(r) { cout << "param\\n"; }
  Student(const Student& o) : name(o.name), roll(o.roll) { cout << "copy\\n"; }
  ~Student() { cout << "bye " << name << "\\n"; }
  void show() const { cout << name << " " << roll << "\\n"; } };
int main(){ Student a; Student b("Ali", 7); Student c = b; c.show(); }`;
  const r = await run(code);
  assert.equal(r.run.stdout, 'default\nparam\ncopy\nAli 7\nbye Ali\nbye Ali\nbye none\n');
});

test('dynamic memory allocation: clean program passes the memory checker', { skip: !runner().supportsSanitizers && 'sanitizers unavailable' }, async () => {
  const r = await run('#include <iostream>\nint main(){ int n; std::cin>>n; int* a = new int[n]; for(int i=0;i<n;i++) a[i]=i*i; std::cout<<a[n-1]; delete[] a; }', '5', { sanitize: true });
  assert.equal(r.run.status, 'ok');
  assert.equal(r.run.stdout, '16');
});

test('dynamic memory allocation: leak is detected', { skip: !runner().supportsSanitizers && 'sanitizers unavailable' }, async () => {
  const r = await run('#include <iostream>\nint main(){ int* a = new int[10]; a[0]=1; std::cout<<a[0]; }', '', { sanitize: true });
  assert.equal(r.run.status, 'memory_error');
  assert.match(r.run.stderr, /leak/i);
});

test('dynamic memory allocation: double delete is detected', { skip: !runner().supportsSanitizers && 'sanitizers unavailable' }, async () => {
  const r = await run('int main(){ int* p = new int(3); delete p; delete p; }', '', { sanitize: true });
  assert.equal(r.run.status, 'memory_error');
});

test('inheritance and overriding (virtual dispatch)', async () => {
  const code = `#include <iostream>
using namespace std;
class Shape { public: virtual double area() const = 0; virtual ~Shape() {} };
class Sq : public Shape { double s; public: Sq(double s):s(s){} double area() const override { return s*s; } };
class Ci : public Shape { double r; public: Ci(double r):r(r){} double area() const override { return 3*r*r; } };
int main(){ Shape* a[2] = { new Sq(2), new Ci(1) }; for (auto* s : a) { cout << s->area() << "\\n"; delete s; } }`;
  assert.equal((await run(code)).run.stdout, '4\n3\n');
});

test('templates', async () => {
  const code = `#include <iostream>
#include <string>
using namespace std;
template <typename T> T biggest(T a, T b) { return a > b ? a : b; }
template <typename T> class Box { T v; public: Box(T v):v(v){} T get() const { return v; } };
int main(){ cout << biggest(3, 9) << " " << biggest(string("ab"), string("b")) << " " << Box<double>(2.5).get() << "\\n"; }`;
  assert.equal((await run(code)).run.stdout, '9 b 2.5\n');
});

test('operator overloading', async () => {
  const code = `#include <iostream>
using namespace std;
class V { int x, y; public: V(int x=0,int y=0):x(x),y(y){}
  V operator+(const V& o) const { return V(x+o.x, y+o.y); }
  bool operator==(const V& o) const { return x==o.x && y==o.y; }
  V& operator++() { ++x; ++y; return *this; }
  friend ostream& operator<<(ostream& out, const V& v) { return out << "(" << v.x << "," << v.y << ")"; } };
int main(){ V a(1,2), b(3,4); V c = a + b; ++c; cout << c << " " << (c == V(5,7)) << "\\n"; }`;
  assert.equal((await run(code)).run.stdout, '(5,7) 1\n');
});

test('exception handling', async () => {
  const code = `#include <iostream>
#include <stdexcept>
using namespace std;
int main(){ try { throw out_of_range("bad index"); } catch (const exception& e) { cout << "caught: " << e.what() << "\\n"; } }`;
  assert.equal((await run(code)).run.stdout, 'caught: bad index\n');
});

test('compilation error is reported with diagnostics and nothing runs', async () => {
  const r = await run('#include <iostream>\nint main(){ int x = "text"; std::cout << y; }');
  assert.equal(r.compile.ok, false);
  assert.match(r.compile.stderr, /error:/);
  assert.match(r.compile.stderr, /.y. was not declared/);
  assert.equal(r.run, undefined);
});

test('runtime error: segmentation fault', async () => {
  const r = await run('int main(){ int* p = nullptr; *p = 4; return 0; }');
  assert.equal(r.run.status, 'runtime_error');
  assert.match(r.run.signalName, /SIGSEGV/);
});

test('runtime error: uncaught exception aborts', async () => {
  const r = await run('#include <stdexcept>\nint main(){ throw std::runtime_error("boom"); }');
  assert.equal(r.run.status, 'runtime_error');
  assert.match(r.run.signalName, /SIGABRT/);
});

test('non-zero exit code is reported', async () => {
  const r = await run('int main(){ return 3; }');
  assert.equal(r.run.status, 'nonzero_exit');
  assert.equal(r.run.exitCode, 3);
});

test('infinite loop is stopped by the time limit', async () => {
  const t = Date.now();
  const r = await run('int main(){ volatile long i = 0; while (true) { i++; } }');
  assert.equal(r.run.status, 'timeout');
  assert.ok(Date.now() - t < 15000, 'stopped promptly');
});

test('blocking read with no input does not hang', async () => {
  const r = await run('#include <iostream>\nint main(){ int a; std::cin >> a; std::cout << (std::cin ? "read" : "eof"); }', '');
  assert.equal(r.run.stdout, 'eof');
});

test('excessive output is truncated', async () => {
  const r = await run('#include <iostream>\nint main(){ for(;;) std::cout << "xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx\\n"; }');
  assert.ok(['output_limit', 'timeout', 'runtime_error'].includes(r.run.status), r.run.status);
  assert.ok(r.run.stdout.length <= 1024 * 1024 + 100);
});

test('network access is blocked inside the sandbox', { skip: !runner().isolation.network && 'network namespaces unavailable here' }, async () => {
  const code = `#include <iostream>
#include <sys/socket.h>
#include <netinet/in.h>
#include <arpa/inet.h>
int main(){ int s = socket(AF_INET, SOCK_STREAM, 0); sockaddr_in a{}; a.sin_family = AF_INET; a.sin_port = htons(80); inet_pton(AF_INET, "1.1.1.1", &a.sin_addr);
  std::cout << (connect(s, (sockaddr*)&a, sizeof a) == 0 ? "connected" : "blocked"); }`;
  assert.equal((await run(code)).run.stdout, 'blocked');
});

test('fork bomb is contained and the next job still runs', async () => {
  const r = await run('#include <unistd.h>\nint main(){ for(int i=0;i<10000;i++) fork(); return 0; }');
  assert.ok(r.compile.ok);
  const after = await run('#include <iostream>\nint main(){ std::cout << "alive"; }');
  assert.equal(after.run.stdout, 'alive');
});

test('memory limit stops huge allocations', async () => {
  const r = await run('#include <iostream>\n#include <cstring>\nint main(){ size_t n = (size_t)2048*1024*1024; char* p = new char[n]; std::memset(p, 1, n); std::cout << "allocated"; }');
  assert.notEqual(r.run.stdout, 'allocated');
  assert.notEqual(r.run.status, 'ok');
});
