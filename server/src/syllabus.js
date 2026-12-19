// Examination syllabus, derived from docs/source-analysis.md.
// Changing this file changes what the validator accepts.

export const TOPICS = [
  { id: 'abstract-classes', name: 'Abstract Classes', area: 'programming', summary: 'Pure virtual functions, non-instantiable bases, concrete derived classes, virtual destructors.', sources: ['Lab 08 (Sajida) Ex.2–5, Tasks 1 & 3', 'Lab 08 (Khalid) Abstract Classes, Tasks 1 & 3', 'Week 9 lecture'] },
  { id: 'templates', name: 'Templates', area: 'programming', summary: 'Function templates, class templates, member definitions outside the class, templates with user types.', sources: ['Lab 09 Ex.6–10, Tasks 3–5', 'Week 10 part 2 lecture', 'Lab 12 Task 6'] },
  { id: 'operator-overloading', name: 'Operator Overloading', area: 'programming', summary: 'Binary/comparison operators, prefix/postfix ++, friend << and >>, [] returning a reference, +=.', sources: ['Lab 08 (Sajida) Ex.6–10, Tasks 2–3', 'Lab 08 (Khalid) Operator Overloading, Tasks 2–3'] },
  { id: 'dynamic-memory', name: 'Dynamic Memory Allocation', area: 'programming', summary: 'new/delete, new[]/delete[], growing arrays, classes owning memory, leaks, shallow vs deep copy, Rule of Three.', sources: ['Lab 09 Ex.1–5, Tasks 1–2', 'Lab 12 Part 1, Tasks 1–2', 'Copy_Shallow_Deep lecture'] },
  { id: 'exception-handling', name: 'Exception Handling', area: 'programming', summary: 'try/throw/catch, multiple handlers, catch(...), <stdexcept>, stack unwinding, custom exception classes.', sources: ['Lab 12 Part 2, Tasks 3–6', 'Exception_Handling lecture'] },
  { id: 'encapsulation', name: 'Encapsulation', area: 'programming', summary: 'Private data, validating operations, read-only state, const getters, access specifiers.', sources: ['Encapsulation_in_CPP lecture', 'Lab 02'] },
  { id: 'function-overloading', name: 'Function Overloading', area: 'programming', summary: 'Same name, different parameter lists; compile-time resolution; return type alone is not enough.', sources: ['Lab 06 Part A, Tasks 1–2', 'Polymorphism Week 6 lecture'] },
  { id: 'overriding', name: 'Overriding', area: 'programming', summary: 'Redefining base functions with the same signature, virtual/override, early vs late binding, v-tables.', sources: ['Lab 06 Parts B, D–G, Tasks 3, 6, 7, 9–12', 'Polymorphism Week 6 lecture'] },
  { id: 'method-hiding', name: 'Method Hiding', area: 'programming', summary: 'Derived declarations hide all base overloads with the same name; fixes with using-declarations or qualification.', sources: ['Lab 06 Part C, Tasks 4, 9, 11', 'Polymorphism Week 6 lecture', 'Week 4 lecture'] },
  { id: 'uml-class', name: 'UML Class Diagrams', area: 'theory', summary: 'Compartments, visibility, types, abstract notation, generalisation, association, aggregation, composition, multiplicity.', sources: ['UML_Class_Diagrams handout', 'Assignment 2', 'Week 9 lecture', 'Lab 02', 'Lab 05', 'Lab 07 Part A'] },
  { id: 'use-case', name: 'Use Case Diagrams', area: 'theory', summary: 'Actors, use cases, system boundary, associations, include, extend, generalisation.', sources: ['Course outline week 12', 'UML 2 standard notation (supplementary — see source analysis C3)'] },
  { id: 'furps', name: 'FURPS', area: 'theory', summary: 'Functionality, Usability, Reliability, Performance, Supportability; functional vs non-functional; testable requirements.', sources: ['Lab 08 (Khalid) FURPS+ section', 'Course outline week 8'] },
  { id: 'furps-plus', name: 'FURPS+', area: 'theory', summary: 'The "+" constraints: Design, Implementation, Interface, Physical.', sources: ['Lab 08 (Khalid) FURPS+ section, Task 4'] },
];

export const TOPIC_IDS = TOPICS.map((t) => t.id);
export const topicById = Object.fromEntries(TOPICS.map((t) => [t.id, t]));

export const CATEGORIES = [
  { id: 'conceptual', name: 'Conceptual understanding' },
  { id: 'code-writing', name: 'Code writing' },
  { id: 'scenario', name: 'Scenario-based programming' },
  { id: 'output', name: 'Output prediction' },
  { id: 'debugging', name: 'Debugging & error identification' },
  { id: 'completion', name: 'Code completion' },
  { id: 'application', name: 'Concept application' },
  { id: 'mixed', name: 'Mixed-topic challenge' },
];
export const CATEGORY_IDS = CATEGORIES.map((c) => c.id);

export const DIFFICULTIES = [
  { id: 'easy', name: 'Easy' },
  { id: 'intermediate', name: 'Intermediate' },
  { id: 'advanced', name: 'Advanced' },
  { id: 'exam', name: 'Examination Level' },
];
export const DIFFICULTY_IDS = DIFFICULTIES.map((d) => d.id);

export const KINDS = ['programming', 'mcq', 'short', 'output', 'furps', 'diagram'];

export const FURPS_CATEGORIES = ['Functionality', 'Usability', 'Reliability', 'Performance', 'Supportability', 'Design constraint', 'Implementation constraint', 'Interface constraint', 'Physical constraint'];

// Constructs outside the examination syllabus (source analysis §8). A question
// whose reference code or required behaviour depends on them is rejected.
export const FORBIDDEN_CODE = [
  { re: /#\s*include\s*<\s*(vector|list|map|set|unordered_map|unordered_set|deque|queue|stack|algorithm|iterator)\s*>/, why: 'STL containers/algorithms are not in the examination syllabus' },
  { re: /#\s*include\s*<\s*memory\s*>|\b(unique_ptr|shared_ptr|make_unique|make_shared|weak_ptr)\b/, why: 'Smart pointers are not in the examination syllabus' },
  { re: /#\s*include\s*<\s*fstream\s*>|\b[io]?fstream\b/, why: 'File handling is not in the examination syllabus' },
  { re: /#\s*include\s*<\s*(thread|mutex|future|atomic)\s*>/, why: 'Concurrency is not in the examination syllabus' },
  { re: /\bstd::move\b|\b(\w+)\s*\(\s*\1\s*&&|operator=\s*\(\s*(\w+)\s*&&/, why: 'Move semantics (Rule of Five) are not in the examination syllabus' },
  { re: /\bdynamic_cast\b|\btypeid\b/, why: 'RTTI is not in the examination syllabus' },
];
export const FORBIDDEN_TEXT = [
  { re: /\b(singleton|factory pattern|observer pattern|model[- ]view[- ]controller|MVC)\b/i, why: 'Design patterns / MVC are not in the examination topic list' },
  { re: /\bstd::(vector|map|list|set)\b|\bSTL\b/, why: 'STL is not in the examination topic list' },
  { re: /\b(git|github|pull request)\b/i, why: 'Git is not in the examination topic list' },
];
