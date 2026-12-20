# TokenLedger — LLM Cost Optimizer

**TokenLedger** is a zero-login, deterministic LLM API cost optimizer built for AI startup founders, CTOs, engineering managers, and infrastructure engineers who pay for production model traffic. Describe workloads in plain English, import provider billing CSV/JSON exports, or build multi-line traffic profiles to model sequential savings across 9 providers and 35 models without double-counting. Results include a shareable public URL with PII stripped server-side and optional email saving once you have inspected your numbers.

- **Live Deployed URL:** https://tokenledger-theta.vercel.app
- **Demo Video Link:** `PENDING` *(Not yet recorded.)*
- **GitHub Repository:** https://github.com/CodeOrbit26/TokenLedger

---

## Screenshots

Captured directly from the live deployment (`https://tokenledger-theta.vercel.app`):

| Landing Page (`/`) | Workload Analyzer (`/analyze`) |
| --- | --- |
| ![Landing Page](docs/screenshots/01-landing.png) | ![Workload Analyzer](docs/screenshots/02-analyze.png) |

| Results Dashboard (`/results/demo-support-saas`) | Public Shareable Report (`/report/demo-support-saas`) |
| --- | --- |
| ![Results Dashboard](docs/screenshots/03-results.png) | ![Public Shareable Report](docs/screenshots/04-public-report.png) |

---

## Quick Start

### Prerequisites
- Node.js `>= 20.9` (verified locally on `v25.5.0`; CI runs Node `22`)
- npm `>= 10`

### Run Locally

```bash
npm install
cp .env.example .env.local   # Optional: local JSON fallback works without external keys
npm run dev                  # http://localhost:3000
```

### Verify & Test

```bash
npm run verify               # lint + typecheck + vitest (88 tests) + next build
npm run test:e2e             # Playwright desktop + mobile suites (6 runs; requires build)
```

Without Supabase credentials locally, reports persist atomically to `.local-data/reports/<publicId>.json` (git-ignored). Plain-English AI extraction requires `GEMINI_API_KEY` (or a temporary single-use personal key on `/settings` or `/analyze`); manual entry and CSV/JSON import work with AI disabled.

---

## Deployment (Vercel + Supabase PostgreSQL)

The live deployment runs on Vercel (`bom1`, Mumbai) paired with Supabase PostgreSQL (`ap-south-1`, Mumbai). `vercel.json` also schedules a weekly cron targeting `/api/pricing/refresh` (Monday `05:00 UTC`; note the route currently exports `POST` only).

1. **Apply the 10 sequential migrations** in [`supabase/migrations/`](./supabase/migrations/) via `npx supabase db push` (chronological order):
   - `202612160001_initial_schema.sql` — Core tables, constraints, indexes, and RLS policies.
   - `202612160002_seed_catalog.sql` — Base 6-provider model catalog seed.
   - `202612160003_seed_quality_tiers.sql` — Base per-task quality tier placements.
   - `202612160004_public_report_view.sql` — `security_invoker` PII-stripped public report view.
   - `202612170001_pricing_intelligence.sql` — `pricing_providers`, `pricing_sources`, immutable `pricing_snapshots` (`snap_2026_12_17_v1`, 9 providers / 35 models), and `pricing_change_logs`.
   - `202612170002_auth_security_reports.sql` — Share expiry/revocation columns, `user_profiles`, encrypted `provider_connections`, covering indexes, `check_and_increment_rate_limit`, and `reserve_ai_daily_spend` RPCs.
   - `202612190001_verified_pricing_and_security.sql` — Tightened RLS, `service_role`-only RPC grants, and `snap_2026_12_19_v1` (`gemini-3.1-flash-lite` `$0.25/$1.50`, Groq Enterprise terms).
   - `202612190002_allow_multicurrency_reports.sql` — Forward-only check constraint allowing `USD`, `EUR`, `GBP`, and `INR`.
   - `202612190003_pricing_sources_fk_integrity.sql` — Idempotent carry-forward `pricing_sources` rows for all 9 providers.
   - `202612200001_service_role_table_grants.sql` — Least-privilege DML grants and `USAGE, SELECT` on the 7 identity sequences for `service_role`.
2. **Set environment variables** in Vercel Project Settings (table below).
3. **Deploy** from `main` using Next.js default build (`npm run build`). GitHub Actions ([`.github/workflows/ci.yml`](./.github/workflows/ci.yml)) runs `npm ci`, ESLint, `tsc --noEmit`, Vitest, and `next build` on every push and PR.

---

## Environment Variables

| Variable | Scope | Required | Purpose |
| --- | --- | --- | --- |
| `SUPABASE_URL` | Server | Yes (Prod) | Supabase project URL (`ap-south-1`). |
| `SUPABASE_SERVICE_ROLE_KEY` | Server | Yes (Prod) | Server-only key for persistence and `service_role` RPCs. |
| `SUPABASE_ANON_KEY` | Server | Optional | Enables server-side JWT verification in `src/lib/auth/session.ts` for legacy protected API routes. |
| `ENCRYPTION_SECRET` | Server | Conditional | 16+ char secret (32+ recommended) for `AES-256-GCM` encryption in `src/lib/security/crypto.ts`. |
| `CRON_SECRET` | Server | Yes (Prod cron) | `Bearer` token required by `POST /api/pricing/refresh`. |
| `GEMINI_API_KEY` | Server | Optional | Enables shared plain-English intake (`gemini-2.5-flash`). Omitting triggers manual mode plus optional single-use personal key fallback. |
| `GEMINI_INTAKE_MODEL` | Server | No | Overrides default intake model (`gemini-2.5-flash`). |
| `AI_DAILY_BUDGET_USD` | Server | No | UTC daily cap for shared Gemini intake (hard-capped at `5.00`). |
| `RESEND_API_KEY` | Server | Optional | Sends report link emails after lead capture; omitted key still saves the report. |
| `RESEND_FROM_EMAIL` | Server | Conditional | Verified sender address (defaults to placeholder `reports@example.com`). |
| `NEXT_PUBLIC_APP_URL` | Public | Yes (Prod) | Canonical base URL for Open Graph metadata and emailed links. |
| `NEXT_PUBLIC_APP_NAME` | Public | No | Product name override (default `TokenLedger`). |
| `NEXT_PUBLIC_PRODUCT_TITLE` | Public | No | Subtitle override (default `LLM Cost Optimizer`). |
| `NEXT_PUBLIC_BRAND_OWNER` | Public | No | Brand owner override (default `Meterline`). |

---

## Decisions

1. **Probabilistic AI intake vs. deterministic TypeScript cost math:** Only `POST /api/intake/parse` invokes Google Gemini (`gemini-2.5-flash`). It returns Zod-validated JSON with `explicit` / `inferred` / `missing` provenance and leaves unmentioned token counts `null` rather than guessing. Every dollar calculation runs in pure TypeScript so outputs are reproducible and auditable.
2. **Sequential non-double-counting waterfall vs. additive headline discounts:** Instead of summing overlapping percentages (`75% downgrade + 50% batch`), the engine updates remaining spend at each stage (`Baseline → Model Sizing → Prompt Caching → Batch / Off-Peak → Complexity Routing → Meterline -20%`). Displayed numbers are smaller than naive calculators, but `sum(core levers) === current - optimized` holds across every workload.
3. **Ephemeral single-use personal Gemini key vs. stored user API keys:** When the shared key is unavailable, capped at `$5/day`, or rate-limited, users can supply their own Gemini key via the `x-gemini-api-key` header for one request (`maxRetries: 0`, `$0` charged to the shared cap). The key is never saved in Supabase, `localStorage`, cookies, URLs, or logs — trading repeat convenience for zero key-custody risk.
4. **Zero-login UX vs. mandatory accounts:** Per the assignment specification, `/login` redirects to `/analyze` and `/settings` exposes only anonymous controls (`Personal Gemini API Key` fallback and privacy disclosures). Protected server API routes (`/api/settings/*`) stay guarded by JWT verification and RLS without placing a login wall in front of visitors.
5. **Least-privilege `service_role` SQL grants + `SECURITY DEFINER` RPCs:** Rather than weakening Postgres RLS or leaving broad `GRANT ALL` defaults, migration `202612200001` grants only required DML per table (append-only `SELECT, INSERT` on pricing audit tables; zero direct table grants on `api_rate_limits` and `ai_daily_spend_ledger`, keeping them strictly behind `service_role`-only RPCs).

---

## Documentation Index

- **Engineering:** [`ARCHITECTURE.md`](./ARCHITECTURE.md) · [`PRICING_SOURCES.md`](./PRICING_SOURCES.md) · [`MODEL_TIERS.md`](./MODEL_TIERS.md) · [`PROMPTS.md`](./PROMPTS.md) · [`TESTS.md`](./TESTS.md) · [`BUILD_LOG.md`](./BUILD_LOG.md) · [`RETRO.md`](./RETRO.md)
- **Product & Business:** [`GTM.md`](./GTM.md) · [`UNIT_ECONOMICS.md`](./UNIT_ECONOMICS.md) · [`CUSTOMER_CONVERSATIONS.md`](./CUSTOMER_CONVERSATIONS.md) · [`LANDING_COPY.md`](./LANDING_COPY.md) · [`METRICS.md`](./METRICS.md)
