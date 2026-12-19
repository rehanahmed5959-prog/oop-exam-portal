// Programming questions: function overloading, overriding, method hiding, and mixed exam-level problems.
const R = String.raw;
const test = (name, input, expected, marks, hidden = true, label) => ({ name, label: label || name, input, expected, marks, hidden });
const C = '2026-12-19';

export default [
  // -------------------------------------------------------- FUNCTION OVERLOADING
  {
    id: 'PRG-FOV-01', version: 1, kind: 'programming', category: 'code-writing', difficulty: 'easy',
    topics: ['function-overloading'], marks: 10, createdAt: C, origin: 'curated',
    title: 'Courier Rate Calculator',
    sources: ['Function Overloading lecture – same name, different parameter lists', 'Lab 10/11 overloading exercises (pattern: one operation, several input forms)'],
    scenario: 'A courier company prices parcels in three ways: by weight, by weight plus delivery zone, or by box size (volumetric weight) when the customer does not know the weight. The developers want one function name, cost, for all three.',
    requirements: [
      'double cost(double kg) returns 200 + 50 × kg.',
      'double cost(double kg, int zone) returns cost(kg) + 100 × zone (reuse the first version).',
      'double cost(int length, int width, int height) computes volumetric weight = length × width × height / 5000.0 and returns cost(volumetric weight).',
      'Commands: W <kg> prints "Standard: Rs. <x>", Z <kg> <zone> prints "Zoned: Rs. <x>", V <l> <w> <h> prints "Volumetric: Rs. <x>", all with 2 decimal places.',
    ],
    constraints: ['All three functions must be named cost (no costZone, cost2 …).'],
    inputFormat: 'k, then k commands.',
    outputFormat: 'One line per command.',
    sampleIO: [{ input: '3\nW 2.5\nZ 2.5 3\nV 50 40 30\n', output: 'Standard: Rs. 325.00\nZoned: Rs. 625.00\nVolumetric: Rs. 800.00' }],
    tests: [
      test('sample', '3\nW 2.5\nZ 2.5 3\nV 50 40 30\n', 'Standard: Rs. 325.00\nZoned: Rs. 625.00\nVolumetric: Rs. 800.00', 2, false, 'Sample input'),
      test('small', '3\nW 0\nZ 1 1\nV 10 10 10\n', 'Standard: Rs. 200.00\nZoned: Rs. 350.00\nVolumetric: Rs. 210.00', 2, true, 'Small parcels'),
      test('large', '2\nV 100 50 50\nW 10.4\n', 'Volumetric: Rs. 2700.00\nStandard: Rs. 720.00', 2, true, 'Large box and fractional weight'),
    ],
    rubric: [
      { id: 'overloads', criterion: 'Three overloaded functions named cost', marks: 2, concept: 'function-overloading', check: { type: 'count', pattern: R`double\s+cost\s*\(\s*(double|int)`, min: 3 }, feedbackFail: 'Overloading means the SAME name with different parameter lists: double cost(double), double cost(double, int), double cost(int, int, int).' },
      { id: 'reuse', criterion: 'The other versions reuse cost(double)', marks: 1, concept: 'function-overloading', check: { type: 'count', pattern: R`return\s+cost\s*\(`, min: 2 }, feedbackFail: 'Avoid repeating the formula: return cost(kg) + 100 * zone;' },
      { id: 'no-rename', criterion: 'No differently named variants', marks: 1, concept: 'function-overloading', check: { type: 'not', check: { type: 'regex', pattern: R`\bcost(_?\w+|\d)\s*\(` } }, feedbackFail: 'Do not invent costZone/cost2 – the compiler chooses the right cost() from the arguments.' },
    ],
    starterCode: R`#include <iostream>
#include <iomanip>
using namespace std;

int main() {
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <iomanip>
using namespace std;

double cost(double kg) { return 200 + 50 * kg; }
double cost(double kg, int zone) { return cost(kg) + 100 * zone; }
double cost(int length, int width, int height) { return cost(length * width * height / 5000.0); }

int main() {
    int k;
    cin >> k;
    cout << fixed << setprecision(2);
    for (int i = 0; i < k; i++) {
        char c;
        cin >> c;
        if (c == 'W') { double kg; cin >> kg; cout << "Standard: Rs. " << cost(kg) << endl; }
        else if (c == 'Z') { double kg; int z; cin >> kg >> z; cout << "Zoned: Rs. " << cost(kg, z) << endl; }
        else if (c == 'V') { int l, w, h; cin >> l >> w >> h; cout << "Volumetric: Rs. " << cost(l, w, h) << endl; }
    }
    return 0;
}
`,
  },
  {
    id: 'PRG-FOV-02', version: 1, kind: 'programming', category: 'scenario', difficulty: 'intermediate',
    topics: ['function-overloading', 'encapsulation'], marks: 10, createdAt: C, origin: 'curated',
    title: 'Workout Timer',
    sources: ['Function Overloading lecture – overloaded constructors and member functions', 'Lab 08 constructor overloading (pattern)'],
    scenario: 'A gym app tracks workout time. A timer can be started empty, from a number of seconds, or from minutes and seconds, and time can be added in the same three forms — including adding another timer\'s time.',
    requirements: [
      'Class Timer with a private int totalSeconds and three constructors: Timer(), Timer(int seconds), Timer(int minutes, int seconds).',
      'Three overloads of add: void add(int seconds), void add(int minutes, int seconds), void add(const Timer& other).',
      'void show() const prints the time as MM:SS with at least two digits for minutes (e.g. 05:00, 102:05).',
      'Input line 1 chooses the constructor: "0", "1 <s>" or "2 <m> <s>". Print "Start " followed by the time. Then commands S <s>, M <m> <s>, T <m> <s> (add a Timer built with Timer(m, s)); after each, print "Now " followed by the time.',
    ],
    constraints: ['No public data members.'],
    inputFormat: 'Constructor line, then k, then k commands.',
    outputFormat: 'Start MM:SS, then one Now MM:SS line per command.',
    sampleIO: [{ input: '2 1 30\n3\nS 45\nM 2 10\nT 0 35\n', output: 'Start 01:30\nNow 02:15\nNow 04:25\nNow 05:00' }],
    tests: [
      test('sample', '2 1 30\n3\nS 45\nM 2 10\nT 0 35\n', 'Start 01:30\nNow 02:15\nNow 04:25\nNow 05:00', 2, false, 'Sample input'),
      test('default', '0\n2\nS 59\nS 1\n', 'Start 00:00\nNow 00:59\nNow 01:00', 2, true, 'Default constructor'),
      test('long', '1 3725\n1\nM 40 0\n', 'Start 62:05\nNow 102:05', 2, true, 'Seconds constructor, more than 99 minutes'),
    ],
    rubric: [
      { id: 'ctors', criterion: 'Three overloaded constructors', marks: 1.5, concept: 'function-overloading', check: { type: 'count', pattern: R`\bTimer\s*\(\s*(int\s+\w+\s*(,\s*int\s+\w+\s*)?)?\)\s*(:|\{)`, min: 3 }, feedbackFail: 'Provide Timer(), Timer(int) and Timer(int, int).' },
      { id: 'adds', criterion: 'Three overloads of add, one taking const Timer&', marks: 1.5, concept: 'function-overloading', check: { type: 'all', checks: [{ type: 'count', pattern: R`void\s+add\s*\(`, min: 3 }, { type: 'regex', pattern: R`add\s*\(\s*const\s+Timer\s*&` }] }, feedbackFail: 'add(int), add(int, int) and add(const Timer&) – pass objects by const reference.' },
      { id: 'private', criterion: 'totalSeconds is private', marks: 1, concept: 'encapsulation', check: { type: 'not', check: { type: 'regex', pattern: R`public\s*:\s*int\s+\w+\s*;` } }, feedbackFail: 'Keep the stored time private.' },
    ],
    starterCode: R`#include <iostream>
#include <iomanip>
using namespace std;

int main() {
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <iomanip>
using namespace std;

class Timer {
private:
    int totalSeconds;
public:
    Timer() : totalSeconds(0) {}
    Timer(int seconds) : totalSeconds(seconds) {}
    Timer(int minutes, int seconds) : totalSeconds(minutes * 60 + seconds) {}
    void add(int seconds) { totalSeconds += seconds; }
    void add(int minutes, int seconds) { totalSeconds += minutes * 60 + seconds; }
    void add(const Timer& other) { totalSeconds += other.totalSeconds; }
    void show() const {
        cout << setfill('0') << setw(2) << totalSeconds / 60 << ":" << setw(2) << totalSeconds % 60;
    }
};

int main() {
    int form;
    cin >> form;
    Timer t;
    if (form == 1) { int s; cin >> s; t = Timer(s); }
    else if (form == 2) { int m, s; cin >> m >> s; t = Timer(m, s); }
    cout << "Start "; t.show(); cout << endl;
    int k;
    cin >> k;
    for (int i = 0; i < k; i++) {
        char c;
        cin >> c;
        if (c == 'S') { int s; cin >> s; t.add(s); }
        else if (c == 'M') { int m, s; cin >> m >> s; t.add(m, s); }
        else if (c == 'T') { int m, s; cin >> m >> s; t.add(Timer(m, s)); }
        cout << "Now "; t.show(); cout << endl;
    }
    return 0;
}
`,
  },
  // ----------------------------------------------------------------- OVERRIDING
  {
    id: 'PRG-OVR-01', version: 1, kind: 'programming', category: 'scenario', difficulty: 'intermediate',
    topics: ['overriding', 'dynamic-memory'], marks: 14, createdAt: C, origin: 'curated',
    title: 'University Notification Centre',
    sources: ['Lab 10 – virtual functions and base-class pointers (pattern)', 'Lab 11 – overriding and virtual destructors', 'Polymorphism lecture – array of base pointers'],
    scenario: 'The university portal sends announcements by e-mail, SMS and push notification. All notifications are kept in one array of base-class pointers, and the correct sending behaviour must be chosen at run time. Each channel is billed differently.',
    requirements: [
      'Base class Notification(string to, string msg) with protected members, virtual void send() const, virtual int cost() const and a virtual destructor.',
      'Email: send() prints "Email to <to>: <msg>", cost 1. Its destructor prints "Released Email".',
      'SMS: send() prints "SMS to <to>: <msg> [<c> unit(s)]", cost = one unit per started 20 characters of the message. Destructor prints "Released SMS".',
      'Push: send() prints "Push to <to>: <msg>", cost 0. Destructor prints "Released Push".',
      'Read n notifications into Notification** list = new Notification*[n]. Call send() on each, print "Total cost: <t> unit(s)", then delete every object (in order) and the array.',
    ],
    constraints: ['Use virtual functions and the override keyword; no type checks or casts in main.'],
    inputFormat: 'n, then n lines: <E|S|P> <recipient> <message text to end of line>.',
    outputFormat: 'The send lines, the total, then the release lines.',
    sampleIO: [{ input: '4\nE ali@uni.edu Exam moved to Monday\nS 03001234567 Lab 12 viva tomorrow at 9am in room 4\nP sara Assignment graded\nE dean@uni.edu Results ready\n', output: 'Email to ali@uni.edu: Exam moved to Monday\nSMS to 03001234567: Lab 12 viva tomorrow at 9am in room 4 [2 unit(s)]\nPush to sara: Assignment graded\nEmail to dean@uni.edu: Results ready\nTotal cost: 4 unit(s)\nReleased Email\nReleased SMS\nReleased Push\nReleased Email' }],
    tests: [
      test('sample', '4\nE ali@uni.edu Exam moved to Monday\nS 03001234567 Lab 12 viva tomorrow at 9am in room 4\nP sara Assignment graded\nE dean@uni.edu Results ready\n', 'Email to ali@uni.edu: Exam moved to Monday\nSMS to 03001234567: Lab 12 viva tomorrow at 9am in room 4 [2 unit(s)]\nPush to sara: Assignment graded\nEmail to dean@uni.edu: Results ready\nTotal cost: 4 unit(s)\nReleased Email\nReleased SMS\nReleased Push\nReleased Email', 3, false, 'Sample input'),
      test('sms-boundary', '2\nS 0300 abcdefghijklmnopqrst\nS 0301 abcdefghijklmnopqrstu\n', 'SMS to 0300: abcdefghijklmnopqrst [1 unit(s)]\nSMS to 0301: abcdefghijklmnopqrstu [2 unit(s)]\nTotal cost: 3 unit(s)\nReleased SMS\nReleased SMS', 2, true, '20 and 21 character messages'),
      test('push-only', '1\nP x Hello there\n', 'Push to x: Hello there\nTotal cost: 0 unit(s)\nReleased Push', 2, true, 'Single push notification'),
    ],
    rubric: [
      { id: 'virtual', criterion: 'send() is virtual in the base class', marks: 1.5, concept: 'overriding', check: { type: 'regex', pattern: R`virtual\s+void\s+send\s*\(\s*\)\s*const` }, feedbackFail: 'Without virtual, list[i]->send() always calls Notification::send().' },
      { id: 'override', criterion: 'Every derived class overrides send() with override', marks: 1.5, concept: 'overriding', check: { type: 'count', pattern: R`send\s*\(\s*\)\s*const\s*override`, min: 3 }, feedbackFail: 'Write void send() const override in each derived class so the compiler checks the signature.' },
      { id: 'vdtor', criterion: 'Virtual destructor in the base class', marks: 1.5, concept: 'overriding', check: { type: 'regex', pattern: R`virtual\s+~\s*Notification\s*\(` }, feedbackFail: 'delete list[i] through a base pointer only runs the derived destructor if ~Notification() is virtual.' },
      { id: 'array', criterion: 'Dynamic array of base-class pointers', marks: 1, concept: 'dynamic-memory', check: { type: 'regex', pattern: R`new\s+Notification\s*\*\s*\[` }, feedbackFail: 'Notification** list = new Notification*[n];' },
      { id: 'memory', criterion: 'No leaks (AddressSanitizer)', marks: 1.5, concept: 'dynamic-memory', check: { type: 'memory' }, feedbackFail: 'Delete every object, then delete[] the pointer array.' },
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

class Notification {
protected:
    string to, msg;
public:
    Notification(string t, string m) : to(t), msg(m) {}
    virtual void send() const { cout << "Notification to " << to << ": " << msg << endl; }
    virtual int cost() const { return 0; }
    virtual ~Notification() {}
};

class Email : public Notification {
public:
    Email(string t, string m) : Notification(t, m) {}
    void send() const override { cout << "Email to " << to << ": " << msg << endl; }
    int cost() const override { return 1; }
    ~Email() { cout << "Released Email" << endl; }
};

class SMS : public Notification {
public:
    SMS(string t, string m) : Notification(t, m) {}
    void send() const override { cout << "SMS to " << to << ": " << msg << " [" << cost() << " unit(s)]" << endl; }
    int cost() const override { return ((int)msg.size() + 19) / 20; }
    ~SMS() { cout << "Released SMS" << endl; }
};

class Push : public Notification {
public:
    Push(string t, string m) : Notification(t, m) {}
    void send() const override { cout << "Push to " << to << ": " << msg << endl; }
    int cost() const override { return 0; }
    ~Push() { cout << "Released Push" << endl; }
};

int main() {
    int n;
    cin >> n;
    Notification** list = new Notification*[n];
    for (int i = 0; i < n; i++) {
        char type;
        string to, msg;
        cin >> type >> to;
        getline(cin, msg);
        if (!msg.empty() && msg[0] == ' ') msg = msg.substr(1);
        if (type == 'E') list[i] = new Email(to, msg);
        else if (type == 'S') list[i] = new SMS(to, msg);
        else list[i] = new Push(to, msg);
    }
    int total = 0;
    for (int i = 0; i < n; i++) {
        list[i]->send();
        total += list[i]->cost();
    }
    cout << "Total cost: " << total << " unit(s)" << endl;
    for (int i = 0; i < n; i++) delete list[i];
    delete[] list;
    return 0;
}
`,
  },
  {
    id: 'PRG-OVR-02', version: 1, kind: 'programming', category: 'debugging', difficulty: 'advanced',
    topics: ['overriding', 'method-hiding'], marks: 12, createdAt: C, origin: 'curated',
    title: 'Smart Home Sensors – Find the Overriding Bugs',
    sources: ['Lab 11 – overriding vs hiding (signature must match exactly, including const)', 'Polymorphism lecture – virtual destructors', 'Lecture sample code with subtle bugs (source analysis C6)'],
    scenario: 'A smart-home hub reads temperature sensors (which must report °F) and humidity sensors (capped at 100 %). The code compiles and runs, but every reading is wrong and the sensors never switch off. A junior developer is sure that "the derived classes already override everything".',
    requirements: [
      'The starter code contains four bugs related to overriding, hiding and virtual destruction. Find and fix all of them.',
      'TempSensor must report raw × 1.8 + 32 with unit F; HumiditySensor must report min(raw, 100) with unit %.',
      'Deleting a sensor through a Sensor* must run the derived destructor ("<id> off").',
      'Add override to every function that is meant to override, so that the compiler would catch these mistakes in future.',
    ],
    constraints: ['Do not change main() or any output format.'],
    inputFormat: 'n, then n lines: <T|H> <id> <raw value>.',
    outputFormat: '"<id>: <value with 1 decimal> <unit>" for each sensor, then "<id> off" for each.',
    sampleIO: [{ input: '3\nT kitchen 25\nH bath 120\nT garage -5\n', output: 'kitchen: 77.0 F\nbath: 100.0 %\ngarage: 23.0 F\nkitchen off\nbath off\ngarage off' }],
    tests: [
      test('sample', '3\nT kitchen 25\nH bath 120\nT garage -5\n', 'kitchen: 77.0 F\nbath: 100.0 %\ngarage: 23.0 F\nkitchen off\nbath off\ngarage off', 3, false, 'Sample input'),
      test('humidity', '1\nH cellar 55.5\n', 'cellar: 55.5 %\ncellar off', 2, true, 'Humidity below the cap'),
      test('temps', '2\nT lab 0\nT out 37.5\n', 'lab: 32.0 F\nout: 99.5 F\nlab off\nout off', 2, true, 'Temperature conversion'),
    ],
    rubric: [
      { id: 'virtual-read', criterion: 'read() is virtual in Sensor', marks: 1.5, concept: 'overriding', check: { type: 'regex', pattern: R`virtual\s+double\s+read\s*\(\s*\)\s*const` }, feedbackFail: 'report() calls read(); unless read() is virtual, Sensor::read() is always used.' },
      { id: 'override', criterion: 'override on all four overriding functions', marks: 1.5, concept: 'overriding', check: { type: 'count', pattern: R`\)\s*const\s*override`, min: 4 }, feedbackFail: 'Mark read() and unit() in both derived classes with override; a missing const or a misspelt name then becomes a compile error instead of silent hiding.' },
      { id: 'vdtor', criterion: 'Virtual destructor in Sensor', marks: 1, concept: 'overriding', check: { type: 'regex', pattern: R`virtual\s+~\s*Sensor\s*\(` }, feedbackFail: 'virtual ~Sensor() {} so delete through Sensor* calls ~TempSensor()/~HumiditySensor().' },
      { id: 'memory', criterion: 'No leaks or mismatched deletes (AddressSanitizer)', marks: 1, concept: 'dynamic-memory', check: { type: 'memory' }, feedbackFail: 'Keep main()\'s delete calls; make the destructor virtual.' },
    ],
    starterCode: R`#include <iostream>
#include <iomanip>
#include <string>
using namespace std;

class Sensor {
protected:
    string id;
    double raw;
public:
    Sensor(string i, double r) : id(i), raw(r) {}
    double read() const { return raw; }
    virtual string unit() const { return "?"; }
    void report() const {
        cout << id << ": " << fixed << setprecision(1) << read() << " " << unit() << endl;
    }
    ~Sensor() {}
};

class TempSensor : public Sensor {
public:
    TempSensor(string i, double r) : Sensor(i, r) {}
    double read() { return raw * 1.8 + 32; }
    string unit() const { return "F"; }
    ~TempSensor() { cout << id << " off" << endl; }
};

class HumiditySensor : public Sensor {
public:
    HumiditySensor(string i, double r) : Sensor(i, r) {}
    double read() const { return raw > 100 ? 100 : raw; }
    string Unit() const { return "%"; }
    ~HumiditySensor() { cout << id << " off" << endl; }
};

int main() {
    int n;
    cin >> n;
    Sensor** hub = new Sensor*[n];
    for (int i = 0; i < n; i++) {
        char t; string id; double r;
        cin >> t >> id >> r;
        if (t == 'T') hub[i] = new TempSensor(id, r);
        else hub[i] = new HumiditySensor(id, r);
    }
    for (int i = 0; i < n; i++) hub[i]->report();
    for (int i = 0; i < n; i++) delete hub[i];
    delete[] hub;
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <iomanip>
#include <string>
using namespace std;

class Sensor {
protected:
    string id;
    double raw;
public:
    Sensor(string i, double r) : id(i), raw(r) {}
    virtual double read() const { return raw; }
    virtual string unit() const { return "?"; }
    void report() const {
        cout << id << ": " << fixed << setprecision(1) << read() << " " << unit() << endl;
    }
    virtual ~Sensor() {}
};

class TempSensor : public Sensor {
public:
    TempSensor(string i, double r) : Sensor(i, r) {}
    double read() const override { return raw * 1.8 + 32; }
    string unit() const override { return "F"; }
    ~TempSensor() { cout << id << " off" << endl; }
};

class HumiditySensor : public Sensor {
public:
    HumiditySensor(string i, double r) : Sensor(i, r) {}
    double read() const override { return raw > 100 ? 100 : raw; }
    string unit() const override { return "%"; }
    ~HumiditySensor() { cout << id << " off" << endl; }
};

int main() {
    int n;
    cin >> n;
    Sensor** hub = new Sensor*[n];
    for (int i = 0; i < n; i++) {
        char t; string id; double r;
        cin >> t >> id >> r;
        if (t == 'T') hub[i] = new TempSensor(id, r);
        else hub[i] = new HumiditySensor(id, r);
    }
    for (int i = 0; i < n; i++) hub[i]->report();
    for (int i = 0; i < n; i++) delete hub[i];
    delete[] hub;
    return 0;
}
`,
  },
  // -------------------------------------------------------------- METHOD HIDING
  {
    id: 'PRG-HID-01', version: 1, kind: 'programming', category: 'completion', difficulty: 'intermediate',
    topics: ['method-hiding', 'function-overloading'], marks: 10, createdAt: C, origin: 'curated',
    title: 'Office Colour Printer – Un-hiding the Base Overloads',
    sources: ['Lab 11 – method hiding: a derived function hides ALL base functions with the same name', 'Method hiding lecture – using-declaration and Base:: qualified calls'],
    scenario: 'An office already has a Printer class with two print() overloads. A ColorPrinter is being added with a new print(doc, colour) function. After adding it, existing code such as colour.print("memo") stopped compiling, because the new function hides every inherited print().',
    requirements: [
      'Complete class ColorPrinter (public inheritance from Printer). main() and Printer are given and must not be changed.',
      'Constructor ColorPrinter(string name) passes the name to Printer.',
      'Add void print(string doc, string colour): for colour "black" it calls the base version explicitly (Printer::print(doc)); otherwise it adds one page and prints "<name> printed <doc> x1 (<colour>)".',
      'Make the inherited print(string) and print(string, int) usable on a ColorPrinter object again.',
    ],
    constraints: ['Do not copy or re-write the base class print functions in ColorPrinter.'],
    inputFormat: 'Printer name, k, then k commands: B <doc>, M <doc> <copies>, C <doc> <colour>.',
    outputFormat: 'One line per command, then Pages: <n>.',
    sampleIO: [{ input: 'Lobby\n4\nB memo\nM report 3\nC poster red\nC notes black\n', output: 'Lobby printed memo x1 (black)\nLobby printed report x3 (black)\nLobby printed poster x1 (red)\nLobby printed notes x1 (black)\nPages: 6' }],
    tests: [
      test('sample', 'Lobby\n4\nB memo\nM report 3\nC poster red\nC notes black\n', 'Lobby printed memo x1 (black)\nLobby printed report x3 (black)\nLobby printed poster x1 (red)\nLobby printed notes x1 (black)\nPages: 6', 2, false, 'Sample input'),
      test('colour-only', 'HR\n2\nC flyer blue\nC flyer blue\n', 'HR printed flyer x1 (blue)\nHR printed flyer x1 (blue)\nPages: 2', 2, true, 'Colour prints'),
      test('copies', 'Lab\n1\nM sheet 10\n', 'Lab printed sheet x10 (black)\nPages: 10', 2, true, 'Inherited overload with copies'),
    ],
    rubric: [
      { id: 'using', criterion: 'using Printer::print; brings the hidden overloads back', marks: 2, concept: 'method-hiding', check: { type: 'regex', pattern: R`using\s+Printer\s*::\s*print\s*;` }, feedbackFail: 'A derived print() hides every Printer::print overload. Add using Printer::print; inside ColorPrinter.' },
      { id: 'qualified', criterion: 'Base version called explicitly with Printer::print(...)', marks: 1, concept: 'method-hiding', check: { type: 'regex', pattern: R`Printer\s*::\s*print\s*\(` }, feedbackFail: 'Call the hidden base version with the scope operator: Printer::print(doc);' },
      { id: 'public', criterion: 'Public inheritance', marks: 1, concept: 'method-hiding', check: { type: 'regex', pattern: R`class\s+ColorPrinter\s*:\s*public\s+Printer` }, feedbackFail: 'class ColorPrinter : public Printer' },
    ],
    starterCode: R`#include <iostream>
#include <string>
using namespace std;

class Printer {
protected:
    string name;
    int pagesPrinted;
public:
    Printer(string n) : name(n), pagesPrinted(0) {}
    void print(string doc) { print(doc, 1); }
    void print(string doc, int copies) {
        pagesPrinted += copies;
        cout << name << " printed " << doc << " x" << copies << " (black)" << endl;
    }
    int getPages() const { return pagesPrinted; }
};

class ColorPrinter : public Printer {
    // TODO
};

int main() {
    string name;
    int k;
    cin >> name >> k;
    ColorPrinter cp(name);
    for (int i = 0; i < k; i++) {
        char c; string doc;
        cin >> c >> doc;
        if (c == 'B') cp.print(doc);
        else if (c == 'M') { int copies; cin >> copies; cp.print(doc, copies); }
        else if (c == 'C') { string colour; cin >> colour; cp.print(doc, colour); }
    }
    cout << "Pages: " << cp.getPages() << endl;
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <string>
using namespace std;

class Printer {
protected:
    string name;
    int pagesPrinted;
public:
    Printer(string n) : name(n), pagesPrinted(0) {}
    void print(string doc) { print(doc, 1); }
    void print(string doc, int copies) {
        pagesPrinted += copies;
        cout << name << " printed " << doc << " x" << copies << " (black)" << endl;
    }
    int getPages() const { return pagesPrinted; }
};

class ColorPrinter : public Printer {
public:
    ColorPrinter(string n) : Printer(n) {}
    using Printer::print;
    void print(string doc, string colour) {
        if (colour == "black") {
            Printer::print(doc);
            return;
        }
        pagesPrinted++;
        cout << name << " printed " << doc << " x1 (" << colour << ")" << endl;
    }
};

int main() {
    string name;
    int k;
    cin >> name >> k;
    ColorPrinter cp(name);
    for (int i = 0; i < k; i++) {
        char c; string doc;
        cin >> c >> doc;
        if (c == 'B') cp.print(doc);
        else if (c == 'M') { int copies; cin >> copies; cp.print(doc, copies); }
        else if (c == 'C') { string colour; cin >> colour; cp.print(doc, colour); }
    }
    cout << "Pages: " << cp.getPages() << endl;
    return 0;
}
`,
  },
  // ---------------------------------------------------------- MIXED EXAM-LEVEL
  {
    id: 'PRG-MIX-01', version: 1, kind: 'programming', category: 'mixed', difficulty: 'exam',
    topics: ['templates', 'dynamic-memory', 'operator-overloading', 'exception-handling'], marks: 20, createdAt: C, origin: 'curated',
    title: 'SensorLog<T> – A Safe Generic Log',
    sources: ['Lab 12 Task 6 – SafeArray (pattern: Rule of Three + operator[] + exceptions)', 'Lab 11 templates – class templates', 'Lab 10 operator overloading – operator[] and operator<<'],
    scenario: 'A laboratory logs sensor readings. Some instruments produce whole numbers and others decimals, so one class template is needed. The log has a fixed capacity, must reject bad indices instead of corrupting memory, and must copy safely because analysts often duplicate a log to try corrections on the copy.',
    requirements: [
      'Complete class template SensorLog<T> in the starter code. main() and runLog() are given and must not be changed.',
      'SensorLog(int capacity): throws invalid_argument("Capacity must be positive") if capacity ≤ 0; otherwise allocates T* data = new T[capacity].',
      'void add(T value): throws overflow_error("Log is full") when size == capacity.',
      'T& operator[](int i): throws out_of_range("Index <i> out of range") unless 0 ≤ i < size.',
      'T maxValue() const: throws logic_error("Log is empty") if size == 0.',
      'Rule of Three: deep copy constructor, deep copy assignment (self-assignment safe), destructor.',
      'friend operator<< prints the values as [a, b, c] ([] when empty).',
    ],
    constraints: ['No STL containers.', 'No memory leaks, double frees or out-of-bounds accesses.'],
    inputFormat: 'Line 1: <i|d> <capacity>. Line 2: k. Then k commands (see runLog in the starter code).',
    outputFormat: 'As printed by runLog().',
    sampleIO: [{ input: 'i 3\n8\nA 5\nA 9\nA 2\nA 7\nG 4\nM\nC 100\n=\n', output: 'Added 5\nAdded 9\nAdded 2\nError: Log is full\nError: Index 4 out of range\nMax: 9\nCopy: [100, 9, 2]\nOriginal: [5, 9, 2]\nAssigned: [5, 9, 2]' }],
    tests: [
      test('sample', 'i 3\n8\nA 5\nA 9\nA 2\nA 7\nG 4\nM\nC 100\n=\n', 'Added 5\nAdded 9\nAdded 2\nError: Log is full\nError: Index 4 out of range\nMax: 9\nCopy: [100, 9, 2]\nOriginal: [5, 9, 2]\nAssigned: [5, 9, 2]', 4, false, 'Sample input'),
      test('double', 'd 2\n5\nM\nA 2.5\nS 0 -1.5\nP\nG -1\n', 'Error: Log is empty\nAdded 2.5\nSet log[0] = -1.5\n[-1.5]\nError: Index -1 out of range', 3, true, 'double log, empty max, negative index'),
      test('bad-capacity', 'i 0\n1\nP\n', 'Error: Capacity must be positive', 3, true, 'Constructor rejects capacity 0'),
      test('empty-copy', 'i 2\n3\nC 4\n=\nP\n', 'Error: Index 0 out of range\nAssigned: []\n[]', 2, true, 'Copying an empty log'),
    ],
    rubric: [
      { id: 'template', criterion: 'SensorLog is a class template', marks: 1, concept: 'templates', check: { type: 'regex', pattern: R`template\s*<\s*(typename|class)\s+\w+\s*>\s*class\s+SensorLog` }, feedbackFail: 'template <typename T> class SensorLog { ... };' },
      { id: 'copy-ctor', criterion: 'Deep copy constructor', marks: 1.5, concept: 'dynamic-memory', check: { type: 'all', checks: [{ type: 'regex', pattern: R`SensorLog\s*\(\s*const\s+SensorLog\s*(<\s*\w+\s*>)?\s*&` }, { type: 'count', pattern: R`new\s+\w+\s*\[`, min: 2 }] }, feedbackFail: 'SensorLog(const SensorLog& other) must allocate its own array and copy the elements.' },
      { id: 'assign', criterion: 'Copy assignment checks self-assignment and returns *this', marks: 1.5, concept: 'dynamic-memory', check: { type: 'all', checks: [{ type: 'regex', pattern: R`operator\s*=\s*\(\s*const\s+SensorLog` }, { type: 'regex', pattern: R`this\s*==\s*&\s*\w+|&\s*\w+\s*==\s*this|this\s*!=\s*&\s*\w+` }, { type: 'regex', pattern: R`return\s*\*\s*this` }] }, feedbackFail: 'if (this != &other) { delete[] data; ...copy... } return *this;' },
      { id: 'subscript', criterion: 'operator[] with bounds checking', marks: 1, concept: 'operator-overloading', check: { type: 'all', checks: [{ type: 'regex', pattern: R`operator\s*\[\s*\]\s*\(` }, { type: 'regex', pattern: R`throw\s+(std::)?out_of_range` }] }, feedbackFail: 'T& operator[](int i) { if (i < 0 || i >= size) throw out_of_range(...); return data[i]; }' },
      { id: 'stream', criterion: 'operator<< overloaded', marks: 1, concept: 'operator-overloading', check: { type: 'regex', pattern: R`ostream\s*&\s*operator\s*<<\s*\(` }, feedbackFail: 'friend ostream& operator<<(ostream& os, const SensorLog& log)' },
      { id: 'memory', criterion: 'No leaks, double frees or invalid accesses (AddressSanitizer)', marks: 2, concept: 'dynamic-memory', check: { type: 'memory' }, feedbackFail: 'Free the array in the destructor and in operator= (before re-allocating), and never share one array between two logs.' },
    ],
    starterCode: R`#include <iostream>
#include <stdexcept>
#include <string>
using namespace std;

template <typename T>
class SensorLog {
    // TODO: T* data; int size; int capacity;
    // constructor, Rule of Three, add, operator[], maxValue, operator<<
};

template <typename T>
void runLog(int capacity, int k) {
    try {
        SensorLog<T> log(capacity);
        for (int i = 0; i < k; i++) {
            char c;
            cin >> c;
            try {
                if (c == 'A') { T v; cin >> v; log.add(v); cout << "Added " << v << endl; }
                else if (c == 'G') { int idx; cin >> idx; T v = log[idx]; cout << "log[" << idx << "] = " << v << endl; }
                else if (c == 'S') { int idx; T v; cin >> idx >> v; log[idx] = v; cout << "Set log[" << idx << "] = " << v << endl; }
                else if (c == 'M') { T m = log.maxValue(); cout << "Max: " << m << endl; }
                else if (c == 'P') { cout << log << endl; }
                else if (c == 'C') {
                    T v; cin >> v;
                    SensorLog<T> copy = log;
                    copy[0] = v;
                    cout << "Copy: " << copy << endl;
                    cout << "Original: " << log << endl;
                } else if (c == '=') {
                    SensorLog<T> other(1);
                    other = log;
                    other = other;
                    cout << "Assigned: " << other << endl;
                }
            } catch (const exception& e) {
                cout << "Error: " << e.what() << endl;
            }
        }
    } catch (const invalid_argument& e) {
        cout << "Error: " << e.what() << endl;
    }
}

int main() {
    char type;
    int capacity, k;
    cin >> type >> capacity >> k;
    if (type == 'i') runLog<int>(capacity, k);
    else runLog<double>(capacity, k);
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <stdexcept>
#include <string>
using namespace std;

template <typename T>
class SensorLog {
private:
    T* data;
    int size;
    int capacity;
public:
    SensorLog(int cap) : data(nullptr), size(0), capacity(cap) {
        if (cap <= 0) throw invalid_argument("Capacity must be positive");
        data = new T[capacity];
    }
    SensorLog(const SensorLog& other) : size(other.size), capacity(other.capacity) {
        data = new T[capacity];
        for (int i = 0; i < size; i++) data[i] = other.data[i];
    }
    SensorLog& operator=(const SensorLog& other) {
        if (this != &other) {
            delete[] data;
            size = other.size;
            capacity = other.capacity;
            data = new T[capacity];
            for (int i = 0; i < size; i++) data[i] = other.data[i];
        }
        return *this;
    }
    ~SensorLog() { delete[] data; }

    void add(T value) {
        if (size == capacity) throw overflow_error("Log is full");
        data[size++] = value;
    }
    T& operator[](int i) {
        if (i < 0 || i >= size) throw out_of_range("Index " + to_string(i) + " out of range");
        return data[i];
    }
    T maxValue() const {
        if (size == 0) throw logic_error("Log is empty");
        T m = data[0];
        for (int i = 1; i < size; i++) if (data[i] > m) m = data[i];
        return m;
    }
    friend ostream& operator<<(ostream& os, const SensorLog& log) {
        os << "[";
        for (int i = 0; i < log.size; i++) os << (i ? ", " : "") << log.data[i];
        os << "]";
        return os;
    }
};

template <typename T>
void runLog(int capacity, int k) {
    try {
        SensorLog<T> log(capacity);
        for (int i = 0; i < k; i++) {
            char c;
            cin >> c;
            try {
                if (c == 'A') { T v; cin >> v; log.add(v); cout << "Added " << v << endl; }
                else if (c == 'G') { int idx; cin >> idx; T v = log[idx]; cout << "log[" << idx << "] = " << v << endl; }
                else if (c == 'S') { int idx; T v; cin >> idx >> v; log[idx] = v; cout << "Set log[" << idx << "] = " << v << endl; }
                else if (c == 'M') { T m = log.maxValue(); cout << "Max: " << m << endl; }
                else if (c == 'P') { cout << log << endl; }
                else if (c == 'C') {
                    T v; cin >> v;
                    SensorLog<T> copy = log;
                    copy[0] = v;
                    cout << "Copy: " << copy << endl;
                    cout << "Original: " << log << endl;
                } else if (c == '=') {
                    SensorLog<T> other(1);
                    other = log;
                    other = other;
                    cout << "Assigned: " << other << endl;
                }
            } catch (const exception& e) {
                cout << "Error: " << e.what() << endl;
            }
        }
    } catch (const invalid_argument& e) {
        cout << "Error: " << e.what() << endl;
    }
}

int main() {
    char type;
    int capacity, k;
    cin >> type >> capacity >> k;
    if (type == 'i') runLog<int>(capacity, k);
    else runLog<double>(capacity, k);
    return 0;
}
`,
  },
  {
    id: 'PRG-MIX-02', version: 1, kind: 'programming', category: 'mixed', difficulty: 'exam',
    topics: ['abstract-classes', 'operator-overloading', 'dynamic-memory', 'exception-handling', 'overriding'], marks: 20, createdAt: C, origin: 'curated',
    title: 'City Hospital Billing System',
    sources: ['Lab 12 final task style (combining abstract classes, operators, DMA and exceptions)', 'Lab 10 abstract classes – pure virtual functions', 'Lab 10 operator overloading – arithmetic, comparison and stream operators'],
    scenario: 'City Hospital bills two kinds of patients. Inpatients pay a daily room rate plus a Rs. 2000 admission fee, with 10 % off the whole bill for stays longer than 7 days. Outpatients pay per visit. Reception staff sometimes enter impossible values; such records are rejected and the rest of the batch is still processed. Management wants the day\'s total and the patient with the highest bill.',
    requirements: [
      'class Bill { double amount; } with Bill(double = 0), Bill operator+(const Bill&) const, bool operator>(const Bill&) const and friend operator<< printing "Rs. <amount with 2 decimals>".',
      'Abstract class Patient(string name) with pure virtual Bill bill() const and pure virtual string type() const, a getName() function and a virtual destructor.',
      'Inpatient(name, days, rate): throws invalid_argument("Invalid stay for <name>") if days < 1 or rate ≤ 0. Outpatient(name, visits, fee): throws invalid_argument("Invalid visits for <name>") if visits < 1 or fee ≤ 0.',
      'Read n records into Patient** list = new Patient*[n] (store only valid ones). For an unknown type throw invalid_argument("Unknown patient type <c>"). Print "Rejected: <what>" for every invalid record while reading.',
      'Then print "<name> (<type>): <bill>" for each stored patient, "Total: <sum>" (computed with operator+) and "Highest: <name>" (first highest, using operator>; "none" if no patients). Free all memory.',
    ],
    constraints: ['No STL containers.', 'main() must not check patient types to compute bills.'],
    inputFormat: 'n, then n lines: I <name> <days> <rate> | O <name> <visits> <fee>.',
    outputFormat: 'Rejected lines, bill lines, Total, Highest.',
    sampleIO: [{ input: '4\nI Asad 3 5000\nO Hina 2 1500\nI Kamran 0 4000\nI Zara 10 3000\n', output: 'Rejected: Invalid stay for Kamran\nAsad (Inpatient): Rs. 17000.00\nHina (Outpatient): Rs. 3000.00\nZara (Inpatient): Rs. 28800.00\nTotal: Rs. 48800.00\nHighest: Zara' }],
    tests: [
      test('sample', '4\nI Asad 3 5000\nO Hina 2 1500\nI Kamran 0 4000\nI Zara 10 3000\n', 'Rejected: Invalid stay for Kamran\nAsad (Inpatient): Rs. 17000.00\nHina (Outpatient): Rs. 3000.00\nZara (Inpatient): Rs. 28800.00\nTotal: Rs. 48800.00\nHighest: Zara', 4, false, 'Sample input'),
      test('mixed-rejects', '3\nO Ali 0 500\nX Bob 1 1\nO Sam 4 250.5\n', 'Rejected: Invalid visits for Ali\nRejected: Unknown patient type X\nSam (Outpatient): Rs. 1002.00\nTotal: Rs. 1002.00\nHighest: Sam', 3, true, 'Invalid visits and unknown type'),
      test('seven-days', '1\nI Lone 7 1000\n', 'Lone (Inpatient): Rs. 9000.00\nTotal: Rs. 9000.00\nHighest: Lone', 3, true, 'Exactly 7 days: no discount'),
      test('all-rejected', '2\nI A 1 -5\nO B -1 10\n', 'Rejected: Invalid stay for A\nRejected: Invalid visits for B\nTotal: Rs. 0.00\nHighest: none', 2, true, 'Every record rejected'),
    ],
    rubric: [
      { id: 'abstract', criterion: 'Patient is abstract (pure virtual bill())', marks: 1.5, concept: 'abstract-classes', check: { type: 'regex', pattern: R`virtual\s+\w+\s+bill\s*\(\s*\)\s*const\s*=\s*0` }, feedbackFail: 'virtual Bill bill() const = 0; makes Patient abstract and forces every patient type to define its bill.' },
      { id: 'operators', criterion: 'Bill overloads +, > and <<', marks: 1.5, concept: 'operator-overloading', check: { type: 'all', checks: [{ type: 'regex', pattern: R`operator\s*\+\s*\(` }, { type: 'regex', pattern: R`operator\s*>\s*\(` }, { type: 'regex', pattern: R`operator\s*<<\s*\(` }] }, feedbackFail: 'Define Bill operator+(const Bill&) const, bool operator>(const Bill&) const and friend ostream& operator<<(ostream&, const Bill&).' },
      { id: 'vdtor', criterion: 'Virtual destructor in Patient', marks: 1, concept: 'overriding', check: { type: 'regex', pattern: R`virtual\s+~\s*Patient\s*\(` }, feedbackFail: 'virtual ~Patient() {} – patients are deleted through Patient*.' },
      { id: 'exceptions', criterion: 'Constructors throw invalid_argument; main catches by const reference', marks: 1, concept: 'exception-handling', check: { type: 'all', checks: [{ type: 'count', pattern: R`throw\s+(std::)?invalid_argument`, min: 2 }, { type: 'regex', pattern: R`catch\s*\(\s*const\s+(std::)?(invalid_argument|exception)\s*&` }] }, feedbackFail: 'Validate in the constructors and catch with catch (const invalid_argument& e).' },
      { id: 'array', criterion: 'Dynamic array of Patient pointers', marks: 1, concept: 'dynamic-memory', check: { type: 'regex', pattern: R`new\s+Patient\s*\*\s*\[` }, feedbackFail: 'Patient** list = new Patient*[n];' },
      { id: 'memory', criterion: 'No leaks (AddressSanitizer)', marks: 2, concept: 'dynamic-memory', check: { type: 'memory' }, feedbackFail: 'delete each stored patient, then delete[] list.' },
    ],
    starterCode: R`#include <iostream>
#include <iomanip>
#include <stdexcept>
#include <string>
using namespace std;

int main() {
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <iomanip>
#include <stdexcept>
#include <string>
using namespace std;

class Bill {
private:
    double amount;
public:
    Bill(double a = 0) : amount(a) {}
    Bill operator+(const Bill& other) const { return Bill(amount + other.amount); }
    bool operator>(const Bill& other) const { return amount > other.amount; }
    friend ostream& operator<<(ostream& os, const Bill& b) {
        os << "Rs. " << fixed << setprecision(2) << b.amount;
        return os;
    }
};

class Patient {
protected:
    string name;
public:
    Patient(string n) : name(n) {}
    virtual Bill bill() const = 0;
    virtual string type() const = 0;
    string getName() const { return name; }
    virtual ~Patient() {}
};

class Inpatient : public Patient {
    int days;
    double rate;
public:
    Inpatient(string n, int d, double r) : Patient(n), days(d), rate(r) {
        if (d < 1 || r <= 0) throw invalid_argument("Invalid stay for " + n);
    }
    Bill bill() const override {
        double total = days * rate + 2000;
        if (days > 7) total *= 0.9;
        return Bill(total);
    }
    string type() const override { return "Inpatient"; }
};

class Outpatient : public Patient {
    int visits;
    double fee;
public:
    Outpatient(string n, int v, double f) : Patient(n), visits(v), fee(f) {
        if (v < 1 || f <= 0) throw invalid_argument("Invalid visits for " + n);
    }
    Bill bill() const override { return Bill(visits * fee); }
    string type() const override { return "Outpatient"; }
};

int main() {
    int n;
    cin >> n;
    Patient** list = new Patient*[n];
    int count = 0;
    for (int i = 0; i < n; i++) {
        char t; string name; int a; double b;
        cin >> t >> name >> a >> b;
        try {
            if (t == 'I') list[count] = new Inpatient(name, a, b);
            else if (t == 'O') list[count] = new Outpatient(name, a, b);
            else throw invalid_argument(string("Unknown patient type ") + t);
            count++;
        } catch (const invalid_argument& e) {
            cout << "Rejected: " << e.what() << endl;
        }
    }
    Bill total;
    int best = -1;
    for (int i = 0; i < count; i++) {
        cout << list[i]->getName() << " (" << list[i]->type() << "): " << list[i]->bill() << endl;
        total = total + list[i]->bill();
        if (best == -1 || list[i]->bill() > list[best]->bill()) best = i;
    }
    cout << "Total: " << total << endl;
    cout << "Highest: " << (best == -1 ? string("none") : list[best]->getName()) << endl;
    for (int i = 0; i < count; i++) delete list[i];
    delete[] list;
    return 0;
}
`,
  },
];
