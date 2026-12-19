# TokenLedger — Performance & Mumbai Architecture Report (`docs/PERFORMANCE_REPORT.md`)

**Measurement Date:** 2026-12-17  
**Environment Measured:** Local Apple Silicon macOS host running compiled Next.js 16.5.2 production bundle (`next start --port 3105`, Node.js runtime, local `.local-data` storage — **zero external Postgres network RTT included in local numbers below**).

---

## 1. Architecture Optimizations Implemented (Phase 9)

- **Compute & Database Co-Location:** `vercel.json` pins serverless functions strictly to **Mumbai (`bom1`)** to minimize network RTT to Supabase PostgreSQL hosted in **Mumbai (`ap-south-1`)**.
- **Parallel Independent I/O:**
  - `src/lib/db/settings-repository.ts` executes `user_profiles`, `provider_connections`, and `reports` queries concurrently using `Promise.all(...)` instead of sequential round trips.
  - `src/app/api/reports/route.ts` and `recalculate/route.ts` parallelize rate-limit checks and session verification via `Promise.all(...)`.
- **Covering Database Indexes:** Migration `202612170002` adds composite covering indexes (`workloads_owner_created_idx`, `reports_owner_created_idx`, partial active public index `reports_public_active_idx`, `pricing_snapshots_version_idx`).
- **Response Caching & Asset Hygiene:** `GET /api/pricing/catalog` emits `Cache-Control: public, s-maxage=300, stale-while-revalidate=600`; `/api/health` measures DB latency directly (`database.latencyMs`) and attaches `X-Response-Time-Ms`; heavy Recharts visualizations are code-split/lazy-rendered inside interactive tabs (`src/components/ui/charts-recharts.tsx`).
- **Zero Synchronous Pricing Fetches on Navigation:** Pricing snapshots load cleanly from verified bundled TS artifacts or database indexes rather than scraping vendor pages on user requests.

---

## 2. Measured Production Build & Endpoint Latencies (Observed Tool Output)

Measured directly against `npm run start -- --port 3105` (25 sequential requests per endpoint):

- **Server Cold Boot Readiness (`next start` -> HTTP 200 `/api/health`):** `1,902.0 ms`

| Endpoint / Route | Samples | Min (ms) | p50 (ms) | p95 (ms) | p99 / Max (ms) | Notes |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `GET /api/health` | 25 | 2.17 | 3.65 | 5.27 | 6.55 | Includes `X-Response-Time-Ms` telemetry header |
| `GET /api/pricing/catalog` | 25 | 4.22 | 4.70 | 5.72 | 8.19 | Serialized 9 providers / 35 models JSON |
| `GET /api/reports/demo-support-saas/export?format=csv` | 25 | 3.35 | 4.03 | 5.02 | 29.79 | Live computation + CSV streaming |
| `POST /api/reports` | 25 | 5.04 | 6.01 | 8.38 | 22.95 | Zod validation + 8-stage engine + atomic local write |
| `GET /` (Static HTML) | 25 | 7.57 | 8.57 | 11.52 | 41.57 | Prerendered root route |
| `GET /results/demo-support-saas` (SSR) | 25 | 25.61 | 30.30 | 42.88 | 387.28 | First SSR sample ~387ms warmup; warm p50 30.3ms |

*Measured build compilation time (`npm run verify`): `eslint` + `tsc` + 53 Vitest unit tests (`1.43s`) + `next build` (~`13.5s` total Turbopack + TS + 20 static/dynamic routes).*

---

## 3. Production Caveats & Core Web Vitals Status

- **External Network RTT:** Because local Supabase credentials are not configured in this workspace, Postgres network round-trip latency from Vercel `bom1` -> Supabase `ap-south-1` could not be measured live here (expected intra-region Mumbai RTT is typically low single-digit milliseconds vs cross-continent `iad1 -> ap-south-1` ~200ms+, subject to Vercel & Supabase peering telemetry after deploy).
- **Lighthouse / Core Web Vitals:** Lighthouse was not executed against a public Vercel deployment in this local offline session; mobile responsive zero-overflow checks across `360px` and `390px` viewports and full interactive hydration passed cleanly in Playwright Chromium.
