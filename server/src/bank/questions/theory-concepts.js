// Conceptual questions: multiple choice (auto-marked) and short written answers (key-point marking).
const R = String.raw;
const C = '2026-12-19';
const mcq = (id, difficulty, topics, title, sources, prompt, options, answer, explanation, extra = {}) => ({
  id, version: 1, kind: 'mcq', category: extra.category || 'conceptual', difficulty, topics, marks: extra.marks || 2,
  createdAt: C, origin: 'curated', title, sources, prompt, options, answer, explanation, ...(extra.code ? { code: extra.code } : {}),
});
const short = (id, difficulty, topics, title, sources, prompt, keyPoints, modelAnswer, extra = {}) => ({
  id, version: 1, kind: 'short', category: extra.category || 'conceptual', difficulty, topics,
  marks: keyPoints.reduce((s, k) => s + k.marks, 0), createdAt: C, origin: 'curated', title, sources, prompt, keyPoints, modelAnswer,
  ...(extra.scenario ? { scenario: extra.scenario } : {}),
});

const L06 = 'Lab 06 – polymorphism: overloading, overriding, method hiding';
const L08 = 'Lab 08 (Siddiqui) – abstract classes and operator overloading';
const L08F = 'Lab 08 (Siddiqui) – FURPS+: Writing Requirements';
const L09 = 'Lab 09 – dynamic memory and templates';
const L12 = 'Lab 12 – copy semantics and exception handling';
const UMLH = 'UML_Class_Diagrams handout';
const A2 = 'Assignment 2 – association, aggregation, composition';
const UC = 'Course outline week 12 (use cases) + UML 2 standard notation';

export default [
  // ------------------------------------------------------------------ MCQ
  mcq('MCQ-ABS-01', 'easy', ['abstract-classes'], 'What makes a class abstract', [L08, 'Week 9 lecture – pure virtual functions'],
    'Which statement about an abstract class in C++ is correct?',
    ['It is any class that has at least one virtual function.',
      'It has at least one pure virtual function, so no object of it can be created, but pointers and references to it are allowed.',
      'It cannot have constructors or data members.',
      'All of its member functions must be pure virtual.'],
    1, 'A pure virtual function (virtual void f() = 0;) makes the class abstract. Abstract classes may still have data members, constructors and ordinary functions, and Base* / Base& are allowed and are how polymorphism is used.'),
  mcq('MCQ-ABS-02', 'intermediate', ['abstract-classes'], 'Forgetting to override a pure virtual function', [L08],
    'What happens when this program is compiled?',
    ['It prints nothing and exits normally.', 'Compile error: Circle is abstract because area() is not overridden, so the object c cannot be created.',
      'Runtime error: pure virtual function call.', 'Compile error: Shape needs a constructor.'],
    1, 'A derived class that does not override every pure virtual function is itself abstract. Declaring Circle c(2); is therefore a compile-time error.',
    { category: 'debugging', code: R`class Shape {
public:
    virtual double area() const = 0;
};
class Circle : public Shape {
    double r;
public:
    Circle(double x) : r(x) {}
};
int main() {
    Circle c(2);
    return 0;
}` }),
  mcq('MCQ-TPL-01', 'intermediate', ['templates'], 'Template argument deduction conflict', [L09, 'week 10 part 2 lecture – function templates'],
    'Given template <typename T> T maxOf(T a, T b) { return a > b ? a : b; }, what does maxOf(3, 4.5) do?',
    ['Returns 4.5', 'Returns 4', 'Compile error: T is deduced as int from 3 and as double from 4.5, which conflict', 'Runtime error'],
    2, 'Both parameters have type T, so the compiler must deduce one type. 3 gives int and 4.5 gives double → deduction fails. Fix with maxOf<double>(3, 4.5) or two template parameters.',
    { category: 'application' }),
  mcq('MCQ-TPL-02', 'easy', ['templates'], 'When template code is generated', [L09],
    'When does the compiler generate the actual code of a class template such as Box<T>?',
    ['When the template is declared, once for every possible type', 'At run time, when an object is created',
      'At compile time, when the template is used with a specific type such as Box<int>', 'Only if the template is placed in a .cpp file'],
    2, 'Templates are blueprints. Box<int> and Box<string> are separate classes generated (instantiated) by the compiler when they are used.'),
  mcq('MCQ-OPO-01', 'easy', ['operator-overloading'], 'Operators that cannot be overloaded', [L08],
    'Which of these operators can NOT be overloaded in C++?',
    ['::', '[]', '<<', '+='],
    0, 'The scope resolution operator ::, member access ., .*, the conditional ?: and sizeof cannot be overloaded. [], << and += can.'),
  mcq('MCQ-OPO-02', 'intermediate', ['operator-overloading'], 'Why operator<< is a friend', [L08, 'Week 5 lecture – stream operators'],
    'Why is operator<< for printing an object (cout << obj) normally written as a non-member (often friend) function?',
    ['Because member operators cannot return a reference', 'Because the left operand is an ostream, not an object of our class, so it cannot be a member of our class',
      'Because friend functions run faster', 'Because << is a unary operator'],
    1, 'For a member operator, the left operand must be an object of that class. In cout << obj the left operand is cout (ostream), so the function is a non-member; friend gives it access to private data.'),
  mcq('MCQ-OPO-03', 'intermediate', ['operator-overloading'], 'Prefix and postfix increment', [L08],
    'How does C++ distinguish the postfix operator++ (x++) from the prefix one (++x) when overloading?',
    ['The postfix version takes an extra dummy int parameter', 'The postfix version must be a friend function',
      'The postfix version returns void', 'They cannot both be overloaded for the same class'],
    0, 'Counter& operator++() is prefix; Counter operator++(int) is postfix. The int is only a marker and is never used.'),
  mcq('MCQ-DMA-01', 'easy', ['dynamic-memory'], 'Releasing a dynamic array', [L09],
    'int* p = new int[10]; Which statement correctly releases this memory?',
    ['delete p;', 'delete[] p;', 'free(p[10]);', 'p = nullptr;'],
    1, 'Memory from new[] must be released with delete[]. Using delete (without []) is undefined behaviour; setting p to nullptr only loses the address and leaks the memory.'),
  mcq('MCQ-DMA-02', 'intermediate', ['dynamic-memory'], 'Shallow copy problem', [L12, 'Copy_Shallow_Deep lecture'],
    'A class has an int* member allocated with new in its constructor and freed in its destructor, but no copy constructor. What goes wrong with Box b = a; ?',
    ['Nothing – the compiler generates a deep copy', 'The default copy copies only the pointer, so a and b share one array; changing one changes the other and the array is deleted twice',
      'Compile error: copy constructor missing', 'b gets a null pointer'],
    1, 'The compiler-generated copy constructor copies members one by one (shallow copy). Both pointers then refer to the same memory → shared changes and a double delete when both destructors run.'),
  mcq('MCQ-DMA-03', 'easy', ['dynamic-memory'], 'Rule of Three', [L12],
    'According to the Rule of Three, if a class needs one of these, it usually needs all three. Which three?',
    ['Constructor, destructor, operator<<', 'Destructor, copy constructor, copy assignment operator',
      'Default constructor, parameterised constructor, copy constructor', 'new, delete, delete[]'],
    1, 'A class that manages a resource (e.g. heap memory) needs a destructor to free it, a copy constructor and a copy assignment operator to deep-copy it.'),
  mcq('MCQ-DMA-04', 'intermediate', ['dynamic-memory'], 'Dangling pointer', [L09],
    'int* p = new int(5); delete p; cout << *p; — what is the problem?',
    ['Memory leak', 'p is a dangling pointer: it still holds the address of freed memory, so *p is undefined behaviour',
      'Compile error: cannot print a pointer', 'It always prints 0'],
    1, 'After delete the memory no longer belongs to the program. Reading it is undefined behaviour. Set p = nullptr after delete.',
    { category: 'debugging' }),
  mcq('MCQ-EXC-01', 'intermediate', ['exception-handling'], 'Order of catch blocks', [L12, 'Exception_Handling lecture'],
    'What does this code print?',
    ['A', 'B', 'AB', 'Nothing – the program terminates'],
    0, 'Handlers are tried in order and the first match wins. out_of_range is derived from exception, so catch (const exception&) matches first. Put derived classes first.',
    { category: 'output', code: R`try {
    throw out_of_range("x");
} catch (const exception& e) {
    cout << "A";
} catch (const out_of_range& e) {
    cout << "B";
}` }),
  mcq('MCQ-EXC-02', 'easy', ['exception-handling'], 'Uncaught exceptions', [L12],
    'What happens if an exception is thrown and no catch block anywhere matches it?',
    ['It is silently ignored', 'The program continues after the throw statement', 'std::terminate() is called and the program ends abnormally', 'The compiler reports an error'],
    2, 'An uncaught exception leaves main() and std::terminate() aborts the program.'),
  mcq('MCQ-EXC-03', 'advanced', ['exception-handling'], 'Stack unwinding', [L12],
    'An exception is thrown inside a function that has local objects. Before control reaches the matching catch block, what happens to those local objects?',
    ['They are leaked', 'Their destructors are called automatically (stack unwinding)', 'They are copied into the catch block', 'Their destructors run only if they are declared const'],
    1, 'During stack unwinding the destructors of all fully constructed local objects in the exited scopes are called. Objects created with new are NOT freed automatically.'),
  mcq('MCQ-ENC-01', 'easy', ['encapsulation'], 'Meaning of encapsulation', ['Encapsulation_in_CPP lecture'],
    'Which statement best describes encapsulation?',
    ['Creating many objects from one class', 'Bundling data and the functions that operate on it in a class, and hiding the data behind access specifiers so it is changed only through controlled functions',
      'Deriving a class from another class', 'Writing several functions with the same name'],
    1, 'Encapsulation = data + functions in one unit, with private data accessed through public member functions that can validate changes.'),
  mcq('MCQ-ENC-02', 'easy', ['encapsulation'], 'Default access in class and struct', ['Lab 02 – access specifiers'],
    'What is the default access level of members of a class, and of a struct, in C++?',
    ['class: public, struct: private', 'class: private, struct: public', 'Both private', 'Both protected'],
    1, 'Members of a class are private unless stated otherwise; members of a struct are public.'),
  mcq('MCQ-FOV-01', 'easy', ['function-overloading'], 'Invalid overloads', [L06],
    'Which pair of declarations is NOT a valid overload?',
    ['void show(int); void show(double);', 'void show(int); void show(int, int);', 'int total(int a); double total(int b);', 'void show(char); void show(const char*);'],
    2, 'Overloads must differ in their parameter lists. Functions that differ only in return type cannot be told apart at a call such as total(5).'),
  mcq('MCQ-FOV-02', 'advanced', ['function-overloading'], 'Overload resolution with char', [L06],
    'Given void f(int) and void f(double), which function does f(\'A\') call?',
    ['f(int), because char → int is a promotion, which beats the conversion char → double', 'f(double)', 'Compile error: ambiguous call', 'Neither; a char cannot be passed'],
    0, 'Overload resolution ranks an exact match first, then promotions (char → int), then standard conversions (char → double). So f(int) is chosen.',
    { category: 'application' }),
  mcq('MCQ-OVR-01', 'intermediate', ['overriding'], 'Calling through a base pointer without virtual', [L06, 'Lab 07 Part B – virtual functions'],
    'What does this program print?',
    ['Base', 'Derived', 'BaseDerived', 'Compile error'],
    0, 'show() is not virtual, so the call is bound at compile time using the pointer type (Base*). Add virtual to get "Derived".',
    { category: 'output', code: R`class Base {
public:
    void show() { cout << "Base"; }
};
class Derived : public Base {
public:
    void show() { cout << "Derived"; }
};
int main() {
    Base* p = new Derived;
    p->show();
    delete p;
}` }),
  mcq('MCQ-OVR-02', 'intermediate', ['overriding'], 'The override keyword', [L06, 'Lab 11 – overriding'],
    'What does writing override after a member function declaration do?',
    ['Makes the function virtual in the base class', 'Asks the compiler to report an error if the function does not actually override a virtual function of a base class',
      'Hides all base class functions with the same name', 'Makes the function run faster'],
    1, 'override is a check: a typo, a missing const or a different parameter list becomes a compile error instead of silently creating a new (hiding) function.'),
  mcq('MCQ-OVR-03', 'advanced', ['overriding', 'dynamic-memory'], 'Virtual destructor', [L06, 'Polymorphism lecture'],
    'Base* p = new Derived; delete p; — Base has a non-virtual destructor and Derived allocates memory in its constructor. What happens?',
    ['Both destructors run normally', 'Only ~Base() is guaranteed to run (formally undefined behaviour), so Derived\'s memory is leaked', 'Compile error', 'Only ~Derived() runs'],
    1, 'Deleting a derived object through a base pointer requires a virtual destructor in the base class; otherwise ~Derived() is skipped.'),
  mcq('MCQ-HID-01', 'intermediate', ['method-hiding'], 'Hidden base overload', [L06, 'week 4 lecture – method hiding'],
    'What happens when this code is compiled?',
    ['Prints Base int', 'Prints Derived string', 'Compile error: Derived::f(string) hides Base::f(int), and 5 cannot be converted to string', 'Runtime error'],
    2, 'Declaring any f in Derived hides every f from Base. Name lookup stops at Derived, finds only f(string), and fails. Fix with using Base::f; or d.Base::f(5).',
    { category: 'debugging', code: R`class Base {
public:
    void f(int x) { cout << "Base int"; }
};
class Derived : public Base {
public:
    void f(string s) { cout << "Derived string"; }
};
int main() {
    Derived d;
    d.f(5);
}` }),
  mcq('MCQ-HID-02', 'intermediate', ['method-hiding'], 'Reaching a hidden function', [L06],
    'Derived hides Base::print(). Which call runs the Base version on a Derived object d?',
    ['d.print();', 'd.Base::print();', 'Base.print(d);', 'd->Base.print();'],
    1, 'The scope resolution operator selects the base class version explicitly: d.Base::print(); (or, inside Derived, Base::print();).'),
  mcq('MCQ-UML-01', 'easy', ['uml-class'], 'Reading a UML attribute', [UMLH],
    'In a UML class box, what does - balance : double mean?',
    ['A public method balance returning double', 'A private attribute named balance of type double', 'A protected attribute named double', 'A static constant balance'],
    1, '- means private, the name comes first, and the type follows a colon.'),
  mcq('MCQ-UML-02', 'easy', ['uml-class'], 'Composition notation', [A2],
    'An Order owns its OrderLine objects: they are created and destroyed with the order. How is this drawn in UML?',
    ['A solid line with no symbols', 'A hollow diamond at the OrderLine end', 'A filled diamond at the Order (whole) end', 'A dashed arrow from Order to OrderLine'],
    2, 'Composition = filled (black) diamond at the whole. Aggregation uses a hollow diamond at the whole; a dashed arrow is a dependency.'),
  mcq('MCQ-UML-03', 'easy', ['uml-class', 'abstract-classes'], 'Abstract class in UML', ['Week 9 lecture – UML notation for abstract classes', UMLH],
    'How is an abstract class shown in a UML class diagram?',
    ['With a # before its name', 'With its name in italics or marked {abstract}', 'With a filled diamond', 'With the stereotype «interface» only'],
    1, 'Abstract class names (and abstract operations) are written in italics or labelled {abstract}.'),
  mcq('MCQ-UML-04', 'intermediate', ['uml-class'], 'Generalisation arrow', ['Inheritance_UML_Assignment', 'Lab 05 – UML cues'],
    'In UML, how is "SavingsAccount inherits from Account" drawn?',
    ['A line from Account to SavingsAccount with a filled diamond', 'A line from SavingsAccount to Account ending in a hollow triangle at Account',
      'A dashed line with an open arrow at SavingsAccount', 'A line with multiplicity 1..* at Account'],
    1, 'Generalisation points from the child (derived) class to the parent (base) class, with a hollow triangle at the parent.'),
  mcq('MCQ-UML-05', 'easy', ['uml-class'], 'Multiplicity', [A2],
    'A Department—Teacher association has multiplicity 1..* at the Teacher end. What does it mean?',
    ['Exactly one teacher per department', 'Zero or more teachers per department', 'One or more teachers per department', 'At most one teacher per department'],
    2, '1..* = one or more; 0..* (or *) = zero or more; 0..1 = zero or one; 1 = exactly one.'),
  mcq('MCQ-UC-01', 'intermediate', ['use-case'], 'include vs extend', [UC],
    'In an online banking use case diagram, "Transfer Funds" always performs "Verify PIN", and "Print Receipt" only happens when the customer asks for it. Which is correct?',
    ['Transfer Funds «include» Verify PIN; Print Receipt «extend» Transfer Funds', 'Transfer Funds «extend» Verify PIN; Print Receipt «include» Transfer Funds',
      'Both are «include»', 'Both are generalisation'],
    0, '«include»: the base use case always uses the included behaviour (arrow from base to included). «extend»: optional/conditional behaviour, arrow from the extending use case to the base.',
    { category: 'application' }),
  mcq('MCQ-UC-02', 'easy', ['use-case'], 'What an actor is', [UC],
    'Which statement about an actor in a use case diagram is correct?',
    ['An actor is a class inside the system', 'An actor is a role played by a person or external system that interacts with the system, drawn outside the system boundary',
      'An actor is a step of a use case', 'Every actor must be a human'],
    1, 'Actors are roles (Customer, Librarian, Payment Gateway) outside the system boundary. External systems can be actors too.'),
  mcq('MCQ-FUR-01', 'easy', ['furps'], 'Classifying a search-time requirement', [L08F],
    'Which FURPS+ category fits the requirement "Searching 10,000 books by title takes less than 2 seconds"?',
    ['Functionality', 'Usability', 'Performance', 'Supportability'],
    2, 'Speed, response time, throughput and data volume are Performance requirements.'),
  mcq('MCQ-FUR-02', 'intermediate', ['furps-plus'], 'Classifying a language/compiler requirement', [L08F],
    'Which FURPS+ category fits "The system must be written in C++17 and compile with g++"?',
    ['Design constraint', 'Implementation constraint', 'Interface constraint', 'Physical constraint'],
    1, 'Implementation constraints restrict how the system is built: language, compiler, tools and standards. A design constraint would be e.g. "must use inheritance and an abstract class".'),
  mcq('MCQ-FUR-03', 'intermediate', ['furps'], 'Testable requirement', [L08F],
    'Which requirement is written in a testable way?',
    ['The system should be user friendly.', 'The system should be fast.', 'A new user can issue a book in under 1 minute without help.', 'The system should not crash.'],
    2, 'A good requirement can be checked: it states a measurable condition (1 minute, without help). The others are vague.'),
  mcq('MCQ-FUR-04', 'easy', ['furps'], 'From requirements to classes', [L08F],
    'When deriving classes from functional requirements such as "A member can borrow a book", what usually becomes a class and what becomes a member function?',
    ['Verbs → classes, nouns → functions', 'Nouns → classes (Member, Book), verbs → member functions (borrow)', 'Adjectives → classes', 'Every word becomes a class'],
    1, 'Lab 08: nouns often become classes and verbs become member functions, e.g. Member::borrow(Book*).'),

  // ------------------------------------------------------------ SHORT ANSWERS
  short('SHT-ABS-01', 'intermediate', ['abstract-classes'], 'Abstract classes explained', [L08, 'Week 9 lecture'],
    'Explain what an abstract class is in C++, how it is created, and why it is useful. Give a short example. (5 marks)',
    [
      { point: 'Created with at least one pure virtual function (= 0)', marks: 1.5, keywords: [['pure virtual', '= 0', '/\\b0\\b/']] },
      { point: 'Objects of an abstract class cannot be created (instantiated)', marks: 1, keywords: [['/can ?not|cannot|can t|not possible|not allowed|no object/'], ['object', 'instance', 'instantiat']] },
      { point: 'Derived classes must override the pure virtual functions (otherwise they are abstract too)', marks: 1, keywords: [['derived', 'child', 'subclass'], ['override', 'implement', 'define']] },
      { point: 'Used as a common interface/base so code can work through base pointers (polymorphism)', marks: 1, keywords: [['interface', 'common base', 'polymorphism', 'base pointer', 'base class pointer', 'pointer']] },
      { point: 'A relevant example (e.g. Shape with area())', marks: 0.5, keywords: [['shape', 'animal', 'employee', 'vehicle', 'account', 'area', 'class ']] },
    ],
    'An abstract class is a class that contains at least one pure virtual function, for example virtual double area() const = 0;. Because the function has no body, objects of an abstract class cannot be created, but pointers and references to it are allowed. Every derived class must override all pure virtual functions; otherwise the derived class is also abstract. Abstract classes are useful as a common interface: e.g. class Shape with pure virtual area(), and Circle and Rectangle override it, so an array of Shape* pointers can call area() polymorphically.'),
  short('SHT-TPL-01', 'intermediate', ['templates'], 'Why templates', [L09, 'week 10 part 2 lecture'],
    'What problem do templates solve? Distinguish a function template from a class template, with one example of each. (5 marks)',
    [
      { point: 'Templates let the same code work for many data types (generic programming), avoiding duplicate overloads', marks: 1.5, keywords: [['type'], ['generic', 'any', 'different', 'many', 'multiple', 'same code', 'duplicat', 'rewrit', 'repeat']] },
      { point: 'Function template: a generic function, e.g. template <typename T> T maxOf(T, T)', marks: 1.5, keywords: [['function template'], ['template', 'typename', 'class t']] },
      { point: 'Class template: a generic class, e.g. Box<T> / Stack<T>, used as Box<int>', marks: 1.5, keywords: [['class template'], ['<int>', 'int', '<t>', 'box', 'stack', 'pair', 'array']] },
      { point: 'Code is generated by the compiler at compile time for each type used', marks: 0.5, keywords: [['compile', 'compiler'], ['generat', 'instantiat', 'creat']] },
    ],
    'Templates allow generic programming: we write code once and it works for any data type, instead of writing the same function again for int, double and string. A function template is a generic function, for example template <typename T> T maxOf(T a, T b) { return a > b ? a : b; } which can be called with ints or doubles. A class template is a generic class, for example template <typename T> class Box { T value; ... }; used as Box<int> or Box<string>. The compiler generates (instantiates) the code at compile time for each type that is used.'),
  short('SHT-DMA-01', 'advanced', ['dynamic-memory'], 'Shallow vs deep copy', [L12, 'Copy_Shallow_Deep lecture', 'shallow copy / deep copy handouts'],
    'Explain the difference between a shallow copy and a deep copy for a class that has a pointer member. What problems does a shallow copy cause, and what does the Rule of Three require? (6 marks)',
    [
      { point: 'Shallow copy copies only the pointer (address), so both objects share the same memory', marks: 1.5, keywords: [['shallow'], ['pointer', 'address'], ['same', 'share', 'both']] },
      { point: 'Deep copy allocates new memory and copies the data/values', marks: 1.5, keywords: [['deep'], ['new', 'allocat', 'own', 'separate'], ['cop', 'value', 'data', 'content']] },
      { point: 'Problems: changing one object changes the other, and double delete / dangling pointer when destructors run', marks: 1.5, keywords: [['double delete', 'deleted twice', 'double free', 'dangling', 'crash', 'twice']] },
      { point: 'Rule of Three: destructor, copy constructor and copy assignment operator', marks: 1.5, keywords: [['destructor'], ['copy constructor'], ['assignment']] },
    ],
    'A shallow copy (the default copy made by the compiler) copies only the pointer, i.e. the address, so both objects share the same memory. A deep copy allocates new memory for the new object and copies the values from the original, so each object has its own separate data. A shallow copy causes two problems: changing the data through one object changes the other, and when both destructors run the same memory is deleted twice (double delete / dangling pointer), which can crash the program. The Rule of Three says that a class managing such a resource must define a destructor, a copy constructor and a copy assignment operator, all doing deep copies.'),
  short('SHT-DMA-02', 'easy', ['dynamic-memory'], 'Memory leak and dangling pointer', [L09],
    'Define a memory leak and a dangling pointer, and give one way to avoid each. (4 marks)',
    [
      { point: 'Memory leak: heap memory allocated with new is never released with delete', marks: 1, keywords: [['leak'], ['never', 'not freed', 'not released', 'not deleted', 'forget', 'without delete', 'lost']] },
      { point: 'Avoid leaks by matching every new with delete (new[] with delete[]), e.g. in the destructor', marks: 1, keywords: [['delete'], ['every', 'each', 'match', 'destructor', 'always']] },
      { point: 'Dangling pointer: points to memory that has already been freed/deleted', marks: 1, keywords: [['dangling'], ['freed', 'deleted', 'released', 'no longer', 'deallocat']] },
      { point: 'Avoid by setting the pointer to nullptr after delete', marks: 1, keywords: [['nullptr', 'null']] },
    ],
    'A memory leak happens when memory allocated on the heap with new is never released with delete, so it is lost until the program ends. To avoid it, match every new with delete and every new[] with delete[], for example by freeing the memory in the destructor. A dangling pointer is a pointer that still holds the address of memory that has already been deleted (freed). Using it is undefined behaviour. To avoid it, set the pointer to nullptr immediately after delete.'),
  short('SHT-EXC-01', 'intermediate', ['exception-handling'], 'try, throw and catch', [L12, 'Exception_Handling lecture'],
    'Explain how try, throw and catch work together in C++. Why should exceptions be caught by const reference, and in what order should catch blocks be written? (5 marks)',
    [
      { point: 'throw signals an error by throwing an exception object', marks: 1, keywords: [['throw'], ['error', 'problem', 'exception']] },
      { point: 'try encloses code that might throw; control jumps out of it when an exception occurs', marks: 1, keywords: [['try'], ['block', 'code', 'enclos', 'contain']] },
      { point: 'catch handles an exception of a matching type', marks: 1, keywords: [['catch'], ['handl', 'match', 'type']] },
      { point: 'Catch by const reference to avoid copying and slicing (keeps the derived type / what())', marks: 1, keywords: [['reference', '&'], ['slic', 'copy', 'copies', 'copying']] },
      { point: 'Derived (specific) exception types must be caught before base types', marks: 1, keywords: [['derived', 'specific', 'child'], ['before', 'first', 'order']] },
    ],
    'throw signals an error by throwing an exception object, e.g. throw invalid_argument("bad age"). A try block encloses the code that might throw; when an exception occurs, the rest of the try block is skipped and control jumps to a catch block. A catch block handles an exception whose type matches its parameter. Exceptions should be caught by const reference, e.g. catch (const exception& e), to avoid copying the object and to avoid slicing, so the derived type and its what() message are kept. Catch blocks are tried in order, so the most specific (derived) exception types must be written before their base types; otherwise the base handler catches everything first.'),
  short('SHT-ENC-01', 'easy', ['encapsulation'], 'Benefits of encapsulation', ['Encapsulation_in_CPP lecture'],
    'What is encapsulation? Explain two benefits with a short example of a class. (4 marks)',
    [
      { point: 'Bundling data and functions in a class with private data accessed through public functions', marks: 1.5, keywords: [['private', 'hid', 'hiding'], ['public', 'function', 'method', 'getter', 'setter']] },
      { point: 'Benefit: validation / data stays in a valid state (e.g. setter rejects invalid values)', marks: 1, keywords: [['valid', 'check', 'reject', 'control', 'protect', 'invalid']] },
      { point: 'Benefit: implementation can change without affecting other code (maintainability / security)', marks: 1, keywords: [['change', 'maintain', 'modif', 'secur', 'flexib', 'without affecting']] },
      { point: 'Relevant example class', marks: 0.5, keywords: [['class', 'account', 'student', 'balance']] },
    ],
    'Encapsulation means bundling data and the functions that work on it inside a class, keeping the data private (data hiding) and giving access only through public member functions such as getters and setters. Benefit 1: the class can validate every change, so the object always stays in a valid state; for example a BankAccount class keeps balance private and withdraw() rejects invalid amounts. Benefit 2: the internal implementation can change without affecting other code that uses the class, which improves maintainability and security.'),
  short('SHT-POLY-01', 'exam', ['function-overloading', 'overriding', 'method-hiding'], 'Overloading vs overriding vs hiding', [L06, 'Lab 07 Part B', 'week 4 lecture'],
    'Compare function overloading, function overriding and method hiding. For each, state where the functions are, how their signatures relate, and when the call is resolved. (6 marks)',
    [
      { point: 'Overloading: same name, different parameter lists, same scope/class', marks: 1, keywords: [['overload'], ['different', 'differ'], ['parameter', 'argument', 'signature']] },
      { point: 'Overloading is resolved at compile time (static/compile-time polymorphism)', marks: 1, keywords: [['compile time', 'compile-time', 'static', 'early binding']] },
      { point: 'Overriding: derived class redefines a base function with the same signature', marks: 1, keywords: [['overrid'], ['same'], ['signature', 'parameter', 'prototype']] },
      { point: 'With virtual, overriding is resolved at run time (dynamic binding)', marks: 1, keywords: [['virtual'], ['run time', 'runtime', 'run-time', 'dynamic', 'late binding']] },
      { point: 'Hiding: a derived function with the same name hides all base functions of that name (even with different parameters)', marks: 1, keywords: [['hid'], ['same name', 'name'], ['all', 'every', 'different parameter', 'base']] },
      { point: 'Hidden functions are reached with Base:: or a using-declaration', marks: 1, keywords: [['using', 'scope resolution', '::']] },
    ],
    'Function overloading means several functions with the same name but different parameter lists in the same scope or class; the compiler chooses one from the arguments at compile time, so it is static (compile-time) polymorphism. Function overriding means a derived class redefines a base class function with the same signature; when the base function is virtual and the call is made through a base pointer or reference, the version is chosen at run time (dynamic binding). Method hiding happens when a derived class declares a function with the same name as a base function: it hides all base functions of that name, even those with different parameters, so calls such as d.f(5) fail. A hidden function can be reached with the scope resolution operator, Base::f(5), or by a using-declaration, using Base::f;'),
  short('SHT-OVR-01', 'advanced', ['overriding', 'dynamic-memory'], 'Why a virtual destructor', ['Polymorphism lecture', L06],
    'Explain why a base class that is used polymorphically should have a virtual destructor. Describe what happens without one. (4 marks)',
    [
      { point: 'Objects are deleted through a base class pointer', marks: 1, keywords: [['base'], ['pointer']] },
      { point: 'Without virtual, only the base destructor runs (derived destructor skipped / undefined behaviour)', marks: 1.5, keywords: [['base destructor', 'only the base', 'only base', '~base'], ['derived', 'child']] },
      { point: 'Consequence: resources of the derived part (heap memory) are leaked', marks: 1, keywords: [['leak', 'not freed', 'not released', 'undefined']] },
      { point: 'virtual destructor makes delete call the derived destructor first, then the base', marks: 0.5, keywords: [['virtual'], ['then', 'first', 'both', 'correct']] },
    ],
    'When objects are created with new and deleted through a base class pointer, for example Base* p = new Derived; delete p;, the destructor call follows the same rules as other functions. Without a virtual destructor only the base destructor ~Base runs (formally undefined behaviour) and the derived destructor is skipped, so memory or other resources owned by the derived part are leaked. With virtual ~Base(), delete p calls ~Derived first and then ~Base, so both are cleaned up correctly.'),
  short('SHT-OPO-01', 'intermediate', ['operator-overloading'], 'Rules of operator overloading', [L08],
    'State four rules or restrictions of operator overloading in C++ and explain when an operator should be a member function and when a friend/non-member. (5 marks)',
    [
      { point: 'Precedence, associativity and number of operands (arity) cannot change', marks: 1, keywords: [['precedence', 'arity', 'number of operands', 'associativ']] },
      { point: 'Some operators cannot be overloaded (::, ., ?:, sizeof)', marks: 1, keywords: [['::', 'sizeof', '?:', 'scope resolution', 'dot']] },
      { point: 'No new operators can be created; at least one operand must be a user-defined type', marks: 1, keywords: [['new operator', 'user defined', 'user-defined', 'class type', 'built in', 'built-in', 'existing']] },
      { point: 'Member when the left operand is an object of the class (e.g. +=, [], =)', marks: 1, keywords: [['member'], ['left']] },
      { point: 'Friend/non-member when the left operand is another type, e.g. ostream for <<', marks: 1, keywords: [['friend', 'non-member', 'non member'], ['ostream', 'cout', '<<', 'other type', 'different type']] },
    ],
    'Operator overloading follows several rules: the precedence, associativity and number of operands (arity) of an operator cannot be changed; some operators cannot be overloaded at all, such as ::, ., ?: and sizeof; we cannot create new operators and at least one operand must be a user-defined (class) type, so built-in behaviour such as int + int cannot change. An operator should be a member function when the left operand is an object of the class, for example +=, [] or =. It must be a friend or non-member function when the left operand is a different type, for example ostream in cout << obj, because the function cannot be a member of ostream.'),
  short('SHT-UML-01', 'intermediate', ['uml-class'], 'Association, aggregation, composition', [A2, UMLH],
    'Distinguish association, aggregation and composition. For each give its UML notation and an example. (6 marks)',
    [
      { point: 'Association: general "knows/uses" relationship, drawn as a solid line', marks: 1, keywords: [['association'], ['solid line', 'line', 'knows', 'uses', 'interact']] },
      { point: 'Aggregation: whole–part where parts exist independently (shared)', marks: 1, keywords: [['aggregation'], ['independ', 'exist', 'shared', 'separate']] },
      { point: 'Aggregation notation: hollow (empty) diamond at the whole', marks: 1, keywords: [['hollow', 'empty', 'white', 'open'], ['diamond']] },
      { point: 'Composition: whole owns the parts; parts are destroyed with the whole', marks: 1, keywords: [['composition'], ['own', 'destroy', 'lifetime', 'cannot exist', 'dies', 'deleted']] },
      { point: 'Composition notation: filled (black) diamond at the whole', marks: 1, keywords: [['filled', 'black', 'solid diamond', 'dark'], ['diamond']] },
      { point: 'Suitable examples (e.g. Teacher–Student, Team–Player, House/Order–Room/OrderLine)', marks: 1, keywords: [['teacher', 'team', 'player', 'house', 'room', 'order', 'car', 'engine', 'library', 'department', 'student', 'doctor', 'patient']] },
    ],
    'Association is a general relationship in which one object knows or uses another, drawn as a solid line, e.g. a Teacher advises a Student. Aggregation is a whole–part relationship in which the parts exist independently of the whole and can be shared, e.g. a Team groups Players who still exist if the team is deleted; it is drawn with a hollow diamond at the whole. Composition is a strong whole–part relationship in which the whole owns its parts and the parts are destroyed with the whole (same lifetime), e.g. an Order owns its OrderLines or a House owns its Rooms; it is drawn with a filled diamond at the whole.'),
  short('SHT-UC-01', 'intermediate', ['use-case'], 'include and extend', [UC],
    'Explain the «include» and «extend» relationships in use case diagrams, including the direction of the arrow, with one example each. (5 marks)',
    [
      { point: 'include: the base use case always uses the included behaviour (reused common steps)', marks: 1.5, keywords: [['include'], ['always', 'mandatory', 'every time', 'required', 'reuse', 'common']] },
      { point: 'include arrow points from the base use case to the included use case', marks: 1, keywords: [['include'], ['from the base', 'base use case to', 'points to the included', 'towards the included', 'to the included']] },
      { point: 'extend: optional or conditional behaviour added to a base use case', marks: 1.5, keywords: [['extend'], ['optional', 'condition', 'sometimes', 'only when', 'only if']] },
      { point: 'extend arrow points from the extending use case to the base use case', marks: 1, keywords: [['extend'], ['to the base', 'towards the base', 'points to the base', 'extending use case to']] },
    ],
    'The «include» relationship means that the base use case always uses the behaviour of the included use case; it is used to reuse common steps. The dashed arrow points from the base use case to the included use case, e.g. Withdraw Cash «include» Verify PIN. The «extend» relationship adds optional or conditional behaviour that happens only when a condition is true. Its dashed arrow points from the extending use case to the base use case, e.g. Print Receipt «extend» Withdraw Cash, because a receipt is printed only if the customer asks.'),
  short('SHT-FUR-01', 'easy', ['furps', 'furps-plus'], 'FURPS+ categories', [L08F],
    'Explain each letter of FURPS and what the "+" adds. Give one example requirement for any two categories. (6 marks)',
    [
      { point: 'Functionality – features/what the system does', marks: 1, keywords: [['functionality', 'functional'], ['feature', 'what the system', 'does']] },
      { point: 'Usability – easy to learn and use', marks: 1, keywords: [['usability'], ['easy', 'learn', 'user friendly', 'use']] },
      { point: 'Reliability – failures, availability, data safety', marks: 1, keywords: [['reliability'], ['fail', 'crash', 'safe', 'availab', 'lost', 'error']] },
      { point: 'Performance – speed, response time, capacity', marks: 1, keywords: [['performance'], ['fast', 'speed', 'time', 'second', 'capacity', 'how much']] },
      { point: 'Supportability – easy to change, fix, test and maintain', marks: 1, keywords: [['supportability'], ['change', 'maintain', 'fix', 'test', 'extend']] },
      { point: '+ adds constraints: design, implementation, interface, physical', marks: 1, keywords: [['constraint'], ['design'], ['implementation'], ['interface'], ['physical']] },
    ],
    'FURPS+ is a checklist from Hewlett-Packard. Functionality covers the features, i.e. what the system does, e.g. "A member can borrow at most 3 books at a time". Usability covers how easy the system is to learn and use, e.g. "Every menu shows numbered options". Reliability covers failures and data safety, e.g. records are not lost when the program closes and it does not crash on bad input. Performance covers speed and capacity, e.g. "Searching 10,000 books takes less than 2 seconds". Supportability covers how easy the system is to change, fix, test and maintain. The + adds constraints on how the system is built: design constraints, implementation constraints, interface constraints and physical constraints.'),
  short('SHT-FUR-02', 'intermediate', ['furps'], 'Rewrite vague requirements', [L08F],
    'A client for a food-delivery app writes: "The app should be fast and easy to use." Explain why these are poor requirements and rewrite them as two testable requirements, naming their FURPS categories. (4 marks)',
    [
      { point: 'They are vague / not measurable, so they cannot be tested or verified', marks: 1, keywords: [['vague', 'not measurable', 'unmeasurable', 'cannot be tested', 'not testable', 'subjective', 'cannot be checked', 'cannot be measured']] },
      { point: 'Testable performance requirement with a number (time/volume)', marks: 1.5, keywords: [['performance'], ['/\\d/']] },
      { point: 'Testable usability requirement with a measurable condition', marks: 1.5, keywords: [['usability'], ['minute', 'step', 'tap', 'click', 'second', 'without help', 'percent', '%']] },
    ],
    'Both statements are vague: "fast" and "easy" are subjective and not measurable, so they cannot be tested or verified. Testable versions: (1) Performance: the restaurant list for the customer\'s area loads within 2 seconds on a 4G connection for up to 500 restaurants. (2) Usability: a first-time user can place an order in at most 5 taps and in under 2 minutes without help.'),
];
