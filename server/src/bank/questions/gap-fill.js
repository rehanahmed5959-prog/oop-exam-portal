// Questions that fill category/difficulty combinations not covered elsewhere.
// Expected outputs were produced by compiling and running each reference solution.
const R = String.raw;
const test = (name, input, expected, marks, hidden = true, label) => ({ name, label: label || name, input, expected, marks, hidden });
const C = '2026-12-19';

export default [
  {
    id: "PRG-ENC-03", version: 1, kind: 'programming', category: "code-writing", difficulty: "intermediate",
    topics: ["encapsulation", "function-overloading"], marks: 10, createdAt: C, origin: 'curated',
    title: "Gym Membership Credits",
    sources: ["Lab 02 – access specifiers, getters/setters and data hiding", "Lab 06 – polymorphism: function overloading, overriding, method hiding (overloaded member functions)"],
    scenario: "A gym sells class credits. Members book classes with their credits, and the balance must never be changed directly from outside the class or become negative. Bookings come in three forms: a single class, several sessions of the same class, or several sessions at peak time (double price).",
    requirements: [
      "Write class Member with private data members name (string) and credits (int). A negative starting balance is stored as 0.",
      "Provide getName() and getCredits() as const member functions, and topUp(int amount), which ignores amounts of 0 or less.",
      "Provide three overloaded member functions named book: book(string cls) costs 1 credit; book(string cls, int sessions) costs sessions credits; book(string cls, int sessions, bool peak) costs sessions × 2 credits when peak is true.",
      "A booking succeeds only if its cost is at least 1 and at most the current balance; then it prints \"<name> booked <cls> (-<cost>)\". Otherwise the balance is unchanged and it prints \"<name> cannot book <cls>\". Each book function returns whether it succeeded.",
      "In main(), read the name, the starting credits and k commands: B <cls> (single), M <cls> <n> (multiple sessions), P <cls> <n> (peak sessions), T <amount> (top-up, then print \"Credits: <c>\"). Finally print \"Remaining: <c>\".",
    ],
    constraints: ["credits must be private: main() may only use the public member functions.", "Use one function name, book, for all three kinds of booking (overloading), not three different names."],
    inputFormat: "name credits k, then k commands.",
    outputFormat: "One line per command, then Remaining: <c>.",
    sampleIO: [{ input: "Asma 5 5\nB yoga\nM spin 2\nP boxing 2\nT 4\nP boxing 2\n", output: "Asma booked yoga (-1)\nAsma booked spin (-2)\nAsma cannot book boxing\nCredits: 6\nAsma booked boxing (-4)\nRemaining: 2" }],
    tests: [
      test("sample", "Asma 5 5\nB yoga\nM spin 2\nP boxing 2\nT 4\nP boxing 2\n", "Asma booked yoga (-1)\nAsma booked spin (-2)\nAsma cannot book boxing\nCredits: 6\nAsma booked boxing (-4)\nRemaining: 2", 2, false, "Sample input"),
      test("invalid-sessions", "Bilal 3 3\nM pilates 0\nM pilates 4\nB yoga\n", "Bilal cannot book pilates\nBilal cannot book pilates\nBilal booked yoga (-1)\nRemaining: 2", 2, true, "Zero sessions and not enough credits"),
      test("negative-values", "Chen -7 4\nB yoga\nT -5\nT 3\nP hiit 1\n", "Chen cannot book yoga\nCredits: 0\nCredits: 3\nChen booked hiit (-2)\nRemaining: 1", 2, true, "Negative start balance and top-up"),
    ],
    rubric: [
      { id: 'private', criterion: 'credits is a private data member', marks: 1.5, concept: 'encapsulation', check: { type: 'regex', pattern: R`private\s*:[^}]*?\bint\s+credits\b|class\s+Member\s*\{[^}]*?\bint\s+credits\b` }, feedbackFail: 'Declare credits in the private section of Member so only member functions can change it.' },
      { id: 'overloads', criterion: 'Three overloaded book functions', marks: 1.5, concept: 'function-overloading', check: { type: 'count', pattern: R`\bbool\s+(Member\s*::\s*)?book\s*\(`, min: 3 }, feedbackFail: 'Write three functions all named book with different parameter lists: (string), (string, int), (string, int, bool).' },
      { id: 'const-getter', criterion: 'getCredits() is a const member function', marks: 1, concept: 'encapsulation', check: { type: 'regex', pattern: R`getCredits\s*\(\s*\)\s*const` }, feedbackFail: 'A getter does not change the object, so declare it int getCredits() const.' },
    ],
    starterCode: R`#include <iostream>
#include <string>
using namespace std;

// Write class Member here.

int main() {
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <string>
using namespace std;

class Member {
private:
    string name;
    int credits;
    bool spend(const string& cls, int cost) {
        if (cost <= 0 || cost > credits) {
            cout << name << " cannot book " << cls << endl;
            return false;
        }
        credits -= cost;
        cout << name << " booked " << cls << " (-" << cost << ")" << endl;
        return true;
    }
public:
    Member(string n, int c) : name(n), credits(c < 0 ? 0 : c) {}
    string getName() const { return name; }
    int getCredits() const { return credits; }
    void topUp(int amount) { if (amount > 0) credits += amount; }
    bool book(string cls) { return spend(cls, 1); }
    bool book(string cls, int sessions) { return spend(cls, sessions); }
    bool book(string cls, int sessions, bool peak) { return spend(cls, peak ? sessions * 2 : sessions); }
};

int main() {
    string name;
    int credits, k;
    cin >> name >> credits >> k;
    Member m(name, credits);
    for (int i = 0; i < k; i++) {
        char c;
        cin >> c;
        if (c == 'T') {
            int amount;
            cin >> amount;
            m.topUp(amount);
            cout << "Credits: " << m.getCredits() << endl;
            continue;
        }
        string cls;
        cin >> cls;
        if (c == 'B') m.book(cls);
        else {
            int n;
            cin >> n;
            if (c == 'M') m.book(cls, n);
            else m.book(cls, n, true);
        }
    }
    cout << "Remaining: " << m.getCredits() << endl;
    return 0;
}
`,
  },
  {
    id: "PRG-TPL-04", version: 1, kind: 'programming', category: "code-writing", difficulty: "advanced",
    topics: ["templates", "exception-handling", "dynamic-memory"], marks: 12, createdAt: C, origin: 'curated',
    title: "Print Spooler – A Generic Bounded Queue",
    sources: ["Lab 09 – dynamic memory and templates (class templates, dynamic arrays)", "Lab 12 – copy semantics (Rule of Three) and exception handling (throwing and catching standard exceptions)"],
    scenario: "A print spooler holds a limited number of waiting jobs. Some deployments queue job numbers (int), others queue document names (string), so the queue must be a class template. When the queue is full or empty, the queue reports the problem with an exception instead of printing anything itself.",
    requirements: [
      "Write a class template BoundedQueue<T> that stores at most capacity items in a dynamic array created with new T[capacity] in the constructor and freed in the destructor.",
      "push(const T&) adds at the back and throws overflow_error(\"queue full\") when the queue is full.",
      "pop() removes and returns the front item; front() returns it without removing. Both throw underflow_error(\"queue empty\") when the queue is empty. size() returns the number of items.",
      "Reuse freed slots: after pops, new pushes must succeed up to capacity items again (for example with a circular index).",
      "main() reads a type letter (i = int, s = string), the capacity and k commands: + <value> (push), - (pop: print \"pop <value>\"), ? (front: print \"front <value>\"). Catch exceptions in main() and print \"error: <message>\". Finally print \"size <n>\".",
    ],
    constraints: ["The queue class itself must not print anything.", "Do not use STL containers (vector, queue, deque, ...).", "Catch exceptions by reference."],
    inputFormat: "type capacity k, then k commands.",
    outputFormat: "One line for each pop, front or error, then size <n>.",
    sampleIO: [{ input: "i 3 7\n+ 5\n+ 8\n?\n-\n+ 1\n+ 9\n+ 4\n", output: "front 5\npop 5\nerror: queue full\nsize 3" }],
    tests: [
      test("sample", "i 3 7\n+ 5\n+ 8\n?\n-\n+ 1\n+ 9\n+ 4\n", "front 5\npop 5\nerror: queue full\nsize 3", 2, false, "Sample input"),
      test("strings-wrap", "s 3 9\n+ a\n+ b\n+ c\n-\n-\n+ d\n+ e\n-\n?\n", "pop a\npop b\npop c\nfront d\nsize 2", 2, true, "String queue reusing freed slots"),
      test("empty-errors", "s 2 8\n+ ali\n+ sara\n-\n+ omar\n-\n-\n-\n?\n", "pop ali\npop sara\npop omar\nerror: queue empty\nerror: queue empty\nsize 0", 2, true, "Pop and front on an empty queue"),
      test("capacity-one", "i 1 6\n-\n?\n+ 7\n+ 8\n-\n+ 9\n", "error: queue empty\nerror: queue empty\nerror: queue full\npop 7\nsize 1", 2, true, "Capacity 1"),
    ],
    rubric: [
      { id: 'class-template', criterion: 'BoundedQueue is a class template', marks: 1, concept: 'templates', check: { type: 'regex', pattern: R`template\s*<\s*(typename|class)\s+\w+\s*>\s*class\s+BoundedQueue` }, feedbackFail: 'Declare template <typename T> class BoundedQueue so the same code works for int and string.' },
      { id: 'throws', criterion: 'Throws overflow_error and underflow_error', marks: 1, concept: 'exception-handling', check: { type: 'all', checks: [{ type: 'regex', pattern: R`throw\s+(std\s*::\s*)?overflow_error` }, { type: 'regex', pattern: R`throw\s+(std\s*::\s*)?underflow_error` }] }, feedbackFail: 'Signal a full queue with throw overflow_error("queue full") and an empty queue with throw underflow_error("queue empty").' },
      { id: 'catch-ref', criterion: 'Exceptions caught by reference', marks: 1, concept: 'exception-handling', check: { type: 'regex', pattern: R`catch\s*\(\s*(const\s+)?[\w:]+\s*&` }, feedbackFail: 'Catch by reference, for example catch (const exception& e), to avoid slicing and copying.' },
      { id: 'memory', criterion: 'Array freed with delete[]; no leaks (AddressSanitizer)', marks: 1, concept: 'dynamic-memory', check: { type: 'memory' }, feedbackFail: 'Free the array in the destructor with delete[] items;' },
    ],
    starterCode: R`#include <iostream>
#include <string>
#include <stdexcept>
using namespace std;

// Write the class template BoundedQueue<T> here.

int main() {
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <string>
#include <stdexcept>
using namespace std;

template <typename T>
class BoundedQueue {
    T* items;
    int capacity, head, count;
public:
    BoundedQueue(int cap) : items(new T[cap]), capacity(cap), head(0), count(0) {}
    ~BoundedQueue() { delete[] items; }
    BoundedQueue(const BoundedQueue&) = delete;
    BoundedQueue& operator=(const BoundedQueue&) = delete;
    void push(const T& x) {
        if (count == capacity) throw overflow_error("queue full");
        items[(head + count) % capacity] = x;
        count++;
    }
    T pop() {
        if (count == 0) throw underflow_error("queue empty");
        T x = items[head];
        head = (head + 1) % capacity;
        count--;
        return x;
    }
    const T& front() const {
        if (count == 0) throw underflow_error("queue empty");
        return items[head];
    }
    int size() const { return count; }
};

template <typename T>
void process(int cap, int k) {
    BoundedQueue<T> q(cap);
    for (int i = 0; i < k; i++) {
        char op;
        cin >> op;
        try {
            if (op == '+') { T x; cin >> x; q.push(x); }
            else if (op == '-') { T x = q.pop(); cout << "pop " << x << endl; }
            else if (op == '?') { T x = q.front(); cout << "front " << x << endl; }
        } catch (const exception& e) {
            cout << "error: " << e.what() << endl;
        }
    }
    cout << "size " << q.size() << endl;
}

int main() {
    char type;
    int cap, k;
    cin >> type >> cap >> k;
    if (type == 'i') process<int>(cap, k);
    else process<string>(cap, k);
    return 0;
}
`,
  },
  {
    id: "PRG-ABS-04", version: 1, kind: 'programming', category: "code-writing", difficulty: "exam",
    topics: ["abstract-classes", "overriding", "dynamic-memory"], marks: 20, createdAt: C, origin: 'curated',
    title: "Adventure Gear Rentals",
    sources: ["Lab 08 – abstract classes and operator overloading (pure virtual functions, abstract base classes)", "Lab 06 – polymorphism: function overloading, overriding, method hiding (overriding through base-class pointers)", "Lab 09 – dynamic memory and templates (arrays of pointers created with new)"],
    scenario: "An outdoor shop rents cameras, drones and tents. Every rental has an id and a number of days, but each kind of item is priced differently. The shop wants one list of rentals, processed through base-class pointers, that prints an invoice line for each item, the total and the most expensive rental.",
    requirements: [
      "Write an abstract class Rental with protected id (string) and days (int), a constructor, a virtual destructor, pure virtual functions int cost() const and string type() const, and a non-virtual print() that prints \"<type> <id> x<days>d: Rs <cost>\" using the virtual functions.",
      "Camera (extra member: lenses) costs days × 1500 + lenses × 200 × days.",
      "Drone costs days × 2500 + 1000 (fixed insurance).",
      "Tent costs days × 400, or days × 360 when rented for 7 days or more.",
      "Each derived class overrides cost() and type() using the override keyword.",
      "main() reads n and n lines (C <id> <days> <lenses> | D <id> <days> | T <id> <days>), stores the objects in Rental** list = new Rental*[n], prints every item, then \"Total: Rs <sum>\" and \"Most expensive: <id>\" (the first one if tied, \"none\" if n is 0). Free every object and the array.",
    ],
    constraints: ["Rental must be abstract (it cannot be instantiated).", "The price rules must be in the derived classes, not in a switch or if-chain in main().", "No memory leaks."],
    inputFormat: "n, then n rental lines.",
    outputFormat: "One invoice line per rental, then Total and Most expensive.",
    sampleIO: [{ input: "3\nC cam1 2 1\nD dr7 3\nT tn2 7\n", output: "Camera cam1 x2d: Rs 3400\nDrone dr7 x3d: Rs 8500\nTent tn2 x7d: Rs 2520\nTotal: Rs 14420\nMost expensive: dr7" }],
    tests: [
      test("sample", "3\nC cam1 2 1\nD dr7 3\nT tn2 7\n", "Camera cam1 x2d: Rs 3400\nDrone dr7 x3d: Rs 8500\nTent tn2 x7d: Rs 2520\nTotal: Rs 14420\nMost expensive: dr7", 3, false, "Sample input"),
      test("discount-boundary", "4\nT tA 6\nT tB 7\nC c9 1 0\nD d1 1\n", "Tent tA x6d: Rs 2400\nTent tB x7d: Rs 2520\nCamera c9 x1d: Rs 1500\nDrone d1 x1d: Rs 3500\nTotal: Rs 9920\nMost expensive: d1", 3, true, "Tent discount boundary and camera without lenses"),
      test("tie-first", "2\nD x 1\nC y 1 5\n", "Drone x x1d: Rs 3500\nCamera y x1d: Rs 2500\nTotal: Rs 6000\nMost expensive: x", 3, true, "Price order and first maximum"),
      test("empty", "0\n", "Total: Rs 0\nMost expensive: none", 2, true, "No rentals"),
    ],
    rubric: [
      { id: 'pure-virtual', criterion: 'Rental declares pure virtual cost() and type()', marks: 2, concept: 'abstract-classes', check: { type: 'count', pattern: R`virtual\s+[\w:]+\s+(cost|type)\s*\(\s*\)\s*const\s*=\s*0`, min: 2 }, feedbackFail: 'Make Rental abstract: virtual int cost() const = 0; virtual string type() const = 0;' },
      { id: 'three-derived', criterion: 'Camera, Drone and Tent inherit publicly from Rental', marks: 1.5, concept: 'abstract-classes', check: { type: 'count', pattern: R`:\s*public\s+Rental\b`, min: 3 }, feedbackFail: 'Each item class derives from the abstract base: class Drone : public Rental.' },
      { id: 'override', criterion: 'Derived classes use override', marks: 1.5, concept: 'overriding', check: { type: 'count', pattern: R`\)\s*const\s*override`, min: 6 }, feedbackFail: 'Mark every redefinition of cost() and type() with override so the compiler checks the signature.' },
      { id: 'virtual-dtor', criterion: 'Virtual destructor in Rental', marks: 1.5, concept: 'overriding', check: { type: 'regex', pattern: R`virtual\s+~\s*Rental` }, feedbackFail: 'Objects are deleted through Rental*, so the base destructor must be virtual.' },
      { id: 'pointer-array', criterion: 'Rentals stored in a dynamic array of Rental pointers', marks: 0.5, concept: 'dynamic-memory', check: { type: 'regex', pattern: R`new\s+Rental\s*\*\s*\[` }, feedbackFail: 'Create the list with Rental** list = new Rental*[n];' },
      { id: 'memory', criterion: 'Every object and the array freed (AddressSanitizer)', marks: 2, concept: 'dynamic-memory', check: { type: 'memory' }, feedbackFail: 'delete each list[i], then delete[] list.' },
    ],
    starterCode: R`#include <iostream>
#include <string>
using namespace std;

int main() {
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <string>
using namespace std;

class Rental {
protected:
    string id;
    int days;
public:
    Rental(string i, int d) : id(i), days(d) {}
    virtual ~Rental() {}
    virtual int cost() const = 0;
    virtual string type() const = 0;
    string getId() const { return id; }
    void print() const {
        cout << type() << " " << id << " x" << days << "d: Rs " << cost() << endl;
    }
};

class Camera : public Rental {
    int lenses;
public:
    Camera(string i, int d, int l) : Rental(i, d), lenses(l) {}
    int cost() const override { return days * 1500 + lenses * 200 * days; }
    string type() const override { return "Camera"; }
};

class Drone : public Rental {
public:
    Drone(string i, int d) : Rental(i, d) {}
    int cost() const override { return days * 2500 + 1000; }
    string type() const override { return "Drone"; }
};

class Tent : public Rental {
public:
    Tent(string i, int d) : Rental(i, d) {}
    int cost() const override { return days >= 7 ? days * 360 : days * 400; }
    string type() const override { return "Tent"; }
};

int main() {
    int n;
    cin >> n;
    Rental** list = new Rental*[n];
    for (int i = 0; i < n; i++) {
        char t;
        string id;
        int days;
        cin >> t >> id >> days;
        if (t == 'C') { int lenses; cin >> lenses; list[i] = new Camera(id, days, lenses); }
        else if (t == 'D') list[i] = new Drone(id, days);
        else list[i] = new Tent(id, days);
    }
    int total = 0, best = -1;
    for (int i = 0; i < n; i++) {
        list[i]->print();
        total += list[i]->cost();
        if (best == -1 || list[i]->cost() > list[best]->cost()) best = i;
    }
    cout << "Total: Rs " << total << endl;
    cout << "Most expensive: " << (best == -1 ? "none" : list[best]->getId()) << endl;
    for (int i = 0; i < n; i++) delete list[i];
    delete[] list;
    return 0;
}
`,
  },
  {
    id: "PRG-MIX-03", version: 1, kind: 'programming', category: "debugging", difficulty: "exam",
    topics: ["overriding", "dynamic-memory", "exception-handling"], marks: 20, createdAt: C, origin: 'curated',
    title: "City Hospital Ward – Find the Four Bugs",
    sources: ["Lab 06 – polymorphism: function overloading, overriding, method hiding (virtual functions and base-class pointers)", "Lab 12 – copy semantics (Rule of Three) and exception handling (shallow vs deep copy, order of catch blocks)", "Polymorphism lecture – virtual destructors"],
    scenario: "A hospital program prints patient bills and manages the bed list of a ward. It compiles, but the bills of ICU patients are wrong, a full ward is reported with the wrong message, changing the night-shift copy of the ward also changes the day ward, and the program crashes when it ends. There are exactly four bugs.",
    requirements: [
      "Fix the program so the output matches the expected output for every input.",
      "ICU bills must use ICUPatient::bill() even though patients are handled through Patient* pointers.",
      "Deleting an ICUPatient through a Patient* must also run ~ICUPatient().",
      "Copying a Ward (Ward night = ward;) must give the copy its own bed array (deep copy). Also give Ward a correct copy assignment operator.",
      "A full ward must be reported as \"Bed error: ward full\"; any other error as \"Error: <message>\".",
    ],
    constraints: ["main() is correct: do not change it.", "Keep the class design (Patient, ICUPatient, Ward) and the output format.", "No memory leaks, double deletes or use-after-free."],
    inputFormat: "n patients (G <name> <days> | I <name> <days> <monitors>), then the ward capacity, k and k commands (A <name> admit | D <name> discharge).",
    outputFormat: "One bill line per patient, the total, one line per ward command, then the Day and Night bed lists.",
    sampleIO: [{ input: "3\nG ali 2\nI sara 1 2\nG omar 4\n2 4\nA ali\nA sara\nA omar\nD zain\n", output: "ali: Rs 6000\nsara: Rs 11400\nomar: Rs 12000\nTotal: Rs 29400\nAdmitted ali\nAdmitted sara\nBed error: ward full\nError: zain not found\nDay: ali sara\nNight: ali* sara*" }],
    tests: [
      test("sample", "3\nG ali 2\nI sara 1 2\nG omar 4\n2 4\nA ali\nA sara\nA omar\nD zain\n", "ali: Rs 6000\nsara: Rs 11400\nomar: Rs 12000\nTotal: Rs 29400\nAdmitted ali\nAdmitted sara\nBed error: ward full\nError: zain not found\nDay: ali sara\nNight: ali* sara*", 3, false, "Sample input"),
      test("icu-only", "2\nI noor 2 1\nI hamza 1 3\n1 2\nA noor\nD noor\n", "noor: Rs 20400\nhamza: Rs 12600\nTotal: Rs 33000\nAdmitted noor\nDischarged noor\nDay: empty\nNight: empty", 3, true, "ICU patients only"),
      test("full-ward", "1\nG bilal 1\n2 5\nA bilal\nA dua\nD bilal\nA eman\nA faiz\n", "bilal: Rs 3000\nTotal: Rs 3000\nAdmitted bilal\nAdmitted dua\nDischarged bilal\nAdmitted eman\nBed error: ward full\nDay: dua eman\nNight: dua* eman*", 3, true, "Full ward after a discharge"),
      test("copy", "0\n3 3\nD x\nA y\nA z\n", "Total: Rs 0\nError: x not found\nAdmitted y\nAdmitted z\nDay: y z\nNight: y* z*", 3, true, "Copy of the ward"),
    ],
    rubric: [
      { id: 'virtual-bill', criterion: 'bill() is virtual in Patient', marks: 2, concept: 'overriding', check: { type: 'regex', pattern: R`virtual\s+int\s+bill\s*\(` }, feedbackFail: 'Without virtual, p->bill() is chosen by the pointer type (Patient), so ICU patients were billed as general patients.' },
      { id: 'virtual-dtor', criterion: 'Patient has a virtual destructor', marks: 2, concept: 'dynamic-memory', check: { type: 'regex', pattern: R`virtual\s+~\s*Patient` }, feedbackFail: 'delete patients[i] on a Patient* only runs ~ICUPatient() if ~Patient() is virtual; otherwise monitorHours leaks.' },
      { id: 'copy-ctor', criterion: 'Ward has a deep copy constructor', marks: 1.5, concept: 'dynamic-memory', check: { type: 'all', checks: [{ type: 'regex', pattern: R`Ward\s*\(\s*const\s+Ward\s*&` }, { type: 'count', pattern: R`new\s+string\s*\[`, min: 2 }] }, feedbackFail: 'The default copy constructor copies only the beds pointer, so both wards share one array and it is deleted twice. Write Ward(const Ward& other) that allocates its own array.' },
      { id: 'catch-order', criterion: 'out_of_range is caught before exception', marks: 0.5, concept: 'exception-handling', check: { type: 'regex', pattern: R`catch\s*\(\s*const\s+(std\s*::\s*)?out_of_range\s*&[\s\S]*catch\s*\(\s*const\s+(std\s*::\s*)?exception\s*&` }, feedbackFail: 'Handlers are tried in order and catch (const exception&) matches every standard exception, so put the derived out_of_range handler first.' },
      { id: 'memory', criterion: 'No leaks or double deletes (AddressSanitizer)', marks: 2, concept: 'dynamic-memory', check: { type: 'memory' }, feedbackFail: 'Check the virtual destructor and the Ward copy: each array must be freed exactly once.' },
    ],
    starterCode: R`#include <iostream>
#include <string>
#include <stdexcept>
using namespace std;

class Patient {
protected:
    string name;
    int days;
public:
    Patient(string n, int d) : name(n), days(d) {}
    ~Patient() {}
    int bill() const { return days * 3000; }
    string getName() const { return name; }
};

class ICUPatient : public Patient {
    int* monitorHours;
    int monitors;
public:
    ICUPatient(string n, int d, int m) : Patient(n, d), monitorHours(new int[m]), monitors(m) {
        for (int i = 0; i < m; i++) monitorHours[i] = d * 24;
    }
    ~ICUPatient() { delete[] monitorHours; }
    int bill() const {
        int hours = 0;
        for (int i = 0; i < monitors; i++) hours += monitorHours[i];
        return days * 9000 + hours * 50;
    }
};

class Ward {
    string* beds;
    int capacity;
    int used;
public:
    Ward(int cap) : beds(new string[cap]), capacity(cap), used(0) {}
    ~Ward() { delete[] beds; }
    void admit(const string& name) {
        if (used == capacity) throw out_of_range("ward full");
        beds[used++] = name;
    }
    void discharge(const string& name) {
        for (int i = 0; i < used; i++) {
            if (beds[i] == name) {
                for (int j = i; j < used - 1; j++) beds[j] = beds[j + 1];
                used--;
                return;
            }
        }
        throw invalid_argument(name + " not found");
    }
    void tag(const string& mark) {
        for (int i = 0; i < used; i++) beds[i] += mark;
    }
    void show(const string& label) const {
        cout << label << ":";
        if (used == 0) cout << " empty";
        for (int i = 0; i < used; i++) cout << " " << beds[i];
        cout << endl;
    }
};

void process(Ward& ward, char op, const string& name) {
    try {
        if (op == 'A') { ward.admit(name); cout << "Admitted " << name << endl; }
        else { ward.discharge(name); cout << "Discharged " << name << endl; }
    } catch (const exception& e) {
        cout << "Error: " << e.what() << endl;
    } catch (const out_of_range& e) {
        cout << "Bed error: " << e.what() << endl;
    }
}

int main() {
    int n;
    cin >> n;
    Patient** patients = new Patient*[n];
    for (int i = 0; i < n; i++) {
        char t;
        string name;
        int days;
        cin >> t >> name >> days;
        if (t == 'I') { int m; cin >> m; patients[i] = new ICUPatient(name, days, m); }
        else patients[i] = new Patient(name, days);
    }
    int total = 0;
    for (int i = 0; i < n; i++) {
        cout << patients[i]->getName() << ": Rs " << patients[i]->bill() << endl;
        total += patients[i]->bill();
    }
    cout << "Total: Rs " << total << endl;
    for (int i = 0; i < n; i++) delete patients[i];
    delete[] patients;

    int capacity, k;
    cin >> capacity >> k;
    Ward ward(capacity);
    for (int i = 0; i < k; i++) {
        char op;
        string name;
        cin >> op >> name;
        process(ward, op, name);
    }
    Ward night = ward;
    night.tag("*");
    ward.show("Day");
    night.show("Night");
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <string>
#include <stdexcept>
using namespace std;

class Patient {
protected:
    string name;
    int days;
public:
    Patient(string n, int d) : name(n), days(d) {}
    virtual ~Patient() {}
    virtual int bill() const { return days * 3000; }
    string getName() const { return name; }
};

class ICUPatient : public Patient {
    int* monitorHours;
    int monitors;
public:
    ICUPatient(string n, int d, int m) : Patient(n, d), monitorHours(new int[m]), monitors(m) {
        for (int i = 0; i < m; i++) monitorHours[i] = d * 24;
    }
    ~ICUPatient() { delete[] monitorHours; }
    int bill() const override {
        int hours = 0;
        for (int i = 0; i < monitors; i++) hours += monitorHours[i];
        return days * 9000 + hours * 50;
    }
};

class Ward {
    string* beds;
    int capacity;
    int used;
public:
    Ward(int cap) : beds(new string[cap]), capacity(cap), used(0) {}
    Ward(const Ward& other) : beds(new string[other.capacity]), capacity(other.capacity), used(other.used) {
        for (int i = 0; i < used; i++) beds[i] = other.beds[i];
    }
    Ward& operator=(const Ward& other) {
        if (this == &other) return *this;
        delete[] beds;
        capacity = other.capacity;
        used = other.used;
        beds = new string[capacity];
        for (int i = 0; i < used; i++) beds[i] = other.beds[i];
        return *this;
    }
    ~Ward() { delete[] beds; }
    void admit(const string& name) {
        if (used == capacity) throw out_of_range("ward full");
        beds[used++] = name;
    }
    void discharge(const string& name) {
        for (int i = 0; i < used; i++) {
            if (beds[i] == name) {
                for (int j = i; j < used - 1; j++) beds[j] = beds[j + 1];
                used--;
                return;
            }
        }
        throw invalid_argument(name + " not found");
    }
    void tag(const string& mark) {
        for (int i = 0; i < used; i++) beds[i] += mark;
    }
    void show(const string& label) const {
        cout << label << ":";
        if (used == 0) cout << " empty";
        for (int i = 0; i < used; i++) cout << " " << beds[i];
        cout << endl;
    }
};

void process(Ward& ward, char op, const string& name) {
    try {
        if (op == 'A') { ward.admit(name); cout << "Admitted " << name << endl; }
        else { ward.discharge(name); cout << "Discharged " << name << endl; }
    } catch (const out_of_range& e) {
        cout << "Bed error: " << e.what() << endl;
    } catch (const exception& e) {
        cout << "Error: " << e.what() << endl;
    }
}

int main() {
    int n;
    cin >> n;
    Patient** patients = new Patient*[n];
    for (int i = 0; i < n; i++) {
        char t;
        string name;
        int days;
        cin >> t >> name >> days;
        if (t == 'I') { int m; cin >> m; patients[i] = new ICUPatient(name, days, m); }
        else patients[i] = new Patient(name, days);
    }
    int total = 0;
    for (int i = 0; i < n; i++) {
        cout << patients[i]->getName() << ": Rs " << patients[i]->bill() << endl;
        total += patients[i]->bill();
    }
    cout << "Total: Rs " << total << endl;
    for (int i = 0; i < n; i++) delete patients[i];
    delete[] patients;

    int capacity, k;
    cin >> capacity >> k;
    Ward ward(capacity);
    for (int i = 0; i < k; i++) {
        char op;
        string name;
        cin >> op >> name;
        process(ward, op, name);
    }
    Ward night = ward;
    night.tag("*");
    ward.show("Day");
    night.show("Night");
    return 0;
}
`,
  },
  {
    id: "PRG-FOV-03", version: 1, kind: 'programming', category: "completion", difficulty: "easy",
    topics: ["function-overloading"], marks: 8, createdAt: C, origin: 'curated',
    title: "Paint Estimator – Complete the Overloads",
    sources: ["Lab 06 – polymorphism: function overloading, overriding, method hiding (overloading by number and type of parameters)"],
    scenario: "A paint shop estimates how much paint a customer needs. Walls are square (one side given), rectangular (width and height) or rectangular with windows. main() already calls one function name, paintArea, for all three cases; the functions themselves are missing.",
    requirements: [
      "Complete the program by writing three overloaded functions named paintArea: paintArea(double side) returns side × side; paintArea(double width, double height) returns width × height; paintArea(double width, double height, int windows) subtracts 1.5 m² per window and never returns less than 0.",
      "Write int litres(double area): one litre covers 10 m²; round up to whole litres.",
      "main() is given and must not be changed.",
    ],
    constraints: ["All three area functions must be named paintArea."],
    inputFormat: "k, then k walls: S <side> | R <width> <height> | W <width> <height> <windows>.",
    outputFormat: "Wall <i>: <area> m2 for each wall, then Total: <area> m2, <litres> litre(s).",
    sampleIO: [{ input: "3\nS 3\nR 4 2.5\nW 5 3 2\n", output: "Wall 1: 9 m2\nWall 2: 10 m2\nWall 3: 12 m2\nTotal: 31 m2, 4 litre(s)" }],
    tests: [
      test("sample", "3\nS 3\nR 4 2.5\nW 5 3 2\n", "Wall 1: 9 m2\nWall 2: 10 m2\nWall 3: 12 m2\nTotal: 31 m2, 4 litre(s)", 2, false, "Sample input"),
      test("never-negative", "2\nW 1 1 1\nS 0.5\n", "Wall 1: 0 m2\nWall 2: 0.25 m2\nTotal: 0.25 m2, 1 litre(s)", 2, true, "Windows larger than the wall"),
      test("exact-litre", "1\nR 10 1\n", "Wall 1: 10 m2\nTotal: 10 m2, 1 litre(s)", 2, true, "Area that needs exactly one litre"),
    ],
    rubric: [
      { id: 'three-overloads', criterion: 'Three functions named paintArea', marks: 1.5, concept: 'function-overloading', check: { type: 'count', pattern: R`double\s+paintArea\s*\([^)]*\)\s*\{`, min: 3 }, feedbackFail: 'Define paintArea three times with different parameter lists: (double), (double, double), (double, double, int).' },
      { id: 'litres', criterion: 'litres() rounds up', marks: 0.5, concept: 'function-overloading', check: { type: 'regex', pattern: R`ceil\s*\(|\+\s*9\s*\)\s*/\s*10|%\s*10` }, feedbackFail: 'Round up, for example (int)ceil(area / 10.0).' },
    ],
    starterCode: R`#include <iostream>
#include <cmath>
using namespace std;

// TODO: write the three paintArea overloads and litres() here.

int main() {
    int k;
    cin >> k;
    double total = 0;
    for (int i = 0; i < k; i++) {
        char c;
        cin >> c;
        double a;
        if (c == 'S') { double s; cin >> s; a = paintArea(s); }
        else if (c == 'R') { double w, h; cin >> w >> h; a = paintArea(w, h); }
        else { double w, h; int win; cin >> w >> h >> win; a = paintArea(w, h, win); }
        cout << "Wall " << i + 1 << ": " << a << " m2" << endl;
        total += a;
    }
    cout << "Total: " << total << " m2, " << litres(total) << " litre(s)" << endl;
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <cmath>
using namespace std;

double paintArea(double side) { return side * side; }
double paintArea(double width, double height) { return width * height; }
double paintArea(double width, double height, int windows) {
    double a = width * height - windows * 1.5;
    return a < 0 ? 0 : a;
}
int litres(double area) { return (int)ceil(area / 10.0); }

int main() {
    int k;
    cin >> k;
    double total = 0;
    for (int i = 0; i < k; i++) {
        char c;
        cin >> c;
        double a;
        if (c == 'S') { double s; cin >> s; a = paintArea(s); }
        else if (c == 'R') { double w, h; cin >> w >> h; a = paintArea(w, h); }
        else { double w, h; int win; cin >> w >> h >> win; a = paintArea(w, h, win); }
        cout << "Wall " << i + 1 << ": " << a << " m2" << endl;
        total += a;
    }
    cout << "Total: " << total << " m2, " << litres(total) << " litre(s)" << endl;
    return 0;
}
`,
  },
  {
    id: "PRG-TPL-05", version: 1, kind: 'programming', category: "completion", difficulty: "exam",
    topics: ["templates", "operator-overloading", "exception-handling", "dynamic-memory"], marks: 20, createdAt: C, origin: 'curated',
    title: "Vec<T> – Complete a Safe Generic Vector",
    sources: ["Lab 09 – dynamic memory and templates (class templates)", "Lab 08 – abstract classes and operator overloading (overloading [], +, ==, <<)", "Lab 12 – copy semantics (Rule of Three) and exception handling (Rule of Three, standard exceptions)"],
    scenario: "A physics lab needs small vectors of int and double values that can be added, compared and printed, and that refuse invalid sizes and indices instead of silently reading the wrong memory. The data members and main() of the class template Vec<T> are written; the member functions are missing.",
    requirements: [
      "explicit Vec(int size): throws invalid_argument(\"size must be positive\") if size <= 0; otherwise allocates size elements set to T() (zero).",
      "Rule of Three: a deep copy constructor, a copy assignment operator that handles self-assignment and returns *this, and a destructor.",
      "int size() const, and operator[] in two versions (T& and const T&) that throw out_of_range(\"index <i>\") for an invalid index.",
      "operator+ returns the element-wise sum and throws invalid_argument(\"size mismatch\") for vectors of different sizes; operator== compares sizes and elements.",
      "A friend operator<< prints the elements as [a, b, c].",
      "main() and run() are given and must not be changed.",
    ],
    constraints: ["Do not use STL containers.", "No memory leaks, double deletes or out-of-range accesses."],
    inputFormat: "Type letter (i or d), n and n values for a, m and m values for b, then q indices.",
    outputFormat: "As printed by run().",
    sampleIO: [{ input: "i\n3\n1 2 3\n3\n10 20 30\n2\n0 2\n", output: "a = [1, 2, 3]\nb = [10, 20, 30]\na + b = [11, 22, 33]\nc = [2, 2, 3]\na == c: no\nafter c = b: [10, 20, 30], size 3\na[0] = 1\na[2] = 3" }],
    tests: [
      test("sample", "i\n3\n1 2 3\n3\n10 20 30\n2\n0 2\n", "a = [1, 2, 3]\nb = [10, 20, 30]\na + b = [11, 22, 33]\nc = [2, 2, 3]\na == c: no\nafter c = b: [10, 20, 30], size 3\na[0] = 1\na[2] = 3", 2.5, false, "Sample input"),
      test("double-mismatch", "d\n2\n1.5 2.25\n3\n1 1 1\n1\n1\n", "a = [1.5, 2.25]\nb = [1, 1, 1]\nerror: size mismatch\nc = [3, 2.25]\na == c: no\nafter c = b: [1, 1, 1], size 3\na[1] = 2.25", 2.5, true, "double values and a size mismatch"),
      test("indices", "i\n2\n0 5\n2\n-4 -5\n4\n-1 2 1 100\n", "a = [0, 5]\nb = [-4, -5]\na + b = [-4, 0]\nc = [0, 5]\na == c: yes\nafter c = b: [-4, -5], size 2\nerror: index -1\nerror: index 2\na[1] = 5\nerror: index 100", 2.5, true, "Invalid indices and equal copy"),
      test("invalid-size", "i\n0\n", "error: size must be positive", 1.5, true, "Invalid sizes"),
      test("invalid-second", "d\n1\n0.5\n-2\n", "error: size must be positive", 1, true, "Invalid size of the second vector"),
    ],
    rubric: [
      { id: 'subscript', criterion: 'operator[] in non-const and const versions', marks: 2, concept: 'operator-overloading', check: { type: 'all', checks: [{ type: 'regex', pattern: R`T\s*&\s*operator\s*\[\s*\]\s*\(\s*int\s+\w+\s*\)\s*\{` }, { type: 'regex', pattern: R`const\s+T\s*&\s*operator\s*\[\s*\]\s*\(\s*int\s+\w+\s*\)\s*const` }] }, feedbackFail: 'Write T& operator[](int i) for writing and const T& operator[](int i) const for reading a const Vec.' },
      { id: 'throws', criterion: 'Throws out_of_range and invalid_argument', marks: 2, concept: 'exception-handling', check: { type: 'all', checks: [{ type: 'regex', pattern: R`throw\s+(std\s*::\s*)?out_of_range` }, { type: 'regex', pattern: R`throw\s+(std\s*::\s*)?invalid_argument` }] }, feedbackFail: 'Throw out_of_range for a bad index and invalid_argument for a bad size or a size mismatch.' },
      { id: 'copy-ctor', criterion: 'Deep copy constructor', marks: 1, concept: 'dynamic-memory', check: { type: 'all', checks: [{ type: 'regex', pattern: R`Vec\s*\(\s*const\s+Vec\s*(<\s*T\s*>)?\s*&` }, { type: 'count', pattern: R`new\s+T\s*\[`, min: 2 }] }, feedbackFail: 'Vec(const Vec& other) must allocate a new array and copy each element.' },
      { id: 'assign', criterion: 'operator= checks self-assignment and returns *this', marks: 1.5, concept: 'operator-overloading', check: { type: 'all', checks: [{ type: 'regex', pattern: R`Vec\s*(<\s*T\s*>)?\s*&\s*operator\s*=\s*\(\s*const\s+Vec` }, { type: 'regex', pattern: R`this\s*==\s*&\s*\w+|&\s*\w+\s*==\s*this` }, { type: 'regex', pattern: R`return\s*\*\s*this` }] }, feedbackFail: 'Vec& operator=(const Vec& other) { if (this == &other) return *this; ... return *this; }' },
      { id: 'stream', criterion: 'friend operator<< returns the stream', marks: 1, concept: 'operator-overloading', check: { type: 'regex', pattern: R`friend\s+(std\s*::\s*)?ostream\s*&\s*operator\s*<<` }, feedbackFail: 'friend ostream& operator<<(ostream& out, const Vec& v) { ...; return out; }' },
      { id: 'memory', criterion: 'No leaks or double deletes (AddressSanitizer)', marks: 2.5, concept: 'dynamic-memory', check: { type: 'memory' }, feedbackFail: 'Free the array in the destructor and the old array in operator=, and never let two Vec objects share one array.' },
    ],
    starterCode: R`#include <iostream>
#include <string>
#include <stdexcept>
using namespace std;

template <typename T>
class Vec {
    T* data;
    int n;
public:
    // TODO: explicit Vec(int size), copy constructor, copy assignment, destructor,
    // size(), operator[] (non-const and const), operator+, operator== and operator<<.
};

template <typename T>
void run() {
    int n;
    cin >> n;
    try {
        Vec<T> a(n);
        for (int i = 0; i < n; i++) cin >> a[i];
        int m;
        cin >> m;
        Vec<T> b(m);
        for (int i = 0; i < m; i++) cin >> b[i];
        cout << "a = " << a << endl;
        cout << "b = " << b << endl;
        try {
            Vec<T> s = a + b;
            cout << "a + b = " << s << endl;
        } catch (const invalid_argument& e) {
            cout << "error: " << e.what() << endl;
        }
        Vec<T> c = a;
        c[0] = c[0] + c[0];
        cout << "c = " << c << endl;
        cout << "a == c: " << (a == c ? "yes" : "no") << endl;
        c = b;
        cout << "after c = b: " << c << ", size " << c.size() << endl;
        const Vec<T>& view = a;
        int q;
        cin >> q;
        for (int i = 0; i < q; i++) {
            int idx;
            cin >> idx;
            try {
                T value = view[idx];
                cout << "a[" << idx << "] = " << value << endl;
            } catch (const out_of_range& e) {
                cout << "error: " << e.what() << endl;
            }
        }
    } catch (const invalid_argument& e) {
        cout << "error: " << e.what() << endl;
    }
}

int main() {
    char type;
    cin >> type;
    if (type == 'd') run<double>();
    else run<int>();
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <string>
#include <stdexcept>
using namespace std;

template <typename T>
class Vec {
    T* data;
    int n;
public:
    explicit Vec(int size) : data(nullptr), n(size) {
        if (size <= 0) throw invalid_argument("size must be positive");
        data = new T[n]();
    }
    Vec(const Vec& other) : data(new T[other.n]), n(other.n) {
        for (int i = 0; i < n; i++) data[i] = other.data[i];
    }
    Vec& operator=(const Vec& other) {
        if (this == &other) return *this;
        T* fresh = new T[other.n];
        for (int i = 0; i < other.n; i++) fresh[i] = other.data[i];
        delete[] data;
        data = fresh;
        n = other.n;
        return *this;
    }
    ~Vec() { delete[] data; }

    int size() const { return n; }
    T& operator[](int i) {
        if (i < 0 || i >= n) throw out_of_range("index " + to_string(i));
        return data[i];
    }
    const T& operator[](int i) const {
        if (i < 0 || i >= n) throw out_of_range("index " + to_string(i));
        return data[i];
    }
    Vec operator+(const Vec& other) const {
        if (n != other.n) throw invalid_argument("size mismatch");
        Vec result(n);
        for (int i = 0; i < n; i++) result.data[i] = data[i] + other.data[i];
        return result;
    }
    bool operator==(const Vec& other) const {
        if (n != other.n) return false;
        for (int i = 0; i < n; i++) if (!(data[i] == other.data[i])) return false;
        return true;
    }
    friend ostream& operator<<(ostream& out, const Vec& v) {
        out << "[";
        for (int i = 0; i < v.n; i++) out << (i ? ", " : "") << v.data[i];
        return out << "]";
    }
};

template <typename T>
void run() {
    int n;
    cin >> n;
    try {
        Vec<T> a(n);
        for (int i = 0; i < n; i++) cin >> a[i];
        int m;
        cin >> m;
        Vec<T> b(m);
        for (int i = 0; i < m; i++) cin >> b[i];
        cout << "a = " << a << endl;
        cout << "b = " << b << endl;
        try {
            Vec<T> s = a + b;
            cout << "a + b = " << s << endl;
        } catch (const invalid_argument& e) {
            cout << "error: " << e.what() << endl;
        }
        Vec<T> c = a;
        c[0] = c[0] + c[0];
        cout << "c = " << c << endl;
        cout << "a == c: " << (a == c ? "yes" : "no") << endl;
        c = b;
        cout << "after c = b: " << c << ", size " << c.size() << endl;
        const Vec<T>& view = a;
        int q;
        cin >> q;
        for (int i = 0; i < q; i++) {
            int idx;
            cin >> idx;
            try {
                T value = view[idx];
                cout << "a[" << idx << "] = " << value << endl;
            } catch (const out_of_range& e) {
                cout << "error: " << e.what() << endl;
            }
        }
    } catch (const invalid_argument& e) {
        cout << "error: " << e.what() << endl;
    }
}

int main() {
    char type;
    cin >> type;
    if (type == 'd') run<double>();
    else run<int>();
    return 0;
}
`,
  },
  {
    id: 'MCQ-ENC-03', version: 1, kind: 'mcq', category: 'debugging', difficulty: 'easy', topics: ['encapsulation'], marks: 2,
    createdAt: C, origin: 'curated', title: 'Assigning to a private member',
    sources: ["Lab 02 – access specifiers, getters/setters and data hiding"],
    prompt: 'This program does not compile. Why, and what is the correct fix?',
    code: R`class Account {
    double balance;
public:
    Account(double b) : balance(b) {}
    double getBalance() const { return balance; }
};

int main() {
    Account a(500);
    a.balance = 1000;
    cout << a.getBalance();
}`,
    options: [
      'balance is private (members of a class are private by default), so main() cannot assign to it; add a public member function such as deposit(double) and call that instead',
      'The constructor must be private for balance to be initialised',
      'getBalance() must not be const because it reads balance',
      'Nothing is wrong: the program prints 1000',
    ],
    answer: 0,
    explanation: 'In a class, members declared before any access specifier are private. Only member functions (and friends) may access them, so a.balance = 1000 is a compile error. Encapsulation means changing the balance through a public function that can also check the value.',
  },
  {
    id: 'MCQ-POLY-01', version: 1, kind: 'mcq', category: 'mixed', difficulty: 'easy', topics: ['function-overloading', 'overriding'], marks: 2,
    createdAt: C, origin: 'curated', title: 'Overloading or overriding?',
    sources: ["Lab 06 – polymorphism: function overloading, overriding, method hiding"],
    prompt: 'class Printer has virtual void print(string) and void print(int). class LaserPrinter : public Printer defines void print(string) with the same signature. Which statement is correct?',
    options: [
      'Printer::print(string) and Printer::print(int) are overloads (same scope, different parameters, chosen at compile time); LaserPrinter::print(string) overrides Printer::print(string) (same signature, chosen at run time through a Printer* because it is virtual)',
      'All three functions are examples of overriding',
      'The two Printer functions override each other, and LaserPrinter::print(string) is an overload',
      'Overloading is only allowed if the functions have different return types',
    ],
    answer: 0,
    explanation: 'Overloading: same name, different parameter lists, in the same scope; the compiler picks the version from the arguments. Overriding: a derived class redefines a virtual function with the same signature; the object type decides at run time. (LaserPrinter::print(string) also hides print(int) for LaserPrinter objects unless using Printer::print; is added.)',
  },
  {
    id: 'OUT-MIX-02', version: 1, kind: 'output', category: 'mixed', difficulty: 'intermediate',
    topics: ['method-hiding', 'overriding', 'function-overloading'], marks: 4, createdAt: C, origin: 'curated',
    title: 'Hidden, overridden and overloaded calls',
    sources: ["Lab 06 – polymorphism: function overloading, overriding, method hiding"],
    prompt: 'Write the exact output of this program. If a line is empty, leave it empty.',
    code: R`#include <iostream>
using namespace std;

class Shape {
public:
    void info() { cout << "Shape::info()" << endl; }
    void info(int x) { cout << "Shape::info(int " << x << ")" << endl; }
    virtual void draw() { cout << "Shape::draw" << endl; }
    void scale(double f) { cout << "Shape::scale(double " << f << ")" << endl; }
};

class Circle : public Shape {
public:
    void info() { cout << "Circle::info()" << endl; }
    void draw() override { cout << "Circle::draw" << endl; }
    void scale(int f) { cout << "Circle::scale(int " << f << ")" << endl; }
};

int main() {
    Circle c;
    Shape* p = &c;
    c.info();
    p->info();
    p->info(7);
    c.Shape::info(3);
    c.draw();
    p->draw();
    c.scale(2.5);
    p->scale(2);
    return 0;
}
`,
    expectedOutput: "Circle::info()\nShape::info()\nShape::info(int 7)\nShape::info(int 3)\nCircle::draw\nCircle::draw\nCircle::scale(int 2)\nShape::scale(double 2)",
    explanation: 'Circle::info() hides both Shape::info overloads for Circle objects, but through Shape* the static type Shape decides, so p->info() and p->info(7) use Shape. c.Shape::info(3) calls the hidden version explicitly. draw() is virtual, so both calls use Circle::draw. Circle::scale(int) hides Shape::scale(double): c.scale(2.5) converts 2.5 to int 2, while p->scale(2) uses Shape::scale(double) and prints 2.',
  },
];
