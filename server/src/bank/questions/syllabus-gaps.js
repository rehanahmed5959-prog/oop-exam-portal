// Questions for labs and theory units added when the syllabus was split into a
// laboratory exam (Labs 01–09, 11, 12) and a theory exam. Expected outputs were
// produced by compiling and running each reference program.
const R = String.raw;
const test = (name, input, expected, marks, hidden = true, label) => ({ name, label: label || name, input, expected, marks, hidden });
const C = '2026-12-19';

export default [
  {
    id: "PRG-L01-01", version: 1, kind: 'programming', category: "code-writing", difficulty: "easy",
    topics: ["lab01"], marks: 10, createdAt: C, origin: 'curated',
    title: "Bakery Order Slips",
    sources: ["Lab 01 – classes and objects"],
    scenario: "A small bakery writes each cake order on a slip: the flavour, the weight in pounds and the price per pound. At the end of the day the owner wants every slip printed with its total, the most expensive order and the day total.",
    requirements: [
      "Write class Cake with data members flavour (string), pounds (int) and pricePerPound (double).",
      "Declare the member functions read(), total() and print() inside the class and define all three outside the class with the scope resolution operator (Cake::).",
      "read() reads one order from the input; a weight below 1 pound is stored as 1. total() returns pounds × pricePerPound. print() prints \"<flavour> <pounds> lb = <total>\" with the total to 2 decimal places.",
      "In main(), read n and store the orders in an array of Cake objects (at most 20 orders are kept). Print every order, then \"Most expensive: <flavour>\" (the first one if there is a tie) and \"Day total: <sum>\" with 2 decimals. If n is 0 or less, print only \"No orders\".",
    ],
    constraints: ["Use one class and an array of objects; do not keep the data in separate parallel arrays.", "Member functions are defined outside the class."],
    inputFormat: "n, then n lines: flavour pounds pricePerPound.",
    outputFormat: "One line per order, then Most expensive: <flavour> and Day total: <sum>.",
    sampleIO: [{ input: "3\nchocolate 2 1250.5\nvanilla 0 900\nredvelvet 3 1100\n", output: "chocolate 2 lb = 2501.00\nvanilla 1 lb = 900.00\nredvelvet 3 lb = 3300.00\nMost expensive: redvelvet\nDay total: 6701.00" }],
    tests: [
      test("sample", "3\nchocolate 2 1250.5\nvanilla 0 900\nredvelvet 3 1100\n", "chocolate 2 lb = 2501.00\nvanilla 1 lb = 900.00\nredvelvet 3 lb = 3300.00\nMost expensive: redvelvet\nDay total: 6701.00", 2, false, "Sample input"),
      test("single", "1\nlemon 4 750.25\n", "lemon 4 lb = 3001.00\nMost expensive: lemon\nDay total: 3001.00", 2, true, "One order"),
      test("tie", "3\nplain 2 500\nfruit 1 1000\nnutty 2 450\n", "plain 2 lb = 1000.00\nfruit 1 lb = 1000.00\nnutty 2 lb = 900.00\nMost expensive: plain\nDay total: 2900.00", 2, true, "Tie keeps the first order"),
      test("none", "0\n", "No orders", 1, true, "No orders"),
    ],
    rubric: [
      { id: "class", criterion: "Class Cake with the three data members", marks: 1, concept: "lab01", check: { type: 'regex', pattern: R`class\s+Cake\s*\{[\s\S]*?\bstring\s+flavour[\s\S]*?\bint\s+pounds[\s\S]*?\bdouble\s+pricePerPound` }, feedbackFail: "Declare class Cake { string flavour; int pounds; double pricePerPound; ... };" },
      { id: "outside", criterion: "read(), total() and print() defined outside the class with Cake::", marks: 1, concept: "lab01", check: { type: 'count', pattern: R`\bCake\s*::\s*(read|total|print)\s*\(`, min: 3 }, feedbackFail: "Define each member function outside the class, for example double Cake::total() { ... }." },
      { id: "objects", criterion: "Orders stored in an array of Cake objects", marks: 1, concept: "lab01", check: { type: 'regex', pattern: R`\bCake\s+\w+\s*\[` }, feedbackFail: "Create the objects as an array, for example Cake orders[20];" },
    ],
    starterCode: R`#include <iostream>
#include <iomanip>
#include <string>
using namespace std;

// Bakery order slips: write class Cake here.

int main() {
    // Read the input and print the required output.
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <iomanip>
#include <string>
using namespace std;

class Cake {
public:
    string flavour;
    int pounds;
    double pricePerPound;

    void read();
    double total();
    void print();
};

void Cake::read() {
    cin >> flavour >> pounds >> pricePerPound;
    if (pounds < 1) pounds = 1;
}

double Cake::total() {
    return pounds * pricePerPound;
}

void Cake::print() {
    cout << flavour << " " << pounds << " lb = " << fixed << setprecision(2) << total() << endl;
}

int main() {
    int n;
    cin >> n;
    if (n <= 0) {
        cout << "No orders" << endl;
        return 0;
    }
    if (n > 20) n = 20;
    Cake orders[20];
    for (int i = 0; i < n; i++) orders[i].read();
    int best = 0;
    double sum = 0;
    for (int i = 0; i < n; i++) {
        orders[i].print();
        sum += orders[i].total();
        if (orders[i].total() > orders[best].total()) best = i;
    }
    cout << "Most expensive: " << orders[best].flavour << endl;
    cout << "Day total: " << fixed << setprecision(2) << sum << endl;
    return 0;
}
`,
  },
  {
    id: "PRG-L03-01", version: 1, kind: 'programming', category: "code-writing", difficulty: "intermediate",
    topics: ["lab03"], marks: 12, createdAt: C, origin: 'curated',
    title: "Study Room Bookings",
    sources: ["Lab 03 – constructors, static member functions and destructors"],
    scenario: "The library opens a booking whenever a study room is reserved and closes it automatically when the booking ends. A reception booking stays open all day. Every booking announces itself when it opens and when it closes, and the library always knows how many bookings are active.",
    requirements: [
      "Write class Booking with private data members room (string) and hours (int), and a private static data member that counts active bookings.",
      "Provide three constructors: a default constructor (room \"General\", 1 hour), Booking(string room) (1 hour), and Booking(string room, int hours), where hours below 1 become 1. Initialise the members with member initialiser lists.",
      "Every constructor increases the count and prints \"Open <room> <hours>h\". The destructor decreases the count and prints \"Close <room>\". Provide a static member function count() that returns the number of active bookings.",
      "In main(), first create the reception booking with the default constructor. Then process k commands; each creates one booking that lives only while its command is handled: D (default), R <room>, H <room> <hours>. After creating it, print \"Active: <count>\". Finally print \"Done, active: <count>\".",
    ],
    constraints: ["The counter must be a static data member, read through the static member function count().", "Do not print the Close lines yourself: they must come from the destructor."],
    inputFormat: "k, then k commands: D | R room | H room hours.",
    outputFormat: "The Open/Active/Close lines in the order they happen, then Done, active: <count> and the reception booking closing.",
    sampleIO: [{ input: "4\nR Lab-2\nD\nH Seminar 0\nH Hall 3\n", output: "Open General 1h\nOpen Lab-2 1h\nActive: 2\nClose Lab-2\nOpen General 1h\nActive: 2\nClose General\nOpen Seminar 1h\nActive: 2\nClose Seminar\nOpen Hall 3h\nActive: 2\nClose Hall\nDone, active: 1\nClose General" }],
    tests: [
      test("sample", "4\nR Lab-2\nD\nH Seminar 0\nH Hall 3\n", "Open General 1h\nOpen Lab-2 1h\nActive: 2\nClose Lab-2\nOpen General 1h\nActive: 2\nClose General\nOpen Seminar 1h\nActive: 2\nClose Seminar\nOpen Hall 3h\nActive: 2\nClose Hall\nDone, active: 1\nClose General", 4, false, "Sample input"),
      test("none", "0\n", "Open General 1h\nDone, active: 1\nClose General", 2, true, "No commands"),
      test("mixed", "3\nH Quiet 2\nR Group\nH Media -1\n", "Open General 1h\nOpen Quiet 2h\nActive: 2\nClose Quiet\nOpen Group 1h\nActive: 2\nClose Group\nOpen Media 1h\nActive: 2\nClose Media\nDone, active: 1\nClose General", 2, true, "Several kinds of booking"),
    ],
    rubric: [
      { id: "ctors", criterion: "Three constructors", marks: 1, concept: "lab03", check: { type: 'count', pattern: R`(^|[^~\w])Booking\s*\([^)]*\)\s*(:[^{;]*)?\{`, min: 3 }, feedbackFail: "Write a default constructor, Booking(string) and Booking(string, int)." },
      { id: "dtor", criterion: "Destructor prints the Close line", marks: 1, concept: "lab03", check: { type: 'regex', pattern: R`~\s*Booking\s*\(\s*\)\s*\{` }, feedbackFail: "Add ~Booking() { ... } that updates the count and prints Close <room>." },
      { id: "static", criterion: "Static counter and static count() function", marks: 1, concept: "lab03", check: { type: 'regex', pattern: R`static\s+int\s+\w+\s*;[\s\S]*static\s+int\s+count\s*\(|static\s+int\s+count\s*\([\s\S]*static\s+int\s+\w+\s*;` }, feedbackFail: "Use static int active; and static int count() { return active; }, and define int Booking::active = 0; outside the class." },
      { id: "init-list", criterion: "Member initialiser lists", marks: 1, concept: "lab03", check: { type: 'regex', pattern: R`Booking\s*\([^)]*\)\s*:\s*\w+\s*\(` }, feedbackFail: "Initialise members before the constructor body: Booking(string r) : room(r), hours(1) { ... }" },
    ],
    starterCode: R`#include <iostream>
#include <string>
using namespace std;

// Study room bookings: write class Booking here.

int main() {
    // Read the input and print the required output.
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <string>
using namespace std;

class Booking {
    string room;
    int hours;
    static int active;
public:
    Booking() : room("General"), hours(1) {
        active++;
        cout << "Open " << room << " " << hours << "h" << endl;
    }
    Booking(string r) : room(r), hours(1) {
        active++;
        cout << "Open " << room << " " << hours << "h" << endl;
    }
    Booking(string r, int h) : room(r), hours(h < 1 ? 1 : h) {
        active++;
        cout << "Open " << room << " " << hours << "h" << endl;
    }
    ~Booking() {
        active--;
        cout << "Close " << room << endl;
    }
    static int count() { return active; }
};

int Booking::active = 0;

int main() {
    Booking reception;
    int k;
    cin >> k;
    for (int i = 0; i < k; i++) {
        string cmd;
        cin >> cmd;
        if (cmd == "D") {
            Booking b;
            cout << "Active: " << Booking::count() << endl;
        } else if (cmd == "R") {
            string room;
            cin >> room;
            Booking b(room);
            cout << "Active: " << Booking::count() << endl;
        } else if (cmd == "H") {
            string room;
            int h;
            cin >> room >> h;
            Booking b(room, h);
            cout << "Active: " << Booking::count() << endl;
        }
    }
    cout << "Done, active: " << Booking::count() << endl;
    return 0;
}
`,
  },
  {
    id: "PRG-L04-01", version: 1, kind: 'programming', category: "scenario", difficulty: "intermediate",
    topics: ["lab04"], marks: 12, createdAt: C, origin: 'curated',
    title: "University People Register",
    sources: ["Lab 04 – inheritance (single, multilevel, hierarchical)"],
    scenario: "A university keeps one register for students, teachers and teaching assistants. Every person has a name and an age; a student also has a roll number; a teacher teaches a subject; a teaching assistant is a student who also works some hours each week.",
    requirements: [
      "Write class Person with protected name (string) and age (int; a negative age is stored as 0), a constructor Person(string, int) and a member function show() that prints \"<name> (<age>)\".",
      "Write class Student and class Teacher, both derived publicly from Person (hierarchical inheritance). Student adds roll (int); Teacher adds subject (string).",
      "Write class TA derived publicly from Student (multilevel inheritance). TA adds hours (int; negative becomes 0).",
      "Each derived constructor passes the shared values to its base-class constructor in its initialiser list. Each class has display(): \"Student <show> roll <roll>\", \"Teacher <show> teaches <subject>\", \"TA <show> roll <roll>, <hours> h/week\".",
      "In main(), read k lines (S name age roll | T name age subject | A name age roll hours), create the object and call display(). Finally print \"Students: <s>, Teachers: <t>, TAs: <a>\".",
    ],
    constraints: ["Reuse Person::show() in every display(); do not repeat the name/age printing code.", "TA must reach roll through Student, not by declaring its own roll member."],
    inputFormat: "k, then k lines as described.",
    outputFormat: "One line per person, then the counts line.",
    sampleIO: [{ input: "4\nS Ali 20 12\nT Hina 41 OOP\nA Sara 23 7 10\nS Bad -3 1\n", output: "Student Ali (20) roll 12\nTeacher Hina (41) teaches OOP\nTA Sara (23) roll 7, 10 h/week\nStudent Bad (0) roll 1\nStudents: 2, Teachers: 1, TAs: 1" }],
    tests: [
      test("sample", "4\nS Ali 20 12\nT Hina 41 OOP\nA Sara 23 7 10\nS Bad -3 1\n", "Student Ali (20) roll 12\nTeacher Hina (41) teaches OOP\nTA Sara (23) roll 7, 10 h/week\nStudent Bad (0) roll 1\nStudents: 2, Teachers: 1, TAs: 1", 3, false, "Sample input"),
      test("only-tas", "2\nA Omar 24 3 -2\nA Zoya 22 9 6\n", "TA Omar (24) roll 3, 0 h/week\nTA Zoya (22) roll 9, 6 h/week\nStudents: 0, Teachers: 0, TAs: 2", 2, true, "Teaching assistants only"),
      test("teachers", "3\nT Kamran 50 Physics\nT Rida 35 Maths\nS Usman 19 44\n", "Teacher Kamran (50) teaches Physics\nTeacher Rida (35) teaches Maths\nStudent Usman (19) roll 44\nStudents: 1, Teachers: 2, TAs: 0", 2, true, "Teachers and a student"),
    ],
    rubric: [
      { id: "hier", criterion: "Student and Teacher inherit publicly from Person", marks: 1.5, concept: "lab04", check: { type: 'count', pattern: R`:\s*public\s+Person\b`, min: 2 }, feedbackFail: "Write class Student : public Person and class Teacher : public Person." },
      { id: "multi", criterion: "TA inherits publicly from Student", marks: 1, concept: "lab04", check: { type: 'regex', pattern: R`class\s+TA\s*:\s*public\s+Student\b` }, feedbackFail: "A TA is a Student: class TA : public Student." },
      { id: "base-ctor", criterion: "Base constructors called from initialiser lists", marks: 1.5, concept: "lab04", check: { type: 'count', pattern: R`:\s*(Person|Student)\s*\(`, min: 3 }, feedbackFail: "Pass values up: Student(string n, int a, int r) : Person(n, a), roll(r) {}" },
      { id: "reuse", criterion: "Every display() reuses the inherited show()", marks: 1, concept: "lab04", check: { type: 'count', pattern: R`\bshow\s*\(\s*\)\s*;`, min: 3 }, feedbackFail: "Call the inherited show() inside each display() instead of printing name and age again." },
    ],
    starterCode: R`#include <iostream>
#include <string>
using namespace std;

// University register: write Person, Student, Teacher and TA here.

int main() {
    // Read the input and print the required output.
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <string>
using namespace std;

class Person {
protected:
    string name;
    int age;
public:
    Person(string n, int a) : name(n), age(a < 0 ? 0 : a) {}
    void show() { cout << name << " (" << age << ")"; }
};

class Student : public Person {
protected:
    int roll;
public:
    Student(string n, int a, int r) : Person(n, a), roll(r) {}
    void display() { cout << "Student "; show(); cout << " roll " << roll << endl; }
};

class Teacher : public Person {
    string subject;
public:
    Teacher(string n, int a, string s) : Person(n, a), subject(s) {}
    void display() { cout << "Teacher "; show(); cout << " teaches " << subject << endl; }
};

class TA : public Student {
    int hours;
public:
    TA(string n, int a, int r, int h) : Student(n, a, r), hours(h < 0 ? 0 : h) {}
    void display() { cout << "TA "; show(); cout << " roll " << roll << ", " << hours << " h/week" << endl; }
};

int main() {
    int k;
    cin >> k;
    int s = 0, t = 0, ta = 0;
    for (int i = 0; i < k; i++) {
        char type;
        string name;
        int age;
        cin >> type >> name >> age;
        if (type == 'S') {
            int roll; cin >> roll;
            Student x(name, age, roll); x.display(); s++;
        } else if (type == 'T') {
            string subject; cin >> subject;
            Teacher x(name, age, subject); x.display(); t++;
        } else if (type == 'A') {
            int roll, hours; cin >> roll >> hours;
            TA x(name, age, roll, hours); x.display(); ta++;
        }
    }
    cout << "Students: " << s << ", Teachers: " << t << ", TAs: " << ta << endl;
    return 0;
}
`,
  },
  {
    id: "PRG-L05-01", version: 1, kind: 'programming', category: "application", difficulty: "advanced",
    topics: ["lab05"], marks: 15, createdAt: C, origin: 'curated',
    title: "Smart Home Hub – Modes, Ownership and Order",
    sources: ["Lab 05 – inheritance access control, constructor/destructor order, association, aggregation, composition"],
    scenario: "A smart home hub talks to battery-powered sensors. Each sensor owns its battery: the battery is created and destroyed with the sensor. The hub only uses sensors that live elsewhere, so closing the hub must never destroy them. Engineers check the log to confirm the exact order in which parts start and stop.",
    requirements: [
      "Write class Battery (int mAh): its constructor prints \"Battery <mAh> ready\" and its destructor \"Battery <mAh> removed\".",
      "Write class Device with a protected name: constructor prints \"Device <name> on\", destructor \"Device <name> off\"; getName() returns the name.",
      "Write class Sensor derived publicly from Device that contains a Battery member (composition). Its constructor prints \"Sensor <name> calibrated\", its destructor \"Sensor <name> stopped\"; charge() returns the battery's mAh.",
      "Write class Hub derived privately from Device (a hub is implemented using Device, but Device's public functions are not part of Hub's interface). Hub stores up to 5 Sensor pointers (aggregation): add(Sensor*), report() printing \"<name>: <mAh> mAh\" plus \" LOW\" below 1000, constructor printing \"Hub <name> ready\" and destructor printing \"Hub <name> closed (<n> sensors released)\" without deleting any sensor.",
      "In main(), read the hub name and two sensors (name mAh each). Create the first sensor; then, in an inner block, create the hub, add the first sensor, create the second sensor, add it and call report(). After the block print \"Still working: <first sensor name>\".",
    ],
    constraints: ["The hub must not delete or own the sensors.", "Use initialiser lists to construct base classes and the Battery member."],
    inputFormat: "hubName sensor1 mAh1 sensor2 mAh2",
    outputFormat: "The construction, report and destruction lines in the order they happen.",
    sampleIO: [{ input: "Home door 1500 window 800\n", output: "Device door on\nBattery 1500 ready\nSensor door calibrated\nDevice Home on\nHub Home ready\nDevice window on\nBattery 800 ready\nSensor window calibrated\ndoor: 1500 mAh\nwindow: 800 mAh LOW\nSensor window stopped\nBattery 800 removed\nDevice window off\nHub Home closed (2 sensors released)\nDevice Home off\nStill working: door\nSensor door stopped\nBattery 1500 removed\nDevice door off" }],
    tests: [
      test("sample", "Home door 1500 window 800\n", "Device door on\nBattery 1500 ready\nSensor door calibrated\nDevice Home on\nHub Home ready\nDevice window on\nBattery 800 ready\nSensor window calibrated\ndoor: 1500 mAh\nwindow: 800 mAh LOW\nSensor window stopped\nBattery 800 removed\nDevice window off\nHub Home closed (2 sensors released)\nDevice Home off\nStill working: door\nSensor door stopped\nBattery 1500 removed\nDevice door off", 4, false, "Sample input"),
      test("both-low", "Garage gate 900 shed 999\n", "Device gate on\nBattery 900 ready\nSensor gate calibrated\nDevice Garage on\nHub Garage ready\nDevice shed on\nBattery 999 ready\nSensor shed calibrated\ngate: 900 mAh LOW\nshed: 999 mAh LOW\nSensor shed stopped\nBattery 999 removed\nDevice shed off\nHub Garage closed (2 sensors released)\nDevice Garage off\nStill working: gate\nSensor gate stopped\nBattery 900 removed\nDevice gate off", 2.5, true, "Both batteries low"),
      test("both-ok", "Office desk 1000 lamp 2400\n", "Device desk on\nBattery 1000 ready\nSensor desk calibrated\nDevice Office on\nHub Office ready\nDevice lamp on\nBattery 2400 ready\nSensor lamp calibrated\ndesk: 1000 mAh\nlamp: 2400 mAh\nSensor lamp stopped\nBattery 2400 removed\nDevice lamp off\nHub Office closed (2 sensors released)\nDevice Office off\nStill working: desk\nSensor desk stopped\nBattery 1000 removed\nDevice desk off", 2.5, true, "Both batteries fine"),
    ],
    rubric: [
      { id: "public-mode", criterion: "Sensor inherits publicly from Device", marks: 1, concept: "lab05", check: { type: 'regex', pattern: R`class\s+Sensor\s*:\s*public\s+Device\b` }, feedbackFail: "A sensor is a device: class Sensor : public Device." },
      { id: "private-mode", criterion: "Hub inherits privately from Device", marks: 1.5, concept: "lab05", check: { type: 'regex', pattern: R`class\s+Hub\s*:\s*private\s+Device\b` }, feedbackFail: "Use private inheritance: class Hub : private Device, so Device's public members become private in Hub." },
      { id: "composition", criterion: "Sensor contains a Battery member (composition)", marks: 1.5, concept: "lab05", check: { type: 'regex', pattern: R`class\s+Sensor\b[^{]*\{[^}]*\bBattery\s+\w+\s*;` }, feedbackFail: "Declare the battery as a member object inside Sensor: Battery battery;" },
      { id: "aggregation", criterion: "Hub keeps Sensor pointers and never deletes them", marks: 2, concept: "lab05", check: { type: 'all', checks: [{ type: 'regex', pattern: R`Sensor\s*\*\s*\w+\s*\[` }, { type: 'not', check: { type: 'regex', pattern: R`\bdelete\b` } }] }, feedbackFail: "Store pointers: Sensor* sensors[5]; the hub uses the sensors but does not own them." },
    ],
    starterCode: R`#include <iostream>
#include <string>
using namespace std;

// Smart home hub: write Battery, Device, Sensor and Hub here.

int main() {
    // Read the input and print the required output.
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <string>
using namespace std;

class Battery {
    int mAh;
public:
    Battery(int m) : mAh(m) { cout << "Battery " << mAh << " ready" << endl; }
    ~Battery() { cout << "Battery " << mAh << " removed" << endl; }
    int charge() const { return mAh; }
};

class Device {
protected:
    string name;
public:
    Device(string n) : name(n) { cout << "Device " << name << " on" << endl; }
    ~Device() { cout << "Device " << name << " off" << endl; }
    string getName() const { return name; }
};

class Sensor : public Device {
    Battery battery;   // composition: the sensor owns its battery
public:
    Sensor(string n, int mAh) : Device(n), battery(mAh) { cout << "Sensor " << name << " calibrated" << endl; }
    ~Sensor() { cout << "Sensor " << name << " stopped" << endl; }
    int charge() const { return battery.charge(); }
};

class Hub : private Device {
    Sensor* sensors[5];  // aggregation: the hub only uses sensors it does not own
    int count;
public:
    Hub(string n) : Device(n), count(0) { cout << "Hub " << name << " ready" << endl; }
    ~Hub() { cout << "Hub " << name << " closed (" << count << " sensors released)" << endl; }
    void add(Sensor* s) { if (count < 5) sensors[count++] = s; }
    void report() const {
        for (int i = 0; i < count; i++) {
            cout << sensors[i]->getName() << ": " << sensors[i]->charge() << " mAh";
            if (sensors[i]->charge() < 1000) cout << " LOW";
            cout << endl;
        }
    }
};

int main() {
    string hubName, s1, s2;
    int m1, m2;
    cin >> hubName >> s1 >> m1 >> s2 >> m2;
    Sensor first(s1, m1);
    {
        Hub hub(hubName);
        hub.add(&first);
        Sensor second(s2, m2);
        hub.add(&second);
        hub.report();
    }
    cout << "Still working: " << first.getName() << endl;
    return 0;
}
`,
  },
  {
    id: "PRG-L11-01", version: 1, kind: 'programming', category: "code-writing", difficulty: "easy",
    topics: ["lab11"], marks: 10, createdAt: C, origin: 'curated',
    title: "Quiz Marks with a Vector",
    sources: ["Lab 11 – STL: vector, list, map, iterators and algorithms (Part 1: vector, Part 5: sort)"],
    scenario: "A teacher types in quiz marks one by one. Some entries are typing mistakes (below 0 or above 100) and must be ignored. The teacher wants a short summary of the valid marks.",
    requirements: [
      "Read n and then n marks. Store every valid mark (0 to 100) in a vector<int> using push_back.",
      "If no valid mark was entered, print \"No marks\" and stop.",
      "Print \"Count: <c>\" and \"Average: <a>\" (2 decimal places).",
      "Sort the vector with the STL sort algorithm, then print \"Highest: <h>\", \"Sorted:\" followed by the marks separated by spaces, and \"Above average: <k>\" (marks strictly greater than the average).",
    ],
    constraints: ["Use std::vector and std::sort; do not use a fixed-size array."],
    inputFormat: "n, then n integers.",
    outputFormat: "Count, Average, Highest, Sorted and Above average lines (or No marks).",
    sampleIO: [{ input: "6\n70 85 65 101 90 -4\n", output: "Count: 4\nAverage: 77.50\nHighest: 90\nSorted: 65 70 85 90\nAbove average: 2" }],
    tests: [
      test("sample", "6\n70 85 65 101 90 -4\n", "Count: 4\nAverage: 77.50\nHighest: 90\nSorted: 65 70 85 90\nAbove average: 2", 3, false, "Sample input"),
      test("all-invalid", "3\n-1 150 101\n", "No marks", 2, true, "Every mark invalid"),
      test("equal", "4\n50 50 50 50\n", "Count: 4\nAverage: 50.00\nHighest: 50\nSorted: 50 50 50 50\nAbove average: 0", 2, true, "All marks equal"),
    ],
    rubric: [
      { id: "vector", criterion: "Marks kept in a vector<int>", marks: 1, concept: "lab11", check: { type: 'regex', pattern: R`vector\s*<\s*int\s*>\s*\w+` }, feedbackFail: "Declare vector<int> marks; and add each valid mark with marks.push_back(m);" },
      { id: "push", criterion: "push_back used", marks: 1, concept: "lab11", check: { type: 'regex', pattern: R`\.\s*push_back\s*\(` }, feedbackFail: "Add items to the end of the vector with push_back." },
      { id: "sort", criterion: "STL sort on the whole vector", marks: 1, concept: "lab11", check: { type: 'regex', pattern: R`\bsort\s*\(\s*\w+\s*\.\s*begin\s*\(\s*\)\s*,\s*\w+\s*\.\s*end\s*\(\s*\)` }, feedbackFail: "Sort with sort(marks.begin(), marks.end()); after #include <algorithm>." },
    ],
    starterCode: R`#include <iostream>
#include <iomanip>
#include <vector>
#include <algorithm>
using namespace std;

// Quiz marks: use a vector<int>.

int main() {
    // Read the input and print the required output.
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <iomanip>
#include <vector>
#include <algorithm>
using namespace std;

int main() {
    int n;
    cin >> n;
    vector<int> marks;
    for (int i = 0; i < n; i++) {
        int m;
        cin >> m;
        if (m >= 0 && m <= 100) marks.push_back(m);
    }
    if (marks.empty()) {
        cout << "No marks" << endl;
        return 0;
    }
    int sum = 0;
    for (int m : marks) sum += m;
    double avg = (double)sum / marks.size();
    cout << "Count: " << marks.size() << endl;
    cout << "Average: " << fixed << setprecision(2) << avg << endl;
    sort(marks.begin(), marks.end());
    cout << "Highest: " << marks.back() << endl;
    cout << "Sorted:";
    for (int m : marks) cout << " " << m;
    cout << endl;
    int above = 0;
    for (int m : marks) if (m > avg) above++;
    cout << "Above average: " << above << endl;
    return 0;
}
`,
  },
  {
    id: "PRG-L11-02", version: 1, kind: 'programming', category: "scenario", difficulty: "intermediate",
    topics: ["lab11"], marks: 12, createdAt: C, origin: 'curated',
    title: "Clinic Waiting Line with a List",
    sources: ["Lab 11 – STL: vector, list, map, iterators and algorithms (Part 2: list, Example 3: clinic waiting queue)"],
    scenario: "A clinic receptionist manages the waiting line. Ordinary patients join at the back, emergencies go straight to the front, the doctor always sees the patient at the front, and patients sometimes give up and leave from the middle of the line.",
    requirements: [
      "Keep the waiting line in a list<string>.",
      "ARRIVE <name> adds at the back; EMERGENCY <name> adds at the front; SEE prints \"Seeing <name>\" and removes the front patient, or prints \"No patients\" when the line is empty.",
      "LEAVE <name>: if the name is not in the line (check with the find algorithm), print \"<name> is not waiting\"; otherwise remove it from the list and print \"<name> left\".",
      "SHOW prints \"Queue:\" followed by the names in order, each preceded by a space, or \"Queue: empty\". Walk the list with an iterator.",
      "After k commands print \"Waiting: <n>\".",
    ],
    constraints: ["A list has no index: do not use [] on it.", "Use push_front/push_back/pop_front and remove rather than rebuilding the list."],
    inputFormat: "k, then k commands.",
    outputFormat: "The lines produced by the commands, then Waiting: <n>.",
    sampleIO: [{ input: "8\nARRIVE Ahmed\nARRIVE Bina\nEMERGENCY Danish\nSHOW\nSEE\nLEAVE Zara\nLEAVE Bina\nSHOW\n", output: "Queue: Danish Ahmed Bina\nSeeing Danish\nZara is not waiting\nBina left\nQueue: Ahmed\nWaiting: 1" }],
    tests: [
      test("sample", "8\nARRIVE Ahmed\nARRIVE Bina\nEMERGENCY Danish\nSHOW\nSEE\nLEAVE Zara\nLEAVE Bina\nSHOW\n", "Queue: Danish Ahmed Bina\nSeeing Danish\nZara is not waiting\nBina left\nQueue: Ahmed\nWaiting: 1", 3, false, "Sample input"),
      test("empty", "3\nSEE\nSHOW\nLEAVE Ali\n", "No patients\nQueue: empty\nAli is not waiting\nWaiting: 0", 2, true, "Seeing with nobody waiting"),
      test("emergencies", "7\nARRIVE Ali\nEMERGENCY Sana\nEMERGENCY Umar\nSHOW\nSEE\nSEE\nSHOW\n", "Queue: Umar Sana Ali\nSeeing Umar\nSeeing Sana\nQueue: Ali\nWaiting: 1", 2.5, true, "Several emergencies"),
      test("duplicates", "5\nARRIVE Ali\nARRIVE Ali\nARRIVE Hira\nLEAVE Ali\nSHOW\n", "Ali left\nQueue: Hira\nWaiting: 1", 1.5, true, "Duplicate names all leave"),
    ],
    rubric: [
      { id: "list", criterion: "Line stored in a list<string>", marks: 1, concept: "lab11", check: { type: 'regex', pattern: R`list\s*<\s*string\s*>\s*\w+` }, feedbackFail: "Declare list<string> line; – a list allows fast insertion at both ends." },
      { id: "front", criterion: "push_front and pop_front used", marks: 1, concept: "lab11", check: { type: 'regex', pattern: R`push_front\s*\([\s\S]*pop_front\s*\(|pop_front\s*\([\s\S]*push_front\s*\(` }, feedbackFail: "Use push_front for emergencies and pop_front when the doctor sees the next patient." },
      { id: "find-remove", criterion: "find algorithm and list::remove", marks: 1, concept: "lab11", check: { type: 'regex', pattern: R`\bfind\s*\(\s*\w+\s*\.\s*begin\s*\(\s*\)[\s\S]*\.\s*remove\s*\(|\.\s*remove\s*\([\s\S]*\bfind\s*\(\s*\w+\s*\.\s*begin` }, feedbackFail: "Check membership with find(line.begin(), line.end(), name) and take the patient out with line.remove(name)." },
    ],
    starterCode: R`#include <iostream>
#include <string>
#include <list>
#include <algorithm>
using namespace std;

// Clinic waiting line: use a list<string>.

int main() {
    // Read the input and print the required output.
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <string>
#include <list>
#include <algorithm>
using namespace std;

void show(const list<string>& q) {
    cout << "Queue:";
    if (q.empty()) cout << " empty";
    for (list<string>::const_iterator it = q.begin(); it != q.end(); ++it) cout << " " << *it;
    cout << endl;
}

int main() {
    list<string> q;
    int k;
    cin >> k;
    for (int i = 0; i < k; i++) {
        string cmd, name;
        cin >> cmd;
        if (cmd == "ARRIVE") { cin >> name; q.push_back(name); }
        else if (cmd == "EMERGENCY") { cin >> name; q.push_front(name); }
        else if (cmd == "SEE") {
            if (q.empty()) cout << "No patients" << endl;
            else { cout << "Seeing " << q.front() << endl; q.pop_front(); }
        } else if (cmd == "LEAVE") {
            cin >> name;
            if (find(q.begin(), q.end(), name) == q.end()) cout << name << " is not waiting" << endl;
            else { q.remove(name); cout << name << " left" << endl; }
        } else if (cmd == "SHOW") show(q);
    }
    cout << "Waiting: " << q.size() << endl;
    return 0;
}
`,
  },
  {
    id: "PRG-L11-03", version: 1, kind: 'programming', category: "application", difficulty: "advanced",
    topics: ["lab11"], marks: 15, createdAt: C, origin: 'curated',
    title: "Stationery Stock with a Map",
    sources: ["Lab 11 – STL: vector, list, map, iterators and algorithms (Part 3: map, “Be careful: map[key] inserts a new key”)"],
    scenario: "A university stationery shop tracks stock by item name. Staff add deliveries, record sales and look items up. Looking up an item that the shop does not sell must never create it in the stock list.",
    requirements: [
      "Keep the stock in a map<string, int> (item name → quantity).",
      "ADD <item> <qty> adds qty (ignore qty ≤ 0).",
      "SELL <item> <qty>: if the item is not stocked print \"No such item: <item>\"; if qty is more than the stock print \"Not enough <item> (have <q>)\"; otherwise subtract it, and when the quantity reaches 0 erase the item and print \"<item> sold out\".",
      "CHECK <item> prints \"<item>: <q>\" or \"<item>: not stocked\". Use find or count – reading map[item] would insert the item.",
      "REPORT prints \"Stock:\" followed by \" item=qty\" for every item in key order, or \"Stock: empty\". After k commands print \"Items: <number of items in the map>\".",
    ],
    constraints: ["Use std::map; lookups for missing items must not insert them."],
    inputFormat: "k, then k commands.",
    outputFormat: "The lines produced by the commands, then Items: <n>.",
    sampleIO: [{ input: "9\nADD pens 10\nADD files 3\nCHECK glue\nSELL glue 1\nSELL files 5\nSELL files 3\nADD pens 2\nREPORT\nCHECK pens\n", output: "glue: not stocked\nNo such item: glue\nNot enough files (have 3)\nfiles sold out\nStock: pens=12\npens: 12\nItems: 1" }],
    tests: [
      test("sample", "9\nADD pens 10\nADD files 3\nCHECK glue\nSELL glue 1\nSELL files 5\nSELL files 3\nADD pens 2\nREPORT\nCHECK pens\n", "glue: not stocked\nNo such item: glue\nNot enough files (have 3)\nfiles sold out\nStock: pens=12\npens: 12\nItems: 1", 4, false, "Sample input"),
      test("lookups", "5\nCHECK tape\nCHECK ink\nSELL ruler 2\nREPORT\nADD ink 0\n", "tape: not stocked\nink: not stocked\nNo such item: ruler\nStock: empty\nItems: 0", 3, true, "Lookups must not insert items"),
      test("order", "6\nADD zips 4\nADD ample 1\nADD maps 7\nSELL maps 7\nREPORT\nCHECK maps\n", "maps sold out\nStock: ample=1 zips=4\nmaps: not stocked\nItems: 2", 3, true, "Report is in key order"),
    ],
    rubric: [
      { id: "map", criterion: "Stock kept in a map<string, int>", marks: 1, concept: "lab11", check: { type: 'regex', pattern: R`map\s*<\s*string\s*,\s*int\s*>\s*\w+` }, feedbackFail: "Declare map<string, int> stock;" },
      { id: "safe-lookup", criterion: "Lookups use find or count", marks: 2, concept: "lab11", check: { type: 'regex', pattern: R`\.\s*(find|count)\s*\(` }, feedbackFail: "Check if a key exists with stock.count(item) or stock.find(item) != stock.end() – stock[item] would insert it." },
      { id: "erase", criterion: "Sold-out items erased from the map", marks: 1, concept: "lab11", check: { type: 'regex', pattern: R`\.\s*erase\s*\(` }, feedbackFail: "Remove an item with stock.erase(item) when its quantity reaches 0." },
      { id: "iterate", criterion: "Report walks the map using first and second", marks: 1, concept: "lab11", check: { type: 'regex', pattern: R`(\.|->)\s*first\b[\s\S]*(\.|->)\s*second\b` }, feedbackFail: "Each element of a map is a pair: print p.first (the key) and p.second (the value)." },
    ],
    starterCode: R`#include <iostream>
#include <string>
#include <map>
using namespace std;

// Stationery stock: use a map<string, int>.

int main() {
    // Read the input and print the required output.
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <string>
#include <map>
using namespace std;

int main() {
    map<string, int> stock;
    int k;
    cin >> k;
    for (int i = 0; i < k; i++) {
        string cmd, item;
        int qty;
        cin >> cmd;
        if (cmd == "ADD") {
            cin >> item >> qty;
            if (qty > 0) stock[item] += qty;
        } else if (cmd == "SELL") {
            cin >> item >> qty;
            if (stock.count(item) == 0) cout << "No such item: " << item << endl;
            else if (qty > stock[item]) cout << "Not enough " << item << " (have " << stock[item] << ")" << endl;
            else {
                stock[item] -= qty;
                if (stock[item] == 0) { stock.erase(item); cout << item << " sold out" << endl; }
            }
        } else if (cmd == "CHECK") {
            cin >> item;
            map<string, int>::iterator it = stock.find(item);
            if (it == stock.end()) cout << item << ": not stocked" << endl;
            else cout << item << ": " << it->second << endl;
        } else if (cmd == "REPORT") {
            if (stock.empty()) cout << "Stock: empty" << endl;
            else {
                cout << "Stock:";
                for (auto& p : stock) cout << " " << p.first << "=" << p.second;
                cout << endl;
            }
        }
    }
    cout << "Items: " << stock.size() << endl;
    return 0;
}
`,
  },
  {
    id: "PRG-L11-04", version: 1, kind: 'programming', category: "mixed", difficulty: "exam",
    topics: ["lab11", "lab12", "lab01"], marks: 20, createdAt: C, origin: 'curated',
    title: "Hackathon Leaderboard",
    sources: ["Lab 11 – STL: vector, list, map, iterators and algorithms", "Lab 12 – exception handling", "Lab 01 – classes and objects"],
    scenario: "A campus hackathon shows a live leaderboard. Teams register, earn points for each problem they solve and can withdraw. Judges ask for the top teams at any time. Wrong commands from the judges (duplicate teams, unknown teams, negative points) must be reported without stopping the board.",
    requirements: [
      "Write class Team with private name and score (starting at 0), getters, and addPoints(int).",
      "Write class Leaderboard that keeps the teams in a vector<Team> and a map<string, int> from team name to the number of problems solved.",
      "add(name) throws invalid_argument(\"duplicate team <name>\") for an existing name; score(name, pts) throws invalid_argument(\"points must be positive\") when pts ≤ 0 and out_of_range(\"unknown team <name>\") for an unknown team, otherwise adds the points and counts one more solved problem; drop(name) removes the team from both containers using vector::erase with an iterator (out_of_range for an unknown team).",
      "top(k) prints the best k teams (or all, if fewer) as \"<rank>. <name> <score> (<solved> solved)\", sorted by score (highest first) and then by name (A–Z), using sort with a comparison function. The stored order must not change.",
      "main() reads k commands (TEAM name, SCORE name pts, DROP name, TOP n). Catch out_of_range and print \"Not found: <what()>\"; catch any other standard exception and print \"Rejected: <what()>\". Finally print \"Teams: <count>\".",
    ],
    constraints: ["Use vector, map and the sort algorithm.", "Catch exceptions by reference, the more specific handler first."],
    inputFormat: "k, then k commands.",
    outputFormat: "The lines produced by the commands, then Teams: <count>.",
    sampleIO: [{ input: "10\nTEAM Falcons\nTEAM Owls\nTEAM Falcons\nSCORE Owls 30\nSCORE Falcons 30\nSCORE Hawks 10\nSCORE Owls -5\nTOP 5\nDROP Owls\nTOP 1\n", output: "Rejected: duplicate team Falcons\nNot found: unknown team Hawks\nRejected: points must be positive\n1. Falcons 30 (1 solved)\n2. Owls 30 (1 solved)\n1. Falcons 30 (1 solved)\nTeams: 1" }],
    tests: [
      test("sample", "10\nTEAM Falcons\nTEAM Owls\nTEAM Falcons\nSCORE Owls 30\nSCORE Falcons 30\nSCORE Hawks 10\nSCORE Owls -5\nTOP 5\nDROP Owls\nTOP 1\n", "Rejected: duplicate team Falcons\nNot found: unknown team Hawks\nRejected: points must be positive\n1. Falcons 30 (1 solved)\n2. Owls 30 (1 solved)\n1. Falcons 30 (1 solved)\nTeams: 1", 5, false, "Sample input"),
      test("ranking", "9\nTEAM Cobras\nTEAM Ants\nTEAM Bees\nSCORE Bees 20\nSCORE Ants 10\nSCORE Ants 10\nSCORE Cobras 5\nTOP 3\nTOP 2\n", "1. Ants 20 (2 solved)\n2. Bees 20 (1 solved)\n3. Cobras 5 (1 solved)\n1. Ants 20 (2 solved)\n2. Bees 20 (1 solved)\nTeams: 3", 4, true, "Ties broken by name, several solves"),
      test("drop", "6\nDROP Ghosts\nTEAM Lynx\nSCORE Lynx 0\nDROP Lynx\nTOP 3\nSCORE Lynx 4\n", "Not found: unknown team Ghosts\nRejected: points must be positive\nNot found: unknown team Lynx\nTeams: 0", 4, true, "Dropping unknown and known teams"),
    ],
    rubric: [
      { id: "containers", criterion: "vector<Team> and map<string, int>", marks: 1.5, concept: "lab11", check: { type: 'regex', pattern: R`vector\s*<\s*Team\s*>[\s\S]*map\s*<\s*string\s*,\s*int\s*>|map\s*<\s*string\s*,\s*int\s*>[\s\S]*vector\s*<\s*Team\s*>` }, feedbackFail: "Store teams in vector<Team> and the solved counts in map<string, int>." },
      { id: "sort-cmp", criterion: "sort with a comparison function", marks: 1.5, concept: "lab11", check: { type: 'regex', pattern: R`\bsort\s*\([^;]*,[^;]*,\s*\w+\s*\)` }, feedbackFail: "Sort a copy with sort(v.begin(), v.end(), ranksHigher); where bool ranksHigher(const Team& a, const Team& b) decides the order." },
      { id: "erase", criterion: "vector::erase with an iterator", marks: 1, concept: "lab11", check: { type: 'regex', pattern: R`\.\s*erase\s*\(` }, feedbackFail: "Remove a team with teams.erase(it); where it points at that team." },
      { id: "throws", criterion: "Throws invalid_argument and out_of_range", marks: 1.5, concept: "lab12", check: { type: 'regex', pattern: R`throw\s+(std\s*::\s*)?invalid_argument[\s\S]*throw\s+(std\s*::\s*)?out_of_range|throw\s+(std\s*::\s*)?out_of_range[\s\S]*throw\s+(std\s*::\s*)?invalid_argument` }, feedbackFail: "Signal bad commands with throw invalid_argument(...) and throw out_of_range(...)." },
      { id: "catch-order", criterion: "out_of_range caught by reference before exception", marks: 1.5, concept: "lab12", check: { type: 'regex', pattern: R`catch\s*\(\s*const\s+(std\s*::\s*)?out_of_range\s*&[\s\S]*catch\s*\(\s*const\s+(std\s*::\s*)?exception\s*&` }, feedbackFail: "catch (const out_of_range& e) must come before catch (const exception& e), otherwise the general handler catches everything." },
    ],
    starterCode: R`#include <iostream>
#include <string>
#include <vector>
#include <map>
#include <algorithm>
#include <stdexcept>
using namespace std;

// Hackathon leaderboard: write Team and Leaderboard here.

int main() {
    // Read the input and print the required output.
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <string>
#include <vector>
#include <map>
#include <algorithm>
#include <stdexcept>
using namespace std;

class Team {
    string name;
    int score;
public:
    Team(string n) : name(n), score(0) {}
    string getName() const { return name; }
    int getScore() const { return score; }
    void addPoints(int p) { score += p; }
};

bool ranksHigher(const Team& a, const Team& b) {
    if (a.getScore() != b.getScore()) return a.getScore() > b.getScore();
    return a.getName() < b.getName();
}

class Leaderboard {
    vector<Team> teams;
    map<string, int> solved;   // team name -> problems solved
    vector<Team>::iterator locate(const string& name) {
        for (vector<Team>::iterator it = teams.begin(); it != teams.end(); ++it)
            if (it->getName() == name) return it;
        throw out_of_range("unknown team " + name);
    }
public:
    void add(const string& name) {
        for (const Team& t : teams) if (t.getName() == name) throw invalid_argument("duplicate team " + name);
        teams.push_back(Team(name));
        solved[name] = 0;
    }
    void score(const string& name, int pts) {
        if (pts <= 0) throw invalid_argument("points must be positive");
        locate(name)->addPoints(pts);
        solved[name]++;
    }
    void drop(const string& name) {
        teams.erase(locate(name));
        solved.erase(name);
    }
    void top(int k) {
        vector<Team> sorted = teams;
        sort(sorted.begin(), sorted.end(), ranksHigher);
        if (k > (int)sorted.size()) k = sorted.size();
        for (int i = 0; i < k; i++)
            cout << i + 1 << ". " << sorted[i].getName() << " " << sorted[i].getScore() << " (" << solved[sorted[i].getName()] << " solved)" << endl;
    }
    int size() const { return teams.size(); }
};

int main() {
    Leaderboard board;
    int k;
    cin >> k;
    for (int i = 0; i < k; i++) {
        string cmd, name;
        cin >> cmd;
        try {
            if (cmd == "TEAM") { cin >> name; board.add(name); }
            else if (cmd == "SCORE") { int p; cin >> name >> p; board.score(name, p); }
            else if (cmd == "DROP") { cin >> name; board.drop(name); }
            else if (cmd == "TOP") { int n; cin >> n; board.top(n); }
        } catch (const out_of_range& e) {
            cout << "Not found: " << e.what() << endl;
        } catch (const exception& e) {
            cout << "Rejected: " << e.what() << endl;
        }
    }
    cout << "Teams: " << board.size() << endl;
    return 0;
}
`,
  },
  {
    id: "PRG-L03-02", version: 1, kind: 'programming', category: "debugging", difficulty: "easy",
    topics: ["lab03"], marks: 8, createdAt: C, origin: 'curated',
    title: "Gym Lockers – Fix the Constructor Bugs",
    sources: ["Lab 03 – constructors, static member functions and destructors"],
    scenario: "A gym assigns lockers to members for one visit at a time. A spare locker is always kept ready. The program compiles, but the locker numbers and owners print as garbage and the count of lockers in use keeps growing. Find and fix the three bugs in the class without changing main().",
    requirements: [
      "The default constructor must create locker 0 owned by \"none\".",
      "The parameterised constructor Locker(int number, string owner) must store its arguments in the data members (the parameters have the same names as the members).",
      "The destructor must decrease the number of lockers in use before printing \"Locker <number> emptied\".",
      "Do not change main() or the output format.",
    ],
    constraints: ["Keep the parameter names number and owner; use this-> or a member initialiser list to reach the members."],
    inputFormat: "n, then n lines: lockerNumber ownerName.",
    outputFormat: "As printed by main().",
    sampleIO: [{ input: "2\n14 Ayesha\n7 Hamid\n", output: "Locker 0: none\nLocker 14: Ayesha\nIn use: 2\nLocker 14 emptied\nLocker 7: Hamid\nIn use: 2\nLocker 7 emptied\nIn use at closing: 1\nLocker 0 emptied" }],
    tests: [
      test("sample", "2\n14 Ayesha\n7 Hamid\n", "Locker 0: none\nLocker 14: Ayesha\nIn use: 2\nLocker 14 emptied\nLocker 7: Hamid\nIn use: 2\nLocker 7 emptied\nIn use at closing: 1\nLocker 0 emptied", 2, false, "Sample input"),
      test("none", "0\n", "Locker 0: none\nIn use at closing: 1\nLocker 0 emptied", 1.5, true, "Only the spare locker"),
      test("three", "3\n1 Sana\n2 Bilal\n3 Rafay\n", "Locker 0: none\nLocker 1: Sana\nIn use: 2\nLocker 1 emptied\nLocker 2: Bilal\nIn use: 2\nLocker 2 emptied\nLocker 3: Rafay\nIn use: 2\nLocker 3 emptied\nIn use at closing: 1\nLocker 0 emptied", 1.5, true, "Three visits"),
    ],
    rubric: [
      { id: "shadow", criterion: "Parameterised constructor stores its arguments (this-> or initialiser list)", marks: 1, concept: "lab03", check: { type: 'regex', pattern: R`this\s*->\s*number\s*=\s*number|:\s*number\s*\(\s*number\s*\)` }, feedbackFail: "number = number; assigns the parameter to itself. Write this->number = number; or use an initialiser list : number(number), owner(owner)." },
      { id: "default", criterion: "Default constructor initialises number and owner", marks: 1, concept: "lab03", check: { type: 'regex', pattern: R`Locker\s*\(\s*\)\s*:\s*number\s*\(\s*0\s*\)\s*,\s*owner\s*\(|Locker\s*\(\s*\)\s*\{[^}]*number\s*=\s*0` }, feedbackFail: "The default constructor left number and owner uninitialised: Locker() : number(0), owner(\"none\") { ... }" },
      { id: "dtor", criterion: "Destructor decrements the in-use counter", marks: 1, concept: "lab03", check: { type: 'regex', pattern: R`~\s*Locker\s*\(\s*\)\s*\{[^}]*inUse\s*--|~\s*Locker\s*\(\s*\)\s*\{[^}]*--\s*inUse` }, feedbackFail: "Each locker that is emptied must decrease inUse in ~Locker()." },
    ],
    starterCode: R`#include <iostream>
#include <string>
using namespace std;

class Locker {
    int number;
    string owner;
    static int inUse;
public:
    Locker() { inUse++; }
    Locker(int number, string owner) {
        number = number;
        owner = owner;
        inUse++;
    }
    ~Locker() {
        cout << "Locker " << number << " emptied" << endl;
    }
    void show() const { cout << "Locker " << number << ": " << owner << endl; }
    static int count() { return inUse; }
};

int Locker::inUse = 0;

int main() {
    int n;
    cin >> n;
    Locker spare;
    spare.show();
    for (int i = 0; i < n; i++) {
        int num;
        string name;
        cin >> num >> name;
        Locker l(num, name);
        l.show();
        cout << "In use: " << Locker::count() << endl;
    }
    cout << "In use at closing: " << Locker::count() << endl;
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <string>
using namespace std;

class Locker {
    int number;
    string owner;
    static int inUse;
public:
    Locker() : number(0), owner("none") { inUse++; }
    Locker(int number, string owner) {
        this->number = number;
        this->owner = owner;
        inUse++;
    }
    ~Locker() {
        inUse--;
        cout << "Locker " << number << " emptied" << endl;
    }
    void show() const { cout << "Locker " << number << ": " << owner << endl; }
    static int count() { return inUse; }
};

int Locker::inUse = 0;

int main() {
    int n;
    cin >> n;
    Locker spare;
    spare.show();
    for (int i = 0; i < n; i++) {
        int num;
        string name;
        cin >> num >> name;
        Locker l(num, name);
        l.show();
        cout << "In use: " << Locker::count() << endl;
    }
    cout << "In use at closing: " << Locker::count() << endl;
    return 0;
}
`,
  },
  {
    id: "OUT-CTR-01", version: 1, kind: 'output', category: "output", difficulty: "intermediate",
    topics: ["ctor-dtor", "relationships"], marks: 4, createdAt: C, origin: 'curated',
    title: "Members, scopes and destruction order",
    sources: ["Lab 03 – constructors, static member functions and destructors", "Lab 05 – inheritance access control, constructor/destructor order, association, aggregation, composition"],
    prompt: 'Write the exact output of this program. If a line is empty, leave it empty.',
    code: R`#include <iostream>
using namespace std;

class Engine {
public:
    Engine() { cout << "Engine built" << endl; }
    ~Engine() { cout << "Engine scrapped" << endl; }
};

class Car {
    Engine engine;
    int id;
public:
    Car(int i) : id(i) { cout << "Car " << id << " built" << endl; }
    ~Car() { cout << "Car " << id << " scrapped" << endl; }
};

void testDrive() {
    Car c(3);
    cout << "Driving" << endl;
}

int main() {
    Car a(1);
    {
        Car b(2);
    }
    testDrive();
    cout << "End of main" << endl;
    return 0;
}
`,
    expectedOutput: "Engine built\nCar 1 built\nEngine built\nCar 2 built\nCar 2 scrapped\nEngine scrapped\nEngine built\nCar 3 built\nDriving\nCar 3 scrapped\nEngine scrapped\nEnd of main\nCar 1 scrapped\nEngine scrapped",
    explanation: "A member object is constructed before the body of its owner's constructor runs (Engine built, then Car n built) and destroyed after the owner's destructor body (Car n scrapped, then Engine scrapped). Local objects are destroyed when their scope ends: b at the end of the inner block, c when testDrive() returns, and a after \"End of main\".",
  },
  {
    id: "OUT-INH-01", version: 1, kind: 'output', category: "output", difficulty: "advanced",
    topics: ["inheritance"], marks: 4, createdAt: C, origin: 'curated',
    title: "Virtual inheritance and the diamond",
    sources: ["Week 7_1 lecture – diamond problem and virtual inheritance", "Lab 07 Part B – the diamond problem"],
    prompt: 'Write the exact output of this program. If a line is empty, leave it empty.',
    code: R`#include <iostream>
using namespace std;

class Device {
public:
    int serial;
    Device() : serial(0) { cout << "Device" << endl; }
    Device(int s) : serial(s) { cout << "Device " << s << endl; }
};

class Printer : virtual public Device {
public:
    Printer() : Device(1) { cout << "Printer" << endl; }
};

class Scanner : virtual public Device {
public:
    Scanner() : Device(2) { cout << "Scanner" << endl; }
};

class Copier : public Printer, public Scanner {
public:
    Copier() : Device(9) { cout << "Copier" << endl; }
};

int main() {
    Copier c;
    cout << "Serial " << c.serial << endl;
    Printer p;
    cout << "Serial " << p.serial << endl;
    return 0;
}
`,
    expectedOutput: "Device 9\nPrinter\nScanner\nCopier\nSerial 9\nDevice 1\nPrinter\nSerial 1",
    explanation: "With virtual inheritance Copier contains one shared Device. The most-derived class constructs a virtual base, so Copier's initialiser Device(9) is used and the Device(1)/Device(2) calls in Printer and Scanner are ignored; virtual bases are built first, then Printer, Scanner and Copier in declaration order. A stand-alone Printer is itself the most-derived class, so its own Device(1) runs.",
  },
  {
    id: "OUT-STL-01", version: 1, kind: 'output', category: "output", difficulty: "intermediate",
    topics: ["stl"], marks: 4, createdAt: C, origin: 'curated',
    title: "vector, list and map operations",
    sources: ["Lab 11 – STL: vector, list, map, iterators and algorithms", "STL lecture"],
    prompt: 'Write the exact output of this program. If a line is empty, leave it empty.',
    code: R`#include <iostream>
#include <string>
#include <vector>
#include <list>
#include <map>
#include <algorithm>
using namespace std;

int main() {
    vector<int> v = {40, 10, 30, 20};
    v.push_back(5);
    sort(v.begin(), v.end());
    cout << v.front() << " " << v.back() << " " << v.size() << endl;

    list<string> l;
    l.push_back("B");
    l.push_front("A");
    l.push_back("C");
    l.remove("B");
    for (const string& s : l) cout << s;
    cout << endl;

    map<int, string> m;
    m[3] = "three";
    m[1] = "one";
    cout << m.size() << " ";
    cout << "[" << m[2] << "] ";
    cout << m.size() << " " << m.count(5) << endl;
    for (auto& p : m) cout << p.first;
    cout << endl;
    return 0;
}
`,
    expectedOutput: "5 40 5\nAC\n2 [] 3 0\n123",
    explanation: "After push_back(5) and sort the vector is 5 10 20 30 40: front 5, back 40, size 5. The list becomes A B C and remove(\"B\") leaves AC. The map holds keys 1 and 3 (size 2); reading m[2] inserts key 2 with an empty string, so the size becomes 3; count(5) is 0. A map iterates in key order: 1 2 3.",
  },
  {
    id: 'MCQ-OOP-01', version: 1, kind: 'mcq', category: 'conceptual', difficulty: 'easy', topics: ['oop-basics'], marks: 2, createdAt: C, origin: 'curated',
    title: 'Class versus object', sources: ['Course outline weeks 1–2', 'Lab 01 – classes and objects'],
    prompt: 'Which statement best describes the relationship between a class and an object in C++?',
    options: [
      'A class is a blueprint that defines data members and member functions; an object is an instance of the class with its own values for those data members.',
      'An object is a blueprint and a class is created from it at run time.',
      'A class and an object are the same thing; the words are interchangeable.',
      'A class stores data only, while an object stores functions only.',
    ],
    answer: 0,
    explanation: 'A class is a user-defined type (the design). Each object created from it has its own copy of the non-static data members and shares the member functions. Objects exist at run time; the class is a compile-time description.',
  },
  {
    id: 'MCQ-OOP-02', version: 1, kind: 'mcq', category: 'debugging', difficulty: 'easy', topics: ['oop-basics'], marks: 2, createdAt: C, origin: 'curated',
    title: 'Defining a member function outside the class', sources: ['Lab 01 – member functions defined outside the class', 'Lab 02 – scope resolution operator'],
    prompt: 'class Lamp declares void turnOn(); inside the class. Which definition, written after the class, compiles and defines that member function?',
    options: ['void Lamp::turnOn() { on = true; }', 'void turnOn() { on = true; }', 'Lamp::void turnOn() { on = true; }', 'void Lamp.turnOn() { on = true; }'],
    answer: 0,
    explanation: 'A member function defined outside its class is named with the scope resolution operator: return type, then ClassName::functionName. Without Lamp:: the compiler sees an unrelated free function, which cannot use the member on.',
  },
  {
    id: 'MCQ-STA-01', version: 1, kind: 'mcq', category: 'application', difficulty: 'intermediate', topics: ['access-static'], marks: 2, createdAt: C, origin: 'curated',
    title: 'A static data member is shared', sources: ['Static members lecture', 'Lab 02 – static data members'],
    prompt: 'class Ticket { public: static int sold; Ticket() { sold++; } }; and int Ticket::sold = 0;. After Ticket a, b; Ticket c; what is Ticket::sold, and how many copies of sold exist?',
    options: ['3, and there is one copy shared by all Ticket objects', '1, because each object has its own copy', '3, and there are three copies (one per object)', '0, because static members cannot be changed in a constructor'],
    answer: 0,
    explanation: 'A static data member belongs to the class, not to any object: there is exactly one copy, defined once outside the class. Every constructor call increments the same variable, so after three objects it is 3.',
  },
  {
    id: 'MCQ-CTR-01', version: 1, kind: 'mcq', category: 'debugging', difficulty: 'intermediate', topics: ['ctor-dtor'], marks: 2, createdAt: C, origin: 'curated',
    title: 'The missing default constructor', sources: ['Lab 03 – constructors', 'Course outline week 3'],
    prompt: 'class Room { int seats; public: Room(int s) : seats(s) {} }; Why does the statement Room r; fail to compile?',
    options: [
      'Because a class that declares any constructor no longer gets the compiler-generated default constructor, and Room has no constructor taking no arguments.',
      'Because seats is private.',
      'Because the destructor is missing.',
      'Because objects must always be created with new.',
    ],
    answer: 0,
    explanation: 'The compiler only writes a default constructor when the class declares no constructor at all. Room declares Room(int), so Room r; needs a constructor with no arguments that does not exist. Add Room() or give s a default value: Room(int s = 0).',
  },
  {
    id: 'MCQ-INH-01', version: 1, kind: 'mcq', category: 'conceptual', difficulty: 'intermediate', topics: ['inheritance'], marks: 2, createdAt: C, origin: 'curated',
    title: 'Protected inheritance', sources: ['Lab 05 – inheritance access control', 'Inheritance lectures'],
    prompt: 'class Base { public: int a; protected: int b; private: int c; }; class Derived : protected Base { };. In Derived, what is the access level of a and b, and can Derived use c?',
    options: [
      'a and b are both protected in Derived; c is not accessible in Derived.',
      'a stays public, b becomes private; c is protected.',
      'a, b and c all become protected.',
      'a becomes private, b stays protected; c is accessible through this.',
    ],
    answer: 0,
    explanation: 'With protected inheritance, public and protected base members both become protected in the derived class. Private base members are never accessible in a derived class, whatever the inheritance mode.',
  },
  {
    id: 'MCQ-INH-02', version: 1, kind: 'mcq', category: 'conceptual', difficulty: 'advanced', topics: ['inheritance'], marks: 2, createdAt: C, origin: 'curated',
    title: 'The diamond problem', sources: ['Week 7_1 lecture – diamond problem', 'Lab 07 Part B – the diamond problem'],
    prompt: 'class A { public: int x; }; class B : public A {}; class C : public A {}; class D : public B, public C {};. Why is d.x ambiguous for D d;, and what fixes it?',
    options: [
      'D contains two A subobjects (one through B, one through C); declaring B and C with virtual public A makes them share a single A.',
      'x is private in A; making it public fixes it.',
      'Multiple inheritance is not allowed in C++; D must inherit from one class only.',
      'D needs a virtual destructor.',
    ],
    answer: 0,
    explanation: 'Without virtual inheritance B and C each carry their own A, so D has two copies of x and the compiler cannot choose. With class B : virtual public A and class C : virtual public A, D has one shared A subobject and d.x is unambiguous.',
  },
  {
    id: 'MCQ-REL-01', version: 1, kind: 'mcq', category: 'application', difficulty: 'easy', topics: ['relationships'], marks: 2, createdAt: C, origin: 'curated',
    title: 'Aggregation or composition?', sources: ['Assignment 2 – association, aggregation, composition', 'Lab 05 – object relationships'],
    prompt: 'A Department keeps pointers to Professor objects that are created elsewhere; closing the department does not delete the professors. A House contains Room member objects that are destroyed with the house. Which pair is correct?',
    options: ['Department–Professor is aggregation; House–Room is composition', 'Both are composition', 'Department–Professor is composition; House–Room is aggregation', 'Both are inheritance (is-a)'],
    answer: 0,
    explanation: 'Aggregation is a has-a relationship where the parts can exist independently (the department only uses professors). Composition is a stronger has-a: the whole owns the parts and they share its lifetime (rooms are member objects of the house).',
  },
  {
    id: 'MCQ-CPY-01', version: 1, kind: 'mcq', category: 'conceptual', difficulty: 'intermediate', topics: ['copying'], marks: 2, createdAt: C, origin: 'curated',
    title: 'When the copy constructor runs', sources: ['Copy_Shallow_Deep lecture', 'Lab 12 Part 1 – copying objects'],
    prompt: 'For class Box with a copy constructor, which of these does NOT call the copy constructor?',
    options: ['b2 = b1; where b2 already exists', 'Box b2 = b1;', 'Box b2(b1);', 'Passing b1 by value to void show(Box b)'],
    answer: 0,
    explanation: 'Box b2 = b1; and Box b2(b1); create a new object from an existing one, and pass-by-value creates a new parameter object: all three use the copy constructor. Assigning to an object that already exists uses the copy assignment operator, operator=.',
  },
  {
    id: 'MCQ-STL-01', version: 1, kind: 'mcq', category: 'debugging', difficulty: 'intermediate', topics: ['stl'], marks: 2, createdAt: C, origin: 'curated',
    title: 'Reading a missing map key', sources: ['Lab 11 – map (“Be careful: map[key] inserts a new key”)', 'STL lecture'],
    prompt: 'map<int, string> names = {{101, "Ali"}}; if (names[105] == "") cout << "missing"; cout << names.size();. What is printed, and why?',
    options: [
      'missing2 – names[105] inserts key 105 with an empty string, so the map grows to 2 elements',
      'missing1 – reading a key never changes the map',
      'The program throws out_of_range because key 105 does not exist',
      '1 – the condition is false because 105 is not a key',
    ],
    answer: 0,
    explanation: 'operator[] on a map inserts a default value for a missing key and returns a reference to it. To test for a key without inserting it, use names.count(105) or names.find(105) != names.end().',
  },
  {
    id: 'MCQ-STL-02', version: 1, kind: 'mcq', category: 'conceptual', difficulty: 'easy', topics: ['stl'], marks: 2, createdAt: C, origin: 'curated',
    title: 'Choosing a container', sources: ['Lab 11 – vector or list?', 'STL lecture'],
    prompt: 'A program must read items by position (item number i) very often and only ever adds new items at the end. Which STL container suits it best?',
    options: ['vector', 'list', 'map', 'Any container: they all support fast indexing with []'],
    answer: 0,
    explanation: 'A vector stores elements contiguously, supports fast access by index with [] and fast push_back. A list has no index (no []) and is best for many insertions and removals in the middle or at the front; a map looks values up by key.',
  },
  {
    id: 'SHT-INH-01', version: 1, kind: 'short', category: 'conceptual', difficulty: 'advanced', topics: ['inheritance'], marks: 5, createdAt: C, origin: 'curated',
    title: 'Types of inheritance and the diamond problem', sources: ['Inheritance lectures', 'Week 7_1 lecture – diamond problem', 'Lab 04'],
    prompt: 'Name the types of inheritance in C++ with a one-line example of each idea, then explain the diamond problem and how virtual inheritance solves it. (5 marks)',
    keyPoints: [
      { point: 'Single and multilevel inheritance', marks: 1, keywords: [['single'], ['multilevel', 'multi-level']] },
      { point: 'Hierarchical and multiple inheritance', marks: 1, keywords: [['hierarchical'], ['multiple']] },
      { point: 'Diamond: two intermediate classes derive from the same base and one class derives from both', marks: 1, keywords: [['diamond'], ['two', 'both']] },
      { point: 'Result: two copies of the base subobject, so members are ambiguous', marks: 1, keywords: [['copies', 'copy', 'duplicate', 'twice'], ['ambigu']] },
      { point: 'Fix: virtual inheritance gives one shared base subobject', marks: 1, keywords: [['virtual'], ['one', 'single', 'shared', 'share']] },
    ],
    modelAnswer: 'Single inheritance: one derived class from one base (Car from Vehicle). Multilevel: a chain (Puppy from Dog from Animal). Hierarchical: several classes from one base (Circle and Square from Shape). Multiple: one class from two bases (Copier from Printer and Scanner); combining them gives hybrid inheritance. The diamond problem happens when two intermediate classes derive from the same base and a class derives from both of them: the bottom class then holds two copies of the base subobject, so using a base member is ambiguous. Virtual inheritance (class Printer : virtual public Device) makes the intermediate classes share one single base subobject, so there is only one copy.',
  },
  {
    id: 'SHT-STL-01', version: 1, kind: 'short', category: 'application', difficulty: 'intermediate', topics: ['stl'], marks: 4, createdAt: C, origin: 'curated',
    title: 'vector, list or map', sources: ['Lab 11 – vector, list and map', 'STL lecture'],
    prompt: 'For each container – vector, list and map – state one property and one situation where you would choose it. Mention what an iterator is. (4 marks)',
    keyPoints: [
      { point: 'vector: index access with [] / contiguous, fast push_back at the end', marks: 1, keywords: [['vector'], ['index', '[]', 'position', 'contiguous', 'push_back', 'random access']] },
      { point: 'list: no index, fast insertion and removal anywhere / at the front', marks: 1, keywords: [['list'], ['insert', 'remov', 'push_front', 'front', 'middle']] },
      { point: 'map: key–value pairs with unique sorted keys, look up by key', marks: 1, keywords: [['map'], ['key']] },
      { point: 'An iterator points to an element and moves through a container (begin/end)', marks: 1, keywords: [['iterator'], ['point', 'begin', 'traverse', 'move', 'walk', 'element']] },
    ],
    modelAnswer: 'A vector stores elements contiguously, so it supports index access with [] and fast push_back; choose it for a list of marks read by position. A list has no index but allows fast insertion and removal at the front or in the middle (push_front, remove); choose it for a clinic waiting line. A map stores key–value pairs with unique keys kept in sorted order and looks values up by key; choose it for roll number to name. An iterator is an object that points to an element of a container and moves through it from begin() to end().',
  },
];
