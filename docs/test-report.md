# Test report

Test environment: Linux container, Node 22.23, g++ 13.3, Chromium through Playwright. Date: 2026-12-19.

**Result: all automated checks pass.** That does not mean the software is error-free. What was *not* tested is listed at the end and in `limitations.md`. Every defect found along the way is recorded in `defect-log.md` (DEF-001 to DEF-032, all fixed and re-tested).

**Wandbox** (the free compiler used on Cloudflare) was checked against the real wandbox.org on 2026-12-19: 16 of the 17 compile-and-run acceptance cases pass; the 17th (a 1.3 MB input) is over Wandbox's size limit and is correctly reported as an infrastructure error. See `compiler-service.md`.

**Not verified, and so not claimed:** a real Judge0 server, and any production deployment (Cloudflare or a public host). The Judge0 client passes every test against an API-faithful test double, but the Judge0 path must not be called fully operational until it is checked against a real server (see `compiler-service.md`).

## How to run

```bash
npm test
```

Runs the server suite: 156 tests, about 4 minutes, needs g++ (and root for the sandbox file-access test).

```bash
npm run validate-bank
```

Runs every curated question through the validation gate with the real compiler.

```bash
npm run build && npm start
```

```bash
BASE_URL=http://localhost:8787 node e2e/walkthrough.cjs
```

The last command is the browser walkthrough. Run it on a fresh database, with `INSTRUCTOR_USERNAMES=teacher` set on the server.

## Summary

| Suite | File | Tests | Result | What it covers |
|---|---|---|---|---|
| Compiler | `server/test/compiler.test.js` | 20 | pass | Real g++ runs (see below) |
| Compiler acceptance (Section 16) | `server/test/compiler-acceptance.test.js` | 56 | pass | The 20 mandatory cases on the local provider and the Judge0 and Wandbox test doubles, plus the sandbox file-access test |
| Judge0 client and service layer | `server/test/judge0.test.js` | 19 | pass | Protocol, fault injection, dedupe, breaker, fallback rules, status, cost gate, exam pending/re-mark, no-compiler mode |
| Wandbox client | `server/test/wandbox.test.js` | 19 | pass | Protocol, compiler choice, student line numbers, time/memory limits, sandbox faults and forged faults, 403/413/429/503, dropped connection, settings, Run endpoint |
| Evaluators | `server/test/evaluators.test.js` | 18 | pass | Every grader, including cheating attempts |
| Validator | `server/test/validator.test.js` | 12 | pass | The gate rejects bad questions |
| API / integration | `server/test/api.test.js` | 24 | pass | Auth, security, lab/theory practice and exams end to end, separate dashboards, blank answers |
| AI pipeline | `server/test/ai.test.js` | 12 | pass | Generation and feedback with a fake Claude client; the paid-AI approval gate |
| Template generator | `server/test/templates.test.js` | 12 | pass | Every template family × 3 seeds passes the validation gate; API |
| **Total** | | **192** | **192 pass, 0 fail, 0 skipped** | |
| Wandbox, real service | manual script, 2026-12-19 | 17 cases + health check + app check | 16 pass; case 17 over the size limit (reported as infrastructure) | The provider and service layer against the real wandbox.org; the Node app with `COMPILER_PROVIDER=wandbox`: Run, reference solution 10/10, starter 0/10 |
| Question bank | `npm run validate-bank` | 132 questions | 132 valid | Each reference solution scores full marks with the real compiler; each starter scores ≤ 50% |
| Browser walkthrough | `e2e/walkthrough.cjs` | 24 steps | 24 pass, 0 console errors | Full user and instructor journey on desktop and phone width |
| Outage walkthrough | manual, Playwright | – | pass | Server pointed at an unreachable Judge0: editor keeps the code, the badge shows the problem, an exam answer is held as pending, "Retry marking" explains itself |
| Docker image | manual (earlier round) | – | pass | Built and run; code executed inside (see `deployment.md`) |
| Workers | `wrangler dev --local` (earlier round) | manual | pass | D1, assets, deep links, theory flows, 503 without Judge0 |

## Section 16: the 20 mandatory compiler cases

Each case runs against three providers: **local** (real g++ in the real sandbox), **judge0-double** and **wandbox-double**. The doubles are our Judge0 and Wandbox clients speaking HTTP to `server/test/judge0-double.js` and `server/test/wandbox-double.js`, test doubles that implement those APIs and execute with the real local runner. Cases 1–17 were also run once against the **real wandbox.org** (last column).

| # | Case | Local | Judge0 double | Wandbox double | Real wandbox.org |
|---|---|---|---|---|---|
| 1 | Hello world | pass | pass | pass | pass |
| 2 | stdin/stdout | pass | pass | pass | pass |
| 3 | Multiple test cases | pass | pass | pass | pass |
| 4 | Classes | pass | pass | pass | pass |
| 5 | Constructors/destructors | pass | pass | pass | pass |
| 6 | Inheritance | pass | pass | pass | pass |
| 7 | Virtual functions | pass | pass | pass | pass |
| 8 | Operator overloading | pass | pass | pass | pass |
| 9 | Dynamic memory | pass | pass | pass | pass |
| 10 | Templates | pass | pass | pass | pass |
| 11 | STL | pass | pass | pass | pass |
| 12 | Copy constructors | pass | pass | pass | pass |
| 13 | Exceptions | pass | pass | pass | pass |
| 14 | Syntax errors (diagnostics, no tests run, no retry) | pass | pass | pass | pass |
| 15 | Runtime errors | pass | pass | pass | pass |
| 16 | Infinite loops (timeout) | pass | pass | pass | pass |
| 17 | Large input (200,000 numbers) | pass | pass | pass | 413: over the size limit, reported as infrastructure |
| 18 | Provider downtime → infrastructure error, HTTP 503, status "temporarily unavailable" | pass | pass | pass (`wandbox.test.js`: 503, 403, sandbox faults) | n/a (fault injection) |
| 19 | Network interruption after submit → `unknown_status`, exactly one submission | n/a | pass | pass (`wandbox.test.js`) | n/a (fault injection) |
| 20 | Polling failures → retried within the deadline, then `polling_failed`, never resubmitted | n/a | pass | n/a (Wandbox answers in one request; no polling) | n/a |

The extra fault-injection tests in `judge0.test.js` cover: connection refused with exponential backoff; HTTP 500 on submit (not resubmitted); 429 with `Retry-After` (honoured, then succeeds); persistent 429; 503 maintenance; 401 credentials; work stuck in "Processing" (provider timeout); lost tokens; Judge0 status 13; and a refused port (configuration error).

## Compiler and execution (20 tests)

- **Programs that should succeed:** Hello World; several input cases in one run; classes and constructors; overriding through a base pointer; templates; operator overloading; exceptions; reading to end of input.
- **Failure modes, each with the right status:**
  - compile error, with the g++ diagnostic
  - segmentation fault → `runtime_error` (SIGSEGV)
  - uncaught exception → SIGABRT
  - non-zero exit code
  - infinite loop → `timeout`
  - output flood → `output_limit`
  - over-allocation → memory limit
- **Memory checks:** a clean program passes; a leak and a double delete are both reported as `memory_error`.
- **Isolation:** network connection attempts fail, and a fork bomb is contained with no processes left afterwards (DEF-001).
- **Speed:** Hello World compile + run takes about 0.4 s on the test machine (target in requirement P-1: under 3 s).

## Evaluators (18 tests)

**Programming marking**
- Every rubric check type works, and keywords inside comments or string literals don't count.
- Reference solutions get full marks and starter code gets at most half, for 5 programming questions.
- **Cheating cases get low marks:**
  - code that only compiles
  - code that hard-codes the sample output (fails the hidden tests)
  - code that doesn't compile
  - code that leaks memory loses the memory marks
  - an empty program earns no memory marks (DEF-021)
- **Debugging question:** fixing only some of the four bugs in PRG-MIX-03 earns partial marks, not full or zero.

**Theory marking**
- MCQ: single and multiple answers.
- Output prediction: per-line partial credit.
- Written answers:
  - the model answer scores full marks
  - blank answers and "I do not know" score 0
  - the AI judge is used when available, with a fallback when it fails
- FURPS+ classification.
- Diagrams:
  - the model diagram scores full marks; an empty diagram scores 0
  - a reversed generalisation loses marks, but a reversed association does not (DEF-007)
  - partial diagrams get partial credit

## Validator (12 tests)

Rejects questions that:
- use STL containers, smart pointers or move semantics
- have marks that don't add up
- have a reference solution whose output is wrong
- are missing required fields
- have starter code that already solves the task
- duplicate an existing question
- have a wrong output answer
- have a broken MCQ key
- have key points that a blank answer satisfies
- have a model diagram that doesn't score full marks

## API / integration (23 tests)

**Accounts and security**
- Health and metadata endpoints; security headers.
- Registration validation.
- Login: cookie flags (HttpOnly, SameSite); logout.
- Passwords are stored hashed.
- Signed-out requests get 401.
- Cross-site requests: a foreign Origin gets 403; a non-JSON body gets 415.
- Instructor-only routes refuse students.
- The login rate limit applies.

**Practice**
- Code runs.
- Public question views contain no solutions, hidden tests, rubrics or answer keys, and hidden expected outputs never appear in any response (DEF-011).
- Showing the solution is recorded on the latest attempt.
- Invalid answers get 400.
- The next question avoids repeats.
- Code drafts are saved and restored.

**Exams**
- Paper structure: marks add up, no secrets in the paper, topics spread, no repeated questions.
- Invalid configurations are rejected.
- Full lifecycle:
  - autosave, and recovery after a refresh
  - questions locked in practice during the exam
  - one active exam at a time
  - submit, then results
- An expired exam is auto-submitted by the server.
- A submit inside the 5 s grace period is accepted.
- Two concurrent submits are graded once.
- One user cannot read or change another user's exam or attempts.

**Dashboard:** its figures match the stored attempts.

## AI pipeline (12 tests, fake client; no real API calls)

- **Configuration:**
  - disabled without a key
  - correct request parameters: adaptive thinking, JSON schema output, the server-side fallback beta with `fallbacks: 'default'`
- **Generation:**
  - a valid output question is accepted, with all 12 steps logged
  - a wrong answer key is rejected after one repair round; a repair that fixes it is accepted
  - off-syllabus code is rejected; an off-syllabus topic is refused before any model call
  - duplicates are rejected; a good MCQ is accepted and an incomplete one rejected
- **Errors:** refusal and `max_tokens` stops become clear errors.
- **Feedback and judging:**
  - programming feedback never sends the reference solution to the model
  - the written-answer judge returns one decision per key point

## Browser walkthrough (24 steps, `e2e/walkthrough.cjs`)

1. Sign-in page.
2. Register.
3. Practice list (lab track, Lab 09).
4. Open a programming question.
5. Run the starter code.
6. Submit a wrong attempt and see feedback.
7. Show the solution.
8. MCQ practice.
9. Draw and submit a diagram.
10. FURPS practice.
11. Compiler status badge shows "Compiler available".
12. C++ editor.
13. Start a theory exam.
14. Refresh in the exam: answers restored.
15. Navigate and flag.
16. Submit the exam and see results.
17. Mistakes to retry.
18. History and attempt detail.
19. Dashboard with separate lab and theory readiness.
20. Phone width, 390 px: no horizontal overflow, the menu opens and closes.
21. Log out.
22. Instructor question bank.
23. Instructor builds a question from a template; it passes validation.
24. Instructor compiler service page: health check, metrics, failure list.

The run fails on any failed step or any browser console error. Final run on a fresh database: 24/24 pass, no console errors.

## Flaky test found and fixed

The exam-structure test failed once in about 7 runs. The generator sometimes picked two programming questions on the same topic (DEF-020). After the fix, a stress run of 60 generated papers had 0 failures, and the full suite passed again.

## Not tested

- Wandbox called from a deployed Cloudflare Worker (it was checked from Node), and Wandbox under many simultaneous students.
- A real Judge0 server. The client is tested only against the Judge0 API test double: Judge0 needs cgroup support that the build container lacks, and hosted Judge0 was unreachable.
- A production deployment of any kind, so "production deployment has been tested successfully" is **not** met.
- Real Claude API calls; the client is tested only against a fake that checks the request shape.
- A deployed Cloudflare Worker, including the free plan's CPU limit with PBKDF2.
- The shipped Debian-based Docker image; it was tested with an Ubuntu runtime stage because Debian mirrors were blocked.
- Load testing with many simultaneous students.
- Browsers other than Chromium.
- A screen-reader pass. Keyboard use, focus styles, labels and live regions were built in, but no assistive-technology audit was done.
