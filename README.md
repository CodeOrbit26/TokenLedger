# TokenLedger — LLM Cost Optimizer (by Meterline)

**TokenLedger** is a zero-login, deterministic LLM API cost optimizer built for AI startup founders, CTOs, engineering managers, and infrastructure engineers. Describe production workloads in plain English or configure multi-line request volumes to uncover verified model downgrades, prompt caching, 24-hour batch discounts, complexity routing, and Meterline committed-capacity savings across six providers without inflating or double-counting gains.

- **Live Deployed URL:** `PENDING` *(Local production build and Lighthouse mobile audits verified; public Vercel deployment awaits external account and API credentials.)*
- **Demo Video Link:** `PENDING` *(To be recorded after live production deployment and custom environment setup.)*
- **GitHub Repository URL:** Local repository (`main` branch; remote push pending user configuration).

---

## Product Screenshots

| Landing Page (`/`) | Workload Intake Workbench (`/analyze`) |
| --- | --- |
| ![Landing Page](docs/screenshots/01-landing.png) | ![Analyze Workbench](docs/screenshots/02-analyze.png) |

| Results Dashboard (`/results/demo-support-saas`) | Shareable Public Report (`/report/demo-support-saas`) |
| --- | --- |
| ![Results Dashboard](docs/screenshots/03-results.png) | ![Public Shareable Report](docs/screenshots/04-public-report.png) |

---

## Installation & Local Development

### Prerequisites
- Node.js `>= 20.9` (verified on `v25.5.0`)
- npm `>= 10` (verified on `11.8.0`)

### Setup

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (optional for local JSON fallback mode;
#    required for OpenAI plain-English extraction, Postgres persistence, and Resend email)
cp .env.example .env.local

# 3. Start local development server
npm run dev

# 4. Run full verification pipeline (lint, typecheck, Vitest, Next.js build)
npm run verify

# 5. Run desktop + mobile browser tests
npm run test:e2e
```

---

## Deployment

### Vercel + Supabase PostgreSQL

1. **Apply Database Migrations:** Execute the four sequential SQL migrations in [`supabase/migrations/`](./supabase/migrations/) against your target Supabase project:
   - `202612160001_initial_schema.sql` — 8 core tables (`model_catalogue`, `model_pricing`, `model_quality_tiers`, `workloads`, `workload_lines`, `reports`, `leads`, `report_events`), indexes, constraints, and least-privilege RLS policies.
   - `202612160002_seed_catalog.sql` — Six providers (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, Groq Llama) across flagship, mid-tier, and smallest tiers with verified pricing citations.
   - `202612160003_seed_quality_tiers.sql` — Benchmark-cited task quality placements across 6 task types.
   - `202612160004_public_report_view.sql` — `security_invoker` PII-stripped report projection view.
2. **Set Environment Variables in Vercel:** Add all server and public variables listed below in Project Settings before triggering deployment.
3. **Deploy:** Connect the GitHub repository to Vercel (root directory `llm-cost-optimizer` if hosted from monorepo root, or repo root directly) with default `npm run build`.

---

## Required Environment Variables

| Variable | Scope | Required | Purpose |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_APP_NAME` | Public | No | Configurable product name (default `TokenLedger`) |
| `NEXT_PUBLIC_PRODUCT_TITLE` | Public | No | Configurable subtitle (default `LLM Cost Optimizer`) |
| `NEXT_PUBLIC_BRAND_OWNER` | Public | No | Configurable owner brand (default `Meterline`) |
| `NEXT_PUBLIC_APP_URL` | Public | Yes (Prod) | Canonical base URL for Open Graph metadata and transactional email links |
| `OPENAI_API_KEY` | Server | Optional | Enables plain-English workload extraction (`gpt-4o-mini`); app falls back to manual mode if absent |
| `OPENAI_INTAKE_MODEL` | Server | No | Overrides default OpenAI intake model (`gpt-4o-mini`) |
| `AI_DAILY_BUDGET_USD` | Server | No | UTC daily spend cap across all AI intake calls (capped at `5.00`) |
| `SUPABASE_URL` | Server | Yes (Prod) | Supabase project URL for persistent report/lead storage |
| `SUPABASE_ANON_KEY` | Server | Optional | Supabase anonymous key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server | Yes (Prod) | Server-only service role key used strictly by Route Handlers/Services |
| `RESEND_API_KEY` | Server | Optional | Enables saving and emailing reports via Resend; gracefully degrades without losing reports |
| `RESEND_FROM_EMAIL` | Server | Conditional | Verified Resend sender identity (`TokenLedger by Meterline <reports@example.com>` default) |

When Supabase credentials are omitted locally, reports persist atomically to `.local-data/reports/<publicId>.json` (ignored by Git) so local verification works end-to-end without external secrets.

---

## Five Implementation Trade-Offs

1. **Strict Separation of Probabilistic AI vs. Deterministic Cost Arithmetic:** Only `POST /api/intake/parse` calls an LLM (`gpt-4o-mini`), returning strict Zod-validated JSON with explicit/inferred/missing provenance while leaving unmentioned token counts `null`. All financial math runs purely in TypeScript so outputs are 100% deterministic and reproducible.
2. **Sequential Non-Double-Counting Pipeline vs. Multiplicative Discount Stacking:** Instead of summing headline percentages (`75% downgrade + 50% batch`), TokenLedger executes a stateful cascade (`Current -> Downgrade -> Prompt Caching -> Batch API -> Complexity Routing -> Meterline 20%`). Total core savings are mathematically conserved (`sum(levers) === current - optimized`) at the cost of showing smaller headline numbers than inflated marketing calculators.
3. **Shard-Per-Report Atomic Dev Store vs. Single JSON File:** Parallel Playwright workers hit a classic read-modify-write race condition on a single `.local-data/store.json`. Sharding reports into individual `.local-data/reports/<id>.json` files via temp-file + rename fixed concurrency races without requiring local SQLite/Docker overhead.
4. **In-Memory Security Limiters for MVP vs. Distributed Redis Store:** The sliding-window IP rate limiter and `$5.00/day` budget counter work cleanly inside a single server process (`NEXT` dev/single container) with zero external infrastructure dependencies, though multi-region serverless scale (`10k reports/day`) will need Upstash Redis (documented in `ARCHITECTURE.md`).
5. **Viewport-Deferred Dynamic Recharts vs. Synchronous SSR Charts:** Static Recharts bundle hydration inflated mobile Total Blocking Time and dropped `/results/[id]` Lighthouse Performance below `85`. Deferring chart bundle loading with `next/dynamic` (`ssr: false`) + `IntersectionObserver` inside fixed-height skeletons preserves `CLS = 0` and desktop interactivity while bringing mobile Performance to `96–98`.

---

## Documentation Index

- [`ARCHITECTURE.md`](./ARCHITECTURE.md) · [`REPOSITORY_AUDIT.md`](./REPOSITORY_AUDIT.md) · [`REQUIREMENTS_TRACEABILITY.md`](./REQUIREMENTS_TRACEABILITY.md) · [`FINAL_AUDIT.md`](./FINAL_AUDIT.md)
- [`PRICING_SOURCES.md`](./PRICING_SOURCES.md) · [`MODEL_TIERS.md`](./MODEL_TIERS.md) · [`PROMPTS.md`](./PROMPTS.md) · [`TESTS.md`](./TESTS.md)
- [`BUILD_LOG.md`](./BUILD_LOG.md) · [`RETRO.md`](./RETRO.md) · [`GTM.md`](./GTM.md) · [`UNIT_ECONOMICS.md`](./UNIT_ECONOMICS.md) · [`CUSTOMER_CONVERSATIONS.md`](./CUSTOMER_CONVERSATIONS.md) · [`LANDING_COPY.md`](./LANDING_COPY.md) · [`METRICS.md`](./METRICS.md)
