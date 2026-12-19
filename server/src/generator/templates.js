// Deterministic, zero-cost question generator. No AI and no external service.
//
// Each template is a small, hand-written C++ program whose shape is varied by a seeded random generator
// (which objects exist, in what order, which values flow through it). The expected output is NOT written
// by the template: it is obtained by compiling and running the program on the configured compiler service,
// and the new question then goes through the same validator as every curated question (syllabus, duplicate,
// output-verified / reference-full-marks / tests-discriminate). Anything that fails is rejected, not stored.
//
// Templates follow the authoritative syllabus: theory templates use theory units, the lab template uses a lab
// topic, and nothing touches MVC or other excluded material.

/** Small seeded PRNG (mulberry32) so a seed always rebuilds the same question. */
export function rng(seed) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const int = (lo, hi) => lo + Math.floor(next() * (hi - lo + 1));
  const pick = (arr) => arr[int(0, arr.length - 1)];
  const shuffle = (arr) => { const a2 = [...arr]; for (let i = a2.length - 1; i > 0; i--) { const j = int(0, i); [a2[i], a2[j]] = [a2[j], a2[i]]; } return a2; };
  const sample = (arr, n) => shuffle(arr).slice(0, n);
  return { next, int, pick, shuffle, sample };
}

const C = new Date().toISOString().slice(0, 10);
const PROMPT = 'Write the exact output of this program. If a line is empty, leave it empty.';
const NAMES = ['Ali', 'Sara', 'Hina', 'Omar', 'Zain', 'Ayesha', 'Bilal', 'Noor', 'Usman', 'Fatima'];

// ---------------- output-prediction templates (theory exam) ----------------
const OUTPUT_TEMPLATES = [
  {
    family: 'CTR', topics: ['ctor-dtor'], difficulty: 'intermediate', marks: 4,
    title: 'Object lifetime: construction and destruction order',
    sources: ['Lab 03 – constructors and destructors', 'Constructors and destructors lecture – object lifetime'],
    build(r) {
      const tags = r.sample(['A', 'B', 'C', 'D', 'E', 'F', 'G'], 5);
      const [g, m1, inner, m2, dyn] = tags;
      const blockFirst = r.next() < 0.5;
      const deleteDyn = r.next() < 0.6;
      const body = [`    Tracer ${m1.toLowerCase()}("${m1}");`];
      const block = [`    {`, `        Tracer ${inner.toLowerCase()}("${inner}");`, `        cout << "| ";`, `    }`];
      const dynLines = [`    Tracer* p = new Tracer("${dyn}");`];
      if (blockFirst) body.push(...block, ...dynLines); else body.push(...dynLines, ...block);
      body.push(`    Tracer ${m2.toLowerCase()}("${m2}");`);
      if (deleteDyn) body.push('    delete p;');
      body.push('    cout << "end ";', '    return 0;');
      const code = `#include <iostream>
#include <string>
using namespace std;

class Tracer {
    string tag;
public:
    Tracer(string t) : tag(t) { cout << tag << "+ "; }
    ~Tracer() { cout << tag << "- "; }
};

Tracer ${g.toLowerCase()}("${g}");

int main() {
${body.join('\n')}
}
`;
      return {
        code,
        explanation: `A global object is constructed before main starts and destroyed after main returns. Local objects are constructed when their definition runs and destroyed in reverse order of construction when their scope ends, so an object inside an inner { } block is destroyed at that block's closing brace. An object created with new lives until delete is called${deleteDyn ? '' : '; here delete is never called, so its destructor never runs (a memory leak)'}.`,
      };
    },
  },
  {
    family: 'POL', topics: ['polymorphism', 'inheritance'], difficulty: 'intermediate', marks: 4,
    title: 'Virtual and non-virtual calls through base pointers',
    sources: ['Lab 06 – polymorphism and upcasting', 'Lab 07 – virtual functions'],
    build(r) {
      const kinds = ['Circle', 'Square', 'Triangle'];
      const seq = Array.from({ length: 4 }, () => r.pick(['Shape', ...kinds]));
      const vName = r.pick(['draw', 'show', 'render']);
      const nvName = r.pick(['label', 'kind', 'name']);
      const derived = kinds.map((k) => `class ${k} : public Shape {
public:
    void ${vName}() override { cout << "${k} "; }
    void ${nvName}() { cout << "${k.toLowerCase()} "; }
};`).join('\n');
      const code = `#include <iostream>
using namespace std;

class Shape {
public:
    virtual void ${vName}() { cout << "Shape "; }
    void ${nvName}() { cout << "shape "; }
    virtual ~Shape() {}
};
${derived}

int main() {
    Shape* items[${seq.length}] = { ${seq.map((k) => `new ${k}()`).join(', ')} };
    for (int i = 0; i < ${seq.length}; i++) {
        items[i]->${vName}();
        items[i]->${nvName}();
        cout << endl;
    }
    for (int i = 0; i < ${seq.length}; i++) delete items[i];
    return 0;
}
`;
      return { code, explanation: `${vName}() is virtual, so the call is decided at run time by the type of the object the pointer points to. ${nvName}() is not virtual, so the call is decided at compile time by the pointer's type (Shape*), which always prints "shape". Each loop iteration prints both, then a new line.` };
    },
  },
  {
    family: 'STA', topics: ['access-static'], difficulty: 'easy', marks: 3,
    title: 'Static data member counting live objects',
    sources: ['Lab 02 – static data members', 'Access specifiers and static members lecture'],
    build(r) {
      const cls = r.pick(['Ticket', 'Token', 'Visitor', 'Parcel']);
      const outer = r.int(1, 3), innerN = r.int(1, 3), late = r.int(0, 2);
      const decl = (n, pre) => Array.from({ length: n }, (_, i) => `${cls} ${pre}${i + 1};`).join(' ');
      const code = `#include <iostream>
using namespace std;

class ${cls} {
public:
    static int live;
    static int made;
    ${cls}() { live++; made++; }
    ~${cls}() { live--; }
};
int ${cls}::live = 0;
int ${cls}::made = 0;

int main() {
    cout << ${cls}::live << " " << ${cls}::made << endl;
    ${decl(outer, 'a')}
    cout << ${cls}::live << " " << ${cls}::made << endl;
    {
        ${decl(innerN, 'b')}
        cout << ${cls}::live << " " << ${cls}::made << endl;
    }
    cout << ${cls}::live << " " << ${cls}::made << endl;
${late ? `    ${decl(late, 'c')}\n    cout << ${cls}::live << " " << ${cls}::made << endl;\n` : ''}    return 0;
}
`;
      return { code, explanation: 'A static data member is shared by every object of the class and exists before any object is created. The constructor increments both counters; the destructor decrements only live. Objects declared inside the inner block are destroyed at its closing brace, so live drops while made keeps its total.' };
    },
  },
  {
    family: 'CPY', topics: ['copying'], difficulty: 'intermediate', marks: 4,
    title: 'Copy constructor or copy assignment?',
    sources: ['Lab 12 – copying objects (copy constructor, assignment operator)', 'Copying objects lecture'],
    build(r) {
      const steps = r.shuffle([
        ['Item b = a;', 'Item b = a; is initialisation of a new object, so the copy constructor runs.'],
        ['Item c(a);', 'Item c(a); also creates a new object from an existing one: copy constructor.'],
        ['Item d; d = a;', 'Item d; uses the default constructor, then d = a; assigns to an object that already exists: copy assignment.'],
        ['byValue(a);', 'Passing by value creates a parameter object from the argument: copy constructor.'],
        ['byRef(a);', 'Passing by reference creates no new object, so nothing is printed except the function body.'],
      ]).slice(0, 4);
      const code = `#include <iostream>
using namespace std;

class Item {
public:
    Item() { cout << "default" << endl; }
    Item(const Item&) { cout << "copy-ctor" << endl; }
    Item& operator=(const Item&) { cout << "assign" << endl; return *this; }
};

void byValue(Item x) { cout << "in byValue" << endl; }
void byRef(const Item& x) { cout << "in byRef" << endl; }

int main() {
    Item a;
${steps.map(([s]) => `    ${s}`).join('\n')}
    return 0;
}
`;
      return { code, explanation: `Item a; runs the default constructor. ${steps.map(([, e]) => e).join(' ')}` };
    },
  },
  {
    family: 'EXC', topics: ['exceptions'], difficulty: 'intermediate', marks: 4,
    title: 'Which handler catches the exception?',
    sources: ['Lab 12 – exception handling (try, throw, catch)', 'Exception handling lecture'],
    build(r) {
      const vals = r.shuffle([-r.int(1, 9), 0, r.int(1, 9), r.int(100, 200)]);
      const code = `#include <iostream>
#include <stdexcept>
#include <string>
using namespace std;

int check(int v) {
    if (v < 0) throw invalid_argument("negative");
    if (v == 0) throw 0;
    if (v > 99) throw string("too big");
    return v * 2;
}

int main() {
    int values[4] = { ${vals.join(', ')} };
    for (int i = 0; i < 4; i++) {
        try {
            cout << "try " << values[i] << ": ";
            cout << check(values[i]) << endl;
        } catch (const invalid_argument& e) {
            cout << "invalid_argument " << e.what() << endl;
        } catch (int code) {
            cout << "int " << code << endl;
        } catch (...) {
            cout << "other" << endl;
        }
    }
    cout << "done" << endl;
    return 0;
}
`;
      return { code, explanation: 'When check() throws, the rest of the try block is skipped (so the doubled value is not printed) and the first catch whose type matches handles it: invalid_argument for negatives, int for zero, and catch (...) for the string. A value that throws nothing prints its double. After each handler the loop continues normally.' };
    },
  },
  {
    family: 'OPO', topics: ['operator-overloading'], difficulty: 'intermediate', marks: 4,
    title: 'Prefix, postfix and compound operators',
    sources: ['Lab 08 – operator overloading (unary and binary operators)', 'Operator overloading lecture'],
    build(r) {
      const start = r.int(1, 9), add = r.int(2, 6);
      const lines = r.shuffle([
        'Counter x = c++; cout << x.value() << " " << c.value() << endl;',
        'Counter y = ++c; cout << y.value() << " " << c.value() << endl;',
        `c += ${add}; cout << c.value() << endl;`,
        'cout << (c == Counter(c.value())) << endl;',
      ]);
      const code = `#include <iostream>
using namespace std;

class Counter {
    int n;
public:
    Counter(int v = 0) : n(v) {}
    int value() const { return n; }
    Counter& operator++() { ++n; return *this; }
    Counter operator++(int) { Counter old = *this; n++; return old; }
    Counter& operator+=(int k) { n += k; return *this; }
    bool operator==(const Counter& o) const { return n == o.n; }
};

int main() {
    Counter c(${start});
${lines.map((l) => `    ${l}`).join('\n')}
    return 0;
}
`;
      return { code, explanation: 'Postfix operator++(int) saves a copy, increments, and returns the OLD value; prefix operator++() increments first and returns the updated object. operator+= changes the object in place. operator== compares the stored values and prints 1 (true) or 0 (false).' };
    },
  },
  {
    family: 'STL', topics: ['stl'], difficulty: 'easy', marks: 3,
    title: 'Vector and map operations',
    sources: ['Lab 11 – STL containers, iterators and algorithms'],
    build(r) {
      const nums = Array.from({ length: 6 }, () => r.int(1, 30));
      const words = Array.from({ length: 6 }, () => r.pick(['red', 'blue', 'green']));
      const code = `#include <iostream>
#include <vector>
#include <map>
#include <string>
#include <algorithm>
using namespace std;

int main() {
    vector<int> v = { ${nums.join(', ')} };
    sort(v.begin(), v.end());
    cout << v.front() << " " << v.back() << " " << v.size() << endl;
    v.pop_back();
    v.push_back(0);
    cout << count(v.begin(), v.end(), v[1]) << endl;
    map<string, int> tally;
    string words[6] = { ${words.map((w) => `"${w}"`).join(', ')} };
    for (int i = 0; i < 6; i++) tally[words[i]]++;
    for (map<string, int>::iterator it = tally.begin(); it != tally.end(); ++it)
        cout << it->first << "=" << it->second << " ";
    cout << endl;
    return 0;
}
`;
      return { code, explanation: 'sort orders the vector ascending, so front() is the smallest and back() the largest. pop_back removes the last element and push_back(0) appends 0. count returns how many elements equal v[1]. A map keeps its keys in sorted (alphabetical) order and operator[] creates a missing key with value 0 before ++.' };
    },
  },
  {
    family: 'TPL', topics: ['memory-templates'], difficulty: 'easy', marks: 3,
    title: 'Function and class templates',
    sources: ['Lab 09 – templates', 'Dynamic memory and templates lecture'],
    build(r) {
      const a = r.int(2, 40), b = r.int(2, 40), x = (r.int(10, 99) / 10).toFixed(1), y = (r.int(10, 99) / 10).toFixed(1);
      const w1 = r.pick(['apple', 'mango', 'kiwi']), w2 = r.pick(['banana', 'cherry', 'plum']);
      const code = `#include <iostream>
#include <string>
using namespace std;

template <typename T>
T larger(T p, T q) { return p > q ? p : q; }

template <typename T>
class Pair {
    T first, second;
public:
    Pair(T f, T s) : first(f), second(s) {}
    T sum() const { return first + second; }
    void swapBoth() { T t = first; first = second; second = t; }
    void show() const { cout << first << "," << second << endl; }
};

int main() {
    cout << larger(${a}, ${b}) << endl;
    cout << larger(${x}, ${y}) << endl;
    cout << larger<string>("${w1}", "${w2}") << endl;
    Pair<int> p(${a}, ${b});
    p.swapBoth();
    p.show();
    cout << p.sum() << endl;
    Pair<string> s("${w1}", "${w2}");
    cout << s.sum() << endl;
    return 0;
}
`;
      return { code, explanation: 'The compiler creates a separate version of a template for each type used. larger compares with >, which for strings is alphabetical order. Pair<int>::sum adds numbers, while Pair<string>::sum joins (concatenates) the two strings. swapBoth exchanges the two members.' };
    },
  },
];

// ---------------- programming template (lab exam) ----------------
const ENTITIES = [
  { cls: 'Ticket', what: 'bus tickets', field: 'fare', prefix: 'T' },
  { cls: 'Parcel', what: 'courier parcels', field: 'weight', prefix: 'P' },
  { cls: 'Token', what: 'bank queue tokens', field: 'amount', prefix: 'Q' },
  { cls: 'Badge', what: 'conference badges', field: 'fee', prefix: 'B' },
];

const PROGRAMMING_TEMPLATES = [
  {
    family: 'L02', topics: ['lab02'], difficulty: 'easy', marks: 10,
    title: (e) => `Auto-numbered ${e.what}`,
    sources: ['Lab 02 – access specifiers and static data members'],
    build(r) {
      const e = r.pick(ENTITIES);
      const start = r.int(1, 9) * 100;
      const limit = r.int(3, 6) * 10;
      const ref = `#include <iostream>
#include <string>
using namespace std;

class ${e.cls} {
private:
    int id;
    int ${e.field};
    static int nextId;
    static int count;
public:
    ${e.cls}(int v) {
        id = nextId++;
        ${e.field} = v;
        count++;
    }
    int getId() const { return id; }
    int get${e.field[0].toUpperCase() + e.field.slice(1)}() const { return ${e.field}; }
    static int getCount() { return count; }
};
int ${e.cls}::nextId = ${start};
int ${e.cls}::count = 0;

int main() {
    int n;
    cin >> n;
    int total = 0, big = 0;
    for (int i = 0; i < n; i++) {
        int v;
        cin >> v;
        ${e.cls} x(v);
        total += x.get${e.field[0].toUpperCase() + e.field.slice(1)}();
        if (v > ${limit}) big++;
        cout << "${e.prefix}" << x.getId() << " " << v << endl;
    }
    cout << "Created: " << ${e.cls}::getCount() << endl;
    cout << "Total: " << total << endl;
    cout << "Above ${limit}: " << big << endl;
    return 0;
}
`;
      const starter = `#include <iostream>
#include <string>
using namespace std;

// Write the ${e.cls} class here.

int main() {
    // Read the input and print the required output.
    return 0;
}
`;
      const inputs = [
        Array.from({ length: 3 }, () => r.int(1, limit * 2)),
        Array.from({ length: 5 }, () => r.int(1, limit * 2)),
        [r.int(limit + 1, limit * 2)],
      ].map((xs) => `${xs.length}\n${xs.join(' ')}\n`);
      const F = e.field[0].toUpperCase() + e.field.slice(1);
      return {
        cls: e,
        q: {
          title: `Auto-numbered ${e.what}`,
          scenario: `A small office issues ${e.what}. Every new ${e.cls.toLowerCase()} must get the next number automatically, starting from ${start}, so two ${e.what} can never share a number. The office also wants to know how many were created in total.`,
          requirements: [
            `Write a class ${e.cls} with private data members id and ${e.field}, a private static int nextId (starting at ${start}) and a private static int count.`,
            `The constructor ${e.cls}(int ${e.field}) gives the object id = nextId, then increases nextId and count.`,
            `Provide getters getId() and get${F}(), and a static member function getCount().`,
            `In main, read n and then n values. For each value create a ${e.cls} and print "${e.prefix}<id> <${e.field}>".`,
            `Finally print "Created: <count>" using getCount(), "Total: <sum of ${e.field}s>" and "Above ${limit}: <how many ${e.field}s are greater than ${limit}>".`,
          ],
          constraints: ['id and the static members must be private.', 'Numbers must come from the static member, not from the loop counter.'],
          inputFormat: 'n, then n integers.',
          outputFormat: `One line per ${e.cls.toLowerCase()}, then the Created, Total and Above ${limit} lines.`,
          starterCode: starter,
          referenceSolution: ref,
          rubric: [
            { id: 'static-members', criterion: 'Static data members declared in the class', marks: 1, concept: 'lab02', check: { type: 'regex', pattern: String.raw`static\s+int\s+\w+\s*;[\s\S]*static\s+int\s+\w+\s*;` }, feedbackFail: 'Declare the shared counters as static int members inside the class.' },
            { id: 'static-def', criterion: `Static members defined outside the class (${e.cls}::nextId = ${start})`, marks: 1, concept: 'lab02', check: { type: 'regex', pattern: String.raw`int\s+${e.cls}\s*::\s*\w+\s*=\s*\d+\s*;` }, feedbackFail: `Define each static member once outside the class, e.g. int ${e.cls}::nextId = ${start};` },
            { id: 'private', criterion: 'Data members are private', marks: 1, concept: 'lab02', check: { type: 'regex', pattern: String.raw`private\s*:` }, feedbackFail: 'Put id, the value and the static counters under private:.' },
            { id: 'static-fn', criterion: 'Static member function getCount()', marks: 1, concept: 'lab02', check: { type: 'regex', pattern: String.raw`static\s+int\s+getCount\s*\(` }, feedbackFail: 'Make getCount() a static member function so it can be called as ' + e.cls + '::getCount().' },
          ],
          inputs,
        },
      };
    },
  },
];

export const TEMPLATE_FAMILIES = {
  output: OUTPUT_TEMPLATES.map((t) => ({ family: t.family, topics: t.topics, difficulty: t.difficulty })),
  programming: PROGRAMMING_TEMPLATES.map((t) => ({ family: t.family, topics: t.topics, difficulty: t.difficulty })),
};

/** Pick the template for a request. Returns null if no template covers the topic/kind. */
function templateFor(kind, topic) {
  const list = kind === 'output' ? OUTPUT_TEMPLATES : kind === 'programming' ? PROGRAMMING_TEMPLATES : [];
  return list.find((t) => !topic || t.topics.includes(topic)) || null;
}

/**
 * Build a question from a template and fill in its outputs by REALLY running the code.
 * Returns { question } or throws an error with status 422 when no template fits.
 */
export async function buildFromTemplate({ kind, topic, seed, runner }) {
  const t = templateFor(kind, topic);
  if (!t) throw Object.assign(new Error(`No template covers ${kind}${topic ? ` for ${topic}` : ''}. Templates exist for output questions on ${OUTPUT_TEMPLATES.map((x) => x.topics[0]).join(', ')} and programming tasks on ${PROGRAMMING_TEMPLATES.map((x) => x.topics[0]).join(', ')}.`), { status: 422 });
  const s = Number.isInteger(seed) ? seed : Math.floor(Math.random() * 0xFFFFFF);
  const r = rng(s);
  const id = `TPL-${kind === 'output' ? 'OUT' : 'PRG'}-${t.family}-${s.toString(16).toUpperCase().padStart(6, '0')}`;
  const base = { id, version: 1, createdAt: C, origin: 'template', difficulty: t.difficulty, topics: t.topics, marks: t.marks, sources: t.sources, template: { family: t.family, seed: s } };

  if (kind === 'output') {
    const { code, explanation } = t.build(r);
    const res = await runner.runMany({ code, inputs: [''] });
    if (!res.compile.ok) throw Object.assign(new Error(`Template ${t.family} produced a program that does not compile: ${res.compile.stderr.slice(0, 200)}`), { status: 500 });
    const run = res.runs[0];
    if (run.status !== 'ok') throw Object.assign(new Error(`Template ${t.family} program ended with ${run.status}`), { status: 500 });
    return { question: { ...base, kind: 'output', category: t.topics.length > 1 ? 'mixed' : 'output', title: t.title, prompt: PROMPT, code, expectedOutput: run.stdout.replace(/\s+$/, ''), explanation } };
  }

  const { q } = t.build(r);
  const res = await runner.runMany({ code: q.referenceSolution, inputs: q.inputs });
  if (!res.compile.ok || res.runs.some((x) => x.status !== 'ok')) throw Object.assign(new Error(`Template ${t.family} reference solution failed to run`), { status: 500 });
  const outs = res.runs.map((x) => x.stdout.replace(/\s+$/, ''));
  const tests = [
    { name: 'sample', label: 'Sample input', input: q.inputs[0], expected: outs[0], marks: 2, hidden: false },
    { name: 'five', label: 'Five values', input: q.inputs[1], expected: outs[1], marks: 2, hidden: true },
    { name: 'single', label: 'A single value above the limit', input: q.inputs[2], expected: outs[2], marks: 2, hidden: true },
  ];
  const { inputs, ...rest } = q;
  return { question: { ...base, ...rest, kind: 'programming', category: 'code-writing', sampleIO: [{ input: q.inputs[0], output: outs[0] }], tests } };
}
