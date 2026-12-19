# Architecture

## Overview

```
 Browser (React SPA, web/)                 Server (Hono, server/src/)                     External services
 ┌─────────────────────────┐   JSON/HTTPS  ┌───────────────────────────────────────┐
 │ Dashboard  Practice      │ ───────────▶ │ app.js   routes, auth, CSRF, CSP,      │
 │ C++ editor Exams (room)  │   cookie      │          rate limits, body limits      │
 │ Mistakes   History  Bank │ ◀─────────── │ services/ practice · exams · stats ·   │
 └─────────────────────────┘               │           bank                         │
                                           │ eval/     programming · theory graders │
                                           │ bank/     curated questions, validator │
                                           │ ai/       Claude client (optional) ────┼──▶ Claude API
                                           │ runner/   local g++ sandbox  or ───────┼──▶ Judge0 CE
                                           │ db/       node:sqlite  or  D1          │
                                           └───────────────────────────────────────┘
```

The same Hono app (`createApp` in `app.js`) runs in two hosts:

| Host | Entry point | Database | C++ runner | Static files |
|---|---|---|---|---|
| Node 22 / Docker | `server/src/node.js` | `node:sqlite` file (`db/node-sqlite.js`) | local g++ sandbox (`runner/local.js` + `runwrap.c`) or Judge0 | `web/dist` served by the Node process |
| Cloudflare Workers | `server/src/worker.js` | D1 (`db/d1.js`) | Judge0 only (Workers cannot run g++) or none | Workers static assets |

Everything that differs between hosts is passed into `createApp` as an adapter (`db`, `runner`, `ai`, `config`). `settings.js` reads environment variables without importing Node-only modules, so the Worker bundle stays clean.

## Main modules

| Path | Responsibility |
|---|---|
| `syllabus.js` | The 13 examinable topics (9 programming, 4 theory), the 8 categories, 4 difficulties, question kinds, FURPS+ categories, and the out-of-syllabus code patterns (STL containers, smart pointers, move semantics, etc.). |
| `bank/questions/*.js` | 108 curated questions with source references to the course material. |
| `bank/validator.js` | The validation gate every question must pass before use (see below). |
| `bank/index.js`, `services/bank.js` | Seeds the bank into the database, keeps content hashes in `validation-manifest.json`, re-validates changed questions, and stores AI-generated questions with their status. |
| `runner/local.js`, `runner/runwrap.c` | Compiles with `g++ -std=c++17 -Wall -Wextra` and runs inside a small C launcher (details below). |
| `compiler/service.js` | Compiler service layer over one primary provider and an optional verified fallback: error classification, duplicate protection, circuit breaker, health status, metrics. See `compiler-service.md`. |
| `compiler/judge0.js` | Judge0 provider: asynchronous submit and poll, safe-retry rules, status mapping. Same `runMany()` interface as the local runner. |
| `compiler/errors.js` | `InfraError` (infrastructure failures, kept apart from student errors) and the student-facing messages. |
| `generator/templates.js` | Zero-cost question templates; outputs come from real execution, and results pass the validation gate. |
| `syllabus.js` | The two tracks (lab, theory), their topics, categories per track, and the out-of-syllabus rules. |
| `runner/queue.js` | Concurrency limit for compile/run jobs. |
| `eval/programming.js` | Marks programming answers: compilation, sample and hidden tests, rubric checks on the source, memory check. |
| `eval/code.js` | Strips comments and string literals before rubric checks, so a keyword in a comment does not earn marks. |
| `eval/theory.js` | MCQ, output prediction (line-by-line partial credit), written answers (key points, plus an optional AI judge), FURPS+ classification, and UML class / use case diagrams (elements, members, relationship types, direction, multiplicity). |
| `services/practice.js` | Practice question lists, next-question selection, submission, solution reveal, attempt history, mistakes list. |
| `services/exams.js` | Paper assembly, autosave, the server-enforced deadline, atomic submit, grading, results. |
| `services/stats.js` | Dashboard figures, mastery per topic and recommendations, all computed from stored attempts. |
| `ai/claude.js` | Question generation pipeline, feedback on programming answers, and the written-answer judge. |
| `auth.js` | PBKDF2-SHA256 password hashing (100,000 iterations) and session tokens (only a SHA-256 hash is stored). |

## Data model (`db/schema.js`)

`users`, `sessions`, `questions` (JSON content, version, status `validated | pending | rejected | retired`, origin `curated | ai | template`, validation report, source), `attempts` (one row per graded answer, practice or exam, with score, result JSON, time taken, `solution_revealed`), `exams` (config, question list with marks, answers, flags, visited, `ends_at`, status `in_progress | grading | submitted`, result), `code_drafts` (editor autosave slots), `generation_jobs` (AI pipeline and template logs), `infra_events` (every compiler failure, with the exam and question it affected and when it was resolved by re-marking).

## Compiler sandbox (local runner)

Each job gets a fresh directory and one of N job slots, each slot with its own uid (61000 + slot). `runwrap` then:

1. Drops to the slot uid/gid when the server runs as root.
2. Optionally calls `unshare(CLONE_NEWNET)` so the program has no network interfaces.
3. Sets rlimits: CPU time, address space (memory), file size (output), number of processes, open files, no core dumps.
4. Enforces a wall-clock timeout and kills the whole process group.
5. Forks a reaper running as the slot uid that kills any leftover process (`kill(-1, SIGKILL)`), so fork bombs and background processes cannot outlive the job.

It reports one of: `ok`, `nonzero_exit`, `timeout`, `runtime_error` (with the signal name), `memory_error` (AddressSanitizer / LeakSanitizer report), or `output_limit`. Memory checks recompile with `-fsanitize=address,undefined`.

At start-up the runner probes which isolation steps are permitted and logs a warning if the uid switch or the network namespace is unavailable.

## Question validation gate (`bank/validator.js`)

A question reaches practice or exams only when every check passes:

- **Schema:** required fields for its kind, and allowed topics, categories and difficulties.
- **Syllabus:** no forbidden constructs in the reference or starter code; topics within the 13 examinable topics.
- **Marks:** rubric and test marks add up to the question's marks.
- **Reference solution:** really compiled and run; it must score full marks.
- **Starter code:** must score 50% or less, so the task is not already solved.
- **Discrimination:** blank or "I do not know" answers score 0; MCQ keys are valid; the model diagram self-checks to full marks.
- **Output questions:** the expected output is verified by running the program.
- **Duplicates:** near-duplicate statements are rejected.

The curated bank is validated at build time (`npm run validate-bank`), and the result is pinned in `validation-manifest.json` by content hash. Questions whose hash changed are re-validated in the background at start-up. AI-generated questions go through the same gate. A failing question is stored as `rejected` with its report and is never served.

## AI pipeline (`ai/claude.js`, optional, paid)

Paid, so off by default: enabled only when `AI_PAID_API_APPROVED=true` **and** `ANTHROPIC_API_KEY` are set on the server (see `cost-audit.md`). It uses structured JSON output with adaptive thinking. Without it, the template generator (`generator/templates.js`) provides new validated questions at no cost.

Generation runs the 12 logged steps:

1. Identify the topic.
2. Retrieve the course sources for it.
3. Analyse the curated question patterns.
4. Determine the difficulty.
5. Generate the scenario.
6. Define the requirements.
7. Define the constraints.
8. Define the expected behaviour (tests).
9. Create the rubric.
10. Write the reference solution and tests.
11. Validate with the gate above (one repair round on failure).
12. Add to the bank, or reject.

Topics outside the syllabus are refused before any model call.

Feedback on programming answers explains the marker's findings. It never receives the reference solution, and marks always come from tests and rubric, never from the model.

The written-answer judge returns one decision per key point. If the AI is unavailable, written answers fall back to key-point matching.

Requests send `betas: ['server-side-fallback-2026-07-01']` with `fallbacks: 'default'`, so a refused request is retried server-side on a fallback model. Set `AI_DISABLE_FALLBACK=true` to turn this off.

## Security

- **Secrets:** API keys live only in server environment variables or Wrangler secrets. The browser never talks to the Claude API or Judge0 directly.
- **Sessions:** HttpOnly, SameSite=Lax cookie (`Secure` in production). The session token is stored hashed.
- **CSRF:** state-changing requests must carry a JSON content type and a same-origin `Origin` header.
- **Headers:** CSP, `X-Content-Type-Options`, `Referrer-Policy` and `X-Frame-Options` on every response.
- **Rate limits:** registration, login, code runs, submissions, exam creation, autosave, AI feedback and generation. `X-Forwarded-For` is trusted only with `TRUST_PROXY=true`.
- **No answer leaks:**
  - Public question views strip reference solutions, hidden tests, rubrics, answer keys and model answers.
  - During an exam nothing beyond the statement is sent, and the question is locked in practice.
  - Hidden-test feedback never quotes the expected output.
- **Exam integrity:** the deadline is enforced on the server (5 s grace period). Submission is an atomic `in_progress → grading` transition, so double submits are harmless. Expired exams are finalised lazily on the next request.
