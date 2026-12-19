# Source Analysis Report

Phase 2 deliverable. This report was written **before** any examination question was generated. Every question in the bank cites the source sections listed here (`sources` field).

## 0. Authoritative syllabus (December 2026; supersedes §3, §4 and §8 below)

The teacher's authoritative syllabus replaces the earlier topic list. Where the sections below disagree, this section wins. In particular, STL is now examinable (Lab 11), and the old nine "programming topics" were remapped onto the labs.

**Labs, in sequence:** 01 Classes and Objects · 02 Access Specifiers and Static Data Members · 03 Constructors and Destructors · 04 Inheritance · 05 Inheritance Modes and Object Relationships · 06 Polymorphism · 07 Object Relationships and Virtual Functions · 08 Operator Overloading · 09 Dynamic Memory and Templates · 10 MVC (**excluded entirely**) · 11 STL (Containers, Iterators and Algorithms) · 12 Copying Objects and Exception Handling.

**Two separate exams**, with separate question banks, blueprints, marking and progress tracking:

| | Lab exam | Theory exam |
|---|---|---|
| Scope | Labs 01–09, 11, 12, using lab-manual task patterns | Lecture slides, course outline and teacher instructions, covering concepts through exception handling |
| Question kinds | Programming tasks only | MCQ, output prediction, written answers, FURPS/FURPS+, UML class and use case diagrams |
| Topic ids | `lab01`…`lab09`, `lab11`, `lab12` | 15 units: `oop-basics`, `uml-class`, `access-static`, `ctor-dtor`, `relationships`, `polymorphism`, `abstract-classes`, `inheritance`, `furps`, `operator-overloading`, `copying`, `exceptions`, `memory-templates`, `use-case`, `stl` |
| Default paper (assumption, configurable) | 150 min, 50 marks: A = 2 tasks (easy/intermediate, 20 marks), B = 1 examination-level task (30 marks) | 90 min, 43 marks: A = 10 MCQ, B = 2 output, C = 3 written/FURPS, D = 1 diagram |

A question may carry several topics of its own track (multi-topic questions are filed under the "mixed" category). A lab topic never appears in a theory paper, and the reverse. The mixed lab+theory paper was removed.

**Remapping of the old topics to labs:** encapsulation → Lab 02; function overloading, overriding and method hiding → Lab 06; abstract classes → Lab 07; operator overloading → Lab 08; dynamic memory and templates → Lab 09; copy constructor, assignment and Rule of Three → Lab 12; exceptions → Lab 12.

**Still excluded everywhere** (the validator rejects them): MVC, design patterns, Git, smart pointers, file handling (`fstream`), threads, move semantics / Rule of Five, RTTI / `dynamic_cast`, and STL headers not taught in Lab 11. STL itself is allowed only in Lab 11 questions and in the theory `stl` unit.

### Items flagged for the teacher

| # | Item | What the portal does |
|---|---|---|
| F1 | **Abstract classes**: Lab 07 ("Object Relationships and Virtual Functions") is where pure virtual functions belong in the syllabus, but the most detailed abstract-class material is in a Lab 08 manual version | Mapped to Lab 07; the Lab 08 manual is kept as a cited source |
| F2 | **Use case diagrams**: the outline has one line (week 12) and no slides or lab | Theory unit `use-case` at introductory, standard UML level; confirm it is examined |
| F3 | **Design patterns** appear in the course outline (CLO-4) | Excluded from both exams, following the teacher's list |
| F4 | **File handling** appears in some manual examples | Excluded; no question uses `fstream` |
| F5 | **STL placement**: the theory scope is "through exception handling", which comes after STL in lab order | `stl` is included as a theory unit (4 questions); confirm it is examinable in theory |
| F6 | **Exam formats** (duration, marks, structure) were not supplied | Both presets are assumptions and fully configurable |

### Coverage of the bank (132 validated questions)

| Lab | Questions | | Theory unit | Questions |
|---|---|---|---|---|
| Lab 01 | 2 | | OOP fundamentals | 2 |
| Lab 02 | 6 | | UML class diagrams | 11 |
| Lab 03 | 2 | | Access and static members | 6 |
| Lab 04 | 1 | | Constructors and destructors | 4 |
| Lab 05 | 1 | | Relationships | 6 |
| Lab 06 | 8 | | Polymorphism | 16 |
| Lab 07 | 8 | | Abstract classes | 8 |
| Lab 08 | 7 | | Inheritance | 11 |
| Lab 09 | 13 | | FURPS/FURPS+ | 10 |
| Lab 11 | 4 | | Operator overloading | 7 |
| Lab 12 | 10 | | Copying | 5 |
| | | | Exceptions | 6 |
| | | | Memory and templates | 14 |
| | | | Use case diagrams | 6 |
| | | | STL | 4 |

A question with two topics counts once under each topic. Lab: 39 programming tasks. Theory: 47 MCQ, 20 output, 16 written, 4 FURPS, 6 diagrams.

Thin spots: Labs 01, 03, 04 and 05 have only 1–2 tasks each. These category × difficulty cells are empty: lab application/exam and mixed/easy; theory scenario/advanced, debugging/advanced and debugging/exam. The template generator (Bank page) can add verified output questions for 8 theory units and programming tasks for Lab 02 at no cost.

## 1. Document inventory

51 files in `OOP_complete.zip` + 1 separately uploaded PDF (`OOP Lab 12 - Fall 2026.pdf`, byte-identical to the copy inside the zip, MD5 `b4be942b…`).

| # | Document | Type | Author / instructor | Syllabus relevance |
|---|----------|------|---------------------|--------------------|
| D1 | `OOP_Outline.docx` | Course description form (CS-104) | Ms. Sumra Khan / Khalid | Official course outline, 16-week plan, CLOs |
| D2 | `Lab01.pdf` | Lab manual 01 – Classes and objects | GU TECH | Background (encapsulation basics) |
| D3 | `OOP Lab 02.pdf` | Lab 02 – Access specifiers, scope resolution, static, simple UML | Sajida Tabassum | **Encapsulation, UML class notation (+/−)** |
| D4 | `OOPLab03.pdf`, `Practice Problem OOP Lab 03.pdf` | Lab 03 – Constructors, static members, destructors | GU TECH | Background for DMA (destructors) |
| D5 | `OOP_Lab.pdf` (Lab 04) | Inheritance types | Sajida Tabassum | Background for overriding/hiding |
| D6 | `OOP Lab 05 - Fall 2026.pdf` | Inheritance access control, ctor/dtor order, relationships, UML cues | Khalid K. Siddiqui | **UML (generalisation, relationships)**, encapsulation (protected) |
| D7 | `OOP_Lab 06 - Fall 2026.pdf` | **Polymorphism: overloading, overriding, method hiding, upcasting, virtual, v-tables** | Sajida Tabassum | **Function overloading, overriding, method hiding** (primary) |
| D8 | `OOP Lab 07 - Part A` | Association / aggregation / composition | Khalid K. Siddiqui | **UML relationships** |
| D9 | `OOP Lab 07 - Part B` | Virtual functions, v-tables, diamond problem | Khalid K. Siddiqui | Overriding (supporting) |
| D10 | `OOP Lab 08 - Fall 2026 (2).pdf` | **Abstract classes and operator overloading** (5 examples + 3 tasks) | Sajida Tabassum | **Abstract classes, operator overloading** |
| D11 | `OOP Lab 08 - Fall 2026 (3).pdf` | **Abstract classes, operator overloading, FURPS+**, Git | Khalid K. Siddiqui | **Abstract classes, operator overloading, FURPS/FURPS+** |
| D12 | `OOP Lab 09 - Fall 2026.pdf` | **Dynamic memory and templates**, Git teamwork | Khalid K. Siddiqui | **Dynamic memory allocation, templates** |
| D13 | `OOP Lab 10 - Fall 2026.pdf` | MVC – combining all concepts | Khalid K. Siddiqui | Integration patterns (encapsulation, operators, templates) – MVC itself excluded |
| D14 | `OOP Lab 11.pdf` | STL containers, iterators, algorithms | Sajida Tabassum | **Excluded** (STL not in exam list) |
| D15 | `OOP Lab 12 - Fall 2026.pdf` | **Shallow/deep copy, Rule of Three, exception handling** | Khalid K. Siddiqui | **Dynamic memory (copy semantics), exception handling** |
| D16 | `Encapsulation_in_CPP.pptx` | Lecture – encapsulation | Al Ghazali Univ. | **Encapsulation** (primary) |
| D17 | `Exception_Handling_CPP_Updated.pptx` | Lecture – try/throw/catch | Al Ghazali Univ. | **Exception handling** (primary) |
| D18 | `Polymorphism-Week 6.pptx` (+ duplicate `(1)`) | Lecture – overloading, overriding, hiding | | **Overloading, overriding, hiding** |
| D19 | `Week 9 (after mid).pptx` | Lecture – pure virtual, abstract class, UML abstract notation | | **Abstract classes, UML** |
| D20 | `week 10 part 2.pptx` | Lecture – class templates + 5 practice problems | | **Templates** |
| D21 | `Copy_Shallow_Deep_CPP.pptx`, `shallow copy.docx`, `deep copy.docx` | Lecture/handouts – copy semantics | | **DMA (copy)** |
| D22 | `UML_Class_Diagrams.docx` | Handout – UML class diagram notation | | **UML class diagrams** (primary) |
| D23 | `Assignment_2.docx.pdf` | Association/aggregation/composition with UML, multiplicity | | **UML relationships** (primary) |
| D24 | `Inheritance_UML_Assignment.docx` | is-a decisions + UML | | **UML generalisation** |
| D25 | `Assignment 1.docx` | Diamond problem / virtual inheritance | | Supporting only |
| D26 | `OOP classwork.docx`, `pr.png` | Class basics exercises | | Encapsulation (background) |
| D27 | `Introduction.pptx`, `OOP_lecture01.pptx`, `Week 2.pptx`, `Week 3*.pptx`, `week 4.pptx`, `Week 5.pptx`, `week 5_lecturer 2 inheritence.pptx`, `week 7_1.pptx` | Lectures weeks 1–7 | | Background (classes, inheritance, `<<`/`>>`, method hiding examples in week 4) |
| D28 | `STL_*.pptx` (4 decks) | STL lectures | | **Excluded** |
| D29 | `board1.png`, `board 3.png`, `1.png`, `3.png`, `4.png`, `Untitled.png` | Whiteboard captures | | board 3 = `Complex::add` (precursor to `operator+`); 3.png = vptr/vtable; 4.png = diamond |
| D30 | `dont wait for oppurtunity build it.jpg` | Motivational image | | None |

## 2. Extracted topics (all documents)

Classes/objects, access specifiers, scope resolution, static members, constructors/destructors, inheritance (single/multilevel/hierarchical/multiple/hybrid), access control in inheritance, association/aggregation/composition, function overloading, overriding, method hiding, upcasting, virtual functions, v-tables, diamond problem / virtual inheritance, abstract classes / pure virtual functions, operator overloading (`+ - * == < > ++ << >> [] +=`), Git/GitHub, FURPS+, dynamic memory (`new/delete/new[]/delete[]`), growing arrays, function templates, class templates, MVC, STL containers/iterators/algorithms, shallow vs deep copy, copy constructor, copy assignment, Rule of Three, exceptions (try/throw/catch, standard exceptions, stack unwinding, custom exception classes), UML class diagrams, use cases (outline only).

## 3. Teacher-specified examination topics (original brief; superseded by §0)

From the project brief (teacher instructions):

* **Programming:** Abstract Classes, Templates, Operator Overloading, Dynamic Memory Allocation, Exception Handling, Encapsulation, Function Overloading, Overriding, Method Hiding.
* **Theory:** UML Diagrams, Use Case Diagrams, FURPS, FURPS+.

## 4. Programming-oriented topics → source mapping (original; the topic ids were remapped to labs, see §0)

| Topic id | Topic | Primary sources | Depth expected (from sources) |
|---|---|---|---|
| `abstract-classes` | Abstract classes | D10 Ex.2–5, Tasks 1,3; D11 Ex.1–2, Tasks 1,3; D19 | pure virtual `= 0`; cannot instantiate; derived must override all pure virtuals or stays abstract; data members + constructors + normal functions in abstract base; virtual destructor; base-pointer arrays with `new`/`delete` |
| `templates` | Templates | D12 Ex.6–10, Tasks 3–5; D20 practice 1–5; D15 Task 6 | function templates (deduction, explicit `<double>`), multiple type params, class templates, member definitions outside class (`template<typename T> void Box<T>::f`), templates + dynamic arrays, templates requiring operators on user types |
| `operator-overloading` | Operator overloading | D10 Ex.7–10, Tasks 2–3; D11 Ex.3–6, Tasks 2–3; D29 board 3 | member binary `+ - * == < >`, prefix/postfix `++` (dummy int), friend `<<`/`>>` returning stream, `[]` returning reference, `+=`, non-overloadable operators, rules |
| `dynamic-memory` | Dynamic memory allocation | D12 Ex.1–5, Tasks 1–2; D15 Part 1, Tasks 1–2; D21 | `new/delete`, `new[]/delete[]`, nullptr after delete, run-time sized arrays, growing arrays (allocate-copy-delete), class owning memory (ctor allocates, dtor frees), leaks, dangling pointers, double delete, shallow vs deep copy, copy constructor, copy assignment with self-check, Rule of Three |
| `exception-handling` | Exception handling | D15 Part 2, Tasks 3–6; D17 | try/throw/catch, multiple catch, `catch(...)` last, uncaught → terminate, `<stdexcept>` (`invalid_argument`, `out_of_range`, `length_error`, `runtime_error`), `what()`, catch by const reference, stack unwinding, custom exception classes deriving from `runtime_error`, catch order (derived first), constructor that throws, rethrow / bare throw |
| `encapsulation` | Encapsulation | D16; D3; D6 (protected) | private data + public operations, validating setters, read-only via constructor + getters, meaningful operations instead of setters (deposit/withdraw), `const` getters, access specifiers |
| `function-overloading` | Function overloading | D7 Part A, Tasks 1–2; D18 | same name, different number/type/order of params; return type alone invalid; compile-time polymorphism; ambiguity |
| `overriding` | Function overriding | D7 Parts B, D–G, Tasks 3,6,7,9–12; D18; D9 | redefinition with same signature in derived class; non-virtual vs `virtual` + `override`; base pointer/reference calls; early vs late binding; v-table conceptual; `const` signature mismatch bug |
| `method-hiding` | Method hiding | D7 Part C, Tasks 4, 9, 11; D18; D27 (week 4) | derived declaration hides all base overloads of same name; compile error; fixes `using Base::f;` and `obj.Base::f()` |

## 5. Theory-oriented topics → source mapping

| Topic id | Topic | Sources | Depth |
|---|---|---|---|
| `uml-class` | UML class diagrams | D22, D3, D19, D23, D24, D6, D8 | 3 compartments; `+ − #`; `name : Type`; `op(p : T) : R`; abstract = italics / `{abstract}`; generalisation (hollow triangle to base); association (solid line), aggregation (hollow diamond at whole), composition (filled diamond at whole), navigability, dependency (dashed), multiplicities `1, 0..1, *, 0..*, 1..*`; code ↔ diagram translation |
| `use-case` | Use case diagrams | D1 (week 12: "Formulation and documentation of Use Cases") | **No detailed teaching material supplied** – see §10. Standard UML notation used: actors, use cases, system boundary, association, `<<include>>`, `<<extend>>`, actor generalisation, use-case descriptions |
| `furps` | FURPS / FURPS+ | D11 FURPS+ section + Task 4; D1 week 8 | Functional vs non-functional; Functionality, Usability, Reliability, Performance, Supportability; "+" = Design, Implementation, Interface, Physical constraints; testable vs vague requirements; nouns→classes, verbs→methods |

## 6. Laboratory question patterns

1. **Named-scenario implementation with exact sample output** (dominant pattern; e.g. D11 Task 1 "Motorway Toll Plaza": class names, member names, formulas, exact output lines given). → our `scenario` programming questions specify class/function names and exact output format so they are automatically testable.
2. **Step-wise build-up**: base version, then a fix (D15 Task 1 shallow → deep copy; D7 Task 4 hiding → `using`).
3. **"Record the compiler error and explain"** (D10 Ex.3, D11 Task 1 last bullet, D7 Tasks 4–5). → `debugging` + `conceptual` questions.
4. **Predict the output / code tracing** (D7 Tasks 7, 9, 12; D17 examples). → `output` questions (auto-verified by real compilation).
5. **Find the bug** (D7 Task 11 `const` mismatch; D15 common mistakes). → `debugging` questions.
6. **Combined-concept challenge** (D15 Task 6 SafeArray<T> = template + Rule of Three + `[]` + exceptions; D10 Task 3; D11 Task 3). → `mixed` / Examination Level.
7. **Check-your-understanding written answers** (D15 every task). → `short` written questions.
8. **Design/diagram** (D19 assignment: draw UML + implement; D23: classify relationship, draw UML, predict output; D11 Task 4: write FURPS+ requirements, derive classes). → `diagram`, `furps`, `short`.

## 7. Difficulty characteristics

* Labs label tasks **Easy / Medium / Challenge**. Easy = one concept, ≤3 classes, given formulas (Toll Plaza, Marks Analyzer). Medium = one concept in depth or two concepts (Fraction with 8 operators, IntList that grows, Rule-of-Three Playlist). Challenge = 3–4 concepts combined (SafeArray<T>).
* Programs are console programs, hard-coded data or simple `cin` input, ≤ ~150 lines, no files, no STL required (vector appears once incidentally in D15 Ex.9 for `at()`).
* Our mapping: Easy ≈ lab Easy; Intermediate ≈ lab Medium; Advanced ≈ upper Medium with an extra requirement; Examination Level ≈ lab Challenge-style scenario combining 2–3 syllabus topics, sized for ~30–40 minutes.

## 8. Programming restrictions and exclusions (original; STL is now allowed for Lab 11, see §0)

* Language level: C++11–C++17 features seen in labs (`override`, `nullptr`, default member initialisers). Compiler: g++ (D11 FURPS+ example "C++17, g++"). Platform compiles with `g++ -std=c++17 -Wall`.
* **Excluded from questions** (not in teacher list): STL containers/iterators/algorithms (`vector`, `list`, `map`, `<algorithm>`), smart pointers (`unique_ptr`, `shared_ptr`), design patterns (Singleton/Factory/Observer), MVC, file handling (`fstream`), Git, threads, move semantics / Rule of Five, `dynamic_cast`/RTTI. The validator rejects any question whose reference solution includes `<vector>`, `<list>`, `<map>`, `<set>`, `<algorithm>`, `<memory>`, `<fstream>`, `<thread>` or uses `std::move`, `unique_ptr`, `shared_ptr`.
* `std::string` and `<stdexcept>` are allowed (used throughout the labs).
* Students write complete programs including `main()` unless the question supplies a fixed `main()` (code completion).

## 9. Relevant examples and implementation requirements (conventions adopted)

* Output-format discipline: lab tasks state exact output text → every programming question states exact output and sample I/O.
* Abstract base gets a virtual destructor (D11 rule list) → rubric item where relevant.
* Every `new` has a matching `delete`/`delete[]` (D12 instruction) → verified by AddressSanitizer/LeakSanitizer run (rubric type `memory`).
* Catch by const reference, most specific first (D15) → rubric items.
* `operator<<` as friend returning `ostream&` (D10, D11) → rubric items.
* Copy constructor parameter `const T&`; assignment returns `*this`, checks self-assignment (D15).

## 10. Contradictions and missing information

| # | Issue | Resolution |
|---|---|---|
| C1 | Outline says *Spring 2026*; all labs say *Fall 2026*. | Cosmetic; ignored. |
| C2 | Outline's final exam covers CLO-4 (design patterns, MVC) and week 13 STL; the teacher's exam topic list excludes them. | Teacher instruction ranks highest → excluded. |
| C3 | **Use cases**: only one line in the outline (week 12); no slides, lab or handout supplied. | Use standard UML 2 use case notation (approved supplementary reference: course textbooks / UML standard) at an introductory depth: actors, use cases, system boundary, association, include, extend, generalisation, brief use-case description. Questions tagged `sources: outline week 12 + UML standard`. **Flagged for teacher confirmation.** |
| C4 | "UML Diagrams" in the exam list is not further specified; supplied material covers class diagrams only. | Theory practice covers class diagrams (fully sourced) + use case diagrams (C3). No sequence/activity diagrams. |
| C5 | FURPS vs FURPS+: only D11 teaches it (Library Management System example). Two Lab 08 versions exist (Sajida's has no FURPS). | Use D11 definitions verbatim for category names (Design, Implementation, Interface, Physical constraints). |
| C6 | Lecture sample code contains bugs: `week 10 part 2` template uses `a[index]` while the member is `arr`; `deep copy.docx` declares only a copy constructor yet does `Dummy d1;` and dereferences uninitialised `p`; `shallow copy.docx` constructor ignores its pointer argument; `Week 9` declares `void fun() = 0;` without `virtual` (ill-formed, later corrected on a following slide). | Not used as reference code. Some are good **debugging** question material (used as inspiration, rewritten). |
| C7 | Lab 06 teaches "overriding" for non-virtual redefinition (Part B) while Lab 07B/lecture tie overriding to `virtual`. | Questions follow Lab 06 terminology: redefinition with same signature = overriding; runtime polymorphism additionally requires `virtual`. Answers accept both phrasings. |
| C8 | Exam format (duration, marks, number of questions, open/closed book, whether a compiler is available) not supplied. | Configurable simulator; default 120 min / 50 marks (two theory sections, 20 marks, and one programming section, 30 marks). **Flagged for teacher confirmation.** |
| C9 | Labs require `catch` order warnings via `g++ -Wall` – compile flags in exam unknown. | Compiler uses `-std=c++17 -Wall -Wextra`; warnings shown but never fail compilation. |
