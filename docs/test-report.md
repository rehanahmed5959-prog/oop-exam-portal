# Test report

Test environment: Linux container, Node 22.23, g++ 13.3, Chromium through Playwright. Date: 2026-12-19.

**Result: all automated checks pass.** That does not mean the software is error-free. What was *not* tested is listed at the end and in `limitations.md`. Every defect found along the way is recorded in `defect-log.md` (DEF-001 to DEF-022, all fixed and re-tested).

## How to run

```bash
npm test
```

Runs the server suite: 89 tests, about 45 s, needs g++.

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
| Evaluators | `server/test/evaluators.test.js` | 18 | pass | Every grader, including cheating attempts |
| Validator | `server/test/validator.test.js` | 12 | pass | The gate rejects bad questions |
| API / integration | `server/test/api.test.js` | 23 | pass | Auth, security, practice, exams end to end |
| AI pipeline | `server/test/ai.test.js` | 12 | pass | Generation and feedback with a fake Claude client |
| Judge0 adapter / no-compiler mode | `server/test/judge0.test.js` | 4 | pass | Requests, status mapping, errors, 503 behaviour |
| **Total** | | **89** | **89 pass, 0 fail, 0 skipped** | |
| Question bank | `npm run validate-bank` | 108 questions | 108 valid | Each reference solution scores full marks with the real compiler; each starter scores ≤ 50% |
| Browser walkthrough | `e2e/walkthrough.cjs` | 21 steps | 21 pass, 0 console errors | Full user journey on desktop and phone width |
| Docker image | manual | – | pass | Built and run; code executed inside (see `deployment.md`) |
| Workers | `wrangler dev --local` | manual | pass | D1, assets, deep links, theory flows, 503 without Judge0 |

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

## Browser walkthrough (21 steps, `e2e/walkthrough.cjs`)

1. Sign-in page.
2. Register.
3. Practice list.
4. Open a programming question.
5. Run the starter code.
6. Submit a wrong attempt and see feedback.
7. Show the solution.
8. MCQ practice.
9. Draw and submit a diagram.
10. FURPS practice.
11. C++ editor.
12. Start an exam.
13. Refresh in the exam: answers restored.
14. Navigate, flag, answer the programming question.
15. Submit the exam and see results.
16. Mistakes to retry.
17. History and attempt detail.
18. Dashboard filled with real figures.
19. Phone width, 390 px: no horizontal overflow, the menu opens and closes.
20. Log out.
21. Instructor question bank.

The run fails on any failed step or any browser console error. Final run: 21/21 pass, no console errors.

## Flaky test found and fixed

The exam-structure test failed once in about 7 runs. The generator sometimes picked two programming questions on the same topic (DEF-020). After the fix, a stress run of 60 generated papers had 0 failures, and the full suite passed again.

## Not tested

- The live Judge0 service; the adapter is tested only against a fake.
- Real Claude API calls; the client is tested only against a fake that checks the request shape.
- A deployed Cloudflare Worker, including the free plan's 10 ms CPU limit with PBKDF2.
- The shipped Debian-based Docker image; it was tested with an Ubuntu runtime stage because Debian mirrors were blocked.
- Load testing with many simultaneous students.
- Browsers other than Chromium.
- A screen-reader pass. Keyboard use, focus styles, labels and live regions were built in, but no assistive-technology audit was done.
