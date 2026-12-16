# TokenLedger — LLM Cost Optimizer (by Meterline)

**TokenLedger** is a zero-login, deterministic LLM API cost optimizer built for AI startup founders, CTOs, engineering managers, and infrastructure engineers. Describe your workload in plain English or enter multi-line API volumes to uncover safe model downgrades, prompt caching, batch pricing, routing savings, and Meterline committed-capacity discounts across 6 providers.

---

## Quick Start

```bash
# 1. Install dependencies
npm install

# 2. Configure environment variables (optional for local mode; required for AI intake, Postgres, and email)
cp .env.example .env.local

# 3. Start local development server
npm run dev

# 4. Run full verification suite
npm run verify
```

### Environment Variables

| Variable | Scope | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_APP_NAME` | Public | Configurable product name (default `TokenLedger`) |
| `NEXT_PUBLIC_PRODUCT_TITLE` | Public | Configurable subtitle (`LLM Cost Optimizer`) |
| `NEXT_PUBLIC_BRAND_OWNER` | Public | Configurable owner brand (`Meterline`) |
| `NEXT_PUBLIC_APP_URL` | Public | Canonical URL for OG metadata and email links |
| `OPENAI_API_KEY` | Server | Enables plain-English intake extraction (`gpt-4o-mini`) |
| `OPENAI_INTAKE_MODEL` | Server | Override OpenAI intake model (default `gpt-4o-mini`) |
| `AI_DAILY_BUDGET_USD` | Server | Hard UTC daily spend cap (max `5.00`) |
| `SUPABASE_URL` | Server | Supabase project URL |
| `SUPABASE_ANON_KEY` | Server | Supabase public key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server | Server-only service key for Postgres persistence |
| `RESEND_API_KEY` | Server | Resend API key for report delivery emails |
| `RESEND_FROM_EMAIL` | Server | Verified sender identity |

---

## Database Setup (Supabase PostgreSQL)

Apply the versioned SQL migrations under `supabase/migrations/` in order:
1. `202612160001_initial_schema.sql` — 8 core entities, indexes, constraints, and least-privilege RLS policies
2. `202612160002_seed_catalog.sql` — 6 providers × flagship/mid-tier/smallest models & verified pricing
3. `202612160003_seed_quality_tiers.sql` — Benchmark-cited task quality tiers
4. `202612160004_public_report_view.sql` — `security_invoker` PII-stripped report projection view

When Supabase credentials are not present locally, reports safely persist to an ignored local JSON store (`.local-data/store.json`) and `/results/demo-support-saas` runs against the live deterministic engine.

---

## Architecture & Decisions

See [`ARCHITECTURE.md`](./ARCHITECTURE.md), [`REPOSITORY_AUDIT.md`](./REPOSITORY_AUDIT.md), [`REQUIREMENTS_TRACEABILITY.md`](./REQUIREMENTS_TRACEABILITY.md), [`PRICING_SOURCES.md`](./PRICING_SOURCES.md), [`MODEL_TIERS.md`](./MODEL_TIERS.md), [`PROMPTS.md`](./PROMPTS.md), and [`TESTS.md`](./TESTS.md).

### Key Decisions
1. **Strict separation of AI vs. deterministic math:** Only `/api/intake/parse` calls an LLM (`gpt-4o-mini`), strictly schema-checked by Zod; all cost math runs in pure TypeScript.
2. **Non-double-counting sequential lever pipeline:** Downgrade → Prompt Caching (on target model) → Batch API (on post-cache spend) → Complexity Routing → Meterline 20%.
3. **Zero-login frictionless diagnostic with post-results lead capture:** Visitors never hit a login gate before seeing their savings report.
4. **Server-only secret isolation & `$5/day` hard spend guard:** All API keys stay out of client bundles; AI intake falls back smoothly to the manual form when disabled, timed out, rate-limited, or capped.
5. **PII-stripped shareable reports & dynamic OG cards:** `/report/[id]` and `/api/og/[id]` strip email, company name, and raw notes.
