# Cost audit (zero-cost policy)

Audited 19 December 2026. This project must not take on a paid API, subscription, SaaS service or piece of infrastructure without the owner's explicit approval. Nothing here signs up for a trial, stores billing details, buys anything or switches to a paid tier by itself.

Each dependency is classified as one of:

- **Free, verified**: open-source or otherwise free, checked.
- **Free with limits**: free, but limited by quotas or by the hardware you provide.
- **Needs user credentials**: works only with an account or key the owner supplies.
- **Potentially paid**: pricing could not be verified, so the service is refused by default.
- **Paid, excluded**: known to cost money, so it is off unless the owner approves it.

## Summary

| Dependency | Used for | Classification | Default state | Evidence |
|---|---|---|---|---|
| Node.js 22 | Server runtime | Free, verified | Used | Open source (MIT) |
| g++ / gcc, libasan | Compiling and checking student code (local provider) | Free, verified | Used | GNU GPL, from the OS package manager |
| `runwrap` sandbox launcher (this repo) | rlimits, per-job uid, network namespace | Free, verified | Used | Our own code |
| SQLite (`node:sqlite`) | Database (Node/Docker) | Free, verified | Used | Built into Node |
| hono, @hono/node-server | HTTP framework | Free, verified | Used | MIT (checked in `node_modules`) |
| react, react-dom | Frontend | Free, verified | Used | MIT |
| codemirror and @codemirror/* | Code editor | Free, verified | Used | MIT |
| @fontsource fonts (Source Serif 4, Atkinson Hyperlegible, JetBrains Mono) | Typography | Free, verified | Bundled into the build, with no font CDN at run time | SIL OFL 1.1 |
| vite, @vitejs/plugin-react | Build tool (development only) | Free, verified | Used to build | MIT |
| Playwright + Chromium | End-to-end walkthrough (development only) | Free, verified | Tests only | Apache-2.0 |
| Docker | Packaging (deployment A) | Free, verified for the engine | Optional | Docker Engine is open source. Docker Desktop has its own licence terms for larger organisations; the owner should check them if they use it |
| A server to run the container | Hosting (deployment A) | Free with limits / host's price | Owner's choice | Your own computer costs nothing. Any hosting company's price is outside this project and was not assumed |
| Template question generator (this repo) | New validated questions | Free, verified | Always on | Uses only the compiler service; no external API |
| Wandbox (wandbox.org) | Compiler on Workers (default there) | Free with limits; **approved by the owner on 19 December 2026** | On for Cloudflare (`COMPILER_PROVIDER = "wandbox"` in `wrangler.toml`); off elsewhere | No account, key, card or plan: there is nothing to be billed for. Its README FAQ says it may be used "for lectures or commercially", with unpublished limits on access from one IP address, and no SLA. Piston (emkc.org), the other public option checked, is **not usable**: since 15 February 2026 it needs a key, which its README says is not given for individual or university projects |
| Judge0 CE, **self-hosted** | Compiler on Workers | Free with limits | Off unless `COMPILER_PROVIDER=judge0` + your `JUDGE0_URL` | Open-source software (GPL-3.0). It needs a Linux VM with cgroup support, at your host's price |
| Judge0, **hosted** (RapidAPI, judge0.com, sulu.sh) | Same | **Potentially paid** | **Refused** unless `JUDGE0_COST_APPROVED=true` | judge0.com, ce.judge0.com and rapidapi.com could not be reached from the build environment, so plan terms could not be checked. "Judge0 is free" is not assumed |
| Cloudflare Workers, D1 (R2 not used) | Deployment B | Free with limits, **quotas unverified** | Optional | developers.cloudflare.com could not be reached from the build environment. A free plan exists, but its current request, CPU and D1 limits were not confirmed here. The Workers per-request CPU limit may be too low for password hashing (see deployment.md) |
| Anthropic Claude API (`@anthropic-ai/sdk`) | AI generation, AI feedback, AI marking of written answers | **Paid, excluded** | **Off**: needs `AI_PAID_API_APPROVED=true` and `ANTHROPIC_API_KEY` | Anthropic's pricing is per token with no free tier, and the Console needs prepaid credit. A Claude.ai Pro/Max chat subscription does **not** include API usage. The SDK package is free (Apache-2.0); calling the API is what costs money |
| Server-side refusal fallback (Claude API) | Retrying a declined AI request on another model | **Paid, excluded** | Only reachable after AI is approved; `AI_DISABLE_FALLBACK=true` turns it off | Billed like any other API call |
| OpenAI, Gemini or other LLM APIs | — | Not used | — | No such integration exists |
| GitHub (public repository) | Source hosting | Free, verified for public repositories | Used | The owner's existing public repository; nothing here enables paid GitHub features |

## What works with no paid service

Everything that matters for the exam works with **zero paid services**, using deployment A (or `npm start`) with the local compiler:

- the C++ editor with real compilation, sandboxed execution and memory checks
- topic practice, the separate lab and theory exam simulators, and the dashboard
- marking of programming answers (tests plus rubric), MCQ, output prediction, FURPS+ and diagrams
- marking of written answers by key points (the AI judge is an optional extra)
- new questions from the template generator, validated by the same gate as curated questions

Without AI, these are unavailable: free-form AI question generation, AI explanations, and AI judging of written answers.

## Approval gate

Before any service that may cost money is turned on, the owner must decide. The code enforces this:

| To turn on | You must set | Do this only after |
|---|---|---|
| Claude API features | `AI_PAID_API_APPROVED=true` and `ANTHROPIC_API_KEY` | Accepting per-token API charges on your own Anthropic Console account |
| Wandbox | `COMPILER_PROVIDER=wandbox` (already set for Cloudflare) | Approved 19 December 2026. Free, no account; the trade-offs are listed in compiler-service.md |
| Hosted Judge0 | `JUDGE0_COST_APPROVED=true` (plus its key) | Checking that the plan is free, or accepting its price; and making sure it cannot auto-upgrade or add overage charges |
| Cloudflare deployment | Your own Cloudflare account | Checking the current free-plan limits yourself; do not add billing details unless you decide to |

No approval means no paid integration. The application never switches provider to a paid one automatically. The compiler fallback (`COMPILER_FALLBACK`) can only point at a provider you configured yourself, and it is used only after a real compile-and-run check passes.

## What could not be verified, and why

The build environment's network allowed package registries and GitHub, but blocked judge0.com, ce.judge0.com, rapidapi.com and developers.cloudflare.com. So:

- hosted Judge0 pricing and quotas are **unknown**, which is why hosted Judge0 is refused by default
- Cloudflare's current free-plan quotas are **unconfirmed**; a free plan is known to exist, but its numbers were not checked
- no production deployment was made, so no real Judge0 or Cloudflare bill or usage could be observed
