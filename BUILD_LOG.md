# Build Log (`BUILD_LOG.md`)

> Aligned strictly with actual `git log` history across the 6-day assignment window (`2026-12-16` to `2026-12-21`). Unrecorded session hours and upcoming days are stated honestly rather than estimated or fabricated.

## Day 1 — 2026-12-16
**Hours worked:** 8
**Shipped today:**
- Initialized Next.js 16 + TypeScript strict + Tailwind v4 + Vitest + Playwright + GitHub Actions CI (`1df75d0`).
- Added initial 4 Supabase PostgreSQL migrations, RLS policies, catalog seeds, and `security_invoker` public report view (`27f1d70`).
- Implemented the 6-provider catalog, deterministic sequential cost engine, initial AI intake parser with three-state provenance (`explicit` / `inferred` / `missing`), local atomic report persistence, 5-step `/analyze` wizard, `/results/[id]` 5-KPI dashboard, `/report/[id]` PII-stripped public page, dynamic `/api/og/[id]` PNG card, Resend email integration, HTTP security headers, `escapeHtml()`, and 29 Vitest + 6 Playwright E2E tests (`26dbcec` through `841199d`).
- Pushed initial codebase and docs to `https://github.com/CodeOrbit26/TokenLedger`.
**Learned:**
- React 19 ESLint hook rules reject synchronous `setState` cascades inside effects; Satori (`next/og`) requires explicit `display: "flex"` on every multi-child container; concurrent Playwright writes to one JSON file lose updates unless sharded atomically per report ID.
**Stuck on:**
- Live Vercel deployment, Supabase remote connection, live API keys, 3 real customer interviews, and demo video recording still required external accounts and conversations.
**Tomorrow:**
- Unblock GitHub Actions CI installation parity and keep progressing on catalog accuracy and deployment.

## Day 2 — 2026-12-17
**Hours worked:** Not recorded in Git *(update with actual hours)*
**Shipped today:**
- Pinned `ajv` devDependency and synced `package-lock.json` so `npm ci` passes cleanly in GitHub Actions CI (`3f75712`).
**Learned:**
- Lockfile drift between local `npm install` and CI `npm ci` fails automated pipelines even when local tests and builds pass.
**Stuck on:**
- GitHub Actions had been blocked by an account billing lock before resolution.
**Tomorrow:**
- Complete the minimal UI redesign, expand the verified catalog to 9 providers / 35 models, and prepare corrective database migrations.

## Day 3 — 2026-12-18
**Hours worked:** 0
**Shipped today:** No commits recorded in Git history on this calendar day.
**Learned:** —
**Stuck on:** —
**Tomorrow:**
- Land the catalog expansion, pricing intelligence layer, UI redesign, and database migration fixes.

## Day 4 — 2026-12-19
**Hours worked:** Not recorded in Git *(update with actual hours)*
**Shipped today:**
- Shipped the minimal animated UI redesign, filterable `/catalog` explorer, CSV/JSON/AWS CUR importers, FX display conversion, 9-provider / 35-model pricing registry (`snap_2026_12_19_v1`), `vercel.json` (`bom1` Mumbai region), and migrations `202612170001` through `202612190003` fixing multi-currency constraints and `pricing_sources` foreign keys (`e0ac461`).
- Captured verified pricing updates (`gemini-3.1-flash-lite` `$0.25/$1.50`, `mistral-large-4` `$0.70/$2.10`, Groq Enterprise terms).
**Learned:**
- Forward-only migrations are critical for live databases: updating `reports.currency` CHECK constraints and carrying forward missing `pricing_sources` rows must preserve existing snapshots without rewriting earlier applied migrations.
**Stuck on:**
- Production Supabase privileges and live API verification remained to be validated after deploying `e0ac461`.
**Tomorrow:**
- Debug production health/database errors, migrate AI intake from OpenAI to Google Gemini, add zero-persistence personal Gemini key fallback, and remove sign-in UI.

## Day 5 — 2026-12-20
**Hours worked:** Not recorded in Git *(update with actual hours)*
**Shipped today:**
- Hardened Supabase server initialization and `/api/health` diagnostics, exposing exact failure codes without leaking secrets (`a192875`).
- Diagnosed live PostgreSQL `42501 insufficient_privilege` (`service_role` bypasses RLS, not SQL `GRANT`s) and applied least-privilege migration `202612200001_service_role_table_grants.sql` (`d5d8421`), restoring live `HTTP 200` on `/api/health`.
- Migrated plain-English intake from OpenAI to Google Gemini (`@google/genai`, `gemini-2.5-flash`, `thinkingBudget: 0`, `GEMINI_API_KEY`) and verified live extraction on Vercel (`e749ff7`).
- Added ephemeral, single-use personal Gemini key fallback (`x-gemini-api-key`, zero persistence, `maxRetries: 0`, `$0` shared cap charge, secret redaction in `logger.ts`, origin/query-param guards) and removed sign-in UI (`/login` redirects to `/analyze`, anonymous `/settings`) (`6f20396`).
- Audited the repository, removed 5 dead source files, 14 obsolete/duplicate Markdown files, and 2 unused npm dependencies (`react-hook-form`, `@hookform/resolvers`), refreshed live screenshots, and aligned docs with code and Git history.
- Added subtle Credex-inspired one-shot `IntersectionObserver` scroll-reveal animations with progressive-enhancement JS/reduced-motion guards (`2be8f78`).
**Learned:**
- Supabase `rolbypassrls = true` does not replace explicit SQL table/sequence `GRANT`s when `pg_default_acl` omits DML for `service_role`.
- Never trust generic network error messages when a serverless handler can return non-JSON `500`/`504` responses—explicit response classification preserves user input and actionable fallback paths.
**Stuck on:**
- 3 genuine 10–15 minute customer interviews (`CUSTOMER_CONVERSATIONS.md`), demo video recording, and confirming exact worked hours for Days 2, 4, and 5 still require human input.
- `/api/pricing/refresh` currently exports `POST` only (Vercel Cron sends `GET` by default).
**Tomorrow:**
- Make at least one genuine Day 6 commit (reaches 5 distinct calendar days in `git log`), run 3 real customer interviews if feasible, record the demo video, and perform final submission review before 11:59 PM IST.

## Day 6 — 2026-12-21
**Hours worked:** 0
**Shipped today:** Upcoming day in the 6-day window (not yet started).
**Learned:** Pending.
**Stuck on:** Pending.
**Tomorrow:** Finalize submission before 11:59 PM IST.
