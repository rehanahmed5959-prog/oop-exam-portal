# Compiler service

How C++ code is compiled and run, what happens when the service fails, and what has and has not been verified.

## Architecture

```
graders / /api/run
      │  runMany({ code, inputs, timeLimitMs, memoryLimitMb, sanitize })
      ▼
compiler service  (server/src/compiler/service.js)
  · error classification (student result vs infrastructure failure)
  · duplicate protection · circuit breaker · health check · status · metrics
  · fallback to ONE provider, only if it is verified
      │
      ├── local provider   (server/src/runner/local.js + runwrap.c)   Node / Docker
      └── judge0 provider  (server/src/compiler/judge0.js)            Workers, or Node
```

Every provider has the same contract: `runMany()` returns `{ compile: { ok, stderr, timeMs }, runs: [{ status, stdout, stderr, exitCode, timeMs, memoryKb, … }] }`. Adding a provider means writing one module with `runMany()` (plus `name`, `isolation`, `limits`) and registering it in `config.js` / `settings.js`. Credentials are read from server environment variables only and never reach the browser.

**Which provider is primary.** `local` is the default wherever g++ exists, because it is the only provider whose real behaviour has been verified end to end in this project. Judge0 is used where a compiler cannot run (Cloudflare Workers), or when an operator chooses it. It is **not** described as verified (see Verification below).

## Results: student errors versus infrastructure failures

| Outcome | Kind | Effect |
|---|---|---|
| Compilation error (Judge0 status 6) | Student result | Diagnostics shown; tests not run; never retried |
| Runtime error, segfault, abort, non-zero exit (7–12) | Student result | Shown with stderr |
| Time limit (5), output limit (8), memory limit | Student result | Shown, with the limit that was hit |
| Provider down, connection refused, DNS failure | Infrastructure (`network`) | Retried with backoff (the request certainly was not received) |
| HTTP 429 | Infrastructure (`rate_limit`) | Retried after `Retry-After` (capped at 20 s), then reported |
| HTTP 503 | Infrastructure (`unavailable` / `maintenance`) | Retried with backoff, then reported |
| HTTP 401/403 | Infrastructure (`auth`) | Reported at once; provider paused |
| HTTP 400/404/422, Judge0 status 14 | Infrastructure (`config`) | Reported at once; provider paused |
| Timeout or dropped connection **after** the code was sent, HTTP 5xx on submit | Infrastructure (`unknown_status`) | **Not resubmitted**: Judge0 may already have the code |
| Still queued or processing at the polling deadline | Infrastructure (`timeout`) | Reported |
| Polls keep failing, or the token is unknown | Infrastructure (`polling_failed`) | Polls retried until the deadline, never resubmitted |
| Judge0 status 13 (internal error) | Infrastructure (`unavailable`) | Reported |

A submission token means only that Judge0 received the code. A result exists only when polling returns a status of 3 or higher.

Infrastructure failures become an `InfraError` (`server/src/compiler/errors.js`). The API answers HTTP 503 with `{ error, infrastructure: { code, provider, retryAfterSec } }` and a `Retry-After` header. The interface shows the message "The compiler service had a problem — this is not an error in your code", keeps the editor contents, and offers "Try again". Nothing is marked and no attempt is recorded.

## Recovery rules

- **Retries:** POST only when the request certainly did not arrive (connection refused, DNS) or after 429/503. GET (polling) is idempotent, so it is retried on network errors, 429 and 5xx until the polling deadline.
- **Backoff:** submit retries wait 0.4 s, then 0.8 s, and so on, or `Retry-After`. Polling starts at 300 ms and grows by 1.6× up to 2.5 s. The deadline is `JUDGE0_POLL_TIMEOUT_MS` (default 45 s), and each request has its own timeout (`JUDGE0_REQUEST_TIMEOUT_MS`, default 10 s).
- **Duplicate protection:** identical requests in flight share one execution, and an identical request within 5 s reuses the result. This covers a double click or a re-sent request.
- **Quota saving:** for several test inputs, the first is run on its own; the others are submitted only if it compiled.
- **Circuit breaker:** after 3 consecutive infrastructure failures, the provider is paused for 30 s (longer if `Retry-After` says so). Auth and config errors pause it at once. During a pause no request reaches the provider.
- **Never retried:** compilation errors, runtime errors, time limits, anything with an unknown outcome.

## Health and status

`GET /api/compiler/status` returns one of:

| Status | Meaning |
|---|---|
| `available` | A real compile-and-run of a small program passed. This is the only way "available" is ever reported |
| `processing` | Available, and jobs are running now |
| `temporarily_unavailable` | The health check failed, or the provider is paused (and no verified fallback exists) |
| `configuration_error` | Credentials rejected, bad URL or language id, no provider configured, or a hosted Judge0 whose cost is not approved |

The health check is cached: 60 s for the local provider, and `JUDGE0_HEALTH_INTERVAL_MIN` (default 30 min) for Judge0, because each check is one real submission. The badge appears in the C++ editor and in every programming workspace, including the exam room. Instructors see more detail under **Compiler service**: provider metrics, the last error, and every recorded failure.

## Fallback

`COMPILER_FALLBACK` names at most one backup provider (`local` or `judge0`). The backup is used only if:

1. the primary failed in a way that proves the code did not run there (`unavailable`, `maintenance`, `network`, `rate_limit`, `auth`, `config`, `submission_failed`), never after `unknown_status`, `timeout` or `polling_failed`; and
2. the backup has itself passed a real compile-and-run health check.

There is no simulated compiler and no "fake success" path. A paid provider is never switched to automatically: a hosted Judge0 cannot even be created without `JUDGE0_COST_APPROVED=true`.

## Exams: students never lose marks for an infrastructure failure

- Answers autosave to the server, and the exam timer is computed on the server from the start time, independent of the compiler.
- At submission, each answer is marked. If the compiler fails, that answer is stored as **awaiting marking**: it scores nothing and is **excluded** from the total. The percentage is out of the marked questions only, and the result is labelled provisional.
- Each failure is written to `infra_events` (student, exam, question, provider, code, detail, time).
- The student can press **Retry marking** (`POST /api/exams/:id/remark`). An instructor can re-mark any exam from **Compiler service** (`POST /api/admin/exams/:id/remark`). Re-marking uses the answer exactly as submitted, resolves the event, and recomputes the total. While the service is still down, it answers 503 and nothing changes.
- Pending results are left out of dashboard accuracy, mastery and mistake lists until they are marked.

## Sandboxing

**Local provider** (`runwrap.c`), for every compile and run:

- CPU time, address space, file size, process count and open-file limits (`setrlimit`)
- a wall-clock timeout
- an output cap
- a separate unprivileged uid per job slot (61000+) when the server runs as root
- no network: a fresh network namespace via `unshare(CLONE_NEWNET)` when `SYS_ADMIN` is available
- a private, per-job temporary directory

At start-up the server removes "other users" access from the application folder and the data folder (`RUNNER_RESTRICT_FS`), so job users cannot read reference solutions or the database. This is tested in `server/test/compiler-acceptance.test.js`. Without root (for example a developer laptop) the uid separation, the network namespace and this restriction are unavailable, and the server logs a warning.

**Judge0:** runs code inside its `isolate` sandbox on the Judge0 server. We request `enable_network: false`, CPU and wall time limits, a memory limit and a maximum file size.

Student code is never executed inside the web application process, and never inside a Cloudflare Worker.

## Configuration

See `.env.example` and docs/deployment.md. The main settings are `COMPILER_PROVIDER`, `COMPILER_FALLBACK`, `RUN_TIME_LIMIT_MS`, `RUN_MEMORY_LIMIT_MB`, `RUNNER_CONCURRENCY`, `RUNNER_RESTRICT_FS`, and the `JUDGE0_*` settings, including `JUDGE0_COST_APPROVED`.

## Verification

| Check | Local provider | Judge0 |
|---|---|---|
| 20 mandatory cases (`server/test/compiler-acceptance.test.js`) | **Passed** with real g++ and the real sandbox | **Passed** against the Judge0 API **test double** |
| Fault injection: downtime, 429, 503, 401, dropped connection after submit, 5xx on submit, stuck processing, failing polls, lost tokens, status 13 (`server/test/judge0.test.js`) | Runner crash → infrastructure error | Passed against the test double |
| Service layer: dedupe, breaker, fallback rules, status values | Passed | Passed |
| Exam pending/re-mark flow | Passed (with a deliberately failing provider) | — |
| Student code cannot read server files | Passed (needs root) | n/a |
| A real Judge0 server | n/a | **Not verified.** It could not be self-hosted in the build environment (no cgroup v2 for `isolate`), and hosted endpoints were unreachable |
| Production deployment | Docker image built and run earlier; not deployed to a public host | **Not verified** |

**The test double** (`server/test/judge0-double.js`) implements the Judge0 CE endpoints the client uses (async `POST /submissions?wait=false`, `GET /submissions/{token}`, `GET /about`), with the same base64 fields, status ids and queue → processing → done lifecycle. It executes code with the real local runner, so outputs are real. It proves our client's protocol handling and failure rules. It does **not** prove that a particular Judge0 server, version or plan behaves the same way.

**Therefore the Judge0 path must not be called fully operational** until it is run against a real Judge0 server and a production deployment. To check one: point `JUDGE0_URL` at it, open **Compiler service** as an instructor, and press "Run a health check now". Then run `node --test server/test/compiler-acceptance.test.js` with the same settings (see Limitations).

## Known limitations

- Judge0 does not provide AddressSanitizer reliably, so the memory check uses a static heuristic there.
- Judge0 language id 54 (C++ GCC 9.2) is Judge0 CE's usual C++ id. Check `GET /languages` on your server and set `JUDGE0_LANGUAGE_ID` if it differs. GCC 9 supports C++17.
- The circuit breaker and duplicate cache are per server process. Several Worker isolates do not share them.
- The acceptance file currently runs the Judge0 cases only against the bundled test double. Running them against a real server needs a small change: point the provider at the real `JUDGE0_URL`. The fault-injection cases cannot run against a real server.
