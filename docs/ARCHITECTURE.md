# TokenLedger — System Architecture (`docs/ARCHITECTURE.md`)

**Revision:** 2026-12-17 (`engine-v4.0`)  
**Target Compute & Database Topology:** Vercel Functions in Mumbai (`bom1` configured in `vercel.json`) paired with Supabase PostgreSQL (`ap-south-1`, Mumbai).

---

## 1. High-Level Architecture Diagram

```mermaid
flowchart LR
  User["Browser Client (Light/Dark React 19 UI)"] -->|"HTTPS / TLS"| Next["Next.js App Router (bom1 / Vercel)"]

  subgraph UI["Pages & UI Design System"]
    Landing["/ (Editorial Landing + Sample Engine)"]
    Analyze["/analyze (Plain-English, CSV/JSON, Billing CSV, API Sync)"]
    Results["/results/[id] (7-Lever Charts, Audit Trace, CSV/JSON/Print, Share Lifecycle)"]
    PublicReport["/report/[id] (PII-Stripped, Consent/Expiry/Revoked Enforced)"]
    Settings["/settings & /login (Supabase Auth, Profile, AES-256-GCM Key Vault)"]
  end

  Next --> UI

  subgraph API["Serverless Route Handlers (Authoritative Compute)"]
    R_Reports["POST /api/reports & /api/reports/recalculate"]
    R_Share["GET/PATCH /api/reports/[id]/share & GET .../export"]
    R_Intake["POST /api/intake/parse (Zod + $5/day guard)"]
    R_Sync["POST /api/providers/usage-sync (OpenAI & Anthropic read-only)"]
    R_Pricing["GET /api/pricing/catalog & POST /api/pricing/refresh"]
    R_Settings["GET/PATCH/DELETE /api/settings & .../providers"]
    R_Health["GET /api/health (DB connectivity + latency)"]
  end

  Next --> API

  subgraph Core["Deterministic Domain Modules"]
    Catalog["9-Provider Catalog & Snapshots (35 models)"]
    Importers["CSV / JSON / OpenAI / Anthropic / AWS CUR Parsers"]
    Engine["8-Stage Deterministic Cost & 7-Strategy Engine (engine-v4.0)"]
    Crypto["AES-256-GCM Vault & SHA-256 Token Hashing"]
  end

  API --> Core
  R_Reports -->|"Service Role"| DB[("Supabase PostgreSQL\n(RLS + Atomic RPCs + Append-Only Pricing)")]
  R_Intake --> Gemini["Google Gemini API (gemini-2.5-flash JSON extraction)"]
  R_Reports -->|"Optional transactional summary"| Resend["Resend Email API"]
```

---

## 2. Module Separation

| Layer | Directory / Files | Responsibility |
| :--- | :--- | :--- |
| **Design System** | `src/app/globals.css`, `src/lib/design-tokens.ts`, `src/components/ui/*`, `src/components/layout/theme-provider.tsx` | Light & Dark CSS tokens (`--bg-canvas`, `--accent-primary`, `--chart-1..4`), `Space Grotesk` / `Inter` / `JetBrains Mono` typography, accessible Radix primitives. |
| **Model & Pricing Intelligence** | `src/lib/catalog/types.ts`, `providers.ts`, `models.ts`, `pricing.ts`, `quality-tiers.ts`, `validation.ts`, `ingestion.ts` | 9 providers, 35 verified models, nullable unavailability markers, regional/off-peak rules, append-only `PricingSnapshot` & `PricingChangeLog` pipeline. |
| **Multi-Source Intake** | `src/lib/intake/importers.ts`, `src/lib/ai/intake-parser.ts`, `src/lib/providers/usage-sync.ts`, `src/lib/schemas/workload.ts` | Plain-English OpenAI extractor (with 8s timeout, 1 retry, $5/day cap), RFC-4180 CSV parser, JSON parser, OpenAI/Anthropic/AWS Bedrock CUR adapters, read-only Usage API client. |
| **Deterministic Engine** | `src/lib/engine/baseline.ts`, `eligibility.ts`, `levers.ts`, `comparison.ts`, `fx.ts`, `aggregator.ts` | Zero-LLM calculation engine producing sequential non-double-counted savings, independent counterfactual deltas, multi-criteria ranking (`best_cost_quality`, `cheapest_compatible`, `lowest_latency`, `keep_current_provider`), FX formatting (`USD`, `EUR`, `GBP`, `INR`), and `CalculationAuditTrace`. |
| **Data & Security** | `src/lib/db/*`, `src/lib/security/*`, `src/lib/auth/session.ts`, `src/lib/reports/sanitize.ts`, `supabase/migrations/*` | Supabase SSR/service client, atomic Postgres rate-limit & `$5/day` spend RPCs, `AES-256-GCM` secret encryption, strict PII projection stripping, and local atomic `.local-data` dev fallback. |

---

## 3. Authoritative Request & Calculation Flow

1. Client intake collects workload rows via manual form, plain-English parser (`/api/intake/parse`), CSV/JSON import, billing CSV parser, or single-request read-only Usage API (`/api/providers/usage-sync`).
2. Client submits only workload inputs (`WorkloadSubmissionSchema`) to `POST /api/reports` — any client-supplied costs or token prices are rejected/ignored by Zod schema stripping.
3. Server applies atomic distributed rate limiting (`checkRateLimitAsync`) and optional Supabase JWT verification (`getAuthenticatedUser`) concurrently via `Promise.all`.
4. `generateOptimizationReport` runs purely deterministically across 8 sequential stages (`Baseline → Model Downgrade → Input Token Reduction → Prompt Caching → Output Optimization → 24h Batch → Off-Peak Distribution → 30% Complexity Routing → 20% Meterline Scenario`), computing both independent counterfactuals and sequential conserved spend, attaching pinned `pricingSnapshotId` (`snap_2026_12_17_v1`) and per-line `CalculationAuditTrace`.
5. `createAndPersistReport` writes normalized rows into Postgres (`workloads`, `workload_lines`, `reports`, `report_events`) or `.local-data/` in offline dev, storing `sha256(shareEditToken)` so the anonymous creator or authenticated owner can toggle or revoke sharing via `PATCH /api/reports/[id]/share`.
6. `/report/[id]` invokes `fetchPublicReport()`, verifying `is_public = true`, `revoked_at IS NULL`, and `expires_at > now()`, projecting through `toPublicReportProjection()` so PII (`email`, `companyName`, `role`, `ownerTokenHash`) is never serialized to public responses or Open Graph cards (`/api/og/[id]`).

---

## 4. Known Runtime Boundaries

- **Serverless Fallback Mode:** When `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are absent (as in local unconfigured dev), persistence uses local filesystem JSON/NDJSON under `.local-data/`, and rate limits / spend caps fall back to process-local memory. Deploying to multi-instance serverless production requires setting Supabase credentials and applying all `supabase/migrations/*.sql` files.
- **Usage API Coverage:** Self-serve organization usage APIs are implemented for **OpenAI** and **Anthropic**. AWS Bedrock, Google, Mistral, DeepSeek, Groq, Together AI, and Fireworks AI require CSV billing export upload because those platforms do not expose uniform direct API-key usage endpoints for third-party web clients without IAM cross-account roles or project billing exports.
