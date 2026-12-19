# Deployment guide

There are two supported ways to run the portal. Both use the same code.

| | **A. One container (recommended)** | **B. Cloudflare Workers + D1 + Wandbox** |
|---|---|---|
| C++ execution | Local g++ sandbox in the container (fast, unlimited, includes AddressSanitizer memory checks) | Wandbox, a free online compiler (slow: 2–20 s a run; per-IP limits; no AddressSanitizer, so a static heuristic is used for memory checks). Or your own Judge0 |
| Database | SQLite file on a volume | Cloudflare D1 |
| Cost | Free software. You need a machine that runs Docker (your own computer costs nothing; any hosted server's price is the host's) | Workers + D1 free plan (quotas could not be verified from here, see docs/cost-audit.md); Wandbox is free with no account |
| Tested here | Yes: image built and run, code executed inside it | `wrangler dev --local` with local D1; the Wandbox provider against the real wandbox.org (from Node, not from a deployed Worker) |

Neither option needs the AI features, which are **paid and off by default** (see docs/cost-audit.md). Without them the portal works fully: the curated bank, template-generated questions, and written answers marked by key points.

**Zero-cost policy.** Nothing in this project signs up for, or switches to, a paid service by itself. Hosted Judge0 endpoints are refused unless `JUDGE0_COST_APPROVED=true`, and the Claude API is refused unless `AI_PAID_API_APPROVED=true`. Set those only after you have checked the price yourself or approved the cost.

---

## Requirements for local development

- Node.js 22 or newer (uses the built-in `node:sqlite` module).
- `g++` and `gcc` (Linux or macOS; on Windows use WSL2) for the local compiler.

```bash
npm install
```

```bash
npm run build
```

```bash
npm start
```

Open http://localhost:8787. For live-reloading development run `npm run dev` (API on 8787, Vite dev server with proxy on 5173).

Sandboxing on a developer machine: unless the server runs as root on Linux, programs run as your own user, without the per-job uid or the network namespace. The server prints a warning when this happens. This is fine for personal use and **not** fine for a shared server.

When the server does run as root, it removes "other users" access from the application folder and the data folder at start-up (`RUNNER_RESTRICT_FS`, on by default), so student programs, which run as unprivileged per-job users, cannot read reference solutions or the database. This was tested: a program that could read a world-readable file was denied after the restriction (`server/test/compiler-acceptance.test.js`).

---

## A. Docker (single container)

```bash
docker build -t oop-exam-portal .
```

```bash
docker run -d --name oop -p 8787:8787 -v oopdata:/data --cap-add SYS_ADMIN -e SECURE_COOKIES=false -e INSTRUCTOR_USERNAMES=yourname oop-exam-portal
```

- `-v oopdata:/data` keeps the SQLite database (`/data/portal.db`) across restarts and redeploys.
- `--cap-add SYS_ADMIN` allows `unshare(CLONE_NEWNET)`, so each program runs with no network access. Without it the portal still works, but the log shows `WARNING: the local C++ runner is NOT fully isolated`. Some hosts don't allow extra capabilities; there, either accept that (single-user use) or set `RUNNER=judge0`.
- The container runs as root on purpose: the launcher needs it to switch every job to its own unprivileged uid (61000+). Student code never runs as root.
- Behind HTTPS (any public deployment), leave `SECURE_COOKIES` at its production default (`true`). Set `TRUST_PROXY=true` only if your platform's proxy sets `X-Forwarded-For`; otherwise every user shares one rate-limit bucket.
- Choose a host that gives the container at least 512 MB RAM. AddressSanitizer builds use noticeably more memory than plain ones. `RUN_MEMORY_LIMIT_MB` (default 256) caps each program.

What was verified in this repository's test environment:
- The image was built and run, both with and without `SYS_ADMIN`.
- C++ was compiled and executed inside the container: correct output, programs ran as uid 61001, and AddressSanitizer reported a leak.
- The start-up warning appears exactly when the capability is missing.
- Not verified: the build used an Ubuntu runtime base, because Debian mirrors were blocked in the test environment; the shipped Dockerfile uses Debian. Also, the network-namespace result could not be told apart from that environment's own lack of outbound network.

## B. Cloudflare Workers + D1 + Wandbox

Workers cannot run a C++ compiler, and student code must never run inside a Worker, so code runs on a remote sandbox. By default that is **Wandbox** (wandbox.org), a free public online compiler: no account, no key, nothing to configure. `wrangler.toml` already sets `COMPILER_PROVIDER = "wandbox"`. See compiler-service.md for how it is used and its limits.

**Updating the site needs no commands.** If the project is connected to Cloudflare Workers Builds (Git integration), every push to `main` rebuilds and redeploys it.

1. **Your own Judge0 instead (optional).** The free route is to **run Judge0 CE yourself** (its Docker Compose setup on a Linux VM with cgroup support) and protect it with an auth token (`JUDGE0_AUTH_TOKEN`). The software is free; the VM is whatever your host charges, which this project cannot verify.

   Hosted Judge0 (RapidAPI, judge0.com, sulu.sh) is **refused by default**. Its pricing pages could not be reached from the build environment, so no free plan could be confirmed. If you check the plan yourself and it is free, or you approve its cost, set `JUDGE0_COST_APPROVED=true`. Never enter billing details for this project without deciding that yourself.

   Each run sends one Judge0 submission per test case, and a submission is sent only after the first one compiles. A programming answer with 5 tests therefore uses up to 5 submissions. The health check costs one submission every `JUDGE0_HEALTH_INTERVAL_MIN` minutes (default 30).
2. **The D1 database** is created automatically: `wrangler.toml` names it (`oop-exam-portal`) without an id, and `wrangler deploy` (v4) creates it on the first deploy, then reuses it. The schema is created and the question bank seeded on the first request. If you prefer to create it yourself, run `npx wrangler d1 create oop-exam-portal` and add the printed `database_id` under `[[d1_databases]]`.
3. **Configure** `[vars]` in `wrangler.toml`: `INSTRUCTOR_USERNAMES`. For Judge0 only: `COMPILER_PROVIDER = "judge0"` and `JUDGE0_URL`.
4. **Secrets (Judge0 only).** Never put these in `wrangler.toml` or in frontend code:

   ```bash
   npx wrangler secret put JUDGE0_AUTH_TOKEN
   ```

5. **Build and deploy:**

   ```bash
   npm run build
   ```

   ```bash
   npx wrangler deploy
   ```

With `COMPILER_PROVIDER = "none"` (or no compiler configured) the Worker still runs. Theory practice and theory papers work. The C++ editor, programming practice and lab papers answer with a clear "compiler not configured" message (HTTP 503), and the status badge shows "Compiler not configured".

**Free-plan CPU limit, a real risk.** The Workers free plan's per-request CPU limit is small (the build environment could not reach Cloudflare's documentation to confirm the current figure). Password hashing uses PBKDF2 with 100,000 iterations, which can exceed it on login and registration. If logins fail with CPU-limit errors, use deployment A rather than a paid plan, unless you decide otherwise. Do not lower the iteration count for a public site. This could not be measured here because it needs a deployed Worker.

What was verified: `wrangler deploy --dry-run` bundles successfully, and `wrangler dev --local` with a local D1 worked: health check, registration, MCQ marking, theory exam, dashboard, deep links, static assets and the 404 for a missing asset. The Wandbox provider was checked against the real wandbox.org from Node (16 of the 17 compile-and-run acceptance cases pass; the 17th is over Wandbox's size limit, see compiler-service.md). **Not verified:** a real Judge0 server, and a production Cloudflare deployment (including Wandbox called from a deployed Worker). A real Judge0 could not be self-hosted in the build environment (no cgroup v2 mount for its isolate sandbox), and hosted Judge0 was unreachable. The Judge0 client is tested against an API-faithful **test double** that executes code with the real local runner (`server/test/judge0-double.js`), including fault injection. That proves the client's protocol handling, not a real Judge0 deployment.

---

## Environment variables

All are listed with defaults in `.env.example`.

| Variable | Where | Purpose |
|---|---|---|
| `PORT`, `HOST`, `DATABASE_PATH`, `WEB_DIST` | Node | Listening address, SQLite path, built frontend location |
| `SECURE_COOKIES` | both | `Secure` cookie flag; defaults to `true` when `NODE_ENV=production` |
| `TRUST_PROXY` | Node | Trust `X-Forwarded-For` for rate limiting (only behind your own proxy) |
| `INSTRUCTOR_USERNAMES` | both | Comma-separated usernames given the instructor role at registration and login |
| `APP_NAME` | both | Name shown in the interface |
| `COMPILER_PROVIDER` (older name `RUNNER`) | both | `local` (Node default), `wandbox` (set for Workers in `wrangler.toml`), `judge0` or `none`. Defaults to `judge0` when `JUDGE0_URL` is set |
| `COMPILER_FALLBACK` | both | Backup provider (`local` on Node only, `wandbox`, `judge0`, `none`), used only after a real compile-and-run check passes |
| `WANDBOX_URL`, `WANDBOX_COMPILER`, `WANDBOX_CONCURRENCY`, `WANDBOX_REQUEST_TIMEOUT_MS`, `WANDBOX_HEALTH_INTERVAL_MIN` | both | Wandbox endpoint (default `https://wandbox.org`), compiler (`auto` = newest released GCC), parallel requests (2), per-request timeout (45 s), health-check interval (30 min) |
| `RUN_TIME_LIMIT_MS`, `RUN_MEMORY_LIMIT_MB`, `RUNNER_CONCURRENCY` | both | Per-run CPU time limit, memory limit, parallel jobs |
| `RUNNER_RESTRICT_FS` | Node | `false` turns off the start-up permission restriction (not recommended) |
| `JUDGE0_URL` | both | Judge0 endpoint |
| `JUDGE0_AUTH_TOKEN` | both | **Secret.** Self-hosted Judge0 token |
| `JUDGE0_COST_APPROVED` | both | Must be `true` for hosted Judge0 hosts; set only after checking the price |
| `JUDGE0_API_KEY`, `JUDGE0_RAPIDAPI_HOST` | both | **Secret** RapidAPI key and host (hosted plans only) |
| `JUDGE0_LANGUAGE_ID`, `JUDGE0_REQUEST_TIMEOUT_MS`, `JUDGE0_POLL_TIMEOUT_MS`, `JUDGE0_HEALTH_INTERVAL_MIN` | both | Judge0 language, per-request timeout, polling deadline, health-check interval |
| `AI_PAID_API_APPROVED` | both | Must be `true` (and a key set) for any AI feature. The Claude API is billed per use |
| `ANTHROPIC_API_KEY` | both | **Secret.** Claude API key; ignored unless `AI_PAID_API_APPROVED=true` |
| `ANTHROPIC_MODEL` | both | Model id (default `claude-opus-5-5`) |
| `AI_SHORT_ANSWER_JUDGE` | both | `false` marks written answers by key points only |
| `AI_DISABLE_FALLBACK` | both | `true` turns off the server-side refusal fallback to another model |

## External services and costs

See **docs/cost-audit.md** for the full audit. In short:

| Service | Needed for | Cost status | Without it |
|---|---|---|---|
| Local g++ sandbox | Running C++ (deployment A) | Free (open-source compiler) | — |
| Wandbox | Running C++ on Workers (default) | Free, no account; approved by the owner | Your own Judge0, deployment A, or theory only |
| Judge0 CE, self-hosted | Running C++ on Workers | Free software; the VM is your host's price | Deployment A, or theory only |
| Judge0, hosted | Same | **Unverified**, so refused unless `JUDGE0_COST_APPROVED=true` | Self-host, or deployment A |
| Cloudflare Workers + D1 | Deployment B | Free plan exists; current quotas **unverified** from here | Deployment A |
| Claude API | AI generation, AI feedback, AI marking of written answers | **Paid** (no free tier), so off unless `AI_PAID_API_APPROVED=true` | Curated + template questions, rule-based marking |

## Operations

- **Backups:** copy `/data/portal.db` while the container is stopped, or use `sqlite3 portal.db ".backup out.db"`. For D1, use `wrangler d1 export`.
- **Adding questions:** add them to `server/src/bank/questions/`, then run `npm run validate-bank` (rewrites the manifest) and redeploy. Instructors can also build validated questions in the app from templates (free, always available), or with AI if its cost has been approved.
- **Instructor accounts:** add the username to `INSTRUCTOR_USERNAMES` and restart. The role is applied at the next login.
