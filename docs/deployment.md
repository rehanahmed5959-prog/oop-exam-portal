# Deployment guide

There are two supported ways to run the portal. Both use the same code.

| | **A. One container (recommended)** | **B. Cloudflare Workers + D1 + Judge0** |
|---|---|---|
| C++ execution | Local g++ sandbox in the container (fast, unlimited, includes AddressSanitizer memory checks) | Remote Judge0 CE (quota-limited; no AddressSanitizer, so a static heuristic is used for memory checks) |
| Database | SQLite file on a volume | Cloudflare D1 |
| Cost | Any host that runs Docker with a persistent volume. Free tiers exist, but limits change; check your host. | Workers free plan + D1 free tier + a Judge0 plan |
| Tested here | Yes: image built and run, code executed inside it | `wrangler dev --local` with local D1, without Judge0 (see below) |

Neither option needs the AI features. Without `ANTHROPIC_API_KEY` the portal works fully with the curated bank, and written answers are marked by key points.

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

## B. Cloudflare Workers + D1 + Judge0

Workers cannot run a C++ compiler, so code execution goes to Judge0 CE.

1. **Judge0.** Either:
   - Subscribe to Judge0 CE on RapidAPI (free "Basic" plan; at the time of writing a small daily quota, roughly 50 submissions/day; check the current plan page), or
   - Self-host Judge0 (Docker Compose on a VM) and protect it with an auth token.

   Each run sends **one Judge0 request per test case**, so a programming submission with 5 tests uses 5 requests. A free quota suits a demo, not a class.
2. **Create the D1 database** and put its id in `wrangler.toml` (`database_id`):

   ```bash
   npx wrangler d1 create oop-exam-portal
   ```

   The schema is created and the question bank seeded automatically on the first request.
3. **Configure** `[vars]` in `wrangler.toml`: `INSTRUCTOR_USERNAMES`, `JUDGE0_URL`, and `JUDGE0_RAPIDAPI_HOST` for RapidAPI.
4. **Secrets.** Never put these in `wrangler.toml` or in frontend code:

   ```bash
   npx wrangler secret put JUDGE0_API_KEY
   ```

   ```bash
   npx wrangler secret put ANTHROPIC_API_KEY
   ```

   The second is optional. For a self-hosted Judge0 with authentication, use `JUDGE0_AUTH_TOKEN` instead of `JUDGE0_API_KEY`.
5. **Build and deploy:**

   ```bash
   npm run build
   ```

   ```bash
   npx wrangler deploy
   ```

Without `JUDGE0_URL` the Worker still runs. Theory practice and theory papers work. The C++ editor, programming practice and papers with programming sections answer with a clear "no compiler service is configured" message (HTTP 503).

**Free-plan CPU limit, a real risk.** The Workers free plan allows 10 ms CPU per request. Password hashing uses PBKDF2 with 100,000 iterations, which can exceed that on login and registration. If logins fail with CPU-limit errors, use the Workers Paid plan or deployment A. Do not lower the iteration count for a public site. This could not be measured here because it needs a deployed Worker.

What was verified: `wrangler deploy --dry-run` bundles successfully, and `wrangler dev --local` with a local D1 worked: health check, registration, MCQ marking, theory exam, dashboard, deep links, static assets and the 404 for a missing asset. Not verified: the live Judge0 service (its host was not reachable from the test environment). The adapter is covered by unit tests against a fake Judge0 (`server/test/judge0.test.js`).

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
| `RUNNER` | Node | `local` (default), `judge0` or `none` |
| `RUN_TIME_LIMIT_MS`, `RUN_MEMORY_LIMIT_MB`, `RUNNER_CONCURRENCY` | both | Per-run CPU time limit, memory limit, parallel jobs |
| `JUDGE0_URL`, `JUDGE0_RAPIDAPI_HOST` | both | Judge0 endpoint |
| `JUDGE0_API_KEY`, `JUDGE0_AUTH_TOKEN` | both | **Secrets.** RapidAPI key or self-hosted token |
| `ANTHROPIC_API_KEY` | both | **Secret.** Enables AI generation, AI feedback and the AI written-answer judge |
| `ANTHROPIC_MODEL` | both | Model id (default `claude-opus-5-5`) |
| `AI_SHORT_ANSWER_JUDGE` | both | `false` marks written answers by key points only |
| `AI_DISABLE_FALLBACK` | both | `true` turns off the server-side refusal fallback to another model |

For AI features on your own computer you can also sign in with `ant auth login` (Anthropic CLI) instead of setting `ANTHROPIC_API_KEY`. On a server, use the environment variable or a Wrangler secret.

## External services and free-tier notes

| Service | Needed for | Free tier (check current terms) | Without it |
|---|---|---|---|
| Judge0 CE (RapidAPI or self-hosted) | Running C++ on Workers | RapidAPI Basic: small daily quota; self-hosted: free software, you pay for the VM | Use deployment A, or run theory-only |
| Cloudflare Workers + D1 | Deployment B | Workers: 100,000 requests/day, 10 ms CPU per request; D1: 5 GB storage with daily read/write row limits | Use deployment A |
| Claude API | AI question generation, AI feedback, AI marking of written answers | Pay as you go; no free tier | Curated bank and rule-based marking only |

## Operations

- **Backups:** copy `/data/portal.db` while the container is stopped, or use `sqlite3 portal.db ".backup out.db"`. For D1, use `wrangler d1 export`.
- **Adding questions:** add them to `server/src/bank/questions/`, then run `npm run validate-bank` (rewrites the manifest) and redeploy. Instructors can also generate validated questions in the app (requires the AI key).
- **Instructor accounts:** add the username to `INSTRUCTOR_USERNAMES` and restart. The role is applied at the next login.
