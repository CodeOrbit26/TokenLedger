# TokenLedger — Production Readiness & Complete System Audit (`docs/PRODUCTION_AUDIT.md`)

**Audit Date:** 2026-12-17  
**Baseline Commit Inspected:** `3f7571262d47942c11b019ecb61cdcad6817aa18` (plus uncommitted local UI/UX files in working directory)  
**Repository Path:** `/Users/abhay/Desktop/My Personal/llm-cost-optimizer`  
**Audit Standard:** Zero fabricated pricing, capabilities, customer usage, integrations, or test results. Every classification reflects directly inspected files, SQL migrations, API routes, dependency trees, and live web verification against provider documentation.

---

## Executive Summary

The existing TokenLedger repository implements a working MVP workflow (`/` → `/analyze` → `/results/[id]` → `/report/[id]`) with Zod validation, a deterministic sequential calculation engine, 33 unit tests, 6 Playwright E2E tests, clean CI (`3f75712`), and a well-structured initial 8-table PostgreSQL schema with RLS (`supabase/migrations/202612160001..0004`).

However, elevating TokenLedger from a zero-login single-region MVP into a **production-grade LLM cost intelligence and optimization platform** reveals significant architectural, security, pricing-coverage, engine, UI/UX, and operational readiness gaps documented below.

| Severity | Finding Count | Core Theme |
| :--- | :---: | :--- |
| **CRITICAL** | 4 | Outdated/incomplete pricing catalog & missing ingestion history, in-memory serverless rate/budget state, absence of auth/sharing consent/settings, unverified live Postgres/OpenAI/Resend credentials |
| **HIGH** | 6 | Rejected warm-white/pine palette + no dark theme, narrow intake (no CSV/JSON/billing/provider sync), engine missing multi-currency/isolated lever math/capability ranking/benchmark scores, no PDF/CSV export or report revocation, missing Mumbai `bom1` Vercel config & API integration tests |
| **MEDIUM** | 4 | Missing model capabilities/modalities/regions in catalog, synthetic `deepseek-flash-offpeak` slug instead of window pricing tier, unused `@hookform/resolvers` dependency, Vitest CJS loader warning + `.example` domain placeholders |
| **LOW** | 2 | Unconsolidated root docs vs `docs/*`, unindexed/unlogged view/share audit events |

---

## Detailed Findings by Severity

### CRITICAL

#### C-1. Provider Pricing Catalog Is Incomplete, Contains Stale Rates, and Overwrites History
- **Where:** [src/lib/catalog/models.ts](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/src/lib/catalog/models.ts), [src/lib/catalog/pricing.ts](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/src/lib/catalog/pricing.ts), [supabase/migrations/202612160002_seed_catalog.sql](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/supabase/migrations/202612160002_seed_catalog.sql), [src/lib/db/report-repository.ts](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/src/lib/db/report-repository.ts#L217-L345)
- **What Was Found:**
  1. **Missing Major Providers:** Only 6 providers exist (`openai`, `anthropic`, `google`, `mistral`, `deepseek`, `groq`). **AWS Bedrock**, **Together AI**, and **Fireworks AI** are completely absent.
  2. **Rate Divergence Checked Live on 2026-12-17:** `mistral-large-4` is hardcoded in `pricing.ts` and SQL seeds at `$1.36` input / `$4.18` output (`$0.14` cached), whereas official `mistral.ai` documentation lists **Mistral Large 4** at `$0.70` input / `$2.10` output (`$0.07` cached). `gpt-6.3-astra` / `gpt-6.1-terra` (OpenAI), `Gemini 3.8 Flash` promo tier (Google), and `Nova / Bedrock regional rates` (AWS) are not represented.
  3. **Destructive Seed Updates & No Change Log:** `202612160002_seed_catalog.sql` runs `ON CONFLICT (model_id) WHERE is_current = true DO UPDATE`, silently overwriting previous current rows instead of appending immutable snapshot versions (`PricingSnapshot`), tracking `PricingSource` / `PricingChangeLog`, or preserving historical snapshot IDs on reports.
  4. **Historical Snapshot Pinning Bug in DB Reads:** `getReportByPublicId()` in [report-repository.ts](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/src/lib/db/report-repository.ts#L312-L315) ignores stored pricing versions and hardcodes `pricingVersion: PRICING_VERSION` and `calculationVersion: "engine-v3.0"` on every DB read.
- **Required Fix:** Build normalized `PricingProvider`, `PricingModel`, `PricingSnapshot`, `PricingSource`, `PricingChangeLog` entities + immutable DB migrations, live-verified 9-provider catalog (marking unverified fields `null`/`unavailable`), controlled ingestion & validation pipeline, and snapshot-pinned report persistence.

#### C-2. Rate Limiting and Daily `$5` AI Spend Guard Rely on Process-Local Memory in Serverless Environments
- **Where:** [src/lib/security/rate-limit.ts](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/src/lib/security/rate-limit.ts), [src/lib/security/spend-guard.ts](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/src/lib/security/spend-guard.ts), [src/lib/security/ip.ts](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/src/lib/security/ip.ts)
- **What Was Found:**
  1. `checkRateLimit()` tracks request timestamps in a process-local `Map` (`buckets`). In Vercel serverless isolates, limits reset on cold starts and fail to enforce global bounds across concurrent instances.
  2. `assertAndReserveAiBudget()` queries Supabase `report_events`, yet in-flight reservation and reconciliation happen only in `memoryLedger`, allowing concurrent bursts across serverless lambdas to exceed the `$5.00/day` AI spend ceiling.
  3. `extractClientIp()` reads raw `x-forwarded-for` before checking platform-verified headers (`x-vercel-forwarded-for`).
- **Required Fix:** Implement atomic Supabase RPC / Postgres-backed distributed rate-limit and AI daily budget reservation functions (with safe local-memory fallback only in dev when Supabase is absent), plus platform-aware IP resolution.

#### C-3. No Authentication, Tenant Isolation, Explicit Share Consent, Report Revocation/Expiry, or `/settings`
- **Where:** Application-wide (`grep auth.` returned zero matches in `src/` and `supabase/`), [src/app/report/[id]/page.tsx](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/src/app/report/%5Bid%5D/page.tsx), [supabase/migrations/202612160004_public_report_view.sql](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/supabase/migrations/202612160004_public_report_view.sql)
- **What Was Found:**
  1. **Zero Authentication & Ownership Model:** No Supabase Auth integration, `users` profile sync, `user_id` tenant isolation on `workloads`/`reports`/`provider_connections`, or encrypted user provider API credential storage.
  2. **Unconsented Public Report Exposure:** Any generated `/results/[id]` identifier is automatically readable on public `/report/[id]` without explicit sharing opt-in (`is_public`), expiration timestamp (`expires_at`), or revocation (`revoked_at`).
  3. **`public_reports_view` Incomplete:** Migration `202612160004` does not filter `is_public = true` or non-expired/non-revoked reports.
  4. **Missing `/settings` Route:** No user profile management, connected provider API credential UI, data export, or account deletion workflow exists.
- **Required Fix:** Preserve zero-login anonymous instant analysis for first-time visitors while adding Supabase Auth optional sign-in (email magic link / password / session verification), strict RLS (`(select auth.uid()) = user_id`), explicit sharing consent + expiration + revocation controls, encrypted server-side credential vault (`AES-256-GCM` with server `ENCRYPTION_KEY`) for read-only provider usage sync, and full `/settings` route.

#### C-4. External Services (Supabase, OpenAI, Resend) Are Unconfigured and Untested Live in Workspace
- **Where:** `.env.example`, absent `.env.local`, [src/lib/db/report-repository.ts](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/src/lib/db/report-repository.ts#L24-L30)
- **What Was Found:** All external tests run against `.local-data` filesystem storage and mocked OpenAI/Resend adapters. Zero live Supabase PostgreSQL writes/RLS policies, live OpenAI JSON extraction calls, or live Resend email sends have been verified against provisioned credentials yet. Additionally, `.local-data` falls back to ephemeral `/tmp` in Vercel, which must fail closed or clearly warn in production if Postgres is missing.
- **Required Fix:** Document exact credential requirements clearly, add explicit health checks verifying DB connectivity & latency, add integration test suites with clean test adapters + RLS verification SQL scripts, and never claim live external credentials work unless genuinely connected and tested.

---

### HIGH

#### H-1. Rejected Visual Identity & Missing Light/Dark Theme Design System
- **Where:** [src/app/globals.css](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/src/app/globals.css), [src/lib/design-tokens.ts](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/src/lib/design-tokens.ts), [src/app/layout.tsx](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/src/app/layout.tsx)
- **What Was Found:** The current palette pairs warm paper `#fafaf7` with deep pine green `#0c5f50` and supports **light mode only** (`body` hardcodes `bg-[#fafaf7] text-[#141619]` across dozens of components). The user explicitly rejected this visual system and requested a disciplined **graphite, cool-neutral, and restrained high-contrast accent palette** supporting complete **light and dark themes**, distinctive technical typography, crisp data density, and rebuilt pages (`Landing`, `Analyzer`, `Results`, `Reports`, `Settings`).

#### H-2. Narrow Workload Intake Formats & Missing Production Workload Dimensions
- **Where:** [src/components/analyze/workload-workbench.tsx](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/src/components/analyze/workload-workbench.tsx), [src/lib/schemas/workload.ts](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/src/lib/schemas/workload.ts)
- **What Was Found:**
  1. Only manual form entry and natural-language parsing exist. Missing **CSV upload**, **JSON workload import**, **provider billing export parsing** (e.g., OpenAI Usage/Costs CSV, Anthropic Usage CSV, AWS Bedrock CUR/Cost CSV), and **authenticated read-only provider usage sync** (for OpenAI / Anthropic / Groq / AWS where billing/usage endpoints exist, with honest documentation where providers lack usage APIs).
  2. Missing required input fields: **explicit cached input tokens/month** (alongside prefix hit ratio), **required latency SLA (`maxLatencyMs`)**, **minimum required context window**, **currency selector**, **traffic distribution** (`peak` vs `offPeak`, realtime vs async), and provenance labels distinguishing `user_provided`, `imported_billing`, `estimated`, and `verified_provider`.

#### H-3. Deterministic Cost Engine Lacks Multi-Currency, Standalone Lever Deltas, Token/Output Reduction, and Audit Traces
- **Where:** [src/lib/engine/baseline.ts](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/src/lib/engine/baseline.ts), [src/lib/engine/levers.ts](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/src/lib/engine/levers.ts), [src/lib/engine/aggregator.ts](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/src/lib/engine/aggregator.ts)
- **What Was Found:**
  1. Locked to `USD` only; no verified currency conversion with explicit FX rates/dates.
  2. Only calculates sequential cumulative cascade savings — lacks **independent per-strategy standalone savings deltas** across all 7 requested strategies (`model routing`, `prompt caching`, `batch processing`, `token reduction`, `model downgrade`, `output length optimization`, `workload distribution`) alongside combined non-double-counted savings.
  3. Lacks structured per-calculation **audit trail records** (`originalInputs`, `pricingSnapshot`, `formula`, `intermediateValues`, `finalResult`, `timestamp`, `calculationVersion`) persisted with reports.
  4. `getReportByPublicId()` recalculates `stageCosts` from rounded values on read, risking `$0.01` rounding discrepancies against `baseline.ts`.

#### H-4. Recommendation Engine Uses Single-Metric Cost Sorting Without Capability, Latency, or Reliability Filtering
- **Where:** [src/lib/engine/eligibility.ts](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/src/lib/engine/eligibility.ts), [src/lib/catalog/quality-tiers.ts](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/src/lib/catalog/quality-tiers.ts), [src/lib/engine/comparison.ts](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/src/lib/engine/comparison.ts)
- **What Was Found:**
  1. Sorts candidates strictly by `baseCostUsd`; ignores **latency constraints**, **throughput**, **tool calling**, **structured JSON output**, **multimodal requirements** (`vision`/`audio`), and **deployment constraints** (open-weight vs managed US/EU residency).
  2. Uses `uniformTiers` defaults across many models rather than explicit verified per-capability metadata and honest `"unverified"` markers when public benchmarks do not exist.
  3. Lacks selectable ranking objectives (`cheapest_compatible`, `best_cost_quality`, `lowest_latency`, `keep_current_provider`) and structured trade-off breakdowns.

#### H-5. Missing Export Formats (CSV / Printable Audit Ledger), Revocation UI, and Authoritative Recalculation Safeguards
- **Where:** [src/components/results/results-dashboard.tsx](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/src/components/results/results-dashboard.tsx), [src/components/results/share-report-dialog.tsx](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/src/components/results/share-report-dialog.tsx)
- **What Was Found:** Users cannot export reports to CSV/JSON or clean print/PDF audit views, cannot revoke or set expiry on share links, and `report_events` never logs view/share/export actions.

#### H-6. Missing `vercel.json` Region Pinning (`bom1`), DB Health Latency Checks, and Route Integration Tests
- **Where:** Root repo (`vercel.json` absent), [src/app/api/health/route.ts](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/src/app/api/health/route.ts), `tests/`
- **What Was Found:** Vercel defaults to `iad1` instead of **Mumbai (`bom1`)** near Supabase `ap-south-1`. `/api/health` never executes a lightweight connectivity/latency probe, and no dedicated API route integration tests or performance p50/p95/p99 benchmarks exist.

---

### MEDIUM

#### M-1. Incomplete Model Schema & DeepSeek Synthetic Window Slug
- **Where:** [src/lib/catalog/models.ts](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/src/lib/catalog/models.ts#L264-L276), [src/lib/engine/eligibility.ts](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/src/lib/engine/eligibility.ts#L55-L60)
- **What Was Found:** `deepseek-flash-offpeak` is modeled as a separate catalog model rather than a workload-distribution / off-peak pricing rule on `deepseek-flash`. Models also omit `modalities`, `supportsToolCalling`, `supportsStructuredOutput`, `measuredLatencyMs` (or explicit `null` when unverified), `pricingUnit`, `effectiveDate`, and `lastVerifiedAt`.

#### M-2. Unused Dependencies Inflating Lockfile (`@hookform/resolvers`, `react-hook-form`, `ajv`)
- **Where:** [package.json](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/package.json#L18-L45)
- **What Was Found:** `react-hook-form` and `@hookform/resolvers` (which required pinning `ajv@8.20.0` in CI) are declared in `package.json` but zero imports exist under `src/` or `tests/`. Either wire `react-hook-form` genuinely where beneficial or document/prune cleanly after audit.

#### M-3. `.local-data/` Dev Artifacts & Vitest CJS Warning
- **Where:** `.local-data/reports/rep_*.json`, [vitest.config.ts](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/vitest.config.ts)
- **What Was Found:** Repeated E2E runs created 15 local report JSON files inside `.local-data/` (gitignored, safe, should clean before delivery), and `vitest.config.ts` triggers Node/Vite CJS loader deprecation noise (rename/handle cleanly via `vitest.config.mts`).

#### M-4. Placeholder `.example` Domains in Brand/Email Config
- **Where:** [src/config/brand.ts](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/src/config/brand.ts#L28-L29), [src/config/env.ts](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/src/config/env.ts#L11-L14)
- **What Was Found:** `supportEmail` (`hello@meterline.example`) and `RESEND_FROM_EMAIL` (`reports@example.com`) use non-routable RFC `.example` addresses; must surface setup verification warnings in `/api/health` and deployment docs until verified sender domain DNS is configured.

---

### LOW

#### L-1. Documentation Split Between Root Assignment Files and `docs/`
- **Where:** Root `*.md` vs `docs/`
- **What Was Found:** Canonical production deliverables requested in Phase 12 belong under `docs/` (`PRODUCTION_AUDIT.md`, `ARCHITECTURE.md`, `PRICING_DATA_SOURCES.md`, `SECURITY_AUDIT.md`, `PERFORMANCE_REPORT.md`, `DEPLOYMENT_GUIDE.md`, `TEST_REPORT.md`). Existing root files should remain preserved unless explicitly consolidated/linked cleanly.

#### L-2. Report Access Audit Events Underutilized
- **Where:** [supabase/migrations/202612160001_initial_schema.sql](file:///Users/abhay/Desktop/My%20Personal/llm-cost-optimizer/supabase/migrations/202612160001_initial_schema.sql#L187-L205)
- **What Was Found:** `report_events` defines `'report_viewed'` and `'public_report_shared'`, yet `report-repository.ts` only inserts `'report_created'`, `'lead_captured'`, `'ai_intake_parse'`, and `'ai_intake_fallback'`.

---

## Phased Remediation Plan

1. **Phase 1 — Product Identity & Cohesive Design System:** Replace `#fafaf7`/`#0c5f50` theme with a graphite / cool-neutral / electric-cobalt-slate restrained financial intelligence palette with full **Light + Dark** theme support, `Space Grotesk` / `Inter` + `JetBrains Mono` typography (`next/font`), CSS variables, design tokens, and rebuilt accessible core primitives.
2. **Phase 2 — Verified 9-Provider Pricing Intelligence Catalog & Ingestion Pipeline:** Add **AWS Bedrock**, **Together AI**, and **Fireworks AI** alongside corrected **OpenAI**, **Anthropic**, **Google Gemini**, **Mistral**, **DeepSeek**, and **Groq** verified pricing, `PricingProvider` / `PricingModel` / `PricingSnapshot` / `PricingSource` / `PricingChangeLog` domain types + SQL tables, snapshot history preservation, controlled verification/ingestion script & scheduled refresh endpoint, and unavailable-price exclusions.
3. **Phase 3 — Real Multi-Source Workload Intake:** Add **CSV upload**, **JSON workload import**, **provider billing CSV export parsers** (OpenAI, Anthropic, AWS Bedrock CUR), and **authenticated read-only usage sync** scaffolding, plus latency SLA, cached input tokens, traffic distribution (peak vs off-peak, realtime vs async), context requirements, currency selector, and 4-state provenance (`user_provided`, `imported_billing`, `estimated`, `verified_provider`).
4. **Phase 4 — Auditable Multi-Currency Cost Engine:** Compute input, output, cached read/write, batch, off-peak/regional, monthly/annual cost, cost per request, cost per 1M tokens, currency FX conversion (`USD`, `EUR`, `GBP`, `INR` with snapshot metadata), missing-price strict exclusion, and full serialized calculation audit traces.
5. **Phase 5 — Explainable Multi-Criteria Recommendation Engine:** Rank eligible models by `cheapest_compatible`, `best_cost_quality`, `lowest_latency`, or `keep_current_provider` using verified quality/capability/context/latency/tool/structured-output/multimodal/deployment filters, keeping unverified benchmarks marked `unverified`.
6. **Phase 6 — 7 Independent & Combined Optimization Strategies:** Measure standalone counterfactual effect AND sequential non-double-counting cascade savings across: Model Routing, Prompt Caching, Batch Processing, Token Reduction, Model Downgrade, Output Length Optimization, and Workload Distribution (peak/off-peak + Spot).
7. **Phase 7 — Complete Multi-Route Product Interface:** Rebuild `/` (Landing), `/analyze` (Multi-Source Workbench), `/results/[id]` (Financial Intelligence Dashboard + Audit Trace + CSV/JSON/Print Export), `/report/[id]` (Consent/Expiry/Revoked Public Reports), and new `/settings` (Profile, Encrypted Provider Connections, Data Export, Account Deletion) + optional Supabase Auth (`/login`).
8. **Phase 8–9 — Security, Integrity & Mumbai Low-Latency Architecture:** Add Supabase Auth ownership + RLS migrations, `AES-256-GCM` server-side credential encryption, Postgres-backed atomic rate-limiting & `$5/day` spend cap RPCs, parallelized DB queries, cache headers, and latency measurement telemetry.
9. **Phase 10–12 — Comprehensive Verification, `vercel.json` (`bom1`), Docs & Final Delivery:** Add pricing validation, engine counterfactual, API route, security/RLS, and multi-breakpoint E2E tests; execute latency & build verification; deliver all 7 `docs/*.md` deliverables and honest final report.
