// Output-prediction questions. Every expectedOutput is verified by compiling and running the program (validator: output-verified).
const R = String.raw;
const C = '2026-12-19';
// Multi-topic programs are filed under the mixed-topic category.
const MIXED = new Set(['OUT-MIX-01', 'OUT-HID-01']);
const out = (id, difficulty, topics, marks, title, sources, code, expectedOutput, explanation) => ({
  id, version: 1, kind: 'output', category: MIXED.has(id) ? 'mixed' : 'output', difficulty, topics, marks, createdAt: C, origin: 'curated',
  title, sources, prompt: 'Write the exact output of this program. If a line is empty, leave it empty.', code, expectedOutput, explanation,
});

export default [
  out('OUT-OVR-01', 'intermediate', ['polymorphism'], 4, 'Virtual, non-virtual and sliced calls',
    ['Lab 06 – upcasting and virtual functions', 'Lab 07 Part B – v-tables'],
    R`#include <iostream>
using namespace std;

class Animal {
public:
    void name() { cout << "Animal "; }
    virtual void sound() { cout << "..." << endl; }
};

class Dog : public Animal {
public:
    void name() { cout << "Dog "; }
    void sound() override { cout << "Woof" << endl; }
};

int main() {
    Dog d;
    Animal* p = &d;
    Animal& r = d;
    p->name(); p->sound();
    r.name(); r.sound();
    d.name(); d.sound();
    Animal a = d;
    a.name(); a.sound();
    return 0;
}
`,
    'Animal Woof\nAnimal Woof\nDog Woof\nAnimal ...',
    'name() is not virtual, so through Animal* and Animal& the static type decides (Animal). sound() is virtual, so the dynamic type decides (Dog). Animal a = d copies only the Animal part (slicing): a is a real Animal, so both calls use Animal versions.'),
  out('OUT-OVR-02', 'intermediate', ['ctor-dtor', 'inheritance', 'polymorphism'], 4, 'Construction and destruction order',
    ['Lab 05 – constructor/destructor order in inheritance', 'Polymorphism lecture – virtual destructors'],
    R`#include <iostream>
using namespace std;

class Base {
public:
    Base() { cout << "B+ "; }
    virtual ~Base() { cout << "B- "; }
};
class Mid : public Base {
public:
    Mid() { cout << "M+ "; }
    ~Mid() { cout << "M- "; }
};
class Top : public Mid {
public:
    Top() { cout << "T+ "; }
    ~Top() { cout << "T- "; }
};

int main() {
    Base* p = new Top;
    cout << endl;
    delete p;
    cout << endl;
    Mid m;
    cout << endl;
    return 0;
}
`,
    'B+ M+ T+\nT- M- B-\nB+ M+\nM- B-',
    'Constructors run from base to derived; destructors in the reverse order. Because ~Base() is virtual, delete p runs ~Top, ~Mid, ~Base. The local m is destroyed when main returns, after the last endl, so its line has no newline.'),
  out('OUT-HID-01', 'advanced', ['polymorphism', 'inheritance'], 4, 'Hidden overloads and qualified calls',
    ['Lab 06 Part B – method hiding', 'week 4 lecture – name hiding'],
    R`#include <iostream>
using namespace std;

class Printer {
public:
    void print(int x) { cout << "int " << x << endl; }
    void print(double x) { cout << "double " << x << endl; }
};

class Fancy : public Printer {
public:
    void print(double x) { cout << "fancy " << x << endl; }
};

int main() {
    Fancy f;
    f.print(3);
    f.print(2.5);
    f.Printer::print(3);
    Printer& p = f;
    p.print(2.5);
    return 0;
}
`,
    'fancy 3\nfancy 2.5\nint 3\ndouble 2.5',
    'Fancy::print(double) hides BOTH Printer::print overloads, so f.print(3) converts 3 to double and calls Fancy\'s version. f.Printer::print(3) explicitly selects the base class and its int overload. Through Printer& the base functions are visible and they are not virtual, so Printer::print(double) runs.'),
  out('OUT-FOV-01', 'intermediate', ['polymorphism'], 4, 'Choosing the overload',
    ['Lab 06 Part A – function overloading'],
    R`#include <iostream>
using namespace std;

void show(int x) { cout << "int:" << x << endl; }
void show(double x) { cout << "double:" << x << endl; }
void show(char x) { cout << "char:" << x << endl; }
void show(const char* s) { cout << "text:" << s << endl; }
void show(int a, int b) { cout << "pair:" << a << "," << b << endl; }

int main() {
    show(7);
    show(7.0);
    show('7');
    show("7");
    show(7, 8);
    show(7.5f);
    show(true);
    return 0;
}
`,
    'int:7\ndouble:7\nchar:7\ntext:7\npair:7,8\ndouble:7.5\nint:1',
    '7 is int, 7.0 is double (printed as 7 by default), \'7\' is char, "7" is const char*. A float is promoted to double, and bool is promoted to int (true → 1).'),
  out('OUT-TPL-01', 'intermediate', ['memory-templates'], 4, 'Function template deduction',
    ['Lab 09 – function templates', 'week 10 part 2 lecture'],
    R`#include <iostream>
#include <string>
using namespace std;

template <typename T>
T twice(T x) { return x + x; }

template <typename T, typename U>
void showPair(T a, U b) { cout << a << "|" << b << endl; }

int main() {
    cout << twice(4) << endl;
    cout << twice(1.25) << endl;
    cout << twice<int>(2.9) << endl;
    cout << twice(string("ab")) << endl;
    showPair(1, 'x');
    showPair<double, int>(3, 4.7);
    return 0;
}
`,
    '8\n2.5\n4\nabab\n1|x\n3|4',
    'T is deduced from the argument. twice<int>(2.9) forces T = int, so 2.9 becomes 2 and the result is 4. For strings, + concatenates. showPair<double, int>(3, 4.7) converts 3 to double (printed 3) and 4.7 to int (4).'),
  out('OUT-TPL-02', 'easy', ['memory-templates'], 3, 'One class template, three types',
    ['Lab 09 – class templates'],
    R`#include <iostream>
#include <string>
using namespace std;

template <typename T>
class Counter {
    T value;
    int changes;
public:
    Counter(T v) : value(v), changes(0) {}
    void add(T x) { value = value + x; changes++; }
    void show() const { cout << value << " (" << changes << ")" << endl; }
};

int main() {
    Counter<int> a(5);
    Counter<double> b(0.5);
    Counter<string> c("go");
    a.add(3); a.add(-10);
    b.add(1.25);
    c.add("al"); c.add("!");
    a.show(); b.show(); c.show();
    return 0;
}
`,
    '-2 (2)\n1.75 (1)\ngoal! (2)',
    'Each Counter<T> is a separate class generated by the compiler. 5 + 3 − 10 = −2; 0.5 + 1.25 = 1.75; for string, + appends: "go" + "al" + "!" = "goal!".'),
  out('OUT-OPO-01', 'advanced', ['operator-overloading'], 4, 'Prefix and postfix increment',
    ['Lab 08 – operator overloading (++ prefix/postfix)'],
    R`#include <iostream>
using namespace std;

class Counter {
    int n;
public:
    Counter(int x = 0) : n(x) {}
    Counter& operator++() { n += 1; return *this; }
    Counter operator++(int) { Counter old = *this; n += 10; return old; }
    int get() const { return n; }
};

int main() {
    Counter c(1);
    Counter a = c++;
    Counter b = ++c;
    cout << a.get() << " " << b.get() << " " << c.get() << endl;
    ++(++c);
    cout << c.get() << endl;
    Counter d = c++;
    cout << d.get() << " " << c.get() << endl;
    return 0;
}
`,
    '1 12 12\n14\n14 24',
    'Postfix (int dummy parameter) here adds 10 and returns the OLD value; prefix adds 1 and returns the object itself by reference, so ++(++c) increments c twice.'),
  out('OUT-OPO-02', 'intermediate', ['operator-overloading'], 4, 'Overloaded operators keep their precedence',
    ['Lab 08 – arithmetic, comparison and stream operators'],
    R`#include <iostream>
using namespace std;

class Vec {
    int x, y;
public:
    Vec(int a = 0, int b = 0) : x(a), y(b) {}
    Vec operator+(const Vec& o) const { return Vec(x + o.x, y + o.y); }
    Vec operator*(int k) const { return Vec(x * k, y * k); }
    bool operator==(const Vec& o) const { return x == o.x && y == o.y; }
    friend ostream& operator<<(ostream& os, const Vec& v) {
        return os << "(" << v.x << "," << v.y << ")";
    }
};

int main() {
    Vec a(1, 2), b(3, -1);
    Vec c = a + b * 2;
    cout << c << endl;
    cout << (a + b == Vec(4, 1)) << endl;
    Vec d = a;
    d = d + d + a;
    cout << d << " " << (d == a * 3) << endl;
    return 0;
}
`,
    '(7,0)\n1\n(3,6) 1',
    'Overloading does not change precedence: * before +, + before ==. b*2 = (6,−2), a + (6,−2) = (7,0). a + b = (4,1), which equals Vec(4,1) → true prints 1. d = (1,2)+(1,2)+(1,2) = (3,6) = a*3.'),
  out('OUT-DMA-01', 'exam', ['copying', 'ctor-dtor'], 5, 'Copy constructor, assignment and destructor calls',
    ['Lab 12 – Rule of Three (copy constructor, copy assignment)', 'Copy_Shallow_Deep lecture'],
    R`#include <iostream>
using namespace std;

class Buffer {
    int* data;
    int n;
public:
    Buffer(int size) : n(size) {
        data = new int[n];
        for (int i = 0; i < n; i++) data[i] = i + 1;
        cout << "ctor " << n << endl;
    }
    Buffer(const Buffer& o) : n(o.n) {
        data = new int[n];
        for (int i = 0; i < n; i++) data[i] = o.data[i];
        cout << "copy " << n << endl;
    }
    Buffer& operator=(const Buffer& o) {
        cout << "assign " << o.n << endl;
        if (this != &o) {
            delete[] data;
            n = o.n;
            data = new int[n];
            for (int i = 0; i < n; i++) data[i] = o.data[i];
        }
        return *this;
    }
    ~Buffer() { cout << "dtor " << n << endl; delete[] data; }
    void set(int i, int v) { data[i] = v; }
    int sum() const { int s = 0; for (int i = 0; i < n; i++) s += data[i]; return s; }
};

void report(Buffer b) { cout << "sum " << b.sum() << endl; }

int main() {
    Buffer a(3);
    Buffer b = a;
    b.set(0, 100);
    report(a);
    Buffer c(2);
    c = b;
    cout << a.sum() << " " << b.sum() << " " << c.sum() << endl;
    return 0;
}
`,
    'ctor 3\ncopy 3\ncopy 3\nsum 6\ndtor 3\nctor 2\nassign 3\n6 105 105\ndtor 3\ndtor 3\ndtor 3',
    'Buffer b = a is initialisation → copy constructor. Passing by value to report() makes another copy, destroyed when report returns. c = b is assignment to an existing object → operator=. The deep copies mean b\'s change does not affect a. Locals are destroyed in reverse order (c, b, a), all of size 3 by then.'),
  out('OUT-DMA-02', 'easy', ['memory-templates'], 3, 'Pointers into dynamic memory',
    ['Lab 09 – new/delete, pointer arithmetic'],
    R`#include <iostream>
using namespace std;

int main() {
    int* p = new int(4);
    int* q = p;
    *q += 3;
    cout << *p << endl;
    int* arr = new int[4]{2, 4, 6, 8};
    int* r = arr + 1;
    cout << *r << " " << r[2] << endl;
    *(arr + 3) = *p * 2;
    for (int i = 0; i < 4; i++) cout << arr[i] << (i < 3 ? "," : "\n");
    delete p;
    p = nullptr;
    q = nullptr;
    delete[] arr;
    cout << (p == nullptr) << endl;
    return 0;
}
`,
    '7\n4 8\n2,4,6,14\n1',
    'p and q point to the same int, so *q += 3 changes *p to 7. r points at arr[1], so r[2] is arr[3] = 8. arr[3] becomes 7 × 2 = 14.'),
  out('OUT-DMA-03', 'intermediate', ['memory-templates'], 4, 'new[] / delete[] with objects',
    ['Lab 09 – dynamic arrays of objects', 'Lab 03 – constructors and destructors'],
    R`#include <iostream>
using namespace std;

class Cell {
    int id;
    static int next;
public:
    Cell() : id(++next) { cout << "make " << id << endl; }
    ~Cell() { cout << "free " << id << endl; }
};
int Cell::next = 0;

int main() {
    Cell* one = new Cell;
    Cell* row = new Cell[3];
    delete one;
    delete[] row;
    Cell local;
    cout << "end" << endl;
    return 0;
}
`,
    'make 1\nmake 2\nmake 3\nmake 4\nfree 1\nfree 4\nfree 3\nfree 2\nmake 5\nend\nfree 5',
    'new Cell[3] constructs three objects in order. delete[] destroys array elements in REVERSE order (4, 3, 2). The local object is destroyed when main ends, after "end".'),
  out('OUT-EXC-01', 'advanced', ['exceptions'], 5, 'Stack unwinding',
    ['Lab 12 – stack unwinding', 'Exception_Handling lecture'],
    R`#include <iostream>
#include <stdexcept>
#include <string>
using namespace std;

class Guard {
    string name;
public:
    Guard(string n) : name(n) { cout << "open " << name << endl; }
    ~Guard() { cout << "close " << name << endl; }
};

void level2(int x) {
    Guard g("L2");
    if (x < 0) throw invalid_argument("negative");
    cout << "L2 done" << endl;
}

void level1(int x) {
    Guard g("L1");
    level2(x);
    cout << "L1 done" << endl;
}

int main() {
    try {
        level1(5);
        level1(-1);
        cout << "unreached" << endl;
    } catch (const exception& e) {
        cout << "caught " << e.what() << endl;
    }
    cout << "end" << endl;
    return 0;
}
`,
    'open L1\nopen L2\nL2 done\nclose L2\nL1 done\nclose L1\nopen L1\nopen L2\nclose L2\nclose L1\ncaught negative\nend',
    'When level2 throws, the remaining statements are skipped, and the destructors of local objects run while the stack unwinds (L2, then L1) BEFORE the catch block executes.'),
  out('OUT-EXC-02', 'exam', ['exceptions'], 5, 'Rethrow and handler selection',
    ['Lab 12 – standard exception hierarchy, rethrow, catch(...)'],
    R`#include <iostream>
#include <stdexcept>
using namespace std;

void check(int code) {
    try {
        if (code == 1) throw out_of_range("range");
        if (code == 2) throw 42;
        if (code == 3) throw runtime_error("runtime");
        cout << "ok" << endl;
    } catch (const out_of_range& e) {
        cout << "inner " << e.what() << endl;
        throw;
    }
}

int main() {
    for (int c = 0; c <= 3; c++) {
        try {
            check(c);
        } catch (const logic_error& e) {
            cout << "logic " << e.what() << endl;
        } catch (const exception& e) {
            cout << "general " << e.what() << endl;
        } catch (...) {
            cout << "unknown" << endl;
        }
    }
    return 0;
}
`,
    'ok\ninner range\nlogic range\nunknown\ngeneral runtime',
    'throw; rethrows the same out_of_range object, which is a logic_error. 42 is an int, matched only by catch(...). runtime_error is not a logic_error, so the exception handler catches it.'),
  out('OUT-ABS-01', 'intermediate', ['abstract-classes', 'polymorphism'], 4, 'Abstract payroll',
    ['Lab 08 – abstract classes', 'Week 9 lecture – pure virtual functions'],
    R`#include <iostream>
#include <string>
using namespace std;

class Employee {
protected:
    string name;
public:
    Employee(string n) : name(n) {}
    virtual double pay() const = 0;
    void slip() const { cout << name << ": " << pay() << endl; }
    virtual ~Employee() {}
};

class Salaried : public Employee {
    double monthly;
public:
    Salaried(string n, double m) : Employee(n), monthly(m) {}
    double pay() const override { return monthly; }
};

class Hourly : public Employee {
    int hours;
    double rate;
public:
    Hourly(string n, int h, double r) : Employee(n), hours(h), rate(r) {}
    double pay() const override {
        if (hours <= 40) return hours * rate;
        return 40 * rate + (hours - 40) * rate * 1.5;
    }
};

int main() {
    Employee* staff[3] = { new Salaried("Ana", 50000), new Hourly("Ben", 45, 100), new Hourly("Cyd", 10, 250.5) };
    double total = 0;
    for (int i = 0; i < 3; i++) {
        staff[i]->slip();
        total += staff[i]->pay();
    }
    cout << "Total " << total << endl;
    for (int i = 0; i < 3; i++) delete staff[i];
    return 0;
}
`,
    'Ana: 50000\nBen: 4750\nCyd: 2505\nTotal 57255',
    'slip() is defined once in the abstract base but calls the pure virtual pay(), which dispatches to each derived class. Ben: 40 × 100 + 5 × 150 = 4750. Cyd: 10 × 250.5 = 2505.'),
  out('OUT-ENC-01', 'intermediate', ['access-static'], 4, 'Validated setters and a static counter',
    ['Encapsulation_in_CPP lecture – validation in setters', 'Lab 03 – static members'],
    R`#include <iostream>
using namespace std;

class Ticket {
    static int issued;
    int number;
    double price;
public:
    Ticket(double p) : number(++issued), price(p < 0 ? 0 : p) {}
    void setPrice(double p) { if (p >= 100) price = p; }
    double getPrice() const { return price; }
    int getNumber() const { return number; }
    static int count() { return issued; }
};
int Ticket::issued = 0;

int main() {
    Ticket a(500), b(-20);
    b.setPrice(50);
    a.setPrice(750);
    Ticket c(b);
    cout << a.getNumber() << " " << a.getPrice() << endl;
    cout << b.getNumber() << " " << b.getPrice() << endl;
    cout << c.getNumber() << " " << c.getPrice() << endl;
    cout << Ticket::count() << endl;
    return 0;
}
`,
    '1 750\n2 0\n2 0\n2',
    'The constructor clamps a negative price to 0 and setPrice ignores prices below 100. Ticket c(b) uses the compiler-generated copy constructor, which copies number and price and does NOT run the Ticket(double) constructor, so issued stays 2.'),
  out('OUT-MIX-01', 'exam', ['abstract-classes', 'operator-overloading', 'memory-templates'], 5, 'Templates meet polymorphism',
    ['Lab 08 – abstract classes and operators', 'Lab 09 – function templates'],
    R`#include <iostream>
#include <string>
using namespace std;

class Shape {
public:
    virtual double area() const = 0;
    virtual string name() const { return "shape"; }
    virtual ~Shape() {}
};
class Square : public Shape {
    double s;
public:
    Square(double x) : s(x) {}
    double area() const override { return s * s; }
    string name() const override { return "square"; }
};
class Rect : public Shape {
    double w, h;
public:
    Rect(double a, double b) : w(a), h(b) {}
    double area() const override { return w * h; }
};

bool operator>(const Shape& a, const Shape& b) { return a.area() > b.area(); }

template <typename T>
T biggest(T a, T b) { return a > b ? a : b; }

int main() {
    Square s(3);
    Rect r(2, 5);
    cout << s.name() << " " << s.area() << endl;
    cout << r.name() << " " << r.area() << endl;
    cout << (s > r) << " " << (r > s) << endl;
    cout << biggest(s.area(), r.area()) << endl;
    cout << biggest(string("rect"), string("square")) << endl;
    return 0;
}
`,
    'square 9\nshape 10\n0 1\n10\nsquare',
    'Rect does not override name(), so the base version returns "shape". operator> compares areas through virtual calls (9 vs 10). biggest<double> returns 10; for strings > compares alphabetically, and "square" > "rect".'),
];
