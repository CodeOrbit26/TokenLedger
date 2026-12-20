# TokenLedger — Production Deployment Guide (`docs/DEPLOYMENT_GUIDE.md`)

**Target Infrastructure:**
- **Frontend & Serverless Compute:** Vercel (`vercel.json` pinned to Mumbai `bom1`, Next.js App Router)
- **PostgreSQL & Auth:** Supabase PostgreSQL hosted in **Mumbai (`ap-south-1`)**
- **Transactional Email:** Resend
- **Pricing Catalog Cron:** Vercel Cron calling `/api/pricing/refresh` every Monday at `05:00 UTC`

---

## 1. Prerequisites & Environment Variables

Configure these environment variables inside Vercel Project Settings (keep secret keys encrypted in **Production** and **Preview**, never committed to Git):

| Variable | Visibility | Required For Production | Notes |
| :--- | :--- | :---: | :--- |
| `NEXT_PUBLIC_APP_URL` | Public | **Yes** | Deployed HTTPS URL (e.g., `https://tokenledger.yourdomain.com`) |
| `NEXT_PUBLIC_SUPABASE_URL` | Public | **Yes** (if Auth/Settings enabled) | Same Supabase project URL (`ap-south-1`) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Public | **Yes** (if Auth/Settings enabled) | Supabase public `anon` key for `/login` and `/settings` |
| `SUPABASE_URL` | Server Secret | **Yes** | Used by `service_role` repository + Postgres RPCs |
| `SUPABASE_ANON_KEY` | Server Secret | Optional | Fallback public key server-side |
| `SUPABASE_SERVICE_ROLE_KEY` | Server Secret | **Yes** | Strictly server-side DB persistence, admin deletion, rate-limit RPCs |
| `ENCRYPTION_SECRET` | Server Secret | **Yes** | 32+ random characters (`openssl rand -hex 32`) for AES-256-GCM credential vault |
| `CRON_SECRET` | Server Secret | **Yes** | Bearer token automatically sent by Vercel Cron to `/api/pricing/refresh` |
| `GEMINI_API_KEY` | Server Secret | Optional | Powers Step 1 Plain-English parser (`gemini-2.5-flash`). Manual & CSV modes work without it. |
| `AI_DAILY_BUDGET_USD` | Server Config | Recommended | Max `5.00` (enforced atomically in Postgres `reserve_ai_daily_spend`) |
| `RESEND_API_KEY` | Server Secret | Optional | Enables report summary emails on lead capture |
| `RESEND_FROM_EMAIL` | Server Config | Optional | Must use a DNS-verified domain (replace `reports@example.com`) |

---

## 2. Database Migration Order (Supabase `ap-south-1`)

Provision a Supabase project in **`ap-south-1` (Mumbai)**, link the CLI or execute SQL in exact chronological filename order inside `supabase/migrations/`:

1. `202612160001_initial_schema.sql` — Core tables (`model_catalogue`, `model_pricing`, `model_quality_tiers`, `workloads`, `workload_lines`, `reports`, `leads`, `report_events`) + RLS.
2. `202612160002_seed_catalog.sql` — Base 6-provider model catalog seed.
3. `202612160003_seed_quality_tiers.sql` — Base per-task quality tier placements.
4. `202612160004_public_report_view.sql` — Initial security-invoker public view.
5. `202612170001_pricing_intelligence.sql` — Adds `pricing_providers`, `pricing_sources`, immutable `pricing_snapshots` (`snap_2026_12_17_v1` across 9 providers / 35 models including corrected Mistral Large 4 `$0.70/$2.10`), and `pricing_change_logs`.
6. `202612170002_auth_security_reports.sql` — Adds report ownership, sharing consent/expiry/revocation columns, updated `public_reports_view`, `user_profiles`, encrypted `provider_connections`, covering indexes, `check_and_increment_rate_limit`, and `reserve_ai_daily_spend` RPCs.
7. `202612190001_verified_pricing_and_security.sql` — Tightens `users_read_own_reports` RLS (`auth.uid() = owner_user_id`), revokes `PUBLIC`/`anon`/`authenticated` execute privileges on `SECURITY DEFINER` RPCs (`service_role` only), appends `snap_2026_12_19_v1` for corrected `gemini-3.1-flash-lite` (`$0.25/$1.50`), and updates Groq Enterprise/Contact Sales notes.
8. `202612190002_allow_multicurrency_reports.sql` — Forward-only constraint update allowing `reports.currency in ('USD', 'EUR', 'GBP', 'INR')`.
9. `202612190003_pricing_sources_fk_integrity.sql` — Forward-only idempotent carry-forward rows (`controlled_ingestion`, `last_checked_at = '2026-12-17T05:00:00Z'`) for the remaining 7 `*_2026_12_19` provider source IDs referenced by `pricing_snapshots`.

```bash
# Example using Supabase CLI against your linked project
npx supabase db push
```

Also enable **Point-in-Time Recovery (PITR)** / daily automated backups inside Supabase Database settings before onboarding production teams.

---

## 3. CI/CD & Production Smoke Test Checklist

1. GitHub Actions (`.github/workflows/ci.yml`) validates `npm ci`, `eslint`, `tsc --noEmit`, all Vitest unit suites (`npm run test`), and `npm run build` on pushes to `main`.
2. After Vercel deploys (`bom1`), run the production smoke checks:
   - `curl -s https://<domain>/api/health` -> verify `ok: true`, `region: "bom1"`, `database.reachable: true`, and measured `database.latencyMs`.
   - `curl -s https://<domain>/api/pricing/catalog | head -c 300` -> verify snapshot `snap_2026_12_19_v1`.
   - Create a workload on `/analyze`, verify `/results/[id]` renders all 5 KPIs, verify `Export -> CSV`, share dialog revocation returns HTTP `410` on `/report/[id]`, and confirm OG card loads `/api/og/[id]`.

---

## 4. Rollback Plan

- **Application Rollback:** Promote the previous immutable green deployment in Vercel Deployments UI (`Instant Rollback`), keeping database compatibility intact.
- **Database Safety:** All Phase 2–8 migrations are purely additive (`add column if not exists`, `create table if not exists`, append-only `pricing_snapshots`) with zero destructive column drops so rolling back Next.js code remains schema-compatible.
