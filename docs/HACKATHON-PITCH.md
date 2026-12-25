# Airbag + Surgery — KitBreeze Hackathon Winning Playbook

> **Pitch Positioning:** **Deterministic Zero-Downtime API Drift Defense + Compiler-Verified Two-Phase Surgery** (not *"AI that auto-fixes APIs"*).

---

## 1. Round 1 Competitor Case Study (`competitor.kitbreeze.com`)

Track these three public pricing pages on `competitor.kitbreeze.com` to frame the market gap cleanly:

| Competitor | Verified 2026 Pricing Model | Core Limitation vs. Airbag + Surgery |
|---|---|---|
| **Postman** (`postman.com/pricing`) | Free (`$0`, 1 user); Solo (`$9/mo` annual); Team (`$19/user/mo` annual, SSO add-on `+$6/user/mo`); Enterprise (`$49/user/mo` annual) | Design-time collections & monitors alert *after* an API breaks; does **not** heal live production traffic or open compiler-verified migration PRs |
| **Speakeasy** (`speakeasy.com/pricing`) | Free (`$0`, 1 SDK up to 50 methods); Pay-as-you-go usage meters (`$0.35/1M` tokens session storage, `$0.99/1M` risk scan, `$20/GiB` MCP egress); Custom Enterprise | Requires OpenAPI specs & SDK regeneration cycles; does **not** absorb unannounced runtime JSON drift or block HTTP-200 100× semantic money bugs at the proxy |
| **Kong Konnect** (`konghq.com/pricing`) | 30-day free trial; Plus from `$25/mo` serverless / `~$200/mo` hybrid / `~$500/mo` dedicated (`1M` reqs included, `~$200/1M` overage); Enterprise (`$30k+/yr`) | Heavy API gateway platform requiring custom plugin code; has no zero-OpenAPI cohort learner, deterministic 6-op shim synthesizer, or two-phase PR retirement |

**Your Wedge:** Zero-OpenAPI runtime protection (`0` LLM calls in the hot path, `p99 = 0.97 ms` across 500 local requests) paired with compiler-verified two-phase PRs that migrate caller TypeScript code and safely delete the temporary shim after a 14-day zero-v1 drain.

---

## 2. Round 2 — 90-Second LinkedIn Video Script

- **0:00–0:15 (Hook):** *"When a payment vendor silently renames `user_phone` to `customer_mobile`, OpenAPI linters only warn you in CI—production still crashes. And if they return HTTP 200 with `4999` instead of `49.99`, JSON Schema says 200 OK and bills your customer 100×."*
- **0:15–0:35 (Live Act 0 & Act 1):** Open the deployed HTTPS URL and click **Run 4-Act Demo** (or step manually):
  - Baseline `$49.99 USD` and `¥7500 JPY` pass with zero false alarms.
  - Flip vendor to **v2 Structural Break** → Airbag learns from frozen cohorts (zero OpenAPI spec), compiles a 6-op non-Turing DSL rule, and heals traffic in-flight with `X-Airbag-Transform-Id` and **0 LLM calls**.
- **0:35–0:55 (Live Act 2):** Flip to **v2.1 Silent 100× Bug** → Airbag catches the currency-stratified magnitude jump (`49.99 → 4999`), refuses to guess `/100`, returns `HTTP 422` + `X-Airbag-No-Retry: true` (preventing double charges), and opens **1 deduplicated Issue**.
- **0:55–1:20 (Live Act 3 — Two-Phase Surgery):** Show **Two-Phase Surgery** tab:
  - **PR #1** updates caller TypeScript in an isolated `git worktree`, passes real `tsc --noEmit` + deterministic **Anti-Gaming Gate** (blocks `as any`, `@ts-ignore`, test deletions), and adds `X-Airbag-Schema-Version: v2` for zero-downtime dual-mode pods.
  - After 14-day zero-v1 drain, **PR #2** deletes the temporary shim manifest—zero permanent tech debt.
- **1:20–1:30 (Close):** *"Zero LLM latency on the hot path, zero silent money bugs, zero permanent shims. Tagging `@KitBreeze` — live demo link in comments."*

---

## 3. Official 6-Slide PPT Structure (Round 3)

1. **Slide 1 — Title & Team:** **Airbag + Surgery** — *Deterministic Runtime API Drift Defense + Compiler-Verified Two-Phase Migration*.
2. **Slide 2 — The Problem:** Silent vendor payload breaks cause outages; HTTP-200 semantic shifts (`$49.99 → $4999` cents, `s → ms` timestamps) bypass schema validators; emergency proxy hacks become permanent tech debt.
3. **Slide 3 — Our Solution:** A zero-LLM runtime proxy (non-Turing 6-op YAML DSL) absorbs safe structural drift in `< 3 ms p99`, blocks unsafe semantic shifts fail-closed (`422` + `No-Retry`), and triggers two-phase Surgery PRs.
4. **Slide 4 — How It Works (Architecture):**
   - *Hot Path (`0` LLM):* Fastify Proxy → Frozen Cohort Drift Detector (currency-stratified MAD / epoch range) → 6-Op DSL (`unwrap`, `rename`, `move_path`, `pick`, `route_map`, `default_null_opt`) → `X-Airbag-Transform-Id`.
   - *Control Plane & Surgery:* Deduplicated Issue Bot → Isolated `git worktree` → TypeScript Compiler API AST migration + `tsc --noEmit` + Anti-Gaming Gate → PR #1 (`X-Airbag-Schema-Version: v2`) → 14d Drain Gate → PR #2 shim deletion.
   - *Security & Observability:* 21-vector SSRF guard, Luhn PAN/PII tokenizer, hash-chained Audit Log, Prometheus `/metrics`, `PostHmacWebhookGuard`, `McpDriftGuard`.
5. **Slide 5 — Why We Are Different (Moat):**
   - vs. Postman/Optic: runtime healing, not just CI alerts.
   - vs. AI-wrapper auto-fixers: `0` LLM calls in production hot path (`p50 = 0.21 ms`, `p99 = 0.97 ms`), refuses to guess on financial amounts, and blocks agent shortcuts via the Anti-Gaming Gate.
   - vs. API Gateways: zero-OpenAPI baseline learning + automatic PR #2 retirement of temporary shims.
6. **Slide 6 — Impact, Verification & Vision:**
   - Verified engineering bar: **30 root test suites (`146` tests) + `6` consumer tests**, `0` TS errors, `0` production `npm audit` vulnerabilities, live Render Docker deployment.
   - Commercial model: Open-core CLI/proxy + SaaS Control Plane for GitHub/GitLab multi-repo fleet surgery and MCP tool-schema drift protection (`McpDriftGuard`).

---

## 4. Judge Day Operations & Q&A Counters

- **Cold-Start Mitigation:** Ping `GET /api/health` 5 minutes before judging (or set a free 10-minute UptimeRobot monitor) to prevent Render free-tier spin-up delays.
- **Shared Demo Hygiene:** `PUBLIC_DEMO_READONLY_POLICY=true` locks `PUT /api/policy` on the public demo (`403 DEMO_POLICY_LOCKED`), while the top-bar **Reset Demo** and **Run 4-Act Demo** buttons let every judge start cleanly in one click.
- **Three High-Leverage Q&A Counters:**
  1. *"Why 0 LLM in the hot path?"* → Deterministic 6-op DSL guarantees bounded termination, `0.39 ms` median overhead, zero token bills per request, and zero prompt-injection surface on live traffic.
  2. *"What if an API requires HMAC verification or AI tool calls?"* → `src/sdk/webhook-hook.ts` (`PostHmacWebhookGuard`) verifies raw upstream HMAC-SHA256 before parsing JSON (zero secret custody), and `src/sdk/mcp-drift-guard.ts` (`McpDriftGuard`) catches silent `{}` AI/MCP tool-schema drift.
  3. *"How do you prevent an LLM patcher from cheating?"* → Every PR #1 passes real `tsc --noEmit`, secret-stripped child-process contract replay, and a deterministic `Anti-Gaming Gate` rejecting `@ts-ignore`, `as any`, empty catches, and `tests/` edits.
