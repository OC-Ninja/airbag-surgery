# Airbag + Surgery

**Zero-downtime runtime API drift absorption via deterministic, non-LLM shims — paired with two-phase, compiler-verified Pull Requests that migrate caller code and safely delete the temporary shim.**

- **0 LLM calls** in the runtime hot path (`p50 = 0.09 ms · p99 = 0.56 ms` steady-state across 500 local requests)
- **Zero OpenAPI spec required** — learns frozen schema cohorts from live/recorded JSON payloads (`N=50` USD + `N=50` JPY strata)
- **HTTP-200 Semantic Ghost-Bug Guard** — catches `49.99 → 4999` (100× scale), `s → ms / µs / ns` epoch jumps, and wrapped `200 { error }` payloads
- **Two-Phase Safe Shim Retirement** — PR #1 migrates caller TypeScript + adds `X-Airbag-Schema-Version: v2`; PR #2 deletes the temporary shim after `0% v1` traffic drains
- **Zero Docker required** for local MVP (runs natively on Node.js 22+/26+ with real `tsc --noEmit` and `git worktree` isolation)

## Quickstart

```bash
npm install
npm run build
npm start
```

Open **http://127.0.0.1:3100** in your browser (zero signup required).

## Architecture Flow

```mermaid
flowchart LR
  Caller["1. Caller App (v1 or v2 header)"] --> Proxy["2. Fastify Proxy (0 LLM Hot Path)"]
  Proxy -->|"Known drift -> 6-op YAML DSL (<1ms)"| Vendor["3. PartnerPay Vendor API"]
  Proxy -->|"100x money/epoch anomaly"| Block["HTTP 422 + X-Airbag-No-Retry: true"]
  Block --> Issue["Deduplicated Issue Bot"]
  Proxy -->|"Offline Surgery"| Worktree["Isolated git worktree (tsc + Anti-Gaming Gate)"]
  Worktree --> PR1["PR #1: Migrate caller + keep dual-mode shim"]
  PR1 -->|"14d zero-v1 drain gate"| PR2["PR #2: Delete temporary shim (0 tech debt)"]
```

## Live Guided Demo Script (Under 3 Minutes)

Click **Run Guided Demo** in the top bar for a 1-click walkthrough, or step through manually:

1. **Act 0 (Healthy Baseline):** Click **Pay $49.99** and **Pay ¥7500 JPY** — both return `200 OK`, zero false alarms.
2. **Act 1 (Structural Drift → Live Airbag Save):** Select **Act 1 · Structural Break (v2)** → click **Pay $49.99**. Airbag catches the route move (`/v1/charge → /v2/payments/charge`), envelope wrap (`data: {}`), and rename (`user_phone → customer_mobile`), compiles a deterministic 6-op DSL rule, and auto-recovers with `X-Airbag-Transform-Id` and **0 LLM calls**. Switch caller contract to **v2 (hdr: v2)** to verify simultaneous dual-mode routing.
3. **Act 2 (HTTP-200 100× Semantic Bug → Refuse to Guess):** Select **Act 2 · Silent 100× Bug (v2.1)** → click **Pay $49.99** twice. Airbag blocks settlement before charging, returns `HTTP 422` with `X-Airbag-No-Retry: true`, shows the side-by-side schema-vs-Airbag comparison, and opens **1** deduplicated Issue (`occurrences=2`).
4. **Act 3 (Two-Phase Surgery):** Click **Run Surgery PR #1** → inspect the real `tsc --noEmit` + Anti-Gaming Gate diff → **Simulate 14d Zero-v1 Drain → PR #2** → **Simulate Human PR #2 Merge (Retire Shim)**.

Use the top-bar **Enforce Mode** switch to toggle into **Shadow (Observe)** dry-run mode without altering live responses.

## Honest Scope & Limitations

- **Baseline requirement:** Zero-OpenAPI anomaly detection assumes healthy baseline samples (`minSemanticSampleFloor = 50` per currency/stratum) to avoid false positives on valid amounts or multi-currency traffic.
- **Language support for Surgery AST migration:** Runtime proxy + 6-op YAML DSL protection is language-agnostic for JSON HTTP APIs, whereas automated compiler-verified PR #1 migration ([ast-migrator.ts](./src/surgery/ast-migrator.ts)) currently targets **TypeScript** repositories.
- **Human-in-the-loop safety:** Airbag never auto-merges PR #1 or PR #2 to `main` and refuses to auto-transform critical financial/auth fields (`amount`, `currency`, `status`, `role`, `tenant_id`).
- **Demo drain window:** The 14-day zero-`v1` drain window is simulated via `POST /api/surgery/drain` in local/hosted demo mode so reviewers can test PR #2 end-to-end without waiting 14 days.

## CLI Tools

```bash
# Validate airbag.policy.yaml schema strictly
npm run cli -- check-policy airbag.policy.yaml

# Run deterministic Anti-Gaming Gate on any unified git diff
npm run cli -- audit-diff path/to/changes.diff

# Build compiled standalone CLI binary (dist/cli/cli.js)
npm run build:cli

# Run standalone Airbag proxy in shadow mode against any allowlisted upstream
node dist/cli/cli.js proxy --policy airbag.policy.yaml --upstream https://api.example.com --shadow --state ./airbag-state.json --seed ./baseline-seed.json

# Run the 500-request steady-state hot-path benchmark
npm run bench

# Optional: verify live GitHub Issues, PR #1, and PR #2 on a throwaway demo repo
npx tsx scripts/verify-github-e2e.ts --confirm-demo-repo
```

## Optional Environment Variables

Copy `.env.example` to `.env` to enable optional integrations (none required to run locally):

| Variable | Purpose |
|---|---|
| `OPENAI_API_KEY`, `OPENAI_MODEL` | Optional offline Surgery patch proposals with bounded source context + 2-retry stderr/anti-gaming loop (falls back deterministically when unset) |
| `GITHUB_TOKEN`, `GITHUB_OWNER`, `GITHUB_REPO`, `GITHUB_BASE_BRANCH` | Optional free fine-grained PAT (`Contents: RW`, `Pull requests: RW`, `Issues: RW` — **NO** `Workflows`) to open real GitHub Issues, PR #1, and PR #2 |
| `AIRBAG_ADMIN_TOKEN` | Optional Bearer token protecting admin endpoints (`/api/vendor/mode`, `/api/proxy/mode`, `/api/surgery/*`, `/api/demo/reset`, `/api/policy`, `/api/audit`, `/api/shadow/*`) via constant-time comparison |
| `PUBLIC_DEMO_READONLY_POLICY` | Set `true` on shared public demos without `AIRBAG_ADMIN_TOKEN` to lock `PUT /api/policy` (`403 DEMO_POLICY_LOCKED`) |
| `TRUST_PROXY` | Trusted reverse-proxy subnets (e.g. `loopback,uniquelocal,linklocal,100.64.0.0/10` in [`render.yaml`](./render.yaml)) |
| `PORT`, `VENDOR_PORT` | Override default ports (`3100` / `4100`) |

## Observability & SDK

- **Prometheus metrics:** `GET /metrics` exposes request counts by caller version, shimmed/blocked counters, active/retired shims, open issues, dead letters, `p99` overhead, active mode, and `airbag_llm_hot_path_calls_total 0`.
- **In-process post-HMAC webhook guard:** `src/sdk/webhook-hook.ts` (`PostHmacWebhookGuard`, `verifyHmacSha256Signature`) verifies raw upstream HMAC-SHA256 signatures *before* parsing or transforming JSON so vendor signing secrets never leave your application.
- **Persistence:** Atomic JSON state snapshots saved to gitignored `.airbag-state/state-snapshot.json` survive server restarts cleanly.

## Verification & Quality Docs

```bash
npm run typecheck      # 0 errors (root + demo-checkout)
npm run test:serial    # 31 test suites, 154 tests (unit, fuzz, security, UI, soak, E2E)
npm run test:checkout  # 6 standalone consumer contract tests
npm run test:coverage  # V8 coverage report across src/
npm run bench          # 500-req steady-state latency benchmark
npm audit --omit=dev   # 0 known vulnerabilities
```

- Capability map & module specs: [`spec/capability-map.md`](./spec/capability-map.md)
- Quality bar & floor guard: [`CONSTRAINTS.md`](./CONSTRAINTS.md)
- Hackathon pitch, Round 1–3 playbook & Q&A: [`docs/HACKATHON-PITCH.md`](./docs/HACKATHON-PITCH.md)
- Render Docker blueprint: [`render.yaml`](./render.yaml)
- 10-round QA & hardening report: [`docs/QA-ROUNDS-1-TO-10-REPORT.md`](./docs/QA-ROUNDS-1-TO-10-REPORT.md)
- CI pipeline: [`.github/workflows/ci.yml`](./.github/workflows/ci.yml)
