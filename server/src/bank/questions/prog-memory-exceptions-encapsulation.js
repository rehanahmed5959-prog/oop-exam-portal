// Programming questions: dynamic memory, exception handling, encapsulation.
const R = String.raw;
const test = (name, input, expected, marks, hidden = true, label) => ({ name, label: label || name, input, expected, marks, hidden });
const C = '2026-12-19';

export default [
  // ------------------------------------------------------------ DYNAMIC MEMORY
  {
    id: 'PRG-DMA-01', version: 1, kind: 'programming', category: 'code-writing', difficulty: 'easy',
    topics: ['dynamic-memory'], marks: 10, createdAt: C, origin: 'curated',
    title: 'Rainfall Analyzer',
    sources: ['Lab 09 Task 1 – Dynamic Array: Marks Analyzer (pattern)', 'Lab 09 Example 2 – array whose size is decided at run time'],
    scenario: 'A weather station records daily rainfall in whole millimetres. The number of days in a report is only known when the program runs, so the readings must be stored in a dynamic array.',
    requirements: [
      'Read n and create int* rain = new int[n]; read the n readings.',
      'Print the average with one decimal place, the wettest day (first day with the highest reading, days numbered from 1), the days above the average, and the number of dry days (0 mm).',
      'Print "none" if no day is above the average.',
      'Free the array with delete[] and set the pointer to nullptr.',
    ],
    constraints: ['Do not use a variable-length array (int rain[n]) or a fixed-size array.'],
    inputFormat: 'n, then n integers.',
    outputFormat: 'Average: <x.x>\nWettest day: <d> (<mm> mm)\nDays above average: <d1> <d2> ... | none\nDry days: <k>',
    sampleIO: [{ input: '5\n10 0 30 0 22\n', output: 'Average: 12.4\nWettest day: 3 (30 mm)\nDays above average: 3 5\nDry days: 2' }],
    tests: [
      test('sample', '5\n10 0 30 0 22\n', 'Average: 12.4\nWettest day: 3 (30 mm)\nDays above average: 3 5\nDry days: 2', 2, false, 'Sample input'),
      test('all-equal', '3\n5 5 5\n', 'Average: 5.0\nWettest day: 1 (5 mm)\nDays above average: none\nDry days: 0', 2, true, 'No day above average'),
      test('one-dry-day', '1\n0\n', 'Average: 0.0\nWettest day: 1 (0 mm)\nDays above average: none\nDry days: 1', 2, true, 'Single dry day'),
    ],
    rubric: [
      { id: 'new-array', criterion: 'Readings stored with new int[n]', marks: 1, concept: 'dynamic-memory', check: { type: 'regex', pattern: R`new\s+int\s*\[` }, feedbackFail: 'Create the array on the heap: int* rain = new int[n];' },
      { id: 'delete-array', criterion: 'Array freed with delete[] (not delete)', marks: 1, concept: 'dynamic-memory', check: { type: 'regex', pattern: R`delete\s*\[\s*\]\s*\w+` }, feedbackFail: 'Memory from new[] must be freed with delete[] rain;' },
      { id: 'no-vla', criterion: 'No variable-length or fixed-size array used for the readings', marks: 1, concept: 'dynamic-memory', check: { type: 'not', check: { type: 'regex', pattern: R`\bint\s+\w+\s*\[\s*(n|\d{2,})\s*\]` } }, feedbackFail: 'int rain[n] is not standard C++ and a fixed size wastes or overflows memory; use new int[n].' },
      { id: 'memory', criterion: 'No leaks or out-of-bounds accesses (AddressSanitizer)', marks: 1, concept: 'dynamic-memory', check: { type: 'memory' }, feedbackFail: 'Check loop bounds (0 to n-1) and free the array.' },
    ],
    starterCode: R`#include <iostream>
#include <iomanip>
using namespace std;

int main() {
    int n;
    cin >> n;
    // TODO
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <iomanip>
using namespace std;

int main() {
    int n;
    cin >> n;
    int* rain = new int[n];
    for (int i = 0; i < n; i++) cin >> rain[i];
    int total = 0, wettest = 0, dry = 0;
    for (int i = 0; i < n; i++) {
        total += rain[i];
        if (rain[i] > rain[wettest]) wettest = i;
        if (rain[i] == 0) dry++;
    }
    double avg = (double)total / n;
    cout << fixed << setprecision(1) << "Average: " << avg << endl;
    cout << "Wettest day: " << wettest + 1 << " (" << rain[wettest] << " mm)" << endl;
    cout << "Days above average:";
    bool any = false;
    for (int i = 0; i < n; i++)
        if (rain[i] > avg) { cout << " " << i + 1; any = true; }
    if (!any) cout << " none";
    cout << endl;
    cout << "Dry days: " << dry << endl;
    delete[] rain;
    rain = nullptr;
    return 0;
}
`,
  },
  {
    id: 'PRG-DMA-02', version: 1, kind: 'programming', category: 'scenario', difficulty: 'intermediate',
    topics: ['dynamic-memory', 'encapsulation'], marks: 12, createdAt: C, origin: 'curated',
    title: 'Wedding Guest List That Grows',
    sources: ['Lab 09 Task 2 – A List That Grows: IntList (pattern)', 'Lab 09 Example 4 – doubling the capacity', 'Lab 09 Example 5 – new in the constructor, delete in the destructor'],
    scenario: 'An event planner keeps a guest list whose size is not known in advance. The list starts small and doubles its capacity whenever it is full, so no space is wasted and no guest is ever refused.',
    requirements: [
      'Create class GuestList with private string* names, int count, int capacity and a private void grow() that doubles the capacity (allocate bigger → copy → delete[] old) and prints "Resizing: <old> -> <new>".',
      'Constructor: capacity 2, count 0, names = new string[capacity]. Destructor: delete[] names and print "Guest list freed".',
      'void add(string name) (grows first if full); bool remove(string name) (shift the following names left; false if not found); void print() const.',
      'print() shows "Guests (<count>/<capacity>): " followed by the names separated by ", ", or "none" if empty.',
      'Commands: A <name>, R <name> (print "Removed <name>" or "<name> not found"), P.',
    ],
    constraints: ['Do not use a fixed-size array.'],
    inputFormat: 'k, then k commands.',
    outputFormat: 'Lines printed by the commands, then the destructor message.',
    sampleIO: [{ input: '6\nA Ali\nA Sara\nA Omar\nP\nR Sara\nP\n', output: 'Resizing: 2 -> 4\nGuests (3/4): Ali, Sara, Omar\nRemoved Sara\nGuests (2/4): Ali, Omar\nGuest list freed' }],
    tests: [
      test('sample', '6\nA Ali\nA Sara\nA Omar\nP\nR Sara\nP\n', 'Resizing: 2 -> 4\nGuests (3/4): Ali, Sara, Omar\nRemoved Sara\nGuests (2/4): Ali, Omar\nGuest list freed', 3, false, 'Sample input'),
      test('empty', '4\nR Zed\nP\nA Noor\nP\n', 'Zed not found\nGuests (0/2): none\nGuests (1/2): Noor\nGuest list freed', 3, true, 'Empty list and missing name'),
      test('grow-twice', '7\nA a\nA b\nA c\nA d\nA e\nP\nR a\n', 'Resizing: 2 -> 4\nResizing: 4 -> 8\nGuests (5/8): a, b, c, d, e\nRemoved a\nGuest list freed', 2, true, 'Growing twice'),
    ],
    rubric: [
      { id: 'grow', criterion: 'grow() allocates a bigger array and deletes the old one', marks: 1, concept: 'dynamic-memory', check: { type: 'all', checks: [{ type: 'regex', pattern: R`new\s+string\s*\[` }, { type: 'count', pattern: R`delete\s*\[\s*\]`, min: 2 }] }, feedbackFail: 'grow(): string* bigger = new string[capacity * 2]; copy; delete[] names; names = bigger;' },
      { id: 'destructor', criterion: 'Destructor frees the array', marks: 1, concept: 'dynamic-memory', check: { type: 'regex', pattern: R`~\s*GuestList\s*\(\s*\)\s*\{[^}]*delete\s*\[\s*\]` }, feedbackFail: 'Write ~GuestList() { delete[] names; ... }' },
      { id: 'private', criterion: 'Data members are private', marks: 1, concept: 'encapsulation', check: { type: 'not', check: { type: 'regex', pattern: R`public\s*:\s*(string\s*\*|int)\s+\w+\s*;` } }, feedbackFail: 'Keep names, count and capacity private; only the operations are public.' },
      { id: 'memory', criterion: 'No leaks or invalid accesses (AddressSanitizer)', marks: 1, concept: 'dynamic-memory', check: { type: 'memory' }, feedbackFail: 'Check that the old array is deleted after copying, and that remove() does not read past count.' },
    ],
    starterCode: R`#include <iostream>
#include <string>
using namespace std;

class GuestList {
    // TODO
};

int main() {
    // TODO
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <string>
using namespace std;

class GuestList {
private:
    string* names;
    int count, capacity;
    void grow() {
        string* bigger = new string[capacity * 2];
        for (int i = 0; i < count; i++) bigger[i] = names[i];
        delete[] names;
        names = bigger;
        cout << "Resizing: " << capacity << " -> " << capacity * 2 << endl;
        capacity *= 2;
    }
public:
    GuestList() : count(0), capacity(2) { names = new string[capacity]; }
    ~GuestList() { delete[] names; cout << "Guest list freed" << endl; }
    void add(string name) {
        if (count == capacity) grow();
        names[count++] = name;
    }
    bool remove(string name) {
        for (int i = 0; i < count; i++) {
            if (names[i] == name) {
                for (int j = i; j < count - 1; j++) names[j] = names[j + 1];
                count--;
                return true;
            }
        }
        return false;
    }
    void print() const {
        cout << "Guests (" << count << "/" << capacity << "): ";
        if (count == 0) cout << "none";
        for (int i = 0; i < count; i++) cout << (i ? ", " : "") << names[i];
        cout << endl;
    }
};

int main() {
    GuestList list;
    int k;
    cin >> k;
    for (int i = 0; i < k; i++) {
        char cmd;
        cin >> cmd;
        if (cmd == 'A') { string n; cin >> n; list.add(n); }
        else if (cmd == 'R') {
            string n; cin >> n;
            if (list.remove(n)) cout << "Removed " << n << endl;
            else cout << n << " not found" << endl;
        } else if (cmd == 'P') list.print();
    }
    return 0;
}
`,
  },
  {
    id: 'PRG-DMA-03', version: 1, kind: 'programming', category: 'completion', difficulty: 'advanced',
    topics: ['dynamic-memory'], marks: 15, createdAt: C, origin: 'curated',
    title: 'Train Routes – Complete the Rule of Three',
    sources: ['Lab 12 Task 2 – The Rule of Three: Playlist (pattern)', 'Lab 12 Examples 2–5 – shallow copy, deep copy, copy assignment', 'Copy_Shallow_Deep lecture'],
    scenario: 'A railway timetable program stores each route\'s stations in a dynamic array. New routes are created by copying an existing route and then editing the copy. With the default (shallow) copy, editing one route silently changes the other and the program crashes at exit.',
    requirements: [
      'Complete class Route in the starter code. main() is given and must not be changed.',
      'Write a deep copy constructor Route(const Route& other) that prints "[copy constructor: <other name>]".',
      'Write a deep copy assignment operator that prints "[self-assignment ignored]" for r = r; and otherwise "[copy assignment: <other name>]", frees the old array, copies, and returns *this.',
      'Write a destructor that frees the stations array.',
    ],
    constraints: ['Do not change main() or the show() format.', 'No memory leaks or double deletes.'],
    inputFormat: 'n, then n station names.',
    outputFormat: 'The three copy messages, then the three routes as printed by show().',
    sampleIO: [{ input: '3\nLahore Okara Multan\n', output: '[copy constructor: Express]\n[copy assignment: Express]\n[self-assignment ignored]\nExpress (3): Lahore -> Okara -> Multan\nLocal (3): Depot -> Okara -> Multan\nNight (3): Lahore -> Okara -> Multan' }],
    tests: [
      test('sample', '3\nLahore Okara Multan\n', '[copy constructor: Express]\n[copy assignment: Express]\n[self-assignment ignored]\nExpress (3): Lahore -> Okara -> Multan\nLocal (3): Depot -> Okara -> Multan\nNight (3): Lahore -> Okara -> Multan', 4, false, 'Sample input'),
      test('one-station', '1\nKarachi\n', '[copy constructor: Express]\n[copy assignment: Express]\n[self-assignment ignored]\nExpress (1): Karachi\nLocal (1): Depot\nNight (1): Karachi', 3, true, 'Single station'),
      test('four-stations', '4\nPeshawar Mardan Swabi Attock\n', '[copy constructor: Express]\n[copy assignment: Express]\n[self-assignment ignored]\nExpress (4): Peshawar -> Mardan -> Swabi -> Attock\nLocal (4): Depot -> Mardan -> Swabi -> Attock\nNight (4): Peshawar -> Mardan -> Swabi -> Attock', 3, true, 'Assignment into a smaller route'),
    ],
    rubric: [
      { id: 'copy-ctor', criterion: 'Copy constructor takes const Route&', marks: 1, concept: 'dynamic-memory', check: { type: 'regex', pattern: R`Route\s*\(\s*const\s+Route\s*&\s*\w*\s*\)` }, feedbackFail: 'Signature: Route(const Route& other). By value would recurse forever; without it the default shallow copy is used.' },
      { id: 'deep', criterion: 'Copy allocates its own array (new string[...] in copy operations)', marks: 1, concept: 'dynamic-memory', check: { type: 'count', pattern: R`new\s+string\s*\[`, min: 3 }, feedbackFail: 'A deep copy allocates a new array and copies each station; copying only the pointer is a shallow copy.' },
      { id: 'assign', criterion: 'operator= returns Route& and checks self-assignment', marks: 1, concept: 'dynamic-memory', check: { type: 'all', checks: [{ type: 'regex', pattern: R`Route\s*&\s*(Route\s*::\s*)?operator\s*=\s*\(\s*const\s+Route\s*&` }, { type: 'regex', pattern: R`this\s*==\s*&\s*\w+|&\s*\w+\s*==\s*this` }, { type: 'regex', pattern: R`return\s*\*\s*this` }] }, feedbackFail: 'Route& operator=(const Route& other) { if (this == &other) {...; return *this;} delete[] stations; ...; return *this; }' },
      { id: 'memory', criterion: 'No leaks, double deletes or use-after-free (AddressSanitizer)', marks: 2, concept: 'dynamic-memory', check: { type: 'memory' }, feedbackFail: 'Free the old array in operator=, free the array in the destructor, and never share one array between two routes.' },
    ],
    starterCode: R`#include <iostream>
#include <string>
using namespace std;

class Route {
private:
    string name;
    string* stations;
    int count, capacity;
public:
    Route(string n, int cap) {
        name = n;
        capacity = cap;
        count = 0;
        stations = new string[capacity];
    }
    // TODO: copy constructor, copy assignment operator, destructor (Rule of Three)

    void addStation(string s) { if (count < capacity) stations[count++] = s; }
    void setName(string n) { name = n; }
    void setStation(int i, string s) { if (i >= 0 && i < count) stations[i] = s; }
    void show() const {
        cout << name << " (" << count << "): ";
        for (int i = 0; i < count; i++) cout << (i ? " -> " : "") << stations[i];
        cout << endl;
    }
};

int main() {
    int n;
    cin >> n;
    Route express("Express", n);
    for (int i = 0; i < n; i++) { string s; cin >> s; express.addStation(s); }

    Route local = express;          // copy constructor
    local.setName("Local");
    local.setStation(0, "Depot");

    Route night("Night", 1);
    night = express;                // copy assignment
    night.setName("Night");
    night = night;                  // self-assignment

    express.show();
    local.show();
    night.show();
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <string>
using namespace std;

class Route {
private:
    string name;
    string* stations;
    int count, capacity;
public:
    Route(string n, int cap) {
        name = n;
        capacity = cap;
        count = 0;
        stations = new string[capacity];
    }
    Route(const Route& other) {
        name = other.name;
        capacity = other.capacity;
        count = other.count;
        stations = new string[capacity];
        for (int i = 0; i < count; i++) stations[i] = other.stations[i];
        cout << "[copy constructor: " << other.name << "]" << endl;
    }
    Route& operator=(const Route& other) {
        if (this == &other) {
            cout << "[self-assignment ignored]" << endl;
            return *this;
        }
        cout << "[copy assignment: " << other.name << "]" << endl;
        delete[] stations;
        name = other.name;
        capacity = other.capacity;
        count = other.count;
        stations = new string[capacity];
        for (int i = 0; i < count; i++) stations[i] = other.stations[i];
        return *this;
    }
    ~Route() { delete[] stations; }

    void addStation(string s) { if (count < capacity) stations[count++] = s; }
    void setName(string n) { name = n; }
    void setStation(int i, string s) { if (i >= 0 && i < count) stations[i] = s; }
    void show() const {
        cout << name << " (" << count << "): ";
        for (int i = 0; i < count; i++) cout << (i ? " -> " : "") << stations[i];
        cout << endl;
    }
};

int main() {
    int n;
    cin >> n;
    Route express("Express", n);
    for (int i = 0; i < n; i++) { string s; cin >> s; express.addStation(s); }

    Route local = express;          // copy constructor
    local.setName("Local");
    local.setStation(0, "Depot");

    Route night("Night", 1);
    night = express;                // copy assignment
    night.setName("Night");
    night = night;                  // self-assignment

    express.show();
    local.show();
    night.show();
    return 0;
}
`,
  },
  // -------------------------------------------------------------- EXCEPTIONS
  {
    id: 'PRG-EXC-01', version: 1, kind: 'programming', category: 'code-writing', difficulty: 'easy',
    topics: ['exception-handling'], marks: 10, createdAt: C, origin: 'curated',
    title: 'Cinema Ticket Counter',
    sources: ['Lab 12 Task 3 – Safe Calculator (pattern: throw in a function, catch per type, count successes)', 'Lab 12 Standard Exceptions table', 'Exception_Handling lecture – invalid marks example'],
    scenario: 'A cinema counter calculates ticket prices. Standard seats cost Rs. 800, Gold Rs. 1500 and Box Rs. 3000. Children under 12 pay half price and seniors aged 60 or more get 30% off. The cashier sometimes types wrong data, and the program must reject it without crashing.',
    requirements: [
      'Write int ticketPrice(int age, char seat) that returns the price (child: price / 2, senior: price * 7 / 10).',
      'Check in this order: age < 0 → throw invalid_argument("Age cannot be negative"); age > 120 → throw out_of_range("Age <age> is not realistic"); unknown seat → throw invalid_argument("Unknown seat type \'<seat>\'").',
      'In main(), process each request inside try. Catch invalid_argument (print "Rejected (input): <what>") and out_of_range (print "Rejected (range): <what>") in separate catch blocks, by const reference.',
      'Finally print how many tickets were issued and how many requests were rejected.',
    ],
    constraints: ['Use the standard exception classes from <stdexcept>.'],
    inputFormat: 'n, then n lines: <age> <seat> with seat S, G or B.',
    outputFormat: 'Age <age>, seat <seat>: Rs. <price>  or a Rejected line, then  Issued: <i>, Rejected: <r>',
    sampleIO: [{ input: '5\n30 S\n8 G\n-4 S\n70 B\n25 X\n', output: "Age 30, seat S: Rs. 800\nAge 8, seat G: Rs. 750\nRejected (input): Age cannot be negative\nAge 70, seat B: Rs. 2100\nRejected (input): Unknown seat type 'X'\nIssued: 3, Rejected: 2" }],
    tests: [
      test('sample', '5\n30 S\n8 G\n-4 S\n70 B\n25 X\n', "Age 30, seat S: Rs. 800\nAge 8, seat G: Rs. 750\nRejected (input): Age cannot be negative\nAge 70, seat B: Rs. 2100\nRejected (input): Unknown seat type 'X'\nIssued: 3, Rejected: 2", 2, false, 'Sample input'),
      test('range-and-boundaries', '3\n130 S\n12 S\n60 G\n', 'Rejected (range): Age 130 is not realistic\nAge 12, seat S: Rs. 800\nAge 60, seat G: Rs. 1050\nIssued: 2, Rejected: 1', 2, true, 'out_of_range and age boundaries'),
      test('children', '2\n0 B\n11 B\n', 'Age 0, seat B: Rs. 1500\nAge 11, seat B: Rs. 1500\nIssued: 2, Rejected: 0', 2, true, 'No rejections'),
    ],
    rubric: [
      { id: 'throw-ia', criterion: 'Throws invalid_argument', marks: 1, concept: 'exception-handling', check: { type: 'regex', pattern: R`throw\s+(std::)?invalid_argument\s*\(` }, feedbackFail: 'Report bad input with throw invalid_argument("...");' },
      { id: 'throw-oor', criterion: 'Throws out_of_range', marks: 1, concept: 'exception-handling', check: { type: 'regex', pattern: R`throw\s+(std::)?out_of_range\s*\(` }, feedbackFail: 'An age outside the realistic range is an out_of_range error.' },
      { id: 'catch-ref', criterion: 'Both exception types caught by const reference', marks: 1, concept: 'exception-handling', check: { type: 'all', checks: [{ type: 'regex', pattern: R`catch\s*\(\s*const\s+(std::)?invalid_argument\s*&` }, { type: 'regex', pattern: R`catch\s*\(\s*const\s+(std::)?out_of_range\s*&` }] }, feedbackFail: 'Write catch (const invalid_argument& e) and catch (const out_of_range& e) — catching by value copies and can slice the object.' },
      { id: 'what', criterion: 'Messages come from e.what()', marks: 1, concept: 'exception-handling', check: { type: 'count', pattern: R`\.what\s*\(\s*\)`, min: 2 }, feedbackFail: 'Print the message stored in the exception with e.what().' },
    ],
    starterCode: R`#include <iostream>
#include <stdexcept>
#include <string>
using namespace std;

int ticketPrice(int age, char seat) {
    // TODO
    return 0;
}

int main() {
    // TODO
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <stdexcept>
#include <string>
using namespace std;

int ticketPrice(int age, char seat) {
    if (age < 0) throw invalid_argument("Age cannot be negative");
    if (age > 120) throw out_of_range("Age " + to_string(age) + " is not realistic");
    int price;
    if (seat == 'S') price = 800;
    else if (seat == 'G') price = 1500;
    else if (seat == 'B') price = 3000;
    else throw invalid_argument(string("Unknown seat type '") + seat + "'");
    if (age < 12) return price / 2;
    if (age >= 60) return price * 7 / 10;
    return price;
}

int main() {
    int n, issued = 0, rejected = 0;
    cin >> n;
    for (int i = 0; i < n; i++) {
        int age; char seat;
        cin >> age >> seat;
        try {
            int p = ticketPrice(age, seat);
            cout << "Age " << age << ", seat " << seat << ": Rs. " << p << endl;
            issued++;
        } catch (const invalid_argument& e) {
            cout << "Rejected (input): " << e.what() << endl;
            rejected++;
        } catch (const out_of_range& e) {
            cout << "Rejected (range): " << e.what() << endl;
            rejected++;
        }
    }
    cout << "Issued: " << issued << ", Rejected: " << rejected << endl;
    return 0;
}
`,
  },
  {
    id: 'PRG-EXC-02', version: 1, kind: 'programming', category: 'scenario', difficulty: 'intermediate',
    topics: ['exception-handling'], marks: 14, createdAt: C, origin: 'curated',
    title: 'Campus Wallet – Custom Exception Hierarchy',
    sources: ['Lab 12 Example 11 – custom exception and a constructor that throws', 'Lab 12 Task 5 – Cinema Booking exception hierarchy (pattern)'],
    scenario: 'Students pay at the campus cafeteria with a digital wallet. A payment can fail because the balance is too low or because the daily spending limit of Rs. 2000 would be exceeded. Invalid amounts must also be rejected, and a wallet cannot be opened with a negative balance.',
    requirements: [
      'Create class WalletError : public runtime_error, and two classes derived from WalletError: InsufficientBalance (stores how much is missing, message "Insufficient balance", getter getShortBy()) and DailyLimitExceeded (message "Daily limit of Rs. 2000 exceeded").',
      'Class Wallet(string owner, int balance): the constructor throws invalid_argument("Opening balance cannot be negative") for a negative balance.',
      'void pay(int amount): amount ≤ 0 → invalid_argument("Amount must be positive"); spentToday + amount > 2000 → DailyLimitExceeded; amount > balance → InsufficientBalance(amount − balance). On success update balance and spentToday and print "Paid <a>, balance <b>".',
      'void topUp(int amount): amount ≤ 0 → invalid_argument("Amount must be positive"); otherwise add it and print "Topped up <a>, balance <b>".',
      'In main(), catch in this order: InsufficientBalance ("Error: Insufficient balance, short by Rs. <x>"), WalletError ("Error: <what>"), then exception ("Invalid: <what>"). If the constructor throws, print "Wallet not created: <what>" and stop.',
    ],
    constraints: ['All catches by const reference.', 'Failed payments do not count towards the daily total.'],
    inputFormat: 'Line 1: <owner> <opening balance> <k>. Next k lines: P <amount> or T <amount>.',
    outputFormat: 'One line per command as described.',
    sampleIO: [{ input: 'Ali 1500 5\nP 400\nP 1500\nT 1000\nP 1800\nP -5\n', output: 'Paid 400, balance 1100\nError: Insufficient balance, short by Rs. 400\nTopped up 1000, balance 2100\nError: Daily limit of Rs. 2000 exceeded\nInvalid: Amount must be positive' }],
    tests: [
      test('sample', 'Ali 1500 5\nP 400\nP 1500\nT 1000\nP 1800\nP -5\n', 'Paid 400, balance 1100\nError: Insufficient balance, short by Rs. 400\nTopped up 1000, balance 2100\nError: Daily limit of Rs. 2000 exceeded\nInvalid: Amount must be positive', 4, false, 'Sample input'),
      test('bad-opening', 'Sara -10 1\nP 5\n', 'Wallet not created: Opening balance cannot be negative', 3, true, 'Constructor throws'),
      test('limit-exact', 'Omar 5000 3\nP 2000\nP 1\nT 0\n', 'Paid 2000, balance 3000\nError: Daily limit of Rs. 2000 exceeded\nInvalid: Amount must be positive', 2, true, 'Exactly at the daily limit'),
    ],
    rubric: [
      { id: 'base', criterion: 'WalletError derives from runtime_error', marks: 1, concept: 'exception-handling', check: { type: 'regex', pattern: R`class\s+WalletError\s*:\s*public\s+(std::)?runtime_error` }, feedbackFail: 'class WalletError : public runtime_error { public: WalletError(string m) : runtime_error(m) {} };' },
      { id: 'derived', criterion: 'Two exception classes derive from WalletError', marks: 1, concept: 'exception-handling', check: { type: 'count', pattern: R`:\s*public\s+WalletError\b`, min: 2 }, feedbackFail: 'InsufficientBalance and DailyLimitExceeded should both inherit from WalletError.' },
      { id: 'order', criterion: 'Most specific handler first (InsufficientBalance before WalletError before exception)', marks: 1.5, concept: 'exception-handling', check: { type: 'regex', pattern: R`catch\s*\(\s*const\s+InsufficientBalance\s*&[\s\S]*catch\s*\(\s*const\s+WalletError\s*&[\s\S]*catch\s*\(\s*const\s+(std::)?exception\s*&` }, feedbackFail: 'The first matching catch wins: derived classes must come before their base classes.' },
      { id: 'ctor-throws', criterion: 'Constructor validates and throws', marks: 1, concept: 'exception-handling', check: { type: 'regex', pattern: R`Wallet\s*\([^)]*\)[^{]*\{[^}]*throw` }, feedbackFail: 'Throw from the constructor so an invalid wallet is never created.' },
      { id: 'no-value-catch', criterion: 'No catch by value', marks: 0.5, concept: 'exception-handling', check: { type: 'not', check: { type: 'regex', pattern: R`catch\s*\(\s*(std::)?\w+\s+\w+\s*\)` } }, feedbackFail: 'catch (exception e) copies and slices the exception; catch by const reference.' },
    ],
    starterCode: R`#include <iostream>
#include <stdexcept>
#include <string>
using namespace std;

int main() {
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <stdexcept>
#include <string>
using namespace std;

class WalletError : public runtime_error {
public:
    WalletError(const string& m) : runtime_error(m) {}
};

class InsufficientBalance : public WalletError {
    int shortBy;
public:
    InsufficientBalance(int s) : WalletError("Insufficient balance"), shortBy(s) {}
    int getShortBy() const { return shortBy; }
};

class DailyLimitExceeded : public WalletError {
public:
    DailyLimitExceeded() : WalletError("Daily limit of Rs. 2000 exceeded") {}
};

class Wallet {
    string owner;
    int balance, spentToday;
public:
    Wallet(string o, int b) : owner(o), balance(b), spentToday(0) {
        if (b < 0) throw invalid_argument("Opening balance cannot be negative");
    }
    void pay(int amount) {
        if (amount <= 0) throw invalid_argument("Amount must be positive");
        if (spentToday + amount > 2000) throw DailyLimitExceeded();
        if (amount > balance) throw InsufficientBalance(amount - balance);
        balance -= amount;
        spentToday += amount;
        cout << "Paid " << amount << ", balance " << balance << endl;
    }
    void topUp(int amount) {
        if (amount <= 0) throw invalid_argument("Amount must be positive");
        balance += amount;
        cout << "Topped up " << amount << ", balance " << balance << endl;
    }
};

int main() {
    string owner;
    int bal, k;
    cin >> owner >> bal >> k;
    try {
        Wallet w(owner, bal);
        for (int i = 0; i < k; i++) {
            char c; int amt;
            cin >> c >> amt;
            try {
                if (c == 'P') w.pay(amt); else w.topUp(amt);
            } catch (const InsufficientBalance& e) {
                cout << "Error: " << e.what() << ", short by Rs. " << e.getShortBy() << endl;
            } catch (const WalletError& e) {
                cout << "Error: " << e.what() << endl;
            } catch (const exception& e) {
                cout << "Invalid: " << e.what() << endl;
            }
        }
    } catch (const invalid_argument& e) {
        cout << "Wallet not created: " << e.what() << endl;
    }
    return 0;
}
`,
  },
  {
    id: 'PRG-EXC-03', version: 1, kind: 'programming', category: 'application', difficulty: 'advanced',
    topics: ['exception-handling'], marks: 15, createdAt: C, origin: 'curated',
    title: 'Step Tracker – Translating Standard Exceptions',
    sources: ['Lab 12 Task 4 – Standard Exceptions: Marks Entry (pattern)', 'Lab 12 Example 9 – stoi throws invalid_argument / out_of_range'],
    scenario: 'A fitness app imports a week of daily step counts typed by users as text. Some entries are not numbers, some are absurdly large, and some weeks contain too many entries. The importer must accept valid entries, explain every rejection clearly, and never crash.',
    requirements: [
      'int parseSteps(string text): convert with stoi(text, &pos). Catch stoi\'s exceptions INSIDE the function and throw clearer ones: invalid_argument("\'<text>\' is not a number") (also when characters remain after the number, e.g. "12ab"), out_of_range("\'<text>\' is too large").',
      'If the value is not between 0 and 50000, throw out_of_range("<value> is not between 0 and 50000").',
      'Class StepLog with private int days[7], int count: void add(int steps) throws length_error("Week is full") when 7 entries are stored; int get(int day) (days 1..count) throws out_of_range("No entry for day <day>"); int total() const.',
      'main(): for each token, parse and add, printing "Day <n>: <steps>". Catch invalid_argument and out_of_range ("Rejected: <what>") and length_error ("Stopped: <what>") separately. Then answer the queries with "Day <d>: <steps>" or, catching const exception&, "Error: <what>". Finally print "Weekly total: <t>".',
    ],
    constraints: ['The program must never terminate because of an uncaught exception.'],
    inputFormat: 'k, then k tokens; q, then q day numbers.',
    outputFormat: 'As described above.',
    sampleIO: [{ input: '6\n5000 abc 60000 12ab 7200 99999999999\n2\n2 9\n', output: "Day 1: 5000\nRejected: 'abc' is not a number\nRejected: 60000 is not between 0 and 50000\nRejected: '12ab' is not a number\nDay 2: 7200\nRejected: '99999999999' is too large\nDay 2: 7200\nError: No entry for day 9\nWeekly total: 12200" }],
    tests: [
      test('sample', '6\n5000 abc 60000 12ab 7200 99999999999\n2\n2 9\n', "Day 1: 5000\nRejected: 'abc' is not a number\nRejected: 60000 is not between 0 and 50000\nRejected: '12ab' is not a number\nDay 2: 7200\nRejected: '99999999999' is too large\nDay 2: 7200\nError: No entry for day 9\nWeekly total: 12200", 4, false, 'Sample input'),
      test('week-full', '9\n1 2 3 4 5 6 7 8 9\n2\n1 7\n', 'Day 1: 1\nDay 2: 2\nDay 3: 3\nDay 4: 4\nDay 5: 5\nDay 6: 6\nDay 7: 7\nStopped: Week is full\nStopped: Week is full\nDay 1: 1\nDay 7: 7\nWeekly total: 28', 3, true, 'length_error when the week is full'),
      test('negative-and-zero', '2\n-5 0\n2\n1 0\n', 'Rejected: -5 is not between 0 and 50000\nDay 1: 0\nDay 1: 0\nError: No entry for day 0\nWeekly total: 0', 3, true, 'Negative value and day 0'),
    ],
    rubric: [
      { id: 'stoi', criterion: 'Uses stoi with the position argument', marks: 1, concept: 'exception-handling', check: { type: 'regex', pattern: R`stoi\s*\(\s*\w+\s*,\s*&\s*\w+` }, feedbackFail: 'size_t pos; int v = stoi(text, &pos); then check pos == text.size() to reject "12ab".' },
      { id: 'translate', criterion: 'stoi exceptions are caught inside parseSteps and rethrown with clearer messages', marks: 1, concept: 'exception-handling', check: { type: 'regex', pattern: R`parseSteps\s*\([^)]*\)\s*\{[\s\S]*?catch\s*\([\s\S]*?throw\s+(std::)?(invalid_argument|out_of_range)` }, feedbackFail: 'Wrap stoi in try/catch inside parseSteps and throw a new exception with a message the user understands.' },
      { id: 'length', criterion: 'add() throws length_error', marks: 1, concept: 'exception-handling', check: { type: 'regex', pattern: R`throw\s+(std::)?length_error\s*\(` }, feedbackFail: 'A full container is reported with length_error.' },
      { id: 'catches', criterion: 'Separate handlers for invalid_argument, out_of_range and length_error', marks: 1, concept: 'exception-handling', check: { type: 'all', checks: [{ type: 'regex', pattern: R`catch\s*\(\s*const\s+(std::)?length_error\s*&` }, { type: 'count', pattern: R`catch\s*\(\s*const\s+(std::)?(invalid_argument|out_of_range)\s*&`, min: 2 }] }, feedbackFail: 'Write one catch per exception type, each by const reference.' },
      { id: 'private', criterion: 'StepLog data is private', marks: 1, concept: 'encapsulation', check: { type: 'not', check: { type: 'regex', pattern: R`public\s*:\s*int\s+days` } }, feedbackFail: 'Keep days[] and count private; use add()/get().' },
    ],
    starterCode: R`#include <iostream>
#include <stdexcept>
#include <string>
using namespace std;

int main() {
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
#include <stdexcept>
#include <string>
using namespace std;

int parseSteps(string text) {
    int value;
    size_t pos = 0;
    try {
        value = stoi(text, &pos);
    } catch (const invalid_argument&) {
        throw invalid_argument("'" + text + "' is not a number");
    } catch (const out_of_range&) {
        throw out_of_range("'" + text + "' is too large");
    }
    if (pos != text.size()) throw invalid_argument("'" + text + "' is not a number");
    if (value < 0 || value > 50000) throw out_of_range(to_string(value) + " is not between 0 and 50000");
    return value;
}

class StepLog {
private:
    int days[7];
    int count;
public:
    StepLog() : count(0) {}
    void add(int steps) {
        if (count == 7) throw length_error("Week is full");
        days[count++] = steps;
    }
    int get(int day) const {
        if (day < 1 || day > count) throw out_of_range("No entry for day " + to_string(day));
        return days[day - 1];
    }
    int size() const { return count; }
    int total() const {
        int t = 0;
        for (int i = 0; i < count; i++) t += days[i];
        return t;
    }
};

int main() {
    StepLog log;
    int k;
    cin >> k;
    for (int i = 0; i < k; i++) {
        string tok;
        cin >> tok;
        try {
            int s = parseSteps(tok);
            log.add(s);
            cout << "Day " << log.size() << ": " << s << endl;
        } catch (const invalid_argument& e) {
            cout << "Rejected: " << e.what() << endl;
        } catch (const out_of_range& e) {
            cout << "Rejected: " << e.what() << endl;
        } catch (const length_error& e) {
            cout << "Stopped: " << e.what() << endl;
        }
    }
    int q;
    cin >> q;
    for (int i = 0; i < q; i++) {
        int d;
        cin >> d;
        try {
            int steps = log.get(d);
            cout << "Day " << d << ": " << steps << endl;
        } catch (const exception& e) {
            cout << "Error: " << e.what() << endl;
        }
    }
    cout << "Weekly total: " << log.total() << endl;
    return 0;
}
`,
  },
  // ------------------------------------------------------------ ENCAPSULATION
  {
    id: 'PRG-ENC-01', version: 1, kind: 'programming', category: 'code-writing', difficulty: 'easy',
    topics: ['encapsulation'], marks: 8, createdAt: C, origin: 'curated',
    title: 'Smart Thermostat',
    sources: ['Encapsulation_in_CPP lecture – Program 2: validation in a setter', 'Encapsulation_in_CPP lecture – practice tasks (validate values)'],
    scenario: 'A smart thermostat only accepts target temperatures between 16 °C and 30 °C. The mobile app must not be able to put the device into an invalid state, so the temperature is stored privately and changed only through validated operations.',
    requirements: [
      'Create class Thermostat with a private int target, initialised to 24 by the constructor.',
      'bool setTarget(int t): accepts 16–30; otherwise prints "Rejected: <t> is outside 16-30", keeps the old value and returns false.',
      'void increase() and void decrease(): change the target by 1 but print "Already at maximum" / "Already at minimum" instead of leaving the range.',
      'int getTarget() const.',
      'Commands: S <t>, U, D, G (print "Target: <t>").',
    ],
    constraints: ['No public data members.'],
    inputFormat: 'k, then k commands.',
    outputFormat: 'Only the messages described above.',
    sampleIO: [{ input: '6\nG\nS 35\nS 18\nD\nD\nG\n', output: 'Target: 24\nRejected: 35 is outside 16-30\nTarget: 16' }],
    tests: [
      test('sample', '6\nG\nS 35\nS 18\nD\nD\nG\n', 'Target: 24\nRejected: 35 is outside 16-30\nTarget: 16', 2, false, 'Sample input'),
      test('minimum', '4\nS 16\nD\nU\nG\n', 'Already at minimum\nTarget: 17', 2, true, 'Lower bound'),
      test('maximum', '4\nS 30\nU\nS 15\nG\n', 'Already at maximum\nRejected: 15 is outside 16-30\nTarget: 30', 2, true, 'Upper bound and invalid value'),
    ],
    rubric: [
      { id: 'private', criterion: 'target is a private data member', marks: 1, concept: 'encapsulation', check: { type: 'all', checks: [{ type: 'regex', pattern: R`private\s*:[^}]*?\bint\s+target\b|class\s+Thermostat\s*\{\s*int\s+target\b` }, { type: 'not', check: { type: 'regex', pattern: R`public\s*:\s*int\s+target\b` } }] }, feedbackFail: 'Declare int target; in the private section so code outside the class cannot set an invalid value.' },
      { id: 'const-getter', criterion: 'getTarget() is a const member function', marks: 1, concept: 'encapsulation', check: { type: 'regex', pattern: R`int\s+getTarget\s*\(\s*\)\s*const` }, feedbackFail: 'A getter does not change the object: int getTarget() const.' },
    ],
    starterCode: R`#include <iostream>
using namespace std;

int main() {
    return 0;
}
`,
    referenceSolution: R`#include <iostream>
using namespace std;

class Thermostat {
private:
    int target;
public:
    Thermostat() : target(24) {}
    bool setTarget(int t) {
        if (t < 16 || t > 30) {
            cout << "Rejected: " << t << " is outside 16-30" << endl;
            return false;
        }
        target = t;
        return true;
    }
    void increase() {
        if (target == 30) cout << "Already at maximum" << endl;
        else target++;
    }
    void decrease() {
        if (target == 16) cout << "Already at minimum" << endl;
        else target--;
    }
    int getTarget() const { return target; }
};

int main() {
    Thermostat t;
    int k;
    cin >> k;
    for (int i = 0; i < k; i++) {
        char c;
        cin >> c;
        if (c == 'S') { int v; cin >> v; t.setTarget(v); }
        else if (c == 'U') t.increase();
        else if (c == 'D') t.decrease();
        else if (c == 'G') cout << "Target: " << t.getTarget() << endl;
    }
    return 0;
}
`,
  },
  {
    id: 'PRG-ENC-02', version: 1, kind: 'programming', category: 'scenario', difficulty: 'intermediate',
    topics: ['encapsulation'], marks: 12, createdAt: C, origin: 'curated',
    title: 'Library Membership Card',
    sources: ['Encapsulation_in_CPP lecture – Program 3: constructor and read-only access', 'Encapsulation_in_CPP lecture – Program 4 and "not just getters and setters"', 'OOP classwork Q5 – library book'],
    scenario: 'A university library issues membership cards. A card\'s ID and holder never change after it is issued. Members may hold at most 3 books, pay Rs. 10 per day for late returns, and cannot borrow while a fine is unpaid. The fine can only change through returns and payments — never set directly.',
    requirements: [
      'Class LibraryCard with private int id, string holder, int borrowed, int fine. ID and holder are set only by the constructor; there is no setId, setHolder or setFine.',
      'void borrowBook(): refuse with "Cannot borrow: pay fine of Rs. <f> first" if fine > 0, or "Limit reached: 3 books" if 3 are on loan; otherwise print "Borrowed, <n> on loan".',
      'void returnBook(int daysLate): "No books to return" if none; otherwise add 10 × daysLate to the fine and print "Returned, fine Rs. <f>".',
      'void payFine(int amount): amount ≤ 0 → "Invalid amount"; amount > fine → "Payment exceeds fine"; otherwise subtract and print "Paid <a>, fine Rs. <f>".',
      'const getters getId(), getHolder(), getBorrowed(), getFine(); command S prints "Card <id> (<holder>): <n> book(s), fine Rs. <f>" using the getters.',
    ],
    constraints: ['No public data members.'],
    inputFormat: 'Line 1: <id> <holder>. Line 2: k. Next k lines: B, R <daysLate>, P <amount> or S.',
    outputFormat: 'One line per command as described.',
    sampleIO: [{ input: '101 Ayesha\n8\nB\nB\nR 2\nS\nB\nP 20\nB\nS\n', output: 'Borrowed, 1 on loan\nBorrowed, 2 on loan\nReturned, fine Rs. 20\nCard 101 (Ayesha): 1 book(s), fine Rs. 20\nCannot borrow: pay fine of Rs. 20 first\nPaid 20, fine Rs. 0\nBorrowed, 2 on loan\nCard 101 (Ayesha): 2 book(s), fine Rs. 0' }],
    tests: [
      test('sample', '101 Ayesha\n8\nB\nB\nR 2\nS\nB\nP 20\nB\nS\n', 'Borrowed, 1 on loan\nBorrowed, 2 on loan\nReturned, fine Rs. 20\nCard 101 (Ayesha): 1 book(s), fine Rs. 20\nCannot borrow: pay fine of Rs. 20 first\nPaid 20, fine Rs. 0\nBorrowed, 2 on loan\nCard 101 (Ayesha): 2 book(s), fine Rs. 0', 3, false, 'Sample input'),
      test('limit', '7 Bilal\n6\nB\nB\nB\nB\nR 0\nS\n', 'Borrowed, 1 on loan\nBorrowed, 2 on loan\nBorrowed, 3 on loan\nLimit reached: 3 books\nReturned, fine Rs. 0\nCard 7 (Bilal): 2 book(s), fine Rs. 0', 3, true, 'Borrowing limit'),
      test('invalid-payments', '55 Noor\n4\nR 1\nP 5\nP -1\nS\n', 'No books to return\nPayment exceeds fine\nInvalid amount\nCard 55 (Noor): 0 book(s), fine Rs. 0', 2, true, 'Rejected operations keep the state valid'),
    ],
    rubric: [
      { id: 'private', criterion: 'No public data members', marks: 1.5, concept: 'encapsulation', check: { type: 'all', checks: [{ type: 'regex', pattern: R`private\s*:` }, { type: 'not', check: { type: 'regex', pattern: R`public\s*:\s*(int|string|double)\s+\w+\s*[;,=]` } }] }, feedbackFail: 'Put id, holder, borrowed and fine in a private section.' },
      { id: 'no-setters', criterion: 'No setter that can overwrite the ID, holder or fine', marks: 1.5, concept: 'encapsulation', check: { type: 'not', check: { type: 'regex', pattern: R`\bset(Id|ID|Holder|Fine|Borrowed)\s*\(` } }, feedbackFail: 'Expose meaningful operations (borrow, return, pay) instead of setters; the ID is read-only after construction.' },
      { id: 'const-getters', criterion: 'Getters are const', marks: 1, concept: 'encapsulation', check: { type: 'count', pattern: R`get\w+\s*\(\s*\)\s*const`, min: 3 }, feedbackFail: 'Mark getters const: int getFine() const { return fine; }' },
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

class LibraryCard {
private:
    int id;
    string holder;
    int borrowed;
    int fine;
public:
    LibraryCard(int i, string h) : id(i), holder(h), borrowed(0), fine(0) {}
    void borrowBook() {
        if (fine > 0) { cout << "Cannot borrow: pay fine of Rs. " << fine << " first" << endl; return; }
        if (borrowed == 3) { cout << "Limit reached: 3 books" << endl; return; }
        borrowed++;
        cout << "Borrowed, " << borrowed << " on loan" << endl;
    }
    void returnBook(int daysLate) {
        if (borrowed == 0) { cout << "No books to return" << endl; return; }
        borrowed--;
        fine += 10 * daysLate;
        cout << "Returned, fine Rs. " << fine << endl;
    }
    void payFine(int amount) {
        if (amount <= 0) { cout << "Invalid amount" << endl; return; }
        if (amount > fine) { cout << "Payment exceeds fine" << endl; return; }
        fine -= amount;
        cout << "Paid " << amount << ", fine Rs. " << fine << endl;
    }
    int getId() const { return id; }
    string getHolder() const { return holder; }
    int getBorrowed() const { return borrowed; }
    int getFine() const { return fine; }
};

int main() {
    int id, k;
    string holder;
    cin >> id >> holder >> k;
    LibraryCard card(id, holder);
    for (int i = 0; i < k; i++) {
        char c;
        cin >> c;
        if (c == 'B') card.borrowBook();
        else if (c == 'R') { int d; cin >> d; card.returnBook(d); }
        else if (c == 'P') { int a; cin >> a; card.payFine(a); }
        else if (c == 'S')
            cout << "Card " << card.getId() << " (" << card.getHolder() << "): " << card.getBorrowed()
                 << " book(s), fine Rs. " << card.getFine() << endl;
    }
    return 0;
}
`,
  },
];
