# OOP Exam Prep: C++ OOP final exam preparation and simulation portal

A study and exam-simulation portal for a C++ object-oriented programming final, with two separate exams:

- **Lab exam:** programming tasks for Labs 01–09, 11 and 12 (classes and objects through STL, copying and exceptions). Lab 10 (MVC) is excluded.
- **Theory exam:** MCQ, output prediction, written answers, FURPS/FURPS+ and UML class and use case diagrams, covering concepts through exception handling.

Each exam has its own question bank, paper blueprint, marking and progress tracking.

- **Real C++ compilation:** g++ in a resource-limited sandbox; on Cloudflare, Wandbox (a free online compiler, no key); or a Judge0 server. No simulated output. A compiler outage is never counted against a student: affected exam answers wait for re-marking.
- **Timed exam simulator:** server-enforced deadline, autosave, refresh recovery, auto-submit, results by question and topic.
- **Practice:** 132 validated questions (39 lab, 93 theory), plus a free template generator that builds new questions verified by real compilation.
- **Marking that goes beyond "it compiles":** hidden tests, rubric checks for the required OOP constructs, AddressSanitizer memory checks, and graders for MCQ, output prediction, written answers, FURPS+ and diagrams.
- **UML editor:** class and use case diagram editor with marking.
- **Adaptive learning:** dashboard and mastery figures computed only from your own attempts; mistakes to retry; recommendations.
- **Optional AI (Claude), paid and off by default:** a 12-step question generation pipeline whose questions must pass the same validation gate, AI feedback, and an AI judge for written answers. It turns on only with `AI_PAID_API_APPROVED=true` and a server-side key. Everything else works without it, at no cost (see `docs/cost-audit.md`).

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

`npm test` runs 192 server tests: compiler (including the 20 mandatory compiler cases), Judge0 and Wandbox client fault injection, graders, validator, API, AI and the template generator. `npm run validate-bank` checks all 132 questions with the real compiler. There is also a Playwright walkthrough in `e2e/walkthrough.cjs`. See `docs/test-report.md`.

## Project layout

```
server/            Hono API (Node and Cloudflare Workers)
  src/runner/      g++ sandbox (runwrap.c)
  src/compiler/    compiler service layer, Wandbox and Judge0 providers, error classification
  src/generator/   zero-cost template question generator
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
| `docs/deployment.md` | Docker and Cloudflare deployment, environment variables, external services |
| `docs/compiler-service.md` | Compiler providers, failure handling, exam reliability, sandboxing, what is verified |
| `docs/cost-audit.md` | Every dependency classified by cost; the approval gate |
| `docs/architecture.md` | Design, sandbox, validation gate, AI pipeline, security |
| `docs/source-analysis.md` | The authoritative lab and theory syllabi, flagged items, coverage, and how the course material was analysed |
| `docs/requirements.md` | Functional and non-functional (FURPS+) requirements |
| `docs/test-report.md` | What was tested, results, what was not tested |
| `docs/defect-log.md` | Every defect found and how it was fixed |
| `docs/limitations.md` | Known limitations and service dependencies |
