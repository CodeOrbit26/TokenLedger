# Automated Tests (`TESTS.md`)

All automated unit tests run via Vitest (`npm run test`). End-to-end browser and responsive checks run via Playwright (`npm run test:e2e`).

## Running Tests

```bash
npm run test       # Run all Vitest unit tests (19 tests across 4 suites)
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

### 2. `tests/unit/intake-validation.test.ts` (7 tests)
1. **Three-state provenance preservation (`explicit` / `inferred` / `missing`):** Verifies nullable unmentioned token counts remain `null` and classified `missing` instead of invented.
2. **Unknown model alias normalization:** Confirms unknown slugs normalize to provider baseline and mark `modelSlug` as `inferred`.
3. **Malformed LLM output rejection:** Confirms invalid providers, negative volumes, and out-of-range ratios throw Zod validation errors.
4. **LLM timeout handling:** Confirms `TimeoutError` aborts cleanly and returns `"TIMEOUT"` manual fallback.
5. **Limited retry & provider failure fallback:** Verifies `maxRetries: 1` recovers on transient `503` or returns `"PROVIDER_ERROR"` fallback when retries exhaust.
6. **2,000-character input ceiling:** Confirms oversized plain-English descriptions fail `PlainEnglishIntakeRequestSchema`.
7. **Hard `$5.00/day` AI spend guard:** Confirms `assertAndReserveAiBudget` throws `BudgetExceededError` once daily spend hits `$5.00`.

### 3. `tests/unit/workload-form-validation.test.ts` (4 tests)
1. **Six-provider tier coverage:** Verifies OpenAI, Anthropic, Google, Mistral, DeepSeek, and Groq each expose flagship, mid-tier, and smallest models.
2. **Missing token counts:** Confirms `null` token counts fail submission validation until entered or explicitly baselined.
3. **Invalid boundary values:** Confirms negative requests, zero input tokens, empty labels, and >100% shares fail Zod validation.
4. **Multi-workload validation & catalog mismatch:** Validates multi-line submissions and catches provider/model mismatches.

### 4. `tests/unit/public-sanitization.test.ts` (2 tests)
1. **Public report projection PII stripping:** Confirms `toPublicReportProjection` removes storage internals, `intakeMode`, and any email/company metadata.
2. **Per-IP sliding-window rate limiter:** Verifies exceeding configured request thresholds throws `RateLimitError` with `Retry-After` seconds.

### 5. `tests/e2e/smoke.spec.ts` (3 browser suites × desktop + mobile)
1. **Landing page & overflow check:** Confirms `/` renders cleanly without horizontal overflow and navigates to `/analyze`.
2. **Multi-step wizard, AI fallback, multi-workload actions, reload persistence & confirmation gate:** Exercises empty initial intake, example insertion, AI fallback, provider/model radio selection, add/duplicate/collapse/expand lines, `page.reload()` persistence, required assumption confirmation checkbox, and `/results/[id]` → `/report/[id]` navigation.
3. **Public report, tablet layout, legal routes & OG image:** Confirms `/analyze`, `/results/demo-support-saas`, `/report/demo-support-saas`, `/privacy`, and `/terms` return HTTP 200 without tablet overflow (`768px`) and `/api/og/demo-support-saas` returns `image/png`.
