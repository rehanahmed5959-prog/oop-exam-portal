// Examination syllabus. Two separate syllabi share this file:
//  - track 'lab':    the laboratory (programming) exam — Labs 01–09, 11, 12, in lab order.
//  - track 'theory': the theory exam — lecture/course-outline units through exception handling.
// Lab 10 (MVC) is excluded from both. Changing this file changes what the validator accepts.

export const TRACKS = [
  { id: 'lab', name: 'Lab exam', summary: 'Programming tasks written, compiled and tested at the computer. Labs 01–09, 11 and 12.' },
  { id: 'theory', name: 'Theory exam', summary: 'Concepts, output prediction, written answers, UML/use case diagrams and FURPS. Lectures and the course outline through exception handling.' },
];
export const TRACK_IDS = TRACKS.map((t) => t.id);

// Laboratory syllabus — names are the teacher's lab titles, in lab order.
export const LAB_TOPICS = [
  { id: 'lab01', lab: 1, name: 'Classes and Objects', summary: 'Defining classes, data members and member functions, creating objects, the dot operator, member functions defined outside the class.', sources: ['Lab 01 manual'] },
  { id: 'lab02', lab: 2, name: 'Access Specifiers and Static Data Members', summary: 'public/private, getters and setters with validation, data hiding, scope resolution, static data members shared by all objects.', sources: ['Lab 02 manual', 'Encapsulation_in_CPP lecture'] },
  { id: 'lab03', lab: 3, name: 'Constructors and Destructors', summary: 'Default, parameterised and overloaded constructors, initialiser lists, static member functions, destructors and the order they run in.', sources: ['Lab 03 manual'] },
  { id: 'lab04', lab: 4, name: 'Inheritance', summary: 'Single, multilevel, hierarchical and multiple inheritance; reusing and extending base classes; calling base constructors.', sources: ['Lab 04 manual (OOP_Lab.pdf)'] },
  { id: 'lab05', lab: 5, name: 'Inheritance Modes and Object Relationships', summary: 'public/protected/private inheritance, constructor and destructor order in hierarchies, association, aggregation and composition.', sources: ['Lab 05 manual'] },
  { id: 'lab06', lab: 6, name: 'Polymorphism', summary: 'Function overloading, overriding, method hiding, upcasting, virtual functions and early vs late binding.', sources: ['Lab 06 manual', 'Polymorphism Week 6 lecture'] },
  { id: 'lab07', lab: 7, name: 'Object Relationships and Virtual Functions', summary: 'Relationships between objects (Part A); virtual functions, pure virtual functions and abstract classes, v-tables, virtual destructors, the diamond problem (Part B).', sources: ['Lab 07 manual Parts A and B', 'Lab 08 manual (abstract classes)', 'Week 9 lecture'] },
  { id: 'lab08', lab: 8, name: 'Operator Overloading', summary: 'Arithmetic and comparison operators, prefix/postfix ++, friend << and >>, [] returning a reference, compound assignment.', sources: ['Lab 08 manual (operator overloading)'] },
  { id: 'lab09', lab: 9, name: 'Dynamic Memory and Templates', summary: 'new/delete, new[]/delete[], growing arrays, classes owning memory, leaks; function and class templates.', sources: ['Lab 09 manual', 'Week 10 part 2 lecture'] },
  { id: 'lab11', lab: 11, name: 'STL (Containers, Iterators and Algorithms)', summary: 'vector, list and map; iterators and erase; sort, find, count; map[key] inserting missing keys.', sources: ['Lab 11 manual', 'STL lecture'] },
  { id: 'lab12', lab: 12, name: 'Copying Objects and Exception Handling', summary: 'Shallow vs deep copy, copy constructor, copy assignment, Rule of Three; try/throw/catch, <stdexcept>, custom exception classes.', sources: ['Lab 12 manual', 'Copy_Shallow_Deep lecture', 'Exception_Handling lecture'] },
];

// Theory syllabus — course-outline order (weeks), excluding MVC, design patterns, Git/Agile.
export const THEORY_TOPICS = [
  { id: 'oop-basics', week: 1, name: 'OOP Fundamentals: Classes and Objects', summary: 'Procedural vs object-oriented programming, classes vs objects, state and behaviour, members, cin/cout basics.', sources: ['Course outline weeks 1–2', 'Classes and objects lectures', 'Lab 01'] },
  { id: 'uml-class', week: 2, name: 'UML Class Diagrams', summary: 'Compartments, visibility, types, abstract notation, generalisation, association, aggregation, composition, multiplicity.', sources: ['UML_Class_Diagrams handout', 'Assignment 2', 'Course outline week 2'] },
  { id: 'access-static', week: 3, name: 'Encapsulation, Access Specifiers and Static Members', summary: 'Data hiding, access specifiers, default access in class vs struct, const getters, static data and functions.', sources: ['Encapsulation_in_CPP lecture', 'Static members lecture', 'Lab 02'] },
  { id: 'ctor-dtor', week: 3, name: 'Constructors and Destructors', summary: 'Kinds of constructor, initialiser lists, when constructors and destructors run, order of construction and destruction.', sources: ['Course outline week 3', 'Lab 03', 'Lab 05'] },
  { id: 'relationships', week: 4, name: 'Association, Aggregation and Composition', summary: 'is-a vs has-a, association, aggregation (shared lifetime), composition (owned lifetime), how each appears in code.', sources: ['Course outline weeks 3–4', 'Assignment 2', 'Lab 05', 'Lab 07 Part A'] },
  { id: 'polymorphism', week: 5, name: 'Polymorphism: Overloading, Overriding, Hiding and Binding', summary: 'Compile-time vs run-time polymorphism, function overloading, overriding, method hiding, virtual functions, early and late binding, v-tables.', sources: ['Polymorphism Week 6 lecture', 'Lab 06', 'Lab 07 Part B'] },
  { id: 'abstract-classes', week: 6, name: 'Abstract Classes and Pure Virtual Functions', summary: 'Pure virtual functions, non-instantiable bases, concrete derived classes, interfaces through base pointers.', sources: ['Week 9 lecture', 'Course outline week 6', 'Lab 08 manual'] },
  { id: 'inheritance', week: 7, name: 'Inheritance', summary: 'Types of inheritance (single, multilevel, hierarchical, multiple, hybrid), inheritance modes, the diamond problem and virtual inheritance.', sources: ['Inheritance lectures', 'Week 7_1 lecture (diamond problem)', 'Lab 04', 'Lab 05'] },
  { id: 'furps', week: 8, name: 'FURPS and FURPS+ Requirements', summary: 'Functionality, Usability, Reliability, Performance, Supportability; the "+" constraints; functional vs non-functional; testable requirements.', sources: ['Lab 08 (Siddiqui) FURPS+ section', 'Course outline week 8'] },
  { id: 'operator-overloading', week: 10, name: 'Operator Overloading', summary: 'Rules and limits of overloading, member vs friend operators, prefix/postfix, stream operators.', sources: ['Course outline week 10', 'Lab 08'] },
  { id: 'copying', week: 10, name: 'Copy Constructors, Shallow and Deep Copy', summary: 'When copies are made, the default member-wise copy, shallow vs deep copy, copy assignment, the Rule of Three.', sources: ['Copy_Shallow_Deep lecture', 'Course outline weeks 10 and 13', 'Lab 12 Part 1'] },
  { id: 'exceptions', week: 10, name: 'Exception Handling', summary: 'try/throw/catch, handler order, catch(...), standard exceptions, stack unwinding, rethrowing, custom exception classes.', sources: ['Exception_Handling lecture', 'Course outline week 10', 'Lab 12 Part 2'] },
  { id: 'memory-templates', week: 11, name: 'Dynamic Memory and Templates', summary: 'Heap vs stack, new/delete, leaks and dangling pointers, virtual destructors; function and class templates.', sources: ['Course outline week 11', 'Week 10 part 2 lecture', 'Lab 09'] },
  { id: 'use-case', week: 12, name: 'Use Case Diagrams', summary: 'Actors, use cases, system boundary, associations, include, extend, generalisation.', sources: ['Course outline week 12', 'UML 2 standard notation (supplementary — see source analysis)'] },
  { id: 'stl', week: 13, name: 'STL: Containers, Iterators and Algorithms', summary: 'vector, list and map and when to use each, iterators, sort/find/count, common mistakes.', sources: ['STL lecture', 'Course outline week 13', 'Lab 11'] },
];

export const TOPICS = [
  ...LAB_TOPICS.map((t) => ({ ...t, track: 'lab' })),
  ...THEORY_TOPICS.map((t) => ({ ...t, track: 'theory' })),
];
export const TOPIC_IDS = TOPICS.map((t) => t.id);
export const topicById = Object.fromEntries(TOPICS.map((t) => [t.id, t]));
export const topicsOfTrack = (track) => TOPICS.filter((t) => t.track === track);
export const topicIdsOfTrack = (track) => topicsOfTrack(track).map((t) => t.id);

// Question kinds per track. Programming tasks belong to the lab exam; every
// other kind belongs to the theory exam.
export const KINDS = ['programming', 'mcq', 'short', 'output', 'furps', 'diagram'];
export const KIND_TRACK = { programming: 'lab', mcq: 'theory', short: 'theory', output: 'theory', furps: 'theory', diagram: 'theory' };
export const trackOf = (q) => KIND_TRACK[q.kind] || null;

export const CATEGORIES = [
  { id: 'conceptual', name: 'Conceptual understanding', tracks: ['theory'] },
  { id: 'code-writing', name: 'Code writing', tracks: ['lab'] },
  { id: 'scenario', name: 'Scenario-based programming / modelling', tracks: ['lab', 'theory'] },
  { id: 'output', name: 'Output prediction', tracks: ['theory'] },
  { id: 'debugging', name: 'Debugging & error identification', tracks: ['lab', 'theory'] },
  { id: 'completion', name: 'Code completion', tracks: ['lab'] },
  { id: 'application', name: 'Concept application', tracks: ['lab', 'theory'] },
  { id: 'mixed', name: 'Mixed-topic challenge', tracks: ['lab', 'theory'] },
];
export const CATEGORY_IDS = CATEGORIES.map((c) => c.id);

export const DIFFICULTIES = [
  { id: 'easy', name: 'Easy' },
  { id: 'intermediate', name: 'Intermediate' },
  { id: 'advanced', name: 'Advanced' },
  { id: 'exam', name: 'Examination Level' },
];
export const DIFFICULTY_IDS = DIFFICULTIES.map((d) => d.id);

export const FURPS_CATEGORIES = ['Functionality', 'Usability', 'Reliability', 'Performance', 'Supportability', 'Design constraint', 'Implementation constraint', 'Interface constraint', 'Physical constraint'];

// Constructs outside the examination syllabus. A question whose code or
// required behaviour depends on them is rejected. STL is examinable only in
// Lab 11 and the theory STL unit, so that rule depends on the question's topics.
const STL_TOPICS = ['lab11', 'stl'];
export const allowsStl = (q) => (q.topics || []).some((t) => STL_TOPICS.includes(t));
export const FORBIDDEN_CODE = [
  { re: /#\s*include\s*<\s*(vector|list|map|set|unordered_map|unordered_set|deque|queue|stack|algorithm|iterator|numeric)\s*>/, why: 'STL containers/algorithms are examinable only in Lab 11 / the STL unit', unless: allowsStl },
  { re: /#\s*include\s*<\s*(set|unordered_map|unordered_set|deque|queue|stack|numeric)\s*>/, why: 'Lab 11 covers vector, list and map with <algorithm>; other containers are not taught' },
  { re: /#\s*include\s*<\s*memory\s*>|\b(unique_ptr|shared_ptr|make_unique|make_shared|weak_ptr)\b/, why: 'Smart pointers are not in the examination syllabus' },
  { re: /#\s*include\s*<\s*fstream\s*>|\b[io]?fstream\b/, why: 'File handling has no supplied course material (flagged for teacher confirmation)' },
  { re: /#\s*include\s*<\s*(thread|mutex|future|atomic)\s*>/, why: 'Concurrency is not in the examination syllabus' },
  { re: /\bstd::move\b|\b(\w+)\s*\(\s*\1\s*&&|operator=\s*\(\s*(\w+)\s*&&/, why: 'Move semantics (Rule of Five) are not in the examination syllabus' },
  { re: /\bdynamic_cast\b|\btypeid\b/, why: 'RTTI is not in the examination syllabus' },
];
export const FORBIDDEN_TEXT = [
  { re: /\b(model[- ]view[- ]controller|MVC)\b/i, why: 'MVC (Lab 10) is excluded from the examination' },
  { re: /\b(singleton|factory pattern|observer pattern|design pattern)\b/i, why: 'Design patterns are not in the examination topic list' },
  { re: /\bstd::(vector|map|list)\b|\bSTL\b|\bvector<|\bmap</, why: 'STL is examinable only in Lab 11 / the STL unit', unless: allowsStl },
  { re: /\b(git|github|pull request)\b/i, why: 'Git is not in the examination topic list' },
];
export const forbiddenHits = (rules, q, text) => rules.filter((f) => !(f.unless && f.unless(q)) && f.re.test(text)).map((f) => f.why);
