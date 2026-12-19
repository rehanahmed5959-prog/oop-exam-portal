# Known limitations and service dependencies

## Content and syllabus

- **Use case diagrams (C3).** The course material has only one outline line on use cases. The use case questions follow standard UML 2 notation at an introductory level and are tagged as such. They should be confirmed by the teacher.
- **Exam format (C8).** The real paper's duration, marks and structure were not supplied. The presets (120 min / 50 marks mixed, 120 min programming, 60 min theory) are assumptions, and every setting is configurable.
- **Bank coverage.** 108 validated questions. Every combination of the 8 categories and 4 difficulties has at least one question, but several have only one, so a student who practises one combination a lot will see repeats sooner. Instructors can add more with the AI generator (needs the API key) or in `server/src/bank/questions/`.
- **Written answers** are marked by key points (keywords and phrases), optionally checked by the AI judge. Without the AI, an answer that is correct but worded unusually can lose marks, so the model answer is shown after submission for self-checking.
- **Diagram marking** compares elements, members, relationships, direction and multiplicity against a model diagram. It accepts name variations such as case and spacing, but not a structurally different design that is also valid.

## Code execution

- **Local runner (Docker / Node).**
  - Full isolation (per-job uid plus no network) needs the server to run as root on Linux, and `--cap-add SYS_ADMIN` in Docker. Otherwise the server runs with weaker isolation and logs a warning.
  - The sandbox is rlimits plus a uid switch plus a network namespace. It is not a full container or seccomp jail, so for a public, high-risk deployment prefer Judge0 or an extra outer sandbox (for example gVisor).
- **Judge0 (Workers).**
  - Has no AddressSanitizer, so the memory check falls back to a static heuristic on the source code (`new`/`delete` pairing, `delete[]` for arrays, a destructor in classes that own memory). It is less precise than ASan.
  - One request per test case; free quotas are small.
  - Not tested against the live service.
- **Compiler flags** are `-std=c++17 -Wall -Wextra`. Warnings are shown but never fail compilation. The real exam's compiler and flags are unknown (C9).

## Platform

- **Rate limits** are kept in memory per process (or per Worker isolate). They reset on restart and are not shared between instances, which is enough for a single server but not a strict global limit.
- **Workers free plan:** PBKDF2 password hashing (100,000 iterations) may exceed the 10 ms CPU limit; not measured on a deployed Worker. See `deployment.md`.
- **Instructor role** is granted from `INSTRUCTOR_USERNAMES` at registration or login. Removing a name from the list does not take the role away from an existing account. Change it in the database (`UPDATE users SET role='student' ...`).
- **No account recovery.** There is no email, so a forgotten password must be reset by an administrator in the database.
- **Single language:** English interface only.
- **JavaScript bundle** is about 240 kB gzipped (mostly CodeMirror), loaded in full on first visit.

## AI features (optional)

- Need `ANTHROPIC_API_KEY` on the server. The Claude API has no free tier.
- Generated questions are only as good as the validation gate: it guarantees correct, compilable, discriminating questions within the syllabus. It does not guarantee pedagogical quality, so instructors should review new questions in the bank.
- The server-side refusal fallback is enabled (`fallbacks: 'default'`). Set `AI_DISABLE_FALLBACK=true` to turn it off.
- AI feedback explains marks but never changes them.

## External service dependencies

| Service | Required? | Used for | Credential (server-side only) |
|---|---|---|---|
| g++ / gcc on the host | Required for deployment A | Compiling and running C++ | – |
| Judge0 CE | Required on Workers for programming features | Compiling and running C++ | `JUDGE0_API_KEY` (RapidAPI) or `JUDGE0_AUTH_TOKEN` (self-hosted) |
| Cloudflare Workers + D1 | Only for deployment B | Hosting and database | Wrangler login |
| Claude API | Optional | Question generation, AI feedback, AI written-answer judge | `ANTHROPIC_API_KEY` |
| Fonts | – | Bundled with the app (`@fontsource`); no runtime font CDN | – |
