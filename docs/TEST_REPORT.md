# TokenLedger — Automated Test & Verification Report (`docs/TEST_REPORT.md`)

**Execution Date:** 2026-12-17  
**Node / Toolchain:** Next.js 16.5.2 (Turbopack), TypeScript 5.9.3 (`strict: true`), ESLint 9.39.4, Vitest 5.1.2, Playwright 1.66.0

---

## 1. Automated Verification Commands & Results

| Check | Command | Latest Result | Scope Covered |
| :--- | :--- | :---: | :--- |
| **ESLint** | `npm run lint` | **PASS (0 errors)** | All files across `src/` and `tests/` |
| **TypeScript Strict** | `npm run typecheck` | **PASS (0 errors)** | Full `tsc --noEmit` check (`noUncheckedIndexedAccess`, `strict: true`) |
| **Vitest Unit & Security Suite** | `npm run test` | **PASS (9 files, 53/53 tests, 1.43s)** | Zero skipped or relaxed assertions |
| **Playwright E2E Suite** | `npm run test:e2e` | **PASS (6/6 tests, 20.0s)** | Desktop (`1280×720`) + Mobile (`Pixel 5`) + responsive `360px`–`1440px` against `next start` |
| **Production Build** | `npm run build` | **PASS (22 routes)** | Static & dynamic route bundles compiled cleanly via Turbopack |

---

## 2. Vitest Coverage Matrix (53 Tests Across 9 Files)

1. `tests/unit/pricing-catalog.test.ts` (**5 tests**): Validates 9 providers & 35 models, `null` unavailable price exclusion vs $0, canonical aliases (`gpt-6.2-astra -> gpt-6.3-astra`), corrected Mistral Large 4 (`$0.70/$2.10`), US regional multipliers, DeepSeek Off-Peak schedule mixing, and immutable `PricingChangeLog` diffs.
2. `tests/unit/cost-engine.test.ts` (**13 tests**): Input/output arithmetic, deterministic reproducibility, quality-tier gating, Anthropic Haiku 4,096 cache token floor & 5x >100K tier, Groq batch exclusion, 30% routing frontier lock, 20% Meterline committed capacity, zero-volume boundary, and sequential stage monotonicity.
3. `tests/unit/optimization-strategies.test.ts` (**5 tests**): Independent counterfactual vs combined savings across all **7 optimization strategies** (`model_downgrade`, `token_reduction`, `prompt_caching`, `output_length_optimization`, `batch_processing`, `workload_distribution`, `model_routing`), multi-criteria capability/modality/tool-calling/unverified-tier gating, honest latency SLA refusal when benchmarks are `null` + measured latency sorting, DeepSeek off-peak retention arithmetic, and `INR` FX conversion.
4. `tests/unit/importers.test.ts` (**5 tests**): Generic RFC-4180 CSV upload parsing, JSON export parsing & unrecognized model rejection, OpenAI & Anthropic billing CSV normalization with `imported_billing` vs `estimated` provenance, AWS Bedrock CUR token extraction, and mocked read-only OpenAI Usage API sync.
5. `tests/unit/intake-validation.test.ts` (**7 tests**): Nullable Zod extraction (`missing` vs `inferred`), max-retry timeout & error fallback safety, `$5/day` budget cap enforcement, and max input length checks.
6. `tests/unit/workload-form-validation.test.ts` (**4 tests**): 9-provider catalog structure, rejecting missing token counts/requests, multi-line limits, and example preset catalog alignment.
7. `tests/unit/workbench-telemetry.test.ts` (**4 tests**): Draft live spend telemetry, zero-request guards, 9-provider coverage matrix invariants, and sub-cent unit formatting.
8. `tests/unit/public-sanitization.test.ts` (**5 tests**): Public projection stripping of emails/company names/roles, idempotent lead capture handling, honeypot rejection, and rate-limit resets.
9. `tests/unit/security-and-routes.test.ts` (**5 tests**): AES-256-GCM encryption/decryption & tamper authentication failure, server-side tamper-resistant price recalculation ignoring forged client costs (`$45.00` authoritative output), owner edit-token share revocation (`403` unauthorized / `200` authorized / `410 Gone` post-revocation), CSV & JSON export route responses, and `/api/health` telemetry.

---

## 3. Playwright End-to-End Matrix (Desktop Chrome & Mobile Pixel 5)

Executed via `npm run test:e2e` against real `next start` server (`6/6 passed in 20.0s`):
- Landing page editorial layout, Summary/Cascade tabs, Open-Weight provider filter, FAQ toggle, CTA navigation.
- Complete `/analyze` 5-step flow: character counter, example template injection, AI fallback to manual entry, provider/model radio selection, add/duplicate/collapse/expand workloads, reload draft persistence, confirmation checkbox, POST `/api/reports` -> `/results/[id]` 5 KPIs, chart tabs, expandable assumptions, Recalculate trigger, Share dialog, Lead capture, and public `/report/[id]` PII verification.
- Multi-viewport layout checks (`1440×900`, `1280×800`, `768×1024`, `390×844`, `360×800`) across all 8 UI pages (`/`, `/analyze`, `/results/demo-support-saas`, `/report/demo-support-saas`, `/settings`, `/login`, `/privacy`, `/terms`) verifying zero horizontal overflow, plus CSV/JSON importer loading, Dark/Light `.dark` theme toggle, CSV export endpoint, `/api/health`, and PNG `/api/og/demo-support-saas`.

---

## 4. Untested External Services (Explicitly Pending Credentials)

- **Supabase PostgreSQL / Auth (`ap-south-1`):** Local `.env.local` has no live credentials; DB writes, RLS enforcement, GoTrue JWT validation, and Postgres RPCs (`check_and_increment_rate_limit`, `reserve_ai_daily_spend`) remain untested against a live remote database instance.
- **OpenAI Live Extraction / Usage Sync & Resend Delivery:** Tested via structured schema, retry, timeout, budget-cap, and mocked transport adapters; live vendor responses await production API keys.
