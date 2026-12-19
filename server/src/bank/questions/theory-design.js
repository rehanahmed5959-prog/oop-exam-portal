// Design questions: FURPS/FURPS+ classification, UML class diagrams and use case diagrams (scenario → diagram),
// plus diagram interpretation. Diagram questions carry a modelDiagram that must score full marks against `expected`.
const C = '2026-12-19';
const L08F = 'Lab 08 (Siddiqui) – FURPS+: Writing Requirements';
const UMLH = 'UML_Class_Diagrams handout';
const A2 = 'Assignment 2 – association, aggregation, composition (UML notation, multiplicity)';
const UC = 'Course outline week 12 (use cases) + UML 2 standard notation (source analysis C3)';

const furps = (id, difficulty, topics, title, scenario, items, extra = {}) => ({
  id, version: 1, kind: 'furps', category: extra.category || 'application', difficulty, topics, marks: extra.marks || items.length,
  createdAt: C, origin: 'curated', title, sources: [L08F], scenario,
  prompt: 'Classify each requirement into exactly one FURPS+ category.', items,
});

// small helpers to build model diagrams
const cls = (id, name, x, y, attributes = [], methods = [], abstract = false) => ({ id, kind: 'class', name, abstract, attributes, methods, x, y });
const actor = (id, name, x, y) => ({ id, kind: 'actor', name, x, y });
const uc = (id, name, x, y) => ({ id, kind: 'usecase', name, x, y });
const sys = (id, name, x, y, w, h) => ({ id, kind: 'system', name, x, y, w, h });
const edge = (from, to, type, toMult, fromMult) => ({ from, to, type, ...(toMult ? { toMult } : {}), ...(fromMult ? { fromMult } : {}) });

export default [
  // ------------------------------------------------------------------ FURPS
  furps('FUR-SET-01', 'easy', ['furps'], 'Hostel management system requirements',
    'A university is building a console-based Hostel Management System in C++. The warden gave the following requirements.',
    [
      { text: 'A warden can allocate a free room to a student.', answer: 'Functionality', why: 'It describes a feature – what the system does.' },
      { text: 'Every screen shows numbered menu options and invalid input shows a clear message.', answer: 'Usability', why: 'Ease of learning and use.' },
      { text: 'Room allocations are not lost if the program is closed unexpectedly.', answer: 'Reliability', why: 'Data safety and failure behaviour.' },
      { text: 'Searching 5,000 student records by roll number takes less than 1 second.', answer: 'Performance', why: 'A measurable speed requirement.' },
      { text: 'A new type of room can be added without changing existing classes.', answer: 'Supportability', why: 'How easy the system is to change and extend.' },
    ]),
  furps('FUR-SET-02', 'intermediate', ['furps', 'furps-plus'], 'Clinic appointment system (FURPS+)',
    'A small clinic wants an appointment system. Classify each requirement, including the "+" constraints.',
    [
      { text: 'A receptionist can book, reschedule and cancel appointments.', answer: 'Functionality', why: 'Features of the system.' },
      { text: 'The system must use inheritance with at least one abstract class.', answer: 'Design constraint', why: 'It restricts the design of the solution.' },
      { text: 'The system must be written in C++17 and compile with g++.', answer: 'Implementation constraint', why: 'Language and tools used to build it.' },
      { text: 'Appointment lists are exported to other programs as .csv files.', answer: 'Interface constraint', why: 'How the system exchanges data with other systems.' },
      { text: 'It must run on the clinic\'s existing Windows PCs with 4 GB RAM.', answer: 'Physical constraint', why: 'The hardware it must run on.' },
      { text: 'A first-time receptionist can book an appointment in under 2 minutes without help.', answer: 'Usability', why: 'Measured ease of use.' },
    ]),
  furps('FUR-SET-03', 'advanced', ['furps', 'furps-plus'], 'Bus ticketing kiosk',
    'An intercity bus company is replacing its ticket counter with a self-service kiosk. Some requirements look similar – read them carefully.',
    [
      { text: 'The kiosk prints a ticket within 5 seconds of payment being approved.', answer: 'Performance', why: 'Response time is performance, even though printing is a feature.' },
      { text: 'If the card reader fails, the kiosk shows "Card payment unavailable" and still accepts cash.', answer: 'Reliability', why: 'Behaviour on failure / fault tolerance.' },
      { text: 'Passengers can choose their seat from a seat map.', answer: 'Functionality', why: 'A feature.' },
      { text: 'All on-screen text is available in English and Urdu.', answer: 'Usability', why: 'Accessibility and ease of use for the users.' },
      { text: 'Fare rules are kept in a separate class so prices can be updated without recompiling the menu code.', answer: 'Supportability', why: 'Maintainability – ease of change.' },
      { text: 'The kiosk communicates with the bank only through the bank\'s card-payment terminal protocol.', answer: 'Interface constraint', why: 'Constrains the interface to an external system.' },
      { text: 'The kiosk cabinet must fit in a 60 cm × 60 cm floor space.', answer: 'Physical constraint', why: 'Physical/hardware limitation.' },
    ]),
  furps('FUR-SET-04', 'exam', ['furps', 'furps-plus'], 'University library – mixed classification',
    'The library committee listed requirements for the new Library Management System (the course\'s running example).',
    [
      { text: 'A member can borrow at most 3 books at a time.', answer: 'Functionality', why: 'A business rule describing a feature.' },
      { text: 'The catalogue can store at least 50,000 books.', answer: 'Performance', why: 'Capacity / data volume is performance.' },
      { text: 'Each class is in its own .h/.cpp file.', answer: 'Supportability', why: 'Code organisation for maintenance.' },
      { text: 'The program must use operator overloading for comparing books.', answer: 'Design constraint', why: 'Restricts the design.' },
      { text: 'The source code is compiled with g++ using the C++17 standard.', answer: 'Implementation constraint', why: 'Restricts implementation tools.' },
      { text: 'Entering letters where a number is expected shows an error and the program continues.', answer: 'Reliability', why: 'Robustness – the program does not crash.' },
      { text: 'The user interface is a text console menu.', answer: 'Interface constraint', why: 'Constrains the user interface type.' },
      { text: 'A librarian can generate a list of overdue books.', answer: 'Functionality', why: 'A feature.' },
    ]),

  // ---------------------------------------------------------- CLASS DIAGRAMS
  {
    id: 'DGM-CLS-01', version: 1, kind: 'diagram', diagramType: 'class', category: 'scenario', difficulty: 'easy',
    topics: ['uml-class'], marks: 10, createdAt: C, origin: 'curated', title: 'Community library class diagram',
    sources: [UMLH, A2],
    scenario: 'A community library keeps books and registered members. Each Book has a title, an ISBN and an availability flag (all private); it can be borrowed (borrow() returns bool) and returned (returnBook(), returns nothing). Each Member has a private name and member ID (int) and can borrow a book (borrowBook(b : Book*) : bool). The Library has a private name and can add books (addBook()). Books belong to exactly one library and are removed when the library record is deleted. Members are registered with the library but exist independently (they can join other libraries). A member can have up to 3 books on loan at a time.',
    prompt: 'Draw the UML class diagram: classes with attributes and operations (with visibility and types), and the relationships with multiplicities at the part / far end.',
    expected: {
      classes: [
        { name: 'Book', attributes: [{ name: 'title', visibility: '-', type: 'string' }, { name: 'isbn', visibility: '-', type: 'string' }, { name: 'available', visibility: '-', type: 'bool', aliases: ['isAvailable'] }],
          methods: [{ name: 'borrow', visibility: '+' }, { name: 'returnBook', visibility: '+' }] },
        { name: 'Member', attributes: [{ name: 'name', visibility: '-', type: 'string' }, { name: 'memberId', visibility: '-', type: 'int', aliases: ['id'] }],
          methods: [{ name: 'borrowBook', visibility: '+' }] },
        { name: 'Library', attributes: [{ name: 'name', visibility: '-', type: 'string' }], methods: [{ name: 'addBook', visibility: '+' }] },
      ],
      relationships: [
        { from: 'Library', to: 'Book', type: 'composition', multiplicity: '0..*' },
        { from: 'Library', to: 'Member', type: 'aggregation', multiplicity: '0..*' },
        { from: 'Member', to: 'Book', type: 'association', multiplicity: '0..3' },
      ],
    },
    modelDiagram: {
      nodes: [
        cls('lib', 'Library', 40, 40, ['- name : string'], ['+ addBook(b : Book) : void']),
        cls('book', 'Book', 420, 40, ['- title : string', '- isbn : string', '- available : bool'], ['+ borrow() : bool', '+ returnBook() : void']),
        cls('mem', 'Member', 420, 300, ['- name : string', '- memberId : int'], ['+ borrowBook(b : Book*) : bool']),
      ],
      edges: [edge('lib', 'book', 'composition', '0..*'), edge('lib', 'mem', 'aggregation', '0..*'), edge('mem', 'book', 'association', '0..3')],
    },
    explanation: 'Books are owned by the library (they are removed with it) → composition, filled diamond at Library. Members exist independently → aggregation, hollow diamond at Library. A loan is a plain association; "up to 3" gives multiplicity 0..3 at the Book end.',
  },
  {
    id: 'DGM-CLS-02', version: 1, kind: 'diagram', diagramType: 'class', category: 'scenario', difficulty: 'intermediate',
    topics: ['uml-class', 'abstract-classes'], marks: 12, createdAt: C, origin: 'curated', title: 'Café ordering with abstract payments',
    sources: [UMLH, A2, 'Week 9 lecture – UML notation for abstract classes'],
    scenario: 'A café system records customer orders. An Order has a private order number (int) and owns one or more OrderLines; order lines are created with the order and deleted with it. Each OrderLine has a private item name (string) and quantity (int). Every order is paid by exactly one Payment. Payment is an abstract class: it has a protected amount (double) and an abstract operation process() : bool. CardPayment adds a private cardNumber (string) and CashPayment adds a private tendered amount (double) and an operation change() : double. Both override process().',
    prompt: 'Draw the UML class diagram including the abstract class, generalisations, composition and association with multiplicities.',
    expected: {
      classes: [
        { name: 'Payment', abstract: true, attributes: [{ name: 'amount', visibility: '#', type: 'double' }], methods: [{ name: 'process', visibility: '+' }] },
        { name: 'CardPayment', attributes: [{ name: 'cardNumber', visibility: '-', type: 'string' }], methods: [{ name: 'process', visibility: '+' }] },
        { name: 'CashPayment', attributes: [{ name: 'tendered', visibility: '-', type: 'double' }], methods: [{ name: 'process', visibility: '+' }, { name: 'change', visibility: '+' }] },
        { name: 'Order', attributes: [{ name: 'orderNo', visibility: '-', type: 'int', aliases: ['orderNumber', 'number'] }], methods: [] },
        { name: 'OrderLine', attributes: [{ name: 'item', visibility: '-', type: 'string', aliases: ['itemName', 'name'] }, { name: 'quantity', visibility: '-', type: 'int', aliases: ['qty'] }], methods: [] },
      ],
      relationships: [
        { from: 'CardPayment', to: 'Payment', type: 'generalization' },
        { from: 'CashPayment', to: 'Payment', type: 'generalization' },
        { from: 'Order', to: 'OrderLine', type: 'composition', multiplicity: '1..*' },
        { from: 'Order', to: 'Payment', type: 'association', multiplicity: '1' },
      ],
    },
    modelDiagram: {
      nodes: [
        cls('pay', 'Payment', 420, 40, ['# amount : double'], ['+ process() : bool {abstract}'], true),
        cls('card', 'CardPayment', 300, 280, ['- cardNumber : string'], ['+ process() : bool']),
        cls('cash', 'CashPayment', 560, 280, ['- tendered : double'], ['+ process() : bool', '+ change() : double']),
        cls('ord', 'Order', 40, 40, ['- orderNo : int'], []),
        cls('line', 'OrderLine', 40, 280, ['- item : string', '- quantity : int'], []),
      ],
      edges: [edge('card', 'pay', 'generalization'), edge('cash', 'pay', 'generalization'), edge('ord', 'line', 'composition', '1..*'), edge('ord', 'pay', 'association', '1')],
    },
    explanation: 'Payment is abstract (italic name or {abstract}); generalisation arrows go from each subclass to Payment with a hollow triangle at Payment. Order owns its lines → composition with 1..* at OrderLine. Payment is associated with the order, exactly one per order.',
  },
  {
    id: 'DGM-CLS-03', version: 1, kind: 'diagram', diagramType: 'class', category: 'application', difficulty: 'exam',
    topics: ['uml-class', 'abstract-classes', 'dynamic-memory'], marks: 15, createdAt: C, origin: 'curated', title: 'Reverse-engineer a diagram from C++ code',
    sources: [UMLH, A2, 'Inheritance_UML_Assignment – code ↔ diagram translation'],
    scenario: `Draw the UML class diagram for the following C++ code. Use the code to decide visibility, types, abstract classes and the kind of each relationship.

class Engine {
    int horsepower;
public:
    void start();
};

class Vehicle {
protected:
    string regNo;
    double dailyRate;
public:
    virtual double rentCost(int days) const = 0;
    string getRegNo() const;
    virtual ~Vehicle() {}
};

class Car : public Vehicle {
    int seats;
    Engine engine;          // created and destroyed with the car
public:
    double rentCost(int days) const override;
};

class Truck : public Vehicle {
    double capacityTons;
public:
    double rentCost(int days) const override;
};

class Garage {
    string name;
    Vehicle* parked[20];    // vehicles exist outside the garage; up to 20
    int count;
public:
    void park(Vehicle* v);
};`,
    prompt: 'Draw classes (with members, visibility and types), mark abstract classes, and draw generalisation, composition and aggregation with multiplicities.',
    weights: { classes: 0.2, members: 0.4, relationships: 0.4 },
    expected: {
      classes: [
        { name: 'Vehicle', abstract: true, attributes: [{ name: 'regNo', visibility: '#', type: 'string' }, { name: 'dailyRate', visibility: '#', type: 'double' }], methods: [{ name: 'rentCost', visibility: '+' }, { name: 'getRegNo', visibility: '+' }] },
        { name: 'Car', attributes: [{ name: 'seats', visibility: '-', type: 'int' }], methods: [{ name: 'rentCost', visibility: '+' }] },
        { name: 'Truck', attributes: [{ name: 'capacityTons', visibility: '-', type: 'double' }], methods: [{ name: 'rentCost', visibility: '+' }] },
        { name: 'Engine', attributes: [{ name: 'horsepower', visibility: '-', type: 'int' }], methods: [{ name: 'start', visibility: '+' }] },
        { name: 'Garage', attributes: [{ name: 'name', visibility: '-', type: 'string' }, { name: 'count', visibility: '-', type: 'int' }], methods: [{ name: 'park', visibility: '+' }] },
      ],
      relationships: [
        { from: 'Car', to: 'Vehicle', type: 'generalization' },
        { from: 'Truck', to: 'Vehicle', type: 'generalization' },
        { from: 'Car', to: 'Engine', type: 'composition', multiplicity: '1' },
        { from: 'Garage', to: 'Vehicle', type: 'aggregation', multiplicity: '0..20' },
      ],
    },
    modelDiagram: {
      nodes: [
        cls('veh', 'Vehicle', 360, 40, ['# regNo : string', '# dailyRate : double'], ['+ rentCost(days : int) : double {abstract}', '+ getRegNo() : string'], true),
        cls('car', 'Car', 240, 300, ['- seats : int'], ['+ rentCost(days : int) : double']),
        cls('trk', 'Truck', 500, 300, ['- capacityTons : double'], ['+ rentCost(days : int) : double']),
        cls('eng', 'Engine', 240, 520, ['- horsepower : int'], ['+ start() : void']),
        cls('gar', 'Garage', 20, 40, ['- name : string', '- count : int'], ['+ park(v : Vehicle*) : void']),
      ],
      edges: [edge('car', 'veh', 'generalization'), edge('trk', 'veh', 'generalization'), edge('car', 'eng', 'composition', '1'), edge('gar', 'veh', 'aggregation', '0..20')],
    },
    explanation: 'Members without an access specifier in a class are private (−); protected members are #. Vehicle has a pure virtual function → abstract. Car contains an Engine by value, created and destroyed with it → composition (1). Garage stores pointers to vehicles that live elsewhere → aggregation with 0..20 at Vehicle. The pointer array itself is shown as the relationship, not as an attribute.',
  },

  // ------------------------------------------------------ USE CASE DIAGRAMS
  {
    id: 'DGM-UC-01', version: 1, kind: 'diagram', diagramType: 'usecase', category: 'scenario', difficulty: 'easy',
    topics: ['use-case'], marks: 10, createdAt: C, origin: 'curated', title: 'Campus ATM use case diagram',
    sources: [UC],
    scenario: 'A campus ATM lets a Customer withdraw cash, deposit cash and check their balance. Every one of these three services first verifies the customer\'s PIN. After a withdrawal the customer may optionally ask for a printed receipt. A Technician refills the cash in the machine.',
    prompt: 'Draw the use case diagram with the system boundary "ATM", actors, use cases, associations and «include» / «extend» relationships in the correct direction.',
    expected: {
      system: 'ATM',
      actors: [{ name: 'Customer' }, { name: 'Technician' }],
      useCases: [{ name: 'Withdraw Cash' }, { name: 'Deposit Cash' }, { name: 'Check Balance', aliases: ['View Balance'] }, { name: 'Verify PIN', aliases: ['Validate PIN', 'Enter PIN'] }, { name: 'Print Receipt' }, { name: 'Refill Cash', aliases: ['Refill ATM', 'Load Cash'] }],
      associations: [{ actor: 'Customer', useCase: 'Withdraw Cash' }, { actor: 'Customer', useCase: 'Deposit Cash' }, { actor: 'Customer', useCase: 'Check Balance' }, { actor: 'Technician', useCase: 'Refill Cash' }],
      includes: [{ from: 'Withdraw Cash', to: 'Verify PIN' }, { from: 'Deposit Cash', to: 'Verify PIN' }, { from: 'Check Balance', to: 'Verify PIN' }],
      extends: [{ from: 'Print Receipt', to: 'Withdraw Cash' }],
    },
    modelDiagram: {
      nodes: [
        sys('s', 'ATM', 180, 20, 460, 420),
        actor('cust', 'Customer', 40, 140), actor('tech', 'Technician', 720, 300),
        uc('w', 'Withdraw Cash', 240, 60), uc('d', 'Deposit Cash', 240, 160), uc('b', 'Check Balance', 240, 260),
        uc('pin', 'Verify PIN', 470, 160), uc('rec', 'Print Receipt', 470, 50), uc('ref', 'Refill Cash', 400, 360),
      ],
      edges: [
        edge('cust', 'w', 'association'), edge('cust', 'd', 'association'), edge('cust', 'b', 'association'), edge('tech', 'ref', 'association'),
        edge('w', 'pin', 'include'), edge('d', 'pin', 'include'), edge('b', 'pin', 'include'), edge('rec', 'w', 'extend'),
      ],
    },
    explanation: 'Verify PIN is mandatory for all three services → «include», arrows from each base use case to Verify PIN. A receipt is optional → Print Receipt «extend» Withdraw Cash, arrow towards Withdraw Cash. Actors stay outside the ATM boundary.',
  },
  {
    id: 'DGM-UC-02', version: 1, kind: 'diagram', diagramType: 'usecase', category: 'scenario', difficulty: 'intermediate',
    topics: ['use-case'], marks: 12, createdAt: C, origin: 'curated', title: 'Online exam portal use cases',
    sources: [UC],
    scenario: 'In an online exam portal, a Student takes exams and views results. An Instructor creates exams and grades answers. Taking an exam and creating an exam both require logging in. While viewing a result, a student may optionally request a re-check. An Administrator is a special kind of Instructor who can do everything an instructor does and can also manage user accounts.',
    prompt: 'Draw the use case diagram (system "Exam Portal") with actor generalisation, associations, «include» and «extend».',
    expected: {
      system: 'Exam Portal',
      actors: [{ name: 'Student' }, { name: 'Instructor', aliases: ['Teacher'] }, { name: 'Administrator', aliases: ['Admin'] }],
      useCases: [{ name: 'Take Exam', aliases: ['Attempt Exam'] }, { name: 'View Result', aliases: ['View Results', 'Check Result'] }, { name: 'Create Exam' }, { name: 'Grade Answers', aliases: ['Grade Exam', 'Mark Answers'] }, { name: 'Log In', aliases: ['Login'] }, { name: 'Request Re-check', aliases: ['Request Recheck', 'Request Rechecking'] }, { name: 'Manage Accounts', aliases: ['Manage Users', 'Manage User Accounts'] }],
      associations: [{ actor: 'Student', useCase: 'Take Exam' }, { actor: 'Student', useCase: 'View Result' }, { actor: 'Instructor', useCase: 'Create Exam' }, { actor: 'Instructor', useCase: 'Grade Answers' }, { actor: 'Administrator', useCase: 'Manage Accounts' }],
      includes: [{ from: 'Take Exam', to: 'Log In' }, { from: 'Create Exam', to: 'Log In' }],
      extends: [{ from: 'Request Re-check', to: 'View Result' }],
      generalizations: [{ from: 'Administrator', to: 'Instructor' }],
    },
    modelDiagram: {
      nodes: [
        sys('s', 'Exam Portal', 180, 20, 480, 460),
        actor('stu', 'Student', 40, 120), actor('ins', 'Instructor', 760, 120), actor('adm', 'Administrator', 760, 360),
        uc('take', 'Take Exam', 230, 60), uc('view', 'View Result', 230, 200), uc('re', 'Request Re-check', 230, 320),
        uc('login', 'Log In', 440, 60), uc('create', 'Create Exam', 470, 170), uc('grade', 'Grade Answers', 470, 270), uc('manage', 'Manage Accounts', 470, 390),
      ],
      edges: [
        edge('stu', 'take', 'association'), edge('stu', 'view', 'association'), edge('ins', 'create', 'association'), edge('ins', 'grade', 'association'), edge('adm', 'manage', 'association'),
        edge('take', 'login', 'include'), edge('create', 'login', 'include'), edge('re', 'view', 'extend'), edge('adm', 'ins', 'generalization'),
      ],
    },
    explanation: 'Administrator inherits all of Instructor\'s use cases → actor generalisation from Administrator to Instructor (hollow triangle at Instructor), so Administrator is associated only with its extra use case. Log In is mandatory → «include». Re-check is optional → «extend» towards View Result.',
  },
  {
    id: 'DGM-UC-03', version: 1, kind: 'diagram', diagramType: 'usecase', category: 'scenario', difficulty: 'exam',
    topics: ['use-case'], marks: 14, createdAt: C, origin: 'curated', title: 'Food delivery app use cases',
    sources: [UC],
    scenario: 'A food delivery app lets a Customer place an order and track an order. Placing an order always involves making a payment, which is processed by an external Payment Gateway system. While placing an order the customer may optionally apply a discount code. A Restaurant accepts orders and a Rider delivers orders. The Payment Gateway is not part of the app.',
    prompt: 'Draw the use case diagram (system "Food Delivery App"). Remember that an external system can be an actor.',
    expected: {
      system: 'Food Delivery App',
      actors: [{ name: 'Customer' }, { name: 'Restaurant' }, { name: 'Rider', aliases: ['Delivery Rider'] }, { name: 'Payment Gateway' }],
      useCases: [{ name: 'Place Order' }, { name: 'Make Payment', aliases: ['Pay', 'Process Payment'] }, { name: 'Apply Discount Code', aliases: ['Apply Discount', 'Apply Voucher'] }, { name: 'Track Order' }, { name: 'Accept Order' }, { name: 'Deliver Order' }],
      associations: [{ actor: 'Customer', useCase: 'Place Order' }, { actor: 'Customer', useCase: 'Track Order' }, { actor: 'Payment Gateway', useCase: 'Make Payment' }, { actor: 'Restaurant', useCase: 'Accept Order' }, { actor: 'Rider', useCase: 'Deliver Order' }],
      includes: [{ from: 'Place Order', to: 'Make Payment' }],
      extends: [{ from: 'Apply Discount Code', to: 'Place Order' }],
    },
    modelDiagram: {
      nodes: [
        sys('s', 'Food Delivery App', 180, 20, 460, 440),
        actor('cus', 'Customer', 40, 130), actor('gw', 'Payment Gateway', 740, 80), actor('res', 'Restaurant', 740, 240), actor('rid', 'Rider', 740, 380),
        uc('place', 'Place Order', 240, 80), uc('pay', 'Make Payment', 460, 80), uc('disc', 'Apply Discount Code', 240, 200), uc('track', 'Track Order', 240, 320),
        uc('acc', 'Accept Order', 460, 240), uc('del', 'Deliver Order', 460, 380),
      ],
      edges: [
        edge('cus', 'place', 'association'), edge('cus', 'track', 'association'), edge('gw', 'pay', 'association'), edge('res', 'acc', 'association'), edge('rid', 'del', 'association'),
        edge('place', 'pay', 'include'), edge('disc', 'place', 'extend'),
      ],
    },
    explanation: 'The Payment Gateway is an external system, so it is an actor outside the boundary, associated with Make Payment. Payment always happens → «include» from Place Order. A discount code is optional → «extend» towards Place Order.',
  },

  // ------------------------------------------------- DIAGRAM INTERPRETATION
  {
    id: 'MCQ-DGM-01', version: 1, kind: 'mcq', category: 'application', difficulty: 'intermediate', topics: ['uml-class'], marks: 2,
    createdAt: C, origin: 'curated', title: 'From a UML association to C++', sources: [A2, UMLH],
    prompt: 'A diagram shows Team ◇—— Player with multiplicity 0..* at Player (hollow diamond at Team), and Player has "- name : string". Which C++ design matches it best?',
    options: [
      'class Team { Player players[11]; };  // players created and destroyed with the team',
      'class Team { Player* players[30]; int count; };  // pointers to players that exist independently',
      'class Player : public Team { string name; };',
      'class Team { public: string name; };',
    ],
    answer: 1,
    explanation: 'A hollow diamond is aggregation: the team refers to players that exist independently, so non-owning pointers fit. Value members would be composition; inheritance would be generalisation.',
  },
  {
    id: 'SHT-DGM-01', version: 1, kind: 'short', category: 'application', difficulty: 'advanced', topics: ['uml-class'], marks: 5,
    createdAt: C, origin: 'curated', title: 'Interpreting a class diagram', sources: [UMLH, A2, 'Week 9 lecture – UML abstract notation'],
    prompt: 'A class diagram shows: an italic class Account with "# balance : double" and "+ withdraw(amt : double) : bool"; SavingsAccount and CurrentAccount each connected to Account by a line with a hollow triangle at Account; and Bank connected to Account by a line with a filled diamond at Bank and "1..*" near Account. Explain everything this diagram tells a programmer. (5 marks)',
    keyPoints: [
      { point: 'Account is abstract (italic name) – no Account objects can be created', marks: 1, keywords: [['abstract']] },
      { point: 'balance is protected (#) double; withdraw is public (+) taking a double and returning bool', marks: 1, keywords: [['protected'], ['public']] },
      { point: 'SavingsAccount and CurrentAccount inherit from Account (generalisation / is-a)', marks: 1, keywords: [['inherit', 'generali', 'is a', 'is-a', 'derived', 'subclass']] },
      { point: 'Bank–Account is composition: the bank owns the accounts and they are destroyed with it', marks: 1, keywords: [['composition', 'owns', 'own'], ['destroy', 'lifetime', 'deleted', 'cannot exist', 'whole']] },
      { point: '1..* means one bank has one or more accounts', marks: 1, keywords: [['one or more', 'at least one', '1 or more']] },
    ],
    modelAnswer: 'Account is an abstract class (its name is in italics), so no Account objects can be created; it will have at least one pure virtual function. balance is a protected (#) attribute of type double, visible to derived classes, and withdraw is a public (+) operation that takes a double and returns bool. SavingsAccount and CurrentAccount inherit from Account (generalisation, an is-a relationship), so they get balance and withdraw and override the abstract operations. Bank and Account are connected by composition (filled diamond at Bank): the bank owns its accounts and they are destroyed with it. The multiplicity 1..* means one bank has one or more accounts.',
  },
];
