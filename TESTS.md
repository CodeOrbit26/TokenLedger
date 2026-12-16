# Automated Tests (`TESTS.md`)

All automated unit tests run via Vitest (`npm run test`). End-to-end browser and responsive checks run via Playwright (`npm run test:e2e`).

## Running Tests

```bash
npm run test       # Run all Vitest unit tests (29 tests across 4 suites)
npm run test:e2e   # Run Playwright desktop & mobile E2E checks (requires build)
```

---

## Test Inventory

### 1. `tests/unit/cost-engine.test.ts` (13 tests including 120-case property-based invariant sweep)
1. **Input cost calculation:** Verifies exact input token math (`requests * avgInputTokens / 1M * inputRate`).
2. **Output cost calculation:** Verifies exact output token math (`requests * avgOutputTokens / 1M * outputRate`).
3. **Combined workload & reproducibility:** Verifies multi-line aggregation, savings percentage, and deterministic reproducibility under `2026-12-16.v1`.
4. **Model downgrade calculation:** Confirms cheapest eligible replacement respects task quality requirements.
5. **Prompt caching conditions:** Enforces minimum token floors (e.g., Haiku 4,096-token floor), cache write vs. read ratios, and multi-request reuse (`>=2`).
6. **Batch calculation & unsupported exclusion:** Computes batch savings on post-cache spend and returns `$0` when a provider lacks Batch API support.
7. **Routing calculation:** Models conservative 30% easy-request split and disables routing under `must_stay_frontier`.
8. **Committed-capacity calculation:** Applies explicit 20% Meterline discount strictly to remaining spend.
9. **Missing/unavailable pricing handling:** Excludes unavailable pricing records cleanly without fabricating estimates.
10. **Quality eligibility, context limits & pricing conditions:** Enforces context bounds, excludes restricted edge models (`ministral-3b-2512`) from `code_generation`/`agentic_multi_step`, and excludes `deepseek-flash-offpeak` when `batchEligibleShare < 0.8`.
11. **Double-counting prevention:** Confirms monotonic stage waterfall and `sum(core levers) === current - optimized`.
12. **Boundary conditions:** Covers zero output tokens, single-call non-cacheability, and Haiku `>100K` 5x long-context pricing tier.
13. **Property-based invariant sweep:** Tests 120 seeded randomized workloads verifying non-negativity, bounds, monotonic stage costs, and conservation of savings.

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

### 4. `tests/unit/public-sanitization.test.ts` (5 tests)
1. **Public report projection PII stripping:** Confirms `toPublicReportProjection` removes storage internals, `intakeMode`, and any email/company metadata.
2. **Per-IP sliding-window rate limiter:** Verifies exceeding configured request thresholds throws `RateLimitError` with `Retry-After` seconds.
3. **Spam honeypot & bounded JSON size:** Confirms populated honeypot fields fail `LeadCaptureSchema` and oversized payloads (>64 KB) return `413 PAYLOAD_TOO_LARGE`.
4. **Duplicate lead capture idempotency:** Verifies repeated email submissions for the same report suppress duplicate records and outbound email spam cleanly.
5. **Deterministic recalculation:** Confirms `recalculateReportFromExisting` produces a new versioned report from stored input lines.

### 5. `tests/e2e/smoke.spec.ts` (3 browser suites × desktop + mobile)
1. **Landing page & overflow check:** Confirms `/` renders cleanly without horizontal overflow and navigates to `/analyze`.
2. **End-to-end wizard, 5-KPI dashboard, share dialog, lead capture & PII-free public link:** Exercises AI fallback, provider/model selection, multi-workload actions, reload persistence, confirmation gate, 5 KPI cards, expandable assumptions, share modal, email lead capture, and verifies `/report/[id]` strips `email` and `companyName`.
3. **Public report, OG/Twitter metadata, tablet layout, legal routes & OG image:** Confirms `/analyze`, `/results/demo-support-saas`, `/report/demo-support-saas`, `/privacy`, and `/terms` return HTTP 200 without tablet overflow (`768px`), verifies `og:image` + `twitter:card` tags, and validates `image/png` from `/api/og/demo-support-saas`.
