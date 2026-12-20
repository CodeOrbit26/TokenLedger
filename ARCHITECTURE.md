# Architecture — TokenLedger (LLM Cost Optimizer)

## 1. System Overview

TokenLedger is a zero-login web application built for **Meterline** that turns plain-English workload descriptions, CSV/JSON usage exports, or manual traffic profiles into deterministic multi-provider LLM cost breakdowns and PII-stripped shareable reports.

The design enforces one hard boundary: **probabilistic AI (`gemini-2.5-flash`) is used only inside `POST /api/intake/parse` to structure natural language**, while pricing, quality-tier filtering, lever sequencing, and final totals are 100% deterministic TypeScript.

```mermaid
flowchart LR
  Visitor["Browser Client\n(/, /catalog, /analyze, /results/[id], /report/[id], /settings)"]
  Next["Next.js 16 App Router\nVercel (bom1, Mumbai)"]
  API["Route Handlers\n(/api/intake/parse, /api/reports, /api/leads,\n/api/pricing/*, /api/og/[id], /api/health)"]
  Guards["Security & Cost Guards\n(Zod, 64KB body cap, origin check,\nrate limit RPC, $5/day spend RPC)"]
  Gemini["Google Gemini 2.5 Flash\n(@google/genai, server-only,\n8s timeout + optional x-gemini-api-key)"]
  Engine["Deterministic Cost Engine\n(src/lib/engine/* + 9 providers / 35 models)"]
  DB["Supabase PostgreSQL (ap-south-1)\n10 migrations, RLS, service_role RPCs\n(+ .local-data dev fallback)"]
  Email["Resend Email API\n(optional report-link delivery)"]

  Visitor --> Next
  Next --> API
  API --> Guards
  Guards --> Gemini
  Guards --> Engine
  API --> DB
  API --> Email
  Engine --> DB
```

---

## 2. Data Flow: Plain-English Input to Shareable Report

1. **Discovery (`/` and `/catalog`):** Visitors compare verified rates across 9 providers and 35 models (`snap_2026_12_19_v1`), inspect the interactive quick rate calculator, and open `/analyze` without creating an account (`/login` redirects to `/analyze`).
2. **Workload Intake (`/analyze`):**
   - **Plain-English AI Intake (`POST /api/intake/parse`):** Rejects query-param API keys (`400`), blocks cross-site browser requests (`403`), enforces a 2,000-char limit and per-IP sliding-window rate limit, checks the `$5.00/day` UTC budget for shared-key calls, and calls Google Gemini (`gemini-2.5-flash`, `thinkingBudget: 0`, `maxOutputTokens: 1000`, `temperature: 0.1`) with `INTAKE_RESPONSE_SCHEMA`. Returns structured `lines` with `explicit` / `inferred` / `missing` provenance.
   - **Ephemeral Personal Key Fallback:** When the shared key is missing, budget-capped, rate-limited, or unavailable, the UI offers `"Use your own Gemini API key"`. The key lives only in component memory, is sent over HTTPS via `x-gemini-api-key`, runs one request (`maxRetries: 0`, `$0` charged to the shared cap), is never stored or logged, and is cleared immediately afterward.
   - **Manual / Import Workbench:** Users can also edit fields manually or import OpenAI, Anthropic, AWS Bedrock CUR, or generic CSV/JSON exports (`src/lib/intake/importers.ts`). Drafts persist in `localStorage` (workload data only — never API keys).
3. **Deterministic Calculation & Persistence (`POST /api/reports`):**
   - Server validates `WorkloadSubmissionSchema` and strips any client-supplied price or total overrides.
   - Pure TypeScript modules (`src/lib/engine/*`) execute a sequential non-double-counting waterfall:
     1. **Baseline** — published input/output rates, regional multipliers, and long-context tiers (e.g., Claude Haiku 5.5 5x above 100K input tokens).
     2. **Model Sizing (Downgrade)** — cheapest model meeting `qualityRequirement` for `taskType`, context, tool, and modality bounds; `unverified` models are excluded from automatic downgrades.
     3. **Prompt Caching** — applied to the selected target model only when repeated prefix length clears that provider's minimum token floor (`512`–`4,096` tokens) and cache rates are verified.
     4. **Batch / Off-Peak Windows** — applied only to `batchEligibleShare` of remaining spend where the target provider supports 24h Batch API (DeepSeek models use scheduled Off-Peak UTC windows instead of Batch API).
     5. **Complexity Routing** — conservative 30% easy-request split to a verified compact tier (disabled when `must_stay_frontier` is set).
     6. **Meterline Committed Capacity** — flat 20% discount modeled separately on top of remaining optimized spend.
   - Persists to Supabase PostgreSQL when `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are configured (or atomic `.local-data/reports/<publicId>.json` in local dev without Supabase).
4. **Interactive Results (`/results/[id]`):** Renders 5 KPI cards, core vs. committed-capacity Recharts visualizations (lazy-loaded), per-line breakdown, top 3 eligible model comparisons, expandable assumptions/confidence panel, CSV/JSON export (`/api/reports/[id]/export`), recalculation (`/api/reports/recalculate`), share controls (`/api/reports/[id]/share`), and savings-threshold CTAs (`>$1,000/mo` Meterline consultation vs. `<$50/mo` honest efficiency note + price-drop alert).
5. **Lead Capture (`POST /api/leads`):** Optional after viewing results. Enforces Zod validation, honeypot check, 64 KB body limit, IP rate limit, duplicate-lead suppression, Postgres storage, and HTML-escaped Resend email delivery.
6. **Public Shareable Report (`/report/[id]` & `/api/og/[id]`):** `toPublicReportProjection()` and `public_reports_view` (`security_invoker = true`) strip `email`, `companyName`, `role`, `rawPromptText`, and `ownerTokenHash`. Revoked/expired links return `410 Gone`; private links return `403`. `/api/og/[id]` generates dynamic PNG social cards via `next/og`.

---

## 3. Technology Stack Rationale

| Layer | Choice | Rationale |
| --- | --- | --- |
| Framework | **Next.js 16 (App Router)** | Co-locates Server Components, API route handlers, dynamic `next/og` image generation, and Vercel deployment (`bom1`). Keeps server secrets out of client bundles. |
| Language | **TypeScript (`strict: true`, `noUncheckedIndexedAccess`)** | Catches unit/nullability bugs across nullable AI extraction fields, token counts, and per-1M rates at compile time. |
| Styling & UI | **Tailwind CSS v4 + Radix primitives + Lucide** | Accessible dialogs, dropdowns, tabs, and tooltips without runtime CSS-in-JS or prebuilt dashboard templates. |
| AI Intake | **Google Gemini (`@google/genai`, `gemini-2.5-flash`)** | Native structured `responseSchema`, controllable `thinkingBudget: 0` for low latency and predictable token cost, and straightforward per-request client instantiation for personal keys. |
| Validation & Charts | **Zod + Recharts** | Shared schemas across API boundaries, env parsing, and untrusted LLM output; Recharts code-split via `next/dynamic`. |
| Database | **Supabase PostgreSQL (`ap-south-1`)** | Relational integrity across versioned pricing snapshots, reports, leads, and security-definer rate/spend RPCs; co-located in Mumbai with Vercel `bom1`. |
| Email | **Resend** | Minimal server-side transactional email SDK with graceful degradation when unconfigured. |
| Testing & CI | **Vitest + Playwright + GitHub Actions** | Fast deterministic unit tests (88 tests / 14 files) plus desktop/mobile browser checks (6 runs). |

---

## 4. Module Layout

```text
src/
├── app/              # App Router pages (/, /catalog, /analyze, /results/[id], /report/[id], /settings, /login redirect, legal) & /api/* routes
├── components/
│   ├── analyze/      # 5-step wizard, AI intake panel, CSV/JSON importer, line cards, review gate
│   ├── catalog/      # Filterable 9-provider / 35-model explorer
│   ├── landing/      # Hero, provider table, interactive rate calculator, methodology, FAQ
│   ├── layout/       # Navbar (no sign-in link), footer, theme provider/toggle, brand mark
│   ├── results/      # 5-KPI dashboard, expandable breakdown, confidence panel, share dialog, lead card
│   ├── settings/     # Ephemeral Personal Gemini Key panel
│   └── ui/           # Shared Tailwind + Radix primitives & lazy-loaded Recharts wrappers
├── config/           # Brand configuration & Zod-validated server env loader
├── lib/
│   ├── ai/           # Server-only Gemini intake adapter, schema, prompt, and error sanitizer
│   ├── auth/         # Server-side Supabase JWT helper (used by protected /api/settings/* routes)
│   ├── catalog/      # 9 providers, 35 models, pricing snapshots, quality tiers, ingestion
│   ├── db/           # Supabase server client, report repository, settings repository
│   ├── email/        # Resend wrapper with HTML escaping
│   ├── engine/       # baseline, eligibility, levers, comparison, fx, aggregator
│   ├── intake/       # CSV/JSON/CUR importers & client HTTP response classifiers
│   ├── providers/    # Optional read-only provider usage sync helper
│   ├── reports/      # PII stripping, sample workload, summary helpers
│   ├── schemas/      # Canonical Zod schemas (workload, report, lead)
│   └── security/     # AES-256-GCM crypto, IP extraction, rate limiter, payload guard, $5/day spend guard
└── server/           # Orchestration services for reports and leads
```

---

## 5. Bounding LLM Cost, Latency, and Abuse

- **Single AI surface:** Cost arithmetic, model comparisons, and CSV/JSON imports make zero LLM calls.
- **Input/output ceilings:** `2,000` char input max; `maxOutputTokens: 1000`; `thinkingBudget: 0`; `temperature: 0.1`.
- **Timeout & bounded retries:** `8s` server `AbortSignal.timeout(8000)` (`maxDuration = 30` on the route handler; `22s` client `AbortController`). Shared-key calls retry at most `1` time on transient errors; personal-key calls never retry (`maxRetries: 0`).
- **Rate limit & `$5.00/day` budget:** `check_and_increment_rate_limit` (`10` AI parses/hr/IP; `5` leads/hr/IP) and `reserve_ai_daily_spend` run atomically in Postgres RPCs when Supabase is configured, falling back to process-local memory in dev. Note that in-memory counters reset on serverless cold starts and are not shared across isolates if Supabase RPCs fail or are unconfigured.
- **Secret redaction & origin protection:** `src/lib/logger.ts` redacts `x-gemini-api-key`, `x-api-key`, `authorization`, `cookie`, `AIza...`, `?key=`, and `Bearer` values recursively. Cross-site browser requests and query-parameter API keys are rejected before calling Gemini.
- **HTTP headers:** `next.config.ts` sets `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and `Permissions-Policy`.

---

## 6. Scaling to 10,000 Reports / Day

At 10,000 reports/day (~7/min average, ~50–100 req/min peak):

1. **Dedicated Redis for hot counters:** Move `api_rate_limits` and `ai_daily_spend_ledger` off Postgres RPCs to Upstash Redis atomic `INCR`/`EXPIRE` counters so burst traffic never contends on Postgres row locks.
2. **Transaction pooling & catalog caching:** Connect serverless functions through Supavisor (`port 6543`) and cache the read-only catalog JSON at the edge (`s-maxage=300, stale-while-revalidate=600` is already set on `/api/pricing/catalog`).
3. **Immutable CDN caching for public reports & OG cards:** Serve non-revoked `/report/[id]` responses and `/api/og/[id]` PNG buffers via edge cache with explicit tag revalidation when a user revokes a link.
4. **Queued outbound email & price-alert fan-out:** Move Resend HTTP calls and future weekly price-change notifications behind an idempotent queue (e.g., Upstash QStash) so `POST /api/leads` stays under ~100ms.
5. **Partitioned telemetry:** Monthly range-partition `report_events` by `created_at` once event volume reaches multi-million rows, and add `GET` support plus idempotency locks to `/api/pricing/refresh` before enabling automated cron ingestion.
