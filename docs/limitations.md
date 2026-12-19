# Known limitations and service dependencies

## Content and syllabus

- **Use case diagrams (C3).** The course material has only one outline line on use cases. The use case questions follow standard UML 2 notation at an introductory level and are tagged as such. They should be confirmed by the teacher.
- **Exam format (C8/F6).** The real papers' duration, marks and structure were not supplied. The presets (lab: 150 min / 50 marks; theory: 90 min / 43 marks) are assumptions, and every setting is configurable.
- **Syllabus items to confirm** with the teacher: abstract classes placed in Lab 07 (detailed material is in a Lab 08 manual), use case diagrams, STL in the theory exam, and the exclusion of design patterns and file handling. See source-analysis.md §0.
- **Bank coverage.** 132 validated questions (39 lab, 93 theory). Labs 01, 03, 04 and 05 have only 1–2 tasks each. A few category × difficulty cells are empty (lab application/exam and mixed/easy; theory scenario/advanced, debugging/advanced and debugging/exam). Instructors can add more at no cost with the template generator (output questions for 8 theory units, programming tasks for Lab 02), or in `server/src/bank/questions/`.
- **Written answers** are marked by key points (keywords and phrases), optionally checked by the AI judge. Without the AI, an answer that is correct but worded unusually can lose marks, so the model answer is shown after submission for self-checking.
- **Diagram marking** compares elements, members, relationships, direction and multiplicity against a model diagram. It accepts name variations such as case and spacing, but not a structurally different design that is also valid.

## Code execution

- **Local runner (Docker / Node).**
  - Full isolation (per-job uid plus no network) needs the server to run as root on Linux, and `--cap-add SYS_ADMIN` in Docker. Otherwise the server runs with weaker isolation and logs a warning.
  - The sandbox is rlimits plus a uid switch plus a network namespace. It is not a full container or seccomp jail, so for a public, high-risk deployment prefer Judge0 or an extra outer sandbox (for example gVisor).
- **Wandbox (default on Cloudflare).**
  - Code is compiled on a third party's servers (wandbox.org), whose sandbox has not been audited here. There is no uptime promise.
  - Slow: 2–20 s a request, so marking a practice question can take up to a minute.
  - An unpublished per-IP limit, shared by everyone using the site. When it is hit, students see "busy"; exam answers wait for re-marking.
  - Requests over about 1 MB are refused (HTTP 413).
  - Checked against the real service from Node, not from a deployed Worker.
- **Judge0.**
  - **Not verified against a real Judge0 server or a production deployment.** It could not be self-hosted in the build environment (no cgroup v2), and hosted Judge0 was unreachable. The client is tested only against an API-faithful test double. Do not treat the Judge0 path as fully operational until it has been checked on your own server (see compiler-service.md).
  - Has no AddressSanitizer, so the memory check falls back to a static heuristic on the source code (`new`/`delete` pairing, `delete[]` for arrays, a destructor in classes that own memory). It is less precise than ASan.
  - One submission per test case (later cases are sent only after the first compiles).
  - Hosted Judge0 is refused unless `JUDGE0_COST_APPROVED=true`, because its pricing could not be verified.
- **Reliability state is per process.** The circuit breaker, duplicate cache and metrics live in memory. They reset on restart and are not shared between Worker isolates.
- **Compiler flags** are `-std=c++17 -Wall -Wextra`. Warnings are shown but never fail compilation. The real exam's compiler and flags are unknown (C9).

## Platform

- **Rate limits** are kept in memory per process (or per Worker isolate). They reset on restart and are not shared between instances, which is enough for a single server but not a strict global limit.
- **Workers free plan:** PBKDF2 password hashing (100,000 iterations) may exceed the free plan's per-request CPU limit (its current value could not be checked from the build environment); not measured on a deployed Worker. See `deployment.md`.
- **Instructor role** is granted from `INSTRUCTOR_USERNAMES` at registration or login. Removing a name from the list does not take the role away from an existing account. Change it in the database (`UPDATE users SET role='student' ...`).
- **No account recovery.** There is no email, so a forgotten password must be reset by an administrator in the database.
- **Single language:** English interface only.
- **JavaScript bundle** is about 240 kB gzipped (mostly CodeMirror), loaded in full on first visit.

## AI features (optional, paid, off by default)

- Off unless `AI_PAID_API_APPROVED=true` **and** `ANTHROPIC_API_KEY` are set. The Claude API is billed per use and has no free tier; a Claude chat subscription does not include API credits.
- Without AI: no free-form AI question generation, no AI explanations, and written answers are marked by key points only. Everything else works.
- Generated questions are only as good as the validation gate: it guarantees correct, compilable, discriminating questions within the syllabus. It does not guarantee pedagogical quality, so instructors should review new questions in the bank.
- Once AI is approved, the server-side refusal fallback is on (`fallbacks: 'default'`; its retries are billed too). Set `AI_DISABLE_FALLBACK=true` to turn it off.
- AI feedback explains marks but never changes them.

## External service dependencies

| Service | Required? | Used for | Credential (server-side only) |
|---|---|---|---|
| g++ / gcc on the host | Required for deployment A | Compiling and running C++ | – |
| Wandbox | Default compiler on Workers | Compiling and running C++ | None (no account or key) |
| Judge0 CE | Optional on Workers, instead of Wandbox | Compiling and running C++ | `JUDGE0_AUTH_TOKEN` (self-hosted); hosted plans need `JUDGE0_COST_APPROVED=true` plus `JUDGE0_API_KEY` |
| Cloudflare Workers + D1 | Only for deployment B | Hosting and database | Wrangler login |
| Claude API | Optional, paid | Question generation, AI feedback, AI written-answer judge | `AI_PAID_API_APPROVED=true` + `ANTHROPIC_API_KEY` |
| Fonts | – | Bundled with the app (`@fontsource`); no runtime font CDN | – |
