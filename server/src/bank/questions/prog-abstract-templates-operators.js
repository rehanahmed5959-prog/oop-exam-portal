// Programming questions: abstract classes, templates, operator overloading.
// Expected outputs were written by hand from the specification; the validator
// cross-checks them against the reference solution with the real compiler.
const R = String.raw;
const test = (name, input, expected, marks, hidden = true, label) => ({ name, label: label || name, input, expected, marks, hidden });
const C = '2026-12-19';

export default [
  // ------------------------------------------------------------------ ABSTRACT
  {
    id: 'PRG-ABS-01', version: 1, kind: 'programming', category: 'scenario', difficulty: 'easy',
    topics: ['abstract-classes'], marks: 10, createdAt: C, origin: 'curated',
    title: 'Parking Plaza Billing',
    sources: ['Lab 08 (Khalid) Task 1 – Motorway Toll Plaza (pattern)', 'Lab 08 (Sajida) Example 4 – abstract class with several derived classes'],
    scenario: 'A shopping mall parking plaza charges vehicles by the hour. Every parked vehicle has a number plate and the hours it stayed, but each vehicle type calculates its fee differently. A plain "parked vehicle" never exists — every vehicle is a bike, a car or a van.',
    requirements: [
      'Create an abstract class ParkedVehicle with protected members string plate and int hours, a constructor, pure virtual functions int fee() const and string type() const, and a virtual destructor.',
      'Add a normal (non-virtual) member function showBill() const in ParkedVehicle that prints: <type> <plate>: <hours>h, fee Rs. <fee>',
      'Bike: Rs. 20 per hour. Car: Rs. 50 per hour. Van: Rs. 80 per hour plus a flat Rs. 100.',
      'In main(), read n, create a dynamic array of n ParkedVehicle* pointers, and create each vehicle with new according to its code (B, C or V).',
      'Call showBill() for every vehicle in a loop, print the total collected, then delete every vehicle and the pointer array.',
    ],
    constraints: ['Do not create any object of ParkedVehicle itself.', 'Every new must have a matching delete / delete[].'],
    inputFormat: 'First line: n. Next n lines: <code> <plate> <hours> where code is B, C or V.',
    outputFormat: 'One bill line per vehicle in input order, then: Total: Rs. <sum>',
    sampleIO: [{ input: '4\nC LEA-101 3\nB KHI-22 5\nV ISB-7 2\nC RWP-9 1\n', output: 'Car LEA-101: 3h, fee Rs. 150\nBike KHI-22: 5h, fee Rs. 100\nVan ISB-7: 2h, fee Rs. 260\nCar RWP-9: 1h, fee Rs. 50\nTotal: Rs. 560' }],
    tests: [
      test('sample', '4\nC LEA-101 3\nB KHI-22 5\nV ISB-7 2\nC RWP-9 1\n', 'Car LEA-101: 3h, fee Rs. 150\nBike KHI-22: 5h, fee Rs. 100\nVan ISB-7: 2h, fee Rs. 260\nCar RWP-9: 1h, fee Rs. 50\nTotal: Rs. 560', 2, false, 'Sample input'),
      test('van-zero-hours', '2\nV ABC-1 0\nB XY-2 10\n', 'Van ABC-1: 0h, fee Rs. 100\nBike XY-2: 10h, fee Rs. 200\nTotal: Rs. 300', 2, true, 'Flat van charge with 0 hours'),
      test('single-bike', '1\nB Q-1 1\n', 'Bike Q-1: 1h, fee Rs. 20\nTotal: Rs. 20', 2, true, 'Single vehicle'),
    ],
    rubric: [
      { id: 'pure-fee', criterion: 'fee() is declared pure virtual (= 0) in ParkedVehicle', marks: 1, concept: 'abstract-classes', check: { type: 'regex', pattern: R`virtual\s+[\w:]+\s+fee\s*\([^)]*\)\s*(const\s*)?=\s*0\s*;` }, feedbackFail: 'Declare fee() as a pure virtual function: virtual int fee() const = 0; — this is what makes ParkedVehicle abstract.' },
      { id: 'three-derived', criterion: 'Bike, Car and Van publicly inherit from ParkedVehicle', marks: 1, concept: 'abstract-classes', check: { type: 'count', pattern: R`:\s*public\s+ParkedVehicle\b`, min: 3 }, feedbackFail: 'Each concrete vehicle class must inherit from the abstract base: class Car : public ParkedVehicle.' },
      { id: 'virtual-dtor', criterion: 'ParkedVehicle has a virtual destructor', marks: 1, concept: 'abstract-classes', check: { type: 'regex', pattern: R`virtual\s+~\s*ParkedVehicle\s*\(` }, feedbackFail: 'Objects are deleted through ParkedVehicle* pointers, so the base class needs virtual ~ParkedVehicle() {}.' },
      { id: 'memory', criterion: 'No memory leaks or invalid deletes (checked with AddressSanitizer)', marks: 1, concept: 'dynamic-memory', check: { type: 'memory' }, feedbackFail: 'Delete every vehicle (delete arr[i]) and then the pointer array (delete[] arr).' },
    ],
    starterCode: R`#include <iostream>
#include <string>
using namespace std;

// TODO: abstract class ParkedVehicle and classes Bike, Car, Van

int main() {
    // TODO
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <string>
using namespace std;

class ParkedVehicle {
protected:
    string plate;
    int hours;
public:
    ParkedVehicle(string p, int h) : plate(p), hours(h) {}
    virtual int fee() const = 0;
    virtual string type() const = 0;
    void showBill() const {
        cout << type() << " " << plate << ": " << hours << "h, fee Rs. " << fee() << endl;
    }
    virtual ~ParkedVehicle() {}
};

class Bike : public ParkedVehicle {
public:
    Bike(string p, int h) : ParkedVehicle(p, h) {}
    int fee() const override { return 20 * hours; }
    string type() const override { return "Bike"; }
};

class Car : public ParkedVehicle {
public:
    Car(string p, int h) : ParkedVehicle(p, h) {}
    int fee() const override { return 50 * hours; }
    string type() const override { return "Car"; }
};

class Van : public ParkedVehicle {
public:
    Van(string p, int h) : ParkedVehicle(p, h) {}
    int fee() const override { return 80 * hours + 100; }
    string type() const override { return "Van"; }
};

int main() {
    int n;
    cin >> n;
    ParkedVehicle** lot = new ParkedVehicle*[n];
    for (int i = 0; i < n; i++) {
        char code; string plate; int hours;
        cin >> code >> plate >> hours;
        if (code == 'B') lot[i] = new Bike(plate, hours);
        else if (code == 'C') lot[i] = new Car(plate, hours);
        else lot[i] = new Van(plate, hours);
    }
    int total = 0;
    for (int i = 0; i < n; i++) {
        lot[i]->showBill();
        total += lot[i]->fee();
    }
    cout << "Total: Rs. " << total << endl;
    for (int i = 0; i < n; i++) delete lot[i];
    delete[] lot;
    return 0;
}
`,
  },
  {
    id: 'PRG-ABS-02', version: 1, kind: 'programming', category: 'scenario', difficulty: 'intermediate',
    topics: ['abstract-classes'], marks: 12, createdAt: C, origin: 'curated',
    title: 'Weighted Course Result',
    sources: ['Lab 08 (Sajida) Task 3 – University Assessment System', 'Lab 08 (Khalid) Example 1 – shared normal function calling pure virtual functions'],
    scenario: 'A university calculates a final course result from quizzes, assignments and exams. Each assessment stores the marks obtained and the total marks, but each type carries a different weight in the final result: a quiz is worth 15%, an assignment 25% and an exam 60%.',
    requirements: [
      'Create an abstract class Assessment with protected string title, int obtained, int total; a constructor; pure virtual functions double weight() const and string kind() const; and a virtual destructor.',
      'Write double contribution() const ONCE, in Assessment: (obtained / total) × weight(). Derived classes must not redefine it.',
      'Create Quiz (weight 15), Assignment (weight 25) and Exam (weight 60) overriding weight() and kind().',
      'Read the assessments into Assessment* pointers created with new, print one line per assessment, then the total and the grade.',
      'Grade: A if total ≥ 85, B if ≥ 70, C if ≥ 55, otherwise F. Free all memory.',
    ],
    constraints: ['Print contributions and the total with exactly two decimal places (use fixed and setprecision(2) from <iomanip>).', 'At most 10 assessments.'],
    inputFormat: 'First line: n. Next n lines: <code> <title> <obtained> <total> with code Q, A or E (title has no spaces).',
    outputFormat: '<Kind> <title>: <obtained>/<total> -> <contribution>  for each item, then  Total: <sum>  and  Grade: <letter>',
    sampleIO: [{ input: '3\nQ Quiz1 8 10\nA Assign1 18 20\nE Final 45 60\n', output: 'Quiz Quiz1: 8/10 -> 12.00\nAssignment Assign1: 18/20 -> 22.50\nExam Final: 45/60 -> 45.00\nTotal: 79.50\nGrade: B' }],
    tests: [
      test('sample', '3\nQ Quiz1 8 10\nA Assign1 18 20\nE Final 45 60\n', 'Quiz Quiz1: 8/10 -> 12.00\nAssignment Assign1: 18/20 -> 22.50\nExam Final: 45/60 -> 45.00\nTotal: 79.50\nGrade: B', 3, false, 'Sample input'),
      test('fail-grade', '2\nE Mid 30 40\nQ Pop 0 5\n', 'Exam Mid: 30/40 -> 45.00\nQuiz Pop: 0/5 -> 0.00\nTotal: 45.00\nGrade: F', 3, true, 'Integer division trap and grade F'),
      test('grade-a', '3\nQ a 10 10\nA b 20 20\nE c 51 60\n', 'Quiz a: 10/10 -> 15.00\nAssignment b: 20/20 -> 25.00\nExam c: 51/60 -> 51.00\nTotal: 91.00\nGrade: A', 2, true, 'Grade A boundary'),
    ],
    rubric: [
      { id: 'pure-weight', criterion: 'weight() is pure virtual in Assessment', marks: 1, concept: 'abstract-classes', check: { type: 'regex', pattern: R`virtual\s+double\s+weight\s*\(\s*\)\s*(const\s*)?=\s*0` }, feedbackFail: 'Declare virtual double weight() const = 0; in Assessment.' },
      { id: 'contribution-once', criterion: 'contribution() is defined once, in the base class, and calls weight()', marks: 1.5, concept: 'abstract-classes', check: { type: 'all', checks: [{ type: 'count', pattern: R`\bcontribution\s*\(\s*\)\s*(const\s*)?(override\s*)?\{`, min: 1, max: 1 }, { type: 'regex', pattern: R`weight\s*\(\s*\)` }] }, feedbackFail: 'Write contribution() only in Assessment and let it call the pure virtual weight(): the base class defines the algorithm, each derived class supplies its weight.' },
      { id: 'three-derived', criterion: 'Quiz, Assignment and Exam derive from Assessment', marks: 1, concept: 'abstract-classes', check: { type: 'count', pattern: R`:\s*public\s+Assessment\b`, min: 3 }, feedbackFail: 'Create three concrete classes deriving from Assessment.' },
      { id: 'memory', criterion: 'No memory leaks (AddressSanitizer)', marks: 0.5, concept: 'dynamic-memory', check: { type: 'memory' }, feedbackFail: 'Delete every Assessment you created with new.' },
    ],
    starterCode: R`#include <iostream>
#include <iomanip>
#include <string>
using namespace std;

int main() {
    // TODO
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <iomanip>
#include <string>
using namespace std;

class Assessment {
protected:
    string title;
    int obtained, total;
public:
    Assessment(string t, int o, int tot) : title(t), obtained(o), total(tot) {}
    virtual double weight() const = 0;
    virtual string kind() const = 0;
    double contribution() const { return (double)obtained / total * weight(); }
    void show() const {
        cout << kind() << " " << title << ": " << obtained << "/" << total << " -> " << contribution() << endl;
    }
    virtual ~Assessment() {}
};

class Quiz : public Assessment {
public:
    Quiz(string t, int o, int tot) : Assessment(t, o, tot) {}
    double weight() const override { return 15; }
    string kind() const override { return "Quiz"; }
};
class Assignment : public Assessment {
public:
    Assignment(string t, int o, int tot) : Assessment(t, o, tot) {}
    double weight() const override { return 25; }
    string kind() const override { return "Assignment"; }
};
class Exam : public Assessment {
public:
    Exam(string t, int o, int tot) : Assessment(t, o, tot) {}
    double weight() const override { return 60; }
    string kind() const override { return "Exam"; }
};

int main() {
    int n;
    cin >> n;
    Assessment* items[10];
    for (int i = 0; i < n; i++) {
        char c; string t; int o, tot;
        cin >> c >> t >> o >> tot;
        if (c == 'Q') items[i] = new Quiz(t, o, tot);
        else if (c == 'A') items[i] = new Assignment(t, o, tot);
        else items[i] = new Exam(t, o, tot);
    }
    cout << fixed << setprecision(2);
    double sum = 0;
    for (int i = 0; i < n; i++) { items[i]->show(); sum += items[i]->contribution(); }
    cout << "Total: " << sum << endl;
    char grade = sum >= 85 ? 'A' : sum >= 70 ? 'B' : sum >= 55 ? 'C' : 'F';
    cout << "Grade: " << grade << endl;
    for (int i = 0; i < n; i++) delete items[i];
    return 0;
}
`,
  },
  {
    id: 'PRG-ABS-03', version: 1, kind: 'programming', category: 'debugging', difficulty: 'intermediate',
    topics: ['abstract-classes'], marks: 10, createdAt: C, origin: 'curated',
    title: 'Streaming Subscriptions – Fix the Abstract Class Errors',
    sources: ['Lab 08 (Khalid) Example 2 – forgetting to override makes the child abstract', 'Lab 08 (Sajida) Example 3 – instantiating an abstract class', 'Lab 06 Task 11 – find the bugs'],
    scenario: 'A teammate wrote a billing program for a video-streaming service. It does not compile. The starter code below is their program. Paid plans are Basic (Rs. 499) and Premium (Rs. 899 plus Rs. 150 for each extra screen). The marketing team also wants to show a free trial invoice for a guest user.',
    requirements: [
      'Find and fix every compilation error without changing the input/output format.',
      'Premium must become a concrete class: it must override planName() correctly. Use the override keyword on every overriding function in Premium.',
      'The line Subscription trial("Guest"); is illegal. Replace it with a concrete class Trial (plan name "Trial", cost 0) and an object trial of that class.',
      'Print the trial invoice with trial.invoice() right after the loop that prints the paid invoices and before the revenue line. The trial is not included in the revenue.',
      'Objects are deleted through Subscription* pointers: make the destructor safe for that.',
    ],
    constraints: ['Keep the classes Subscription, Basic and Premium and the invoice() format.'],
    inputFormat: 'First line: n (≤ 10). Next n lines: B <user>  or  P <user> <screens>.',
    outputFormat: '<user> - <plan>: Rs. <cost> for each paid subscription, then the trial invoice, then  Monthly revenue: Rs. <total>',
    sampleIO: [{ input: '3\nB Sara\nP Omar 2\nP Hina 1\n', output: 'Sara - Basic: Rs. 499\nOmar - Premium: Rs. 1049\nHina - Premium: Rs. 899\nGuest - Trial: Rs. 0\nMonthly revenue: Rs. 2447' }],
    tests: [
      test('sample', '3\nB Sara\nP Omar 2\nP Hina 1\n', 'Sara - Basic: Rs. 499\nOmar - Premium: Rs. 1049\nHina - Premium: Rs. 899\nGuest - Trial: Rs. 0\nMonthly revenue: Rs. 2447', 2, false, 'Sample input'),
      test('four-screens', '2\nP Ali 4\nB Zoya\n', 'Ali - Premium: Rs. 1349\nZoya - Basic: Rs. 499\nGuest - Trial: Rs. 0\nMonthly revenue: Rs. 1848', 2, true, 'Premium with extra screens'),
      test('one-basic', '1\nB Kamran\n', 'Kamran - Basic: Rs. 499\nGuest - Trial: Rs. 0\nMonthly revenue: Rs. 499', 2, true, 'Single subscription'),
    ],
    rubric: [
      { id: 'planname-override', criterion: 'Premium overrides planName() const with the override keyword', marks: 1, concept: 'abstract-classes', check: { type: 'count', pattern: R`string\s+planName\s*\(\s*\)\s*const\s*override`, min: 2 }, feedbackFail: 'The original Premium::planname() had a different name (and Basic used the correct one), so Premium stayed abstract. Write string planName() const override.' },
      { id: 'trial-class', criterion: 'A concrete Trial class derives from Subscription', marks: 1, concept: 'abstract-classes', check: { type: 'regex', pattern: R`class\s+Trial\s*:\s*public\s+Subscription` }, feedbackFail: 'An abstract class cannot be instantiated. Create class Trial : public Subscription that overrides both pure virtual functions.' },
      { id: 'virtual-dtor', criterion: 'Subscription has a virtual destructor', marks: 1, concept: 'abstract-classes', check: { type: 'regex', pattern: R`virtual\s+~\s*Subscription\s*\(` }, feedbackFail: 'Deleting a derived object through a base pointer needs a virtual destructor in the base.' },
      { id: 'memory', criterion: 'No memory errors (AddressSanitizer)', marks: 1, concept: 'dynamic-memory', check: { type: 'memory' }, feedbackFail: 'Make sure each new has a matching delete and nothing is deleted twice.' },
    ],
    starterCode: R`#include <iostream>
#include <string>
using namespace std;

class Subscription {
protected:
    string user;
public:
    Subscription(string u) { user = u; }
    virtual double monthlyCost() const = 0;
    virtual string planName() const = 0;
    void invoice() const {
        cout << user << " - " << planName() << ": Rs. " << monthlyCost() << endl;
    }
    ~Subscription() {}
};

class Basic : public Subscription {
public:
    Basic(string u) : Subscription(u) {}
    double monthlyCost() const override { return 499; }
    string planName() const override { return "Basic"; }
};

class Premium : public Subscription {
    int screens;
public:
    Premium(string u, int s) : Subscription(u) { screens = s; }
    double monthlyCost() const { return 899 + 150 * (screens - 1); }
    string planname() const { return "Premium"; }
};

int main() {
    int n;
    cin >> n;
    Subscription* subs[10];
    for (int i = 0; i < n; i++) {
        char type; string user;
        cin >> type >> user;
        if (type == 'B') subs[i] = new Basic(user);
        else { int screens; cin >> screens; subs[i] = new Premium(user, screens); }
    }
    Subscription trial("Guest");   // free trial account
    double total = 0;
    for (int i = 0; i < n; i++) {
        subs[i]->invoice();
        total += subs[i]->monthlyCost();
    }
    cout << "Monthly revenue: Rs. " << total << endl;
    for (int i = 0; i < n; i++) delete subs[i];
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <string>
using namespace std;

class Subscription {
protected:
    string user;
public:
    Subscription(string u) { user = u; }
    virtual double monthlyCost() const = 0;
    virtual string planName() const = 0;
    void invoice() const {
        cout << user << " - " << planName() << ": Rs. " << monthlyCost() << endl;
    }
    virtual ~Subscription() {}
};

class Basic : public Subscription {
public:
    Basic(string u) : Subscription(u) {}
    double monthlyCost() const override { return 499; }
    string planName() const override { return "Basic"; }
};

class Premium : public Subscription {
    int screens;
public:
    Premium(string u, int s) : Subscription(u) { screens = s; }
    double monthlyCost() const override { return 899 + 150 * (screens - 1); }
    string planName() const override { return "Premium"; }
};

class Trial : public Subscription {
public:
    Trial(string u) : Subscription(u) {}
    double monthlyCost() const override { return 0; }
    string planName() const override { return "Trial"; }
};

int main() {
    int n;
    cin >> n;
    Subscription* subs[10];
    for (int i = 0; i < n; i++) {
        char type; string user;
        cin >> type >> user;
        if (type == 'B') subs[i] = new Basic(user);
        else { int screens; cin >> screens; subs[i] = new Premium(user, screens); }
    }
    Trial trial("Guest");
    double total = 0;
    for (int i = 0; i < n; i++) {
        subs[i]->invoice();
        total += subs[i]->monthlyCost();
    }
    trial.invoice();
    cout << "Monthly revenue: Rs. " << total << endl;
    for (int i = 0; i < n; i++) delete subs[i];
    return 0;
}
`,
  },
  // ------------------------------------------------------------------ TEMPLATES
  {
    id: 'PRG-TPL-01', version: 1, kind: 'programming', category: 'code-writing', difficulty: 'easy',
    topics: ['templates'], marks: 10, createdAt: C, origin: 'curated',
    title: 'Generic Array Toolkit',
    sources: ['Lab 09 Task 3 – Function Templates: Array Toolkit (pattern)', 'Lab 09 Example 7 – template for arrays'],
    scenario: 'A data-entry tool needs the same three array operations for numbers and for names. Instead of writing every function twice, write each operation once as a function template.',
    requirements: [
      'Write template <typename T> void printReversed(T arr[], int n) that prints "Reversed:" followed by every item in reverse order, each preceded by a space.',
      'Write template <typename T> T largest(T arr[], int n) that returns the largest item.',
      'Write template <typename T> int countEqual(T arr[], int n, T value) that returns how many items equal value.',
      'In main(), read an int array and a target int, then a string array and a target string, and call all three templates for both arrays (use dynamic arrays sized from the input).',
    ],
    constraints: ['Do not write separate int and string versions of the functions: use templates only.', 'Free the dynamic arrays.'],
    inputFormat: 'n, then n integers, then an integer target; m, then m words, then a target word.',
    outputFormat: 'For each array: Reversed: ..., Largest: <x>, Count of <target>: <k>',
    sampleIO: [{ input: '5\n4 9 2 9 7\n9\n3\nAli Sara Zain\nSara\n', output: 'Reversed: 7 9 2 9 4\nLargest: 9\nCount of 9: 2\nReversed: Zain Sara Ali\nLargest: Zain\nCount of Sara: 1' }],
    tests: [
      test('sample', '5\n4 9 2 9 7\n9\n3\nAli Sara Zain\nSara\n', 'Reversed: 7 9 2 9 4\nLargest: 9\nCount of 9: 2\nReversed: Zain Sara Ali\nLargest: Zain\nCount of Sara: 1', 2, false, 'Sample input'),
      test('negatives', '4\n-5 -2 -9 -2\n-2\n4\nlahore karachi quetta karachi\npeshawar\n', 'Reversed: -2 -9 -2 -5\nLargest: -2\nCount of -2: 2\nReversed: karachi quetta karachi lahore\nLargest: quetta\nCount of peshawar: 0', 2, true, 'Negative numbers and a missing word'),
      test('single', '1\n42\n42\n1\nOne\nOne\n', 'Reversed: 42\nLargest: 42\nCount of 42: 1\nReversed: One\nLargest: One\nCount of One: 1', 2, true, 'One-element arrays'),
    ],
    rubric: [
      { id: 'three-templates', criterion: 'Three function templates are declared', marks: 2, concept: 'templates', check: { type: 'count', pattern: R`template\s*<\s*(typename|class)\s+\w+\s*>`, min: 3 }, feedbackFail: 'Each operation must be a function template: template <typename T> ...' },
      { id: 'no-duplicates', criterion: 'No hand-written int/string versions of largest or countEqual', marks: 2, concept: 'templates', check: { type: 'not', check: { type: 'regex', pattern: R`\b(int|string|double)\s+(largest|countEqual)\s*\(\s*(int|string|double)\s+\w+\s*\[` } }, feedbackFail: 'Remove the type-specific copies: the template is instantiated for int and for string by the compiler.' },
    ],
    starterCode: R`#include <iostream>
#include <string>
using namespace std;

// TODO: three function templates

int main() {
    // TODO
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <string>
using namespace std;

template <typename T>
void printReversed(T arr[], int n) {
    cout << "Reversed:";
    for (int i = n - 1; i >= 0; i--) cout << " " << arr[i];
    cout << endl;
}

template <typename T>
T largest(T arr[], int n) {
    T best = arr[0];
    for (int i = 1; i < n; i++)
        if (arr[i] > best) best = arr[i];
    return best;
}

template <typename T>
int countEqual(T arr[], int n, T value) {
    int c = 0;
    for (int i = 0; i < n; i++)
        if (arr[i] == value) c++;
    return c;
}

int main() {
    int n;
    cin >> n;
    int* nums = new int[n];
    for (int i = 0; i < n; i++) cin >> nums[i];
    int target;
    cin >> target;
    printReversed(nums, n);
    cout << "Largest: " << largest(nums, n) << endl;
    cout << "Count of " << target << ": " << countEqual(nums, n, target) << endl;

    int m;
    cin >> m;
    string* words = new string[m];
    for (int i = 0; i < m; i++) cin >> words[i];
    string word;
    cin >> word;
    printReversed(words, m);
    cout << "Largest: " << largest(words, m) << endl;
    cout << "Count of " << word << ": " << countEqual(words, m, word) << endl;

    delete[] nums;
    delete[] words;
    return 0;
}
`,
  },
  {
    id: 'PRG-TPL-02', version: 1, kind: 'programming', category: 'scenario', difficulty: 'intermediate',
    topics: ['templates', 'dynamic-memory'], marks: 12, createdAt: C, origin: 'curated',
    title: 'Print Queue – BoundedQueue<T>',
    sources: ['Lab 09 Task 4 – Class Template Stack<T> (pattern)', 'Lab 09 Example 8 – member functions defined outside a class template', 'Lab 09 Example 9 – class template with a dynamic array'],
    scenario: 'An office printer accepts jobs first-in, first-out, but only a limited number at a time. The same queue logic is reused for job numbers (int) and for document names (string), so it must be a class template.',
    requirements: [
      'Write template <typename T> class BoundedQueue with private T* items, int capacity, int front, int count.',
      'The constructor BoundedQueue(int cap) allocates new T[cap]; the destructor frees it.',
      'void enqueue(T value): if full, print "Queue full, cannot add <value>"; otherwise add at the back.',
      'T dequeue(): removes and returns the front item. T peek() const: returns the front item. int size() const, bool isEmpty() const, bool isFull() const.',
      'Define at least enqueue and dequeue OUTSIDE the class (template <typename T> ... BoundedQueue<T>::...).',
      'main() reads the type and processes commands: E x (enqueue), D (print "Dequeued: x", or "Queue empty"), P (print "Front: x", or "Queue empty"), S (print "Size: n").',
    ],
    constraints: ['The queue must keep working after items are removed and added again (reuse freed slots).', 'Free all memory.'],
    inputFormat: 'Line 1: <type> <capacity> <k> where type is int or string. Next k lines: commands.',
    outputFormat: 'Only the lines described for D, P, S and a full queue.',
    sampleIO: [{ input: 'int 2 6\nE 5\nE 8\nE 9\nD\nP\nS\n', output: 'Queue full, cannot add 9\nDequeued: 5\nFront: 8\nSize: 1' }],
    tests: [
      test('sample', 'int 2 6\nE 5\nE 8\nE 9\nD\nP\nS\n', 'Queue full, cannot add 9\nDequeued: 5\nFront: 8\nSize: 1', 3, false, 'Sample input'),
      test('wrap-around', 'string 3 7\nE red\nE green\nD\nE blue\nE pink\nE grey\nP\n', 'Dequeued: red\nQueue full, cannot add grey\nFront: green', 3, true, 'Reusing slots after dequeue (string)'),
      test('empty', 'int 1 4\nD\nP\nE 3\nS\n', 'Queue empty\nQueue empty\nSize: 1', 2, true, 'Empty queue handling'),
    ],
    rubric: [
      { id: 'class-template', criterion: 'BoundedQueue is a class template', marks: 1, concept: 'templates', check: { type: 'regex', pattern: R`template\s*<\s*(typename|class)\s+\w+\s*>\s*class\s+BoundedQueue` }, feedbackFail: 'Declare template <typename T> class BoundedQueue { ... };' },
      { id: 'outside-def', criterion: 'Member functions defined outside the class with BoundedQueue<T>::', marks: 1, concept: 'templates', check: { type: 'count', pattern: R`BoundedQueue\s*<\s*\w+\s*>\s*::\s*\w+`, min: 2 }, feedbackFail: 'Define enqueue/dequeue outside: template <typename T> void BoundedQueue<T>::enqueue(T value) { ... }' },
      { id: 'dynamic', criterion: 'Items are stored in a dynamic array (new T[...] / delete[])', marks: 1, concept: 'dynamic-memory', check: { type: 'all', checks: [{ type: 'regex', pattern: R`new\s+T\s*\[` }, { type: 'regex', pattern: R`delete\s*\[\s*\]` }] }, feedbackFail: 'Allocate with items = new T[capacity]; and free with delete[] items; in the destructor.' },
      { id: 'memory', criterion: 'No leaks or invalid accesses (AddressSanitizer)', marks: 1, concept: 'dynamic-memory', check: { type: 'memory' }, feedbackFail: 'Check index arithmetic (use % capacity) and free the array in the destructor.' },
    ],
    starterCode: R`#include <iostream>
#include <string>
using namespace std;

// TODO: template <typename T> class BoundedQueue

int main() {
    // TODO: read type, capacity and commands
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <string>
using namespace std;

template <typename T>
class BoundedQueue {
private:
    T* items;
    int capacity, front, count;
public:
    BoundedQueue(int cap) : capacity(cap), front(0), count(0) { items = new T[capacity]; }
    ~BoundedQueue() { delete[] items; }
    void enqueue(T value);
    T dequeue();
    T peek() const { return items[front]; }
    int size() const { return count; }
    bool isEmpty() const { return count == 0; }
    bool isFull() const { return count == capacity; }
};

template <typename T>
void BoundedQueue<T>::enqueue(T value) {
    if (isFull()) { cout << "Queue full, cannot add " << value << endl; return; }
    items[(front + count) % capacity] = value;
    count++;
}

template <typename T>
T BoundedQueue<T>::dequeue() {
    T v = items[front];
    front = (front + 1) % capacity;
    count--;
    return v;
}

template <typename T>
void process(int cap, int k) {
    BoundedQueue<T> q(cap);
    for (int i = 0; i < k; i++) {
        char cmd;
        cin >> cmd;
        if (cmd == 'E') { T v; cin >> v; q.enqueue(v); }
        else if (cmd == 'D') {
            if (q.isEmpty()) cout << "Queue empty" << endl;
            else cout << "Dequeued: " << q.dequeue() << endl;
        } else if (cmd == 'P') {
            if (q.isEmpty()) cout << "Queue empty" << endl;
            else cout << "Front: " << q.peek() << endl;
        } else if (cmd == 'S') cout << "Size: " << q.size() << endl;
    }
}

int main() {
    string type;
    int cap, k;
    cin >> type >> cap >> k;
    if (type == "int") process<int>(cap, k);
    else process<string>(cap, k);
    return 0;
}
`,
  },
  {
    id: 'PRG-TPL-03', version: 1, kind: 'programming', category: 'mixed', difficulty: 'advanced',
    topics: ['templates', 'operator-overloading'], marks: 12, createdAt: C, origin: 'curated',
    title: 'Courier Hub – Heaviest Item',
    sources: ['Lab 09 Example 10 – making a user class work with a template (operator>)', 'Lab 08 (Sajida) Example 10 – friend operator<<'],
    scenario: 'A courier hub weighs parcels (identified by a code, weight in kg) and letters (weight in grams as whole numbers). The same generic functions must find the heaviest item and display all items for both kinds.',
    requirements: [
      'Write template <typename T> T heaviest(T arr[], int n) that uses only the > operator.',
      'Write template <typename T> void showAll(T arr[], int n) that prints every item on its own line using <<.',
      'Write class Parcel with private string code and double kg, a constructor with default arguments (needed for arrays), operator> comparing weights, and a friend operator<< printing <code> (<kg> kg).',
      'In main(): read the parcels, print "Parcels:", call showAll, then print "Heaviest parcel: " followed by the result of heaviest. Then read the letters and print "Heaviest letter: <grams>".',
    ],
    constraints: ['heaviest and showAll must be templates used for both Parcel and int.'],
    inputFormat: 'n, then n lines <code> <kg>; then m, then m integers (letter weights).',
    outputFormat: 'Parcels:, one line per parcel, Heaviest parcel: <parcel>, Heaviest letter: <grams>',
    sampleIO: [{ input: '3\nP-1 2.5\nP-2 0.75\nP-3 7\n4\n20 45 12 40\n', output: 'Parcels:\nP-1 (2.5 kg)\nP-2 (0.75 kg)\nP-3 (7 kg)\nHeaviest parcel: P-3 (7 kg)\nHeaviest letter: 45' }],
    tests: [
      test('sample', '3\nP-1 2.5\nP-2 0.75\nP-3 7\n4\n20 45 12 40\n', 'Parcels:\nP-1 (2.5 kg)\nP-2 (0.75 kg)\nP-3 (7 kg)\nHeaviest parcel: P-3 (7 kg)\nHeaviest letter: 45', 3, false, 'Sample input'),
      test('first-heaviest', '2\nAA 9.5\nBB 9.25\n1\n5\n', 'Parcels:\nAA (9.5 kg)\nBB (9.25 kg)\nHeaviest parcel: AA (9.5 kg)\nHeaviest letter: 5', 2, true, 'Heaviest is first'),
      test('ties', '3\nX1 1\nX2 3\nX3 3\n3\n7 7 7\n', 'Parcels:\nX1 (1 kg)\nX2 (3 kg)\nX3 (3 kg)\nHeaviest parcel: X2 (3 kg)\nHeaviest letter: 7', 2, true, 'Equal weights keep the first'),
    ],
    rubric: [
      { id: 'op-gt', criterion: 'Parcel overloads operator> returning bool', marks: 1.5, concept: 'operator-overloading', check: { type: 'regex', pattern: R`bool\s+(Parcel\s*::\s*)?operator\s*>\s*\(` }, feedbackFail: 'heaviest() uses a > b, so Parcel needs bool operator>(const Parcel& other) const.' },
      { id: 'op-out', criterion: 'Friend operator<< returning ostream&', marks: 1.5, concept: 'operator-overloading', check: { type: 'all', checks: [{ type: 'regex', pattern: R`friend\s+(std::)?ostream\s*&\s*operator\s*<<` }, { type: 'regex', pattern: R`return\s+\w+\s*;[\s\S]*` }] }, feedbackFail: 'Declare friend ostream& operator<<(ostream& out, const Parcel& p); and return out so output can be chained.' },
      { id: 'templates', criterion: 'heaviest and showAll are function templates (no Parcel/int copies)', marks: 2, concept: 'templates', check: { type: 'all', checks: [{ type: 'count', pattern: R`template\s*<\s*(typename|class)\s+\w+\s*>`, min: 2 }, { type: 'not', check: { type: 'regex', pattern: R`\b(Parcel|int)\s+heaviest\s*\(\s*(Parcel|int)` } }] }, feedbackFail: 'Write heaviest and showAll once as templates; the compiler creates the Parcel and int versions.' },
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

template <typename T>
T heaviest(T arr[], int n) {
    T best = arr[0];
    for (int i = 1; i < n; i++)
        if (arr[i] > best) best = arr[i];
    return best;
}

template <typename T>
void showAll(T arr[], int n) {
    for (int i = 0; i < n; i++) cout << arr[i] << endl;
}

class Parcel {
private:
    string code;
    double kg;
public:
    Parcel(string c = "", double k = 0) : code(c), kg(k) {}
    bool operator>(const Parcel& other) const { return kg > other.kg; }
    friend ostream& operator<<(ostream& out, const Parcel& p) {
        out << p.code << " (" << p.kg << " kg)";
        return out;
    }
};

int main() {
    int n;
    cin >> n;
    Parcel* parcels = new Parcel[n];
    for (int i = 0; i < n; i++) {
        string c; double k;
        cin >> c >> k;
        parcels[i] = Parcel(c, k);
    }
    cout << "Parcels:" << endl;
    showAll(parcels, n);
    cout << "Heaviest parcel: " << heaviest(parcels, n) << endl;
    int m;
    cin >> m;
    int* letters = new int[m];
    for (int i = 0; i < m; i++) cin >> letters[i];
    cout << "Heaviest letter: " << heaviest(letters, m) << endl;
    delete[] parcels;
    delete[] letters;
    return 0;
}
`,
  },
  // ------------------------------------------------------------- OPERATORS
  {
    id: 'PRG-OPO-01', version: 1, kind: 'programming', category: 'code-writing', difficulty: 'easy',
    topics: ['operator-overloading'], marks: 10, createdAt: C, origin: 'curated',
    title: 'Money Arithmetic',
    sources: ['Lab 08 (Sajida) Examples 7–10 – +, -, ==, <<', 'Whiteboard: Complex::add (board 3)'],
    scenario: 'A wallet app stores amounts as rupees and paisa (100 paisa = 1 rupee). It needs to add and subtract amounts, compare them and print them the way a receipt does.',
    requirements: [
      'Create class Money with private int rupees, paisa. The constructor Money(int r = 0, int p = 0) must normalise: any paisa ≥ 100 is carried into rupees (e.g. 3 rupees 120 paisa → Rs. 4.20).',
      'Overload + and - as member functions returning a new Money object. You may assume the left amount is never smaller than the right one for subtraction.',
      'Overload == as a member function returning bool.',
      'Overload << as a friend function printing Rs. <rupees>.<paisa> with paisa always shown as two digits.',
    ],
    constraints: ['Do not use floating-point numbers for money.'],
    inputFormat: 'r1 p1 r2 p2',
    outputFormat: 'A = ..., B = ..., A + B = ..., A - B = ..., A == B: yes|no',
    sampleIO: [{ input: '10 75 5 50\n', output: 'A = Rs. 10.75\nB = Rs. 5.50\nA + B = Rs. 16.25\nA - B = Rs. 5.25\nA == B: no' }],
    tests: [
      test('sample', '10 75 5 50\n', 'A = Rs. 10.75\nB = Rs. 5.50\nA + B = Rs. 16.25\nA - B = Rs. 5.25\nA == B: no', 2, false, 'Sample input'),
      test('normalise-equal', '3 120 4 20\n', 'A = Rs. 4.20\nB = Rs. 4.20\nA + B = Rs. 8.40\nA - B = Rs. 0.00\nA == B: yes', 2, true, 'Normalisation and equality'),
      test('borrow', '7 5 2 99\n', 'A = Rs. 7.05\nB = Rs. 2.99\nA + B = Rs. 10.04\nA - B = Rs. 4.06\nA == B: no', 2, true, 'Borrowing in subtraction'),
    ],
    rubric: [
      { id: 'plus', criterion: 'operator+ is overloaded and returns Money', marks: 1, concept: 'operator-overloading', check: { type: 'regex', pattern: R`Money\s+(Money\s*::\s*)?operator\s*\+\s*\(` }, feedbackFail: 'Write Money operator+(const Money& other) const that returns a new object.' },
      { id: 'minus', criterion: 'operator- is overloaded and returns Money', marks: 1, concept: 'operator-overloading', check: { type: 'regex', pattern: R`Money\s+(Money\s*::\s*)?operator\s*-\s*\(` }, feedbackFail: 'Write Money operator-(const Money& other) const.' },
      { id: 'eq', criterion: 'operator== returns bool', marks: 1, concept: 'operator-overloading', check: { type: 'regex', pattern: R`bool\s+(Money\s*::\s*)?operator\s*==\s*\(` }, feedbackFail: 'Write bool operator==(const Money& other) const.' },
      { id: 'out', criterion: 'operator<< is a friend returning ostream&', marks: 1, concept: 'operator-overloading', check: { type: 'regex', pattern: R`friend\s+(std::)?ostream\s*&\s*operator\s*<<` }, feedbackFail: 'The left operand of << is cout, so operator<< must be a non-member friend: friend ostream& operator<<(ostream&, const Money&).' },
    ],
    starterCode: R`#include <iostream>
using namespace std;

class Money {
    // TODO
};

int main() {
    int r1, p1, r2, p2;
    cin >> r1 >> p1 >> r2 >> p2;
    // TODO
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <iomanip>
using namespace std;

class Money {
private:
    int rupees, paisa;
public:
    Money(int r = 0, int p = 0) {
        int total = r * 100 + p;
        rupees = total / 100;
        paisa = total % 100;
    }
    Money operator+(const Money& o) const { return Money(rupees + o.rupees, paisa + o.paisa); }
    Money operator-(const Money& o) const {
        int diff = (rupees * 100 + paisa) - (o.rupees * 100 + o.paisa);
        return Money(0, diff);
    }
    bool operator==(const Money& o) const { return rupees == o.rupees && paisa == o.paisa; }
    friend ostream& operator<<(ostream& out, const Money& m) {
        out << "Rs. " << m.rupees << "." << setw(2) << setfill('0') << m.paisa << setfill(' ');
        return out;
    }
};

int main() {
    int r1, p1, r2, p2;
    cin >> r1 >> p1 >> r2 >> p2;
    Money a(r1, p1), b(r2, p2);
    cout << "A = " << a << endl;
    cout << "B = " << b << endl;
    cout << "A + B = " << a + b << endl;
    cout << "A - B = " << a - b << endl;
    cout << "A == B: " << (a == b ? "yes" : "no") << endl;
    return 0;
}
`,
  },
  {
    id: 'PRG-OPO-02', version: 1, kind: 'programming', category: 'scenario', difficulty: 'intermediate',
    topics: ['operator-overloading'], marks: 14, createdAt: C, origin: 'curated',
    title: 'Match Clock',
    sources: ['Lab 08 (Khalid) Example 3 – Time with +, <', 'Lab 08 (Khalid) Example 4 – prefix and postfix ++', 'Lab 08 (Khalid) Example 5 – << and >> for Time'],
    scenario: 'A sports scoreboard keeps match time as minutes and seconds. The operator needs to add stoppage time, compare periods, and tick the clock forward one second at a time.',
    requirements: [
      'Create class Clock with private int minutes, seconds and a constructor Clock(int m = 0, int s = 0) that carries extra seconds into minutes (e.g. 1 min 70 s → 02:10).',
      'Overload + (adds two clocks) and < (true if the left clock is earlier) as const member functions.',
      'Overload prefix ++ (adds one second, returns a reference to the clock) and postfix ++ (adds one second, returns the OLD value).',
      'Overload << to print mm:ss with two digits each, and >> to read minutes and seconds (both friends). After >> the clock must be normalised.',
      'In main() follow exactly the statements shown in the output format.',
    ],
    constraints: ['Use the dummy int parameter for postfix ++.'],
    inputFormat: 'Two clocks, each as "minutes seconds".',
    outputFormat: 'a = <a>\nb = <b>\na + b = <a+b>\na is shorter | a is not shorter (using a < b)\nc = <c>, a = <a>   (where Clock c = a++;)\nd = <d>, b = <b>   (where Clock d = ++b;)',
    sampleIO: [{ input: '44 59 2 30\n', output: 'a = 44:59\nb = 02:30\na + b = 47:29\na is not shorter\nc = 44:59, a = 45:00\nd = 02:31, b = 02:31' }],
    tests: [
      test('sample', '44 59 2 30\n', 'a = 44:59\nb = 02:30\na + b = 47:29\na is not shorter\nc = 44:59, a = 45:00\nd = 02:31, b = 02:31', 3, false, 'Sample input'),
      test('zero', '0 59 0 0\n', 'a = 00:59\nb = 00:00\na + b = 00:59\na is not shorter\nc = 00:59, a = 01:00\nd = 00:01, b = 00:01', 3, true, 'Minute rollover on ++'),
      test('normalise-input', '1 70 3 5\n', 'a = 02:10\nb = 03:05\na + b = 05:15\na is shorter\nc = 02:10, a = 02:11\nd = 03:06, b = 03:06', 2, true, 'Normalising after >>'),
    ],
    rubric: [
      { id: 'prefix', criterion: 'Prefix ++ returns Clock& with no parameter', marks: 1.5, concept: 'operator-overloading', check: { type: 'regex', pattern: R`Clock\s*&\s*(Clock\s*::\s*)?operator\s*\+\+\s*\(\s*\)` }, feedbackFail: 'Prefix: Clock& operator++() { ...; return *this; }' },
      { id: 'postfix', criterion: 'Postfix ++ uses the dummy int parameter and returns a copy', marks: 1.5, concept: 'operator-overloading', check: { type: 'regex', pattern: R`Clock\s+(Clock\s*::\s*)?operator\s*\+\+\s*\(\s*int\s*\w*\s*\)` }, feedbackFail: 'Postfix: Clock operator++(int) { Clock old = *this; ...; return old; }' },
      { id: 'stream', criterion: 'Friend << and >> returning the stream', marks: 1, concept: 'operator-overloading', check: { type: 'all', checks: [{ type: 'regex', pattern: R`ostream\s*&\s*operator\s*<<` }, { type: 'regex', pattern: R`istream\s*&\s*operator\s*>>` }] }, feedbackFail: 'Write friend ostream& operator<<(ostream&, const Clock&) and friend istream& operator>>(istream&, Clock&).' },
      { id: 'less', criterion: 'operator< returns bool', marks: 1, concept: 'operator-overloading', check: { type: 'regex', pattern: R`bool\s+(Clock\s*::\s*)?operator\s*<\s*\(` }, feedbackFail: 'Write bool operator<(const Clock& other) const comparing total seconds.' },
      { id: 'private', criterion: 'minutes and seconds are private', marks: 1, concept: 'encapsulation', check: { type: 'not', check: { type: 'regex', pattern: R`public\s*:\s*int\s+minutes` } }, feedbackFail: 'Keep the data members private; the friend operators can still read them.' },
    ],
    starterCode: R`#include <iostream>
using namespace std;

int main() {
    // Clock a, b; cin >> a >> b; ...
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <iomanip>
using namespace std;

class Clock {
private:
    int minutes, seconds;
    void normalise() { minutes += seconds / 60; seconds %= 60; }
public:
    Clock(int m = 0, int s = 0) : minutes(m), seconds(s) { normalise(); }
    Clock operator+(const Clock& o) const { return Clock(minutes + o.minutes, seconds + o.seconds); }
    bool operator<(const Clock& o) const { return minutes * 60 + seconds < o.minutes * 60 + o.seconds; }
    Clock& operator++() { seconds++; normalise(); return *this; }
    Clock operator++(int) { Clock old = *this; seconds++; normalise(); return old; }
    friend ostream& operator<<(ostream& out, const Clock& c) {
        out << setfill('0') << setw(2) << c.minutes << ":" << setw(2) << c.seconds << setfill(' ');
        return out;
    }
    friend istream& operator>>(istream& in, Clock& c) {
        in >> c.minutes >> c.seconds;
        c.normalise();
        return in;
    }
};

int main() {
    Clock a, b;
    cin >> a >> b;
    cout << "a = " << a << endl;
    cout << "b = " << b << endl;
    cout << "a + b = " << a + b << endl;
    cout << (a < b ? "a is shorter" : "a is not shorter") << endl;
    Clock c = a++;
    cout << "c = " << c << ", a = " << a << endl;
    Clock d = ++b;
    cout << "d = " << d << ", b = " << b << endl;
    return 0;
}
`,
  },
  {
    id: 'PRG-OPO-03', version: 1, kind: 'programming', category: 'scenario', difficulty: 'advanced',
    topics: ['operator-overloading', 'encapsulation'], marks: 15, createdAt: C, origin: 'curated',
    title: 'Cricket Innings Scoreboard',
    sources: ['Lab 08 (Khalid) Example 6 – safe subscript operator returning a reference', 'Lab 08 (Khalid) Task 3 – operator+= and friend <<', 'Lab 08 (Sajida) Example 9 – =='],
    scenario: 'A school cricket tournament plays six-over innings. The scorer records runs per over, adds extras (wides and no-balls) separately, and needs to know whether the two teams finished level.',
    requirements: [
      'Create class Innings with private int runs[6], int extras, int spare (used for invalid overs).',
      'int& operator[](int over): overs are numbered 1–6. For an invalid over print "Invalid over <n>", set spare to 0 and return spare; otherwise return a reference to that over so it can be read and written.',
      'Innings& operator+=(int r) adds r to extras and returns *this.',
      'int total() const = all runs + extras. bool operator==(const Innings& other) const compares totals.',
      'friend operator<< prints the six overs separated by spaces, then " | extras <e> | total <t>".',
      'main() reads both teams\' overs and k commands: S <team> <over> <runs> (set an over), X <team> <runs> (add extras), G <team> <over> (store the value in a variable first: int v = team[over]; then print "<team> over <over>: <v>"). Finally print A:, B: and the result.',
    ],
    constraints: ['Do not make the runs array public.', 'The result line is "Result: level" or "Result: not level".'],
    inputFormat: 'Line 1: six overs of team A. Line 2: six overs of team B. Line 3: k. Next k lines: commands.',
    outputFormat: 'Command outputs in order, then  A: <innings>,  B: <innings>,  Result: ...',
    sampleIO: [{ input: '4 10 0 6 8 7\n5 5 5 5 5 5\n4\nS A 3 2\nX B 6\nG A 3\nG B 9\n', output: 'A over 3: 2\nInvalid over 9\nB over 9: 0\nA: 4 10 2 6 8 7 | extras 0 | total 37\nB: 5 5 5 5 5 5 | extras 6 | total 36\nResult: not level' }],
    tests: [
      test('sample', '4 10 0 6 8 7\n5 5 5 5 5 5\n4\nS A 3 2\nX B 6\nG A 3\nG B 9\n', 'A over 3: 2\nInvalid over 9\nB over 9: 0\nA: 4 10 2 6 8 7 | extras 0 | total 37\nB: 5 5 5 5 5 5 | extras 6 | total 36\nResult: not level', 4, false, 'Sample input'),
      test('level', '1 1 1 1 1 1\n0 0 0 0 0 0\n3\nS B 1 6\nX A 0\nG B 1\n', 'B over 1: 6\nA: 1 1 1 1 1 1 | extras 0 | total 6\nB: 6 0 0 0 0 0 | extras 0 | total 6\nResult: level', 3, true, 'Teams level after a write through []'),
      test('invalid-write', '0 0 0 0 0 0\n0 0 0 0 0 0\n2\nS A 7 50\nX A 3\n', 'Invalid over 7\nA: 0 0 0 0 0 0 | extras 3 | total 3\nB: 0 0 0 0 0 0 | extras 0 | total 0\nResult: not level', 3, true, 'Writing to an invalid over is safe'),
    ],
    rubric: [
      { id: 'subscript-ref', criterion: 'operator[] returns int& (allows writing)', marks: 1, concept: 'operator-overloading', check: { type: 'regex', pattern: R`int\s*&\s*(Innings\s*::\s*)?operator\s*\[\s*\]\s*\(` }, feedbackFail: 'Return a reference: int& operator[](int over). Returning int would make team[over] = runs impossible.' },
      { id: 'plus-eq', criterion: 'operator+= returns Innings& (return *this)', marks: 1, concept: 'operator-overloading', check: { type: 'all', checks: [{ type: 'regex', pattern: R`Innings\s*&\s*(Innings\s*::\s*)?operator\s*\+=\s*\(` }, { type: 'regex', pattern: R`return\s*\*\s*this` }] }, feedbackFail: 'Write Innings& operator+=(int r) { extras += r; return *this; }' },
      { id: 'eq', criterion: 'operator== returns bool', marks: 1, concept: 'operator-overloading', check: { type: 'regex', pattern: R`bool\s+(Innings\s*::\s*)?operator\s*==\s*\(` }, feedbackFail: 'Write bool operator==(const Innings& other) const.' },
      { id: 'out', criterion: 'friend operator<< returning ostream&', marks: 1, concept: 'operator-overloading', check: { type: 'regex', pattern: R`friend\s+(std::)?ostream\s*&\s*operator\s*<<` }, feedbackFail: 'Write friend ostream& operator<<(ostream&, const Innings&).' },
      { id: 'private-runs', criterion: 'runs array is private', marks: 1, concept: 'encapsulation', check: { type: 'all', checks: [{ type: 'regex', pattern: R`int\s+runs\s*\[\s*6\s*\]` }, { type: 'not', check: { type: 'regex', pattern: R`public\s*:[^}]*?int\s+runs\s*\[` } }] }, feedbackFail: 'Keep int runs[6] private and give access through operator[].' },
    ],
    starterCode: R`#include <iostream>
using namespace std;

class Innings {
    // TODO
};

int main() {
    // TODO
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
using namespace std;

class Innings {
private:
    int runs[6];
    int extras;
    int spare;
public:
    Innings() : extras(0), spare(0) { for (int i = 0; i < 6; i++) runs[i] = 0; }
    int& operator[](int over) {
        if (over < 1 || over > 6) {
            cout << "Invalid over " << over << endl;
            spare = 0;
            return spare;
        }
        return runs[over - 1];
    }
    Innings& operator+=(int r) { extras += r; return *this; }
    int total() const {
        int t = extras;
        for (int i = 0; i < 6; i++) t += runs[i];
        return t;
    }
    bool operator==(const Innings& o) const { return total() == o.total(); }
    friend ostream& operator<<(ostream& out, const Innings& in) {
        for (int i = 0; i < 6; i++) out << (i ? " " : "") << in.runs[i];
        out << " | extras " << in.extras << " | total " << in.total();
        return out;
    }
};

int main() {
    Innings a, b;
    for (int i = 1; i <= 6; i++) cin >> a[i];
    for (int i = 1; i <= 6; i++) cin >> b[i];
    int k;
    cin >> k;
    for (int i = 0; i < k; i++) {
        char cmd, team;
        cin >> cmd >> team;
        Innings& t = (team == 'A') ? a : b;
        if (cmd == 'S') { int over, r; cin >> over >> r; t[over] = r; }
        else if (cmd == 'X') { int r; cin >> r; t += r; }
        else if (cmd == 'G') {
            int over;
            cin >> over;
            int v = t[over];
            cout << team << " over " << over << ": " << v << endl;
        }
    }
    cout << "A: " << a << endl;
    cout << "B: " << b << endl;
    cout << "Result: " << (a == b ? "level" : "not level") << endl;
    return 0;
}
`,
  },
];
