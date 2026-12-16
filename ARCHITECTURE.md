# Architecture — TokenLedger (LLM Cost Optimizer)

## 1. System Overview

**TokenLedger (LLM Cost Optimizer)** is a zero-login, product-led SaaS diagnostic tool built for **Meterline**. It enables AI startup founders, CTOs, engineering managers, and infrastructure engineers to turn raw LLM workload descriptions or multi-line usage parameters into a deterministic, citation-backed cost-optimization report with shareable public links and lead-capture workflows.

The system enforces a strict architectural boundary between **probabilistic AI intake** (used solely to parse natural-language workload descriptions into editable structured fields) and **deterministic financial & optimization math** (pure TypeScript functions backed by versioned pricing and quality-tier registries).

```mermaid
flowchart LR
  Visitor["Visitor Browser\n(Landing / Analyze / Results / Report)"]
  NextUI["Next.js App Router\nRSC + Client Workbench"]
  API["Next.js Route Handlers\n(/api/intake/parse, /api/reports, /api/leads, /api/og/[id])"]
  Security["Security & Cost Guards\n(Zod Validation, IP Rate Limit, $5/day Spend Cap)"]
  AI["OpenAI Intake Parser\n(Server-Only, 8s Timeout + Fallback)"]
  Engine["Deterministic Cost & Optimization Engine\n(Catalog, Pricing Registry, Tier Matrix)"]
  DB["Supabase PostgreSQL\n(RLS + Indexed Schema + Dev Store Fallback)"]
  Email["Resend Transactional Email\n(Report Link Delivery)"]

  Visitor --> NextUI
  NextUI --> API
  API --> Security
  Security --> AI
  Security --> Engine
  API --> DB
  API --> Email
  Engine --> DB
```

---

## 2. Data Flow: Plain-English Input to Shareable Report

1. **Discovery (`/`):** Visitor lands on the public product page, inspects the interactive preview, supported providers, optimization mechanics, and illustrative savings simulation, and clicks **Analyze your LLM costs**.
2. **Workload Intake (`/analyze`):**
   - **Path A (Plain-English AI Intake):** User enters free-form text (max 2,000 characters) -> `POST /api/intake/parse` -> IP rate-limit check -> daily `$5.00` spend cap check -> server-only OpenAI `gpt-4o-mini` JSON-schema call -> Zod validation -> returns structured `workload_lines` with explicit `inferredFields` metadata. If disabled, timed out, rate-limited, or invalid, the API returns a typed fallback signal and the UI keeps the manual form immediately usable.
   - **Path B (Manual / Review Workbench):** User edits or builds one or more workload lines (`provider`, `model`, `monthlyRequests`, `avgInputTokens`, `avgOutputTokens`, `taskType`, `qualityRequirement`, `repeatedPrefixShare`, `batchEligibleShare`). Form state automatically persists to `localStorage` across page reloads.
3. **Deterministic Calculation & Report Creation (`POST /api/reports`):**
   - Server validates payload via Zod (`WorkloadSubmissionSchema`).
   - Cost Engine computes baseline spend and applies non-double-counting optimization levers in strict sequential order:
     1. **Model Downgrade** (cheapest model meeting `qualityRequirement` for `taskType`)
     2. **Prompt Caching** (applied only to the *selected target model*'s repeated prefix tokens using verified cache read/write rates)
     3. **Batch API Discount** (applied only to `batchEligibleShare` of remaining post-downgrade/post-cache spend where the target provider supports batching)
     4. **Complexity Routing** (conservative tiered split sending deterministic simple share to the provider's smallest model)
     5. **Meterline Committed Capacity** (flat 20% discount layered cleanly on top of remaining optimized spend, explicitly itemized separately)
   - Persists `workloads`, `workload_lines`, `reports`, and `report_events` via the repository layer (Supabase Postgres when configured; explicitly marked local JSON dev store only when `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` are absent in local dev).
4. **Private Interactive Results (`/results/[id]`):** Displays headline monthly/annual savings, per-line transitions with one-sentence rationale, top 3 model alternatives per line, Recharts lever breakdown, and conditional conversion CTA (`>$1,000/mo` Meterline consultation vs `<$50/mo` price-drop alert).
5. **Lead Capture & Transactional Delivery (`POST /api/leads`):** Validates email + optional company/role/spend band, enforces IP rate limit, persists lead in `leads`, triggers Resend transactional email containing the private/public report URL.
6. **Public Shareable Report (`/report/[id]` & `/api/og/[id]`):** Strips `email` and `company_name` at the server query boundary, renders verified workload metrics and savings, and serves a dynamic Open Graph + Twitter/X image card via `next/og`.

---

## 3. Technology Stack Justification

| Layer | Choice | Rationale |
| --- | --- | --- |
| Framework & Routing | **Next.js 16 (App Router)** | Native Server Components, co-located Route Handlers (`/api/*`), dynamic `next/og` image generation, seamless Vercel deployment, and zero client secret leakage. |
| Language | **TypeScript (`strict: true`)** | Eliminates numerical/unit mismatches between token counts, per-1M pricing rates, and percentages across engine and UI layers. |
| Styling & UI | **Tailwind CSS v4 + Radix/shadcn-style primitives + Lucide** | Zero runtime CSS-in-JS overhead, CSS-first `@theme` design tokens, accessible keyboard/focus primitives without bloated prebuilt dashboard templates. |
| Validation | **Zod** | Single source of truth for API request validation, environment variable parsing, and strict runtime parsing of untrusted LLM JSON output. |
| Forms & Charts | **React Hook Form + Recharts** | Performant multi-line dynamic form arrays (`useFieldArray`) and responsive SVG data visualizations. |
| Database | **Supabase PostgreSQL** | Relational integrity across workloads, lines, reports, versioned pricing, quality tiers, and leads, paired with Row-Level Security. |
| Email | **Resend** | Modern server-side transactional email API with clean TypeScript SDK and minimal configuration. |
| Testing & CI | **Vitest + Playwright + GitHub Actions** | Sub-second deterministic unit tests for financial math/schemas plus real multi-viewport browser verification in CI. |

---

## 4. Layered Module Separation

```text
src/
├── config/           # Configurable brand identity & Zod-validated env config
├── lib/
│   ├── design-tokens.ts
│   ├── logger.ts     # Structured JSON server logger (redacts secrets/emails)
│   ├── errors.ts     # Typed AppError hierarchy & HTTP response mapper
│   ├── schemas/      # Canonical Zod schemas (workload, intake, report, lead)
│   ├── catalog/      # Model catalogue, pricing registry, quality-tier matrix
│   ├── engine/       # Pure deterministic cost & optimization engines
│   ├── ai/           # Server-only OpenAI intake adapter + fallback handler
│   ├── db/           # Supabase server client + repository interfaces + migrations
│   ├── reports/      # Report assembly, PII stripping, OG card view models
│   ├── email/        # Resend client wrapper
│   └── security/     # IP sliding-window rate limiter & $5/day spend guard
├── server/           # Application use-case services orchestrating domain + DB
├── components/
│   ├── ui/           # Accessible reusable design system primitives
│   ├── layout/       # Header, footer, navigation, responsive containers
│   ├── landing/      # 11-section public SaaS landing page
│   ├── analyze/      # Workload intake form & AI extraction review UI
│   └── results/      # Headline cards, lever chart, top-3 comparisons, lead modal
└── app/              # App Router pages & /api/* route handlers
```

---

## 5. Bounding LLM Cost and Latency

1. **Single AI Surface:** Only `/api/intake/parse` invokes an LLM; cost math never calls an LLM.
2. **Input Cap:** Plain-English descriptions are capped at `2,000` characters and output `max_tokens` at `700`.
3. **Timeout & Deterministic Fallback:** `AbortSignal.timeout(8000)` prevents stalled serverless invocations; timeouts or schema errors immediately transition users to the pre-populated or manual form.
4. **Per-IP Rate Limit:** Sliding window (`10` AI parse requests / hour / IP; `5` lead submissions / hour / IP) prevents automated scraping.
5. **Hard `$5.00/day` Spend Guard:** Every OpenAI intake invocation estimates worst-case token cost before dispatch and records actual usage tokens afterward against a rolling UTC daily ledger (persisted in Postgres `report_events` / server budget store). Once daily spend approaches `$5.00` (configured hard ceiling `$4.95`), `/api/intake/parse` short-circuits with `503 AI_BUDGET_EXCEEDED` and activates the manual workload builder cleanly.

---

## 6. Scaling to 10,000 Reports / Day

At 10,000 reports/day (~7 reports/min average, ~50–100 req/min burst):

1. **Distributed Rate Limit & Spend Counter:** Replace single-instance in-memory rate windows with atomic **Upstash Redis** `INCR`/`EXPIRE` counters and a shared Redis daily LLM spend accumulator.
2. **Database Connection Pooling & Read Offload:** Route serverless queries through **Supabase Supavisor** transaction pooler (`port 6543`), add composite covering indexes (`reports(public_slug)`), and keep `model_catalogue` / `model_pricing` cached in memory with short TTL (`revalidateTag` / 5-minute cache).
3. **Edge Caching for Public Reports & OG Images:** Public `/report/[id]` payloads are immutable snapshots after creation -> serve with `Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400` and cache `/api/og/[id]` PNG buffers at the Vercel Edge CDN.
4. **Asynchronous Email Dispatch:** Offload Resend HTTP calls and future price-change notifications to an idempotent background queue (e.g., Vercel Queue / Upstash QStash) so `POST /api/leads` responds in `<80ms`.
5. **Analytics Partitioning:** Partition `report_events` monthly by `created_at` once row counts exceed multi-million scale.
