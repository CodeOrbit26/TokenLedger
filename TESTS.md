# Automated Tests (`TESTS.md`)

Unit and security tests run with **Vitest** (`14` files, `88` tests). End-to-end browser and responsive checks run with **Playwright** (`3` test specs executed across Desktop Chromium and Mobile Pixel 5 = `6` runs).

## How to Run

```bash
npm run test       # Run all 14 Vitest unit test files (88 tests)
npm run test:e2e   # Run Playwright desktop + mobile suites (6 runs; requires build)
npm run verify     # Run lint + typecheck + Vitest + production build
```

---

## Unit & Integration Test Inventory (`tests/unit/`)

### 1. `tests/unit/cost-engine.test.ts` (13 tests — core engine & non-double-counting)
1. Calculates input cost strictly from monthly requests and average input tokens.
2. Calculates output cost strictly from monthly requests and average output tokens.
3. Calculates combined multi-line workload totals and savings percentage reproducibly.
4. Selects cheapest eligible model downgrade without breaching quality tier.
5. Enforces prompt caching minimum token floors, cache write rates, and multi-request reuse.
6. Computes batch savings strictly on remaining post-cache spend and excludes unsupported providers.
7. Models conservative 30% routing split and disables routing when `must_stay_frontier` is set.
8. Calculates explicit 20% Meterline committed capacity on remaining spend only.
9. Handles unavailable/missing pricing cleanly without fabricating estimates.
10. Enforces quality eligibility, restricted task bans, and context window bounds.
11. **Non-double-counting proof:** guarantees monotonic intermediate stages and conserved totals across sequential levers.
12. Handles boundary conditions: zero output tokens, single call, and Haiku `>100K` 5x tier.
13. Property-based invariants across 120 seeded workloads (conservation, bounds, monotonicity).

### 2. `tests/unit/optimization-strategies.test.ts` (7 tests)
1. Computes independent vs. combined savings across all 7 optimization strategies without double-counting.
2. Never fabricates token or output reduction when the user did not opt in.
3. Applies DeepSeek off-peak window distribution cleanly without fake Batch API overlap.
4. Enforces multi-criteria filters: tool calling, latency SLA, modalities, and `unverified` quality gating.
5. Supports deterministic FX conversion with explicit disclaimer for non-USD currencies.
6. Computes exact post-cache output optimization savings without underestimating untouched output spend.
7. Never routes easy traffic to `unverified`-tier compact models.

### 3. `tests/unit/intake-validation.test.ts` (11 tests — LLM output validation & Gemini guards)
1. Preserves `explicit`, `inferred`, and `missing` field provenance without inventing token counts.
2. Normalizes unknown model aliases to provider baseline and marks `modelSlug` as `inferred`.
3. Rejects malformed or out-of-range LLM JSON against the Zod schema.
4. Returns `AI_DISABLED` cleanly when `GEMINI_API_KEY` is unset and exposes only boolean status.
5. Calls the official Google Gemini SDK with structured JSON schema and usage accounting.
6. Fails cleanly without retrying on invalid `GEMINI_API_KEY` (`400`/`403`) and redacts keys in logs.
7. Exposes `createGeminiAdapter` cleanly for custom model overrides.
8. Handles LLM timeouts gracefully and falls back without crashing.
9. Retries once on transient provider error and falls back cleanly if retries exhaust.
10. Enforces the 2,000-character plain-English input ceiling.
11. Blocks AI intake calls once the `$5.00/day` safety spend cap is reached.

### 4. `tests/unit/intake-route.test.ts` (5 tests)
1. Never masks non-JSON gateway/server errors as generic network errors.
2. Maps fallback reasons to distinct actionable alerts while preserving `AI_DISABLED` copy.
3. Distinguishes `AbortError` timeout from real network failure.
4. Does not fail a successful Gemini parse when telemetry event logging fails.
5. Returns `400 VALIDATION_ERROR` for short input without invoking Gemini.

### 5. `tests/unit/personal-gemini-key.test.ts` (7 tests)
1. Never stores, logs, or returns the personal key on a successful single-use request and charges `$0` to the shared cap.
2. Does not retry automatically when a personal key encounters HTTP `429` or `503`.
3. Rejects invalid personal keys with safe redacted error and never echoes key characters.
4. Rejects keys passed in URL query parameters (`400`) and blocks cross-site requests (`403`).
5. Still enforces per-IP rate limiting on personal-key requests.
6. Surfaces personal-key recovery option when shared Gemini returns `RATE_LIMITED`, `BUDGET_EXCEEDED`, `AI_DISABLED`, or `PROVIDER_ERROR`.
7. Redacts `x-gemini-api-key` headers and `AIza...` strings in the structured logger.

### 6. `tests/unit/pricing-catalog.test.ts` (5 tests)
1. Validates all 9 providers, 35 models, and official pricing snapshots with zero schema defects.
2. Distinguishes `null` unavailable pricing cleanly from zero-cost endpoints.
3. Resolves canonical model aliases transparently and reflects corrected Mistral Large 4 rates.
4. Applies regional residency multipliers and DeepSeek Off-Peak window blending.
5. Records immutable `PricingChangeLog` diffs without overwriting prior snapshot versions.

### 7. `tests/unit/workload-form-validation.test.ts` (4 tests)
1. Provides verified models across all 9 required providers without fabricated tiers.
2. Rejects missing or `null` token counts and request volumes.
3. Rejects invalid boundary values (negative requests, `>100%` cache share, empty label).
4. Validates multiple workloads independently and catches provider-model mismatches.

### 8. `tests/unit/importers.test.ts` (5 tests)
1. Parses standard CSV workload tables accurately and tracks explicit vs. estimated fields.
2. Parses JSON workloads with alias normalization and rejects unrecognized models.
3. Imports OpenAI and Anthropic billing CSVs with 30-day normalization and provenance.
4. Imports AWS Bedrock CUR CSV exports and marks proportionally derived requests as estimated.
5. Handles read-only OpenAI Usage API sync accurately and rejects unsupported providers cleanly.

### 9. `tests/unit/public-sanitization.test.ts` (5 tests)
1. Strips internal storage and intake fields when projecting a public report.
2. Enforces per-IP sliding-window rate limits with `Retry-After` seconds.
3. Rejects spam honeypot submissions and oversized payloads.
4. Handles duplicate lead captures idempotently without failing when email is unconfigured.
5. Recalculates an existing report deterministically from its stored input lines.

### 10. `tests/unit/security-and-routes.test.ts` (6 tests)
1. Encrypts and decrypts secrets cleanly with `AES-256-GCM` and rejects tampered ciphertext.
2. Ignores forged client-submitted pricing or totals and computes authoritative math server-side.
3. Enforces owner authorization on share revocation and returns `410 Gone` once revoked.
4. Streams CSV & JSON exports cleanly and escapes spreadsheet formula/comma cells.
5. Reports live health telemetry, integration status, and `X-Response-Time-Ms` header.
6. Serves pricing catalog with weak ETag, SWR cache headers, and `304 Not Modified`.

### 11. `tests/unit/supabase-server.test.ts` (7 tests)
1. Classifies `SUPABASE_URL` syntax issues without echoing raw values.
2. Returns `null` cleanly when Supabase is unconfigured.
3. Reports partial configuration without falling back silently or leaking secrets.
4. Returns `503` JSON diagnostics on `/api/health` and prevents empty `500` body for invalid `SUPABASE_URL`.
5. Serves `demo-support-saas` without crashing and returns `502` (not `404`/`500`) for real lookups when `SUPABASE_URL` is malformed.
6. Initializes cleanly when `SUPABASE_URL` is a valid `https://` URL.
7. Returns `404` (not `500`) for missing report ID when Supabase is unconfigured.

### 12. `tests/unit/migration-blockers.test.ts` (4 tests)
1. Accepts `USD`, `EUR`, `GBP`, and `INR` report persistence and rejects invalid currencies.
2. Ensures all 9 providers have matching SQL `pricing_sources` and honest carry-forward provenance.
3. Upserts `pricing_sources` before `pricing_snapshots` with `ignoreDuplicates` so existing snapshots stay intact.
4. Reports Supabase errors explicitly and never silently falls back to local storage.

### 13. `tests/unit/service-role-grants-migration.test.ts` (4 tests)
1. Verifies chronological ordering after `202612190003` as the 10th migration.
2. Grants only least-privilege access to `service_role` and touches no RLS or client roles.
3. Omits unnecessary `UPDATE`/`DELETE` on append-only and read-only tables.
4. References only tables, views, and sequences declared in preceding migrations.

### 14. `tests/unit/workbench-telemetry.test.ts` (5 tests)
1. Computes live baseline telemetry accurately across valid workload lines while ignoring incomplete lines.
2. Handles zero valid lines cleanly without `NaN` or negative numbers.
3. Applies regional multipliers in draft telemetry consistently with engine baseline calculation.
4. Builds the verified provider matrix with authentic pricing bounds.
5. Formats cost per request and chart axis USD without losing low-spend resolution.

---

## End-to-End Browser Tests (`tests/e2e/smoke.spec.ts` — 3 specs × Desktop & Mobile = 6 runs)

1. Landing page renders key sections, interactive tabs/filters/FAQ, and zero horizontal overflow or console errors.
2. Multi-step wizard, zero sign-in check, `/login` redirect, anonymous `/settings` & inline ephemeral personal Gemini key fallback (verifying `x-gemini-api-key` header and zero storage/cookie/URL leakage), results 5-KPI dashboard, recalculation, share dialog, assumptions, lead capture, and public report work end-to-end.
3. Responsive layouts (`1440`, `1280`, `1024`, `768`, `390`, `360`), edit workload round-trip, task filtering, OG/Twitter metadata, and dynamic PNG image resolve cleanly.
