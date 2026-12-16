# Automated Tests (`TESTS.md`)

All automated unit tests run via Vitest (`npm run test`). End-to-end browser and responsive checks run via Playwright (`npm run test:e2e`).

## Running Tests

```bash
npm run test       # Run all Vitest unit tests (12 assertions across 3 suites)
npm run test:e2e   # Run Playwright desktop & mobile E2E checks (requires build)
```

---

## Test Inventory

### 1. `tests/unit/cost-engine.test.ts` (6 tests)
1. **Baseline cost calculation:** Verifies exact token-to-dollar math from published per-1M rates (`gpt-4o`).
2. **Non-double-counting sequential lever identity:** Proves `modelDowngradeUsd + promptCachingUsd + batchPricingUsd + routingUsd === currentMonthlyUsd - postOptimizationMonthlyUsd` when all four levers trigger together.
3. **Caching on target model only:** Proves prompt caching savings are calculated on the downgraded replacement model—never inflated using the replaced frontier model's price.
4. **Batch discount on post-cache spend:** Proves Batch API discounts apply only to remaining post-cache spend rather than uncached gross spend.
5. **Quality requirement guardrail (`must_stay_frontier`):** Ensures frontier-only workloads never downgrade to compact tiers or apply 30% routing splits.
6. **Threshold band honesty (`high` vs `minimal`):** Verifies `>= $1,000/mo` flags `high` with 20% Meterline projection and `< $50/mo` flags `minimal` without inventing savings.

### 2. `tests/unit/intake-validation.test.ts` (4 tests)
1. **Valid AI intake JSON + slug normalization:** Validates structured LLM output against `PlainEnglishIntakeOutputSchema` and flags normalized fallback slugs in `inferredFields`.
2. **Malformed LLM output rejection:** Confirms invalid providers, negative volumes, and out-of-range ratios throw Zod validation errors (triggering manual fallback).
3. **2,000-character input ceiling:** Confirms oversized plain-English descriptions fail `PlainEnglishIntakeRequestSchema`.
4. **Hard `$5.00/day` AI spend guard:** Confirms `assertAndReserveAiBudget` throws `BudgetExceededError` once daily spend hits `$5.00`.

### 3. `tests/unit/public-sanitization.test.ts` (2 tests)
1. **Public report projection PII stripping:** Confirms `toPublicReportProjection` removes storage internals, `intakeMode`, and any email/company metadata.
2. **Per-IP sliding-window rate limiter:** Verifies exceeding configured request thresholds throws `RateLimitError` with `Retry-After` seconds.

### 4. `tests/e2e/smoke.spec.ts` (3 browser suites × desktop + mobile)
1. **Landing page & overflow check:** Confirms `/` renders cleanly without horizontal overflow and navigates to `/analyze`.
2. **End-to-end report flow:** Loads preset in `/analyze`, submits to `/api/reports`, verifies `/results/[id]` metrics, and navigates to PII-stripped `/report/[id]`.
3. **Public report, tablet layout, legal routes & OG image:** Confirms `/analyze`, `/results/demo-support-saas`, `/report/demo-support-saas`, `/privacy`, and `/terms` return HTTP 200 without tablet overflow (`768px`) and `/api/og/demo-support-saas` returns a valid `image/png`.
