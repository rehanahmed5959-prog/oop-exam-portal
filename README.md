# OOP Exam Prep: C++ OOP final exam preparation and simulation portal

A study and exam-simulation portal for a C++ object-oriented programming final. It covers abstract classes, templates, operator overloading, dynamic memory, exception handling, encapsulation, function overloading, overriding and method hiding, plus UML class diagrams, use case diagrams and FURPS/FURPS+.

- **Real C++ compilation:** g++ in a resource-limited sandbox, or Judge0. No simulated output.
- **Timed exam simulator:** server-enforced deadline, autosave, refresh recovery, auto-submit, results by question and topic.
- **Topic practice:** 108 validated questions across 13 topics, covering every combination of 8 categories and 4 difficulties.
- **Marking that goes beyond "it compiles":** hidden tests, rubric checks for the required OOP constructs, AddressSanitizer memory checks, and graders for MCQ, output prediction, written answers, FURPS+ and diagrams.
- **UML editor:** class and use case diagram editor with marking.
- **Adaptive learning:** dashboard and mastery figures computed only from your own attempts; mistakes to retry; recommendations.
- **Optional AI (Claude):** a 12-step question generation pipeline whose questions must pass the same validation gate, AI feedback, and an AI judge for written answers. API keys stay on the server.

## Quick start

Needs Node 22+ and g++.

```bash
npm install
```

```bash
npm run build
```

```bash
npm start
```

Open http://localhost:8787 and create an account. To get the instructor question bank, start the server with `INSTRUCTOR_USERNAMES=yourname`.

With Docker:

```bash
docker build -t oop-exam-portal .
```

```bash
docker run -p 8787:8787 -v oopdata:/data --cap-add SYS_ADMIN oop-exam-portal
```

Add `-e SECURE_COOKIES=false` to the run command if you open it over plain `http://` from another machine.

## Tests

```bash
npm test
```

```bash
npm run validate-bank
```

`npm test` runs 89 server tests: compiler, graders, validator, API, AI and Judge0. `npm run validate-bank` checks all 108 questions with the real compiler. There is also a Playwright walkthrough in `e2e/walkthrough.cjs`. See `docs/test-report.md`.

## Project layout

```
server/            Hono API (Node and Cloudflare Workers)
  src/runner/      g++ sandbox (runwrap.c) and Judge0 adapter
  src/eval/        marking engines
  src/bank/        curated questions, validator, validation manifest
  src/services/    practice, exams, stats, bank
  src/ai/          Claude integration (optional)
  test/            automated tests
web/               React + Vite frontend
e2e/               browser walkthrough
docs/              documentation
Dockerfile         single-container deployment
wrangler.toml      Cloudflare Workers + D1 deployment
.env.example       all configuration variables
```

## Documentation

| Document | Contents |
|---|---|
| `docs/user-guide.md` | How to use the portal (students and instructors) |
| `docs/deployment.md` | Docker and Cloudflare deployment, environment variables, external services, free tiers |
| `docs/architecture.md` | Design, sandbox, validation gate, AI pipeline, security |
| `docs/source-analysis.md` | How the course material was analysed and mapped to topics |
| `docs/requirements.md` | Functional and non-functional (FURPS+) requirements |
| `docs/test-report.md` | What was tested, results, what was not tested |
| `docs/defect-log.md` | Every defect found and how it was fixed |
| `docs/limitations.md` | Known limitations and service dependencies |
