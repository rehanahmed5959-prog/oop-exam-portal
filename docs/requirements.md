# Requirements Specification

Scope derived from the project brief and `source-analysis.md`. IDs are referenced by tests (`docs/test-report.md`).

## Actors
* **Student** – practises, takes simulated exams, reviews mistakes.
* **Instructor** (role `instructor`) – everything a student can do, plus: generate questions with AI, retire questions, view the full bank including reference solutions.
* **System services** – C++ execution service, Claude API (optional).

## Functional requirements

| ID | Requirement |
|---|---|
| F-AUTH-1 | Users register with username + password (≥8 chars) and log in; sessions are HttpOnly cookies. |
| F-DASH-1 | Dashboard shows overall readiness, per-topic mastery, weak/strong topics, exam history, average marks, recent activity, recommended next practice — all computed from stored attempts. |
| F-IDE-1 | Editor with C++ syntax highlighting, stdin, run, multiple custom test cases, compiler diagnostics, stdout/stderr, exit status, time and memory, clear/reset/save/copy. |
| F-IDE-2 | Code is really compiled (g++ C++17) and executed with time, memory, output and process limits; infinite loops are killed. |
| F-PRAC-1 | Practice by topic, category (8) and difficulty (4); questions are original variations of lab patterns with source references. |
| F-PRAC-2 | Submission is evaluated: compilation, hidden + sample tests, rubric checks for required OOP constructs, memory check (ASan/LSan); feedback lists correct/incorrect items, reason, concept, and retry advice. |
| F-PRAC-3 | Reference solution is hidden unless the student explicitly requests it (recorded on the attempt). |
| F-EXAM-1 | Generate a paper from validated questions only, configurable duration and composition; total and per-question marks; instructions page. |
| F-EXAM-2 | Exam interface: navigation, status indicators (not visited / visited / answered / flagged), countdown, autosave, refresh recovery, submit confirmation, server-enforced auto-submit at expiry. |
| F-EXAM-3 | No hints, tests, rubrics or solutions are sent to the client during an exam. |
| F-EXAM-4 | Result report: total, per-question marks, per-topic breakdown, feedback (after submission only). |
| F-THEORY-1 | MCQ, written answers, output prediction, FURPS/FURPS+ classification, UML class and use case diagram drawing with criteria-based assessment. Model answers hidden until submission. |
| F-AI-1 | AI pipeline: topic → source retrieval → pattern-guided generation → requirements, constraints, rubric, reference solution, tests → automatic validation (schema, syllabus, marks, compile + tests, discrimination, duplicates) → bank with status. |
| F-AI-2 | Unvalidated/rejected questions are never used in exams or practice. |
| F-AI-3 | Optional AI feedback on programming submissions (explanation only; marks come from tests + rubric). |
| F-BANK-1 | Bank stores id, topics, difficulty, type, category, sources, created date, validation status, version, attempt history; repetition avoided in exam assembly. |
| F-ADAPT-1 | Mastery per topic, repeated mistakes, time taken, programming vs theory accuracy; recommendations; mistakes list with retry. |

## Non-functional requirements (FURPS+)
| ID | Category | Requirement |
|---|---|---|
| U-1 | Usability | Desktop-first responsive layout; usable down to 375 px width; keyboard shortcut Ctrl+Enter runs code. |
| R-1 | Reliability | Exam answers autosaved at most 5 s after a change and on navigation; an exam survives a browser refresh. |
| R-2 | Reliability | Expired exams are finalised by the server even if the client disappears. |
| P-1 | Performance | Hello World compile+run < 3 s on the reference server; programming submission with 5 tests < 15 s. |
| S-1 | Supportability | Question bank is plain JS data validated by `npm run validate-bank`; compiler and DB are swappable adapters. |
| SEC-1 | Security | Submitted code runs as an unprivileged user, in a separate network namespace, with CPU/memory/file/process limits and wall-clock timeout; secrets only on the server. |
| SEC-2 | Security | Passwords hashed with PBKDF2-SHA256 (100k iterations); rate limits on login and code execution. |
| +D | Design | Hono backend runs on Node and Cloudflare Workers; React SPA. |
| +I | Implementation | JavaScript (ES modules), Node 22, no native modules. |
| +Interface | Interface | JSON REST API; Claude Messages API via official SDK; Judge0-compatible API for remote compilation. |
| +P | Physical | Runs on free tiers (Cloudflare Pages/Workers/D1 + Judge0) or a single small container. |
