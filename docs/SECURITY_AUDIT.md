# TokenLedger — Security & Data Integrity Audit (`docs/SECURITY_AUDIT.md`)

**Audit Date:** 2026-12-17  
**Dependency Vulnerability Scan (`npm audit`):** `0 info, 0 low, 0 moderate, 0 high, 0 critical (total: 0)`

---

## 1. Security Controls Implemented & Verified

| Control Domain | Implementation | Verification Status |
| :--- | :--- | :--- |
| **Server-Side Authoritative Financial Math** | `POST /api/reports` validates strict `WorkloadSubmissionSchema`, strips arbitrary client-injected pricing/total overrides (`currentMonthlyUsd`, `inputPer1mUsd`), and recalculates deterministically via catalog snapshots. | **Verified** via automated test (`tests/unit/security-and-routes.test.ts`). |
| **Authenticated Credential Encryption** | `src/lib/security/crypto.ts` encrypts user provider usage keys (`AES-256-GCM`, 12-byte random CSPRNG IV, AAD `tokenledger-secret-v1`, SHA-256 derived 256-bit key from `ENCRYPTION_SECRET`) before DB persistence. Keys are never returned to the browser. Fails closed if `ENCRYPTION_SECRET` (<16 chars) is missing outside test mode. | **Verified** via unit test (encryption round-trip & auth-tag tamper rejection). |
| **Public Report PII Stripping & Share Revocation** | `toPublicReportProjection()` + `public_reports_view` (`security_invoker = true`) omit `email`, `companyName`, `role`, `rawPromptText`, and `ownerTokenHash`. `assertPublicShareAccessible()` returns `410 Gone` when revoked/expired and `403 Forbidden` when private. Share updates require authenticated owner (`userId`) or `sha256Hex(shareEditToken)`. | **Verified** via `public-sanitization.test.ts`, `security-and-routes.test.ts`, and Playwright E2E checks. |
| **Authentication & Tenant RLS** | `src/lib/auth/session.ts` verifies Supabase Bearer JWTs server-side via `supabase.auth.getUser(token)`. Migrations (`202612160001..202612170002`) enable RLS across all tables (`user_profiles`, `provider_connections`, `reports`, `pricing_*`) using `(select auth.uid()) = user_id` and `security_invoker = true` views. | SQL verified statically & session routes typechecked; live execution against external Supabase DB awaits user Postgres credentials. |
| **Cluster-Safe Rate Limiting & `$5/day` AI Cap** | Postgres RPCs `check_and_increment_rate_limit` and `reserve_ai_daily_spend` (`set search_path = ''`, `security definer`) coordinate burst traffic atomically when Supabase is configured, with graceful fallback to process-local memory in dev. | **Verified** in unit fallback tests; live RPC execution awaits provisioned Supabase DB. |
| **HTTP Security Headers & Payload Bounds** | `next.config.ts` sets `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, and strict `Permissions-Policy`. `readBoundedJson()` bounds JSON uploads; HTML/CSV cells escape special characters; `resend.ts` HTML-escapes interpolated labels. | **Verified** across unit tests and production build. |
| **Cron & Ingestion Secret Gating** | `POST /api/pricing/refresh` fails closed (`503`) in production if `CRON_SECRET` is missing, and requires `Bearer <CRON_SECRET>`. | Inspected & compiled cleanly. |

---

## 2. Explicit Security & Environment Limitations (Honest Disclosure)

1. **External Supabase RLS Policies Not Yet Run Against Live Instance:** Migrations (`202612170001` and `202612170002`) have not been applied to a live remote Postgres instance because `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY` are unset in local `.env`.
2. **In-Memory Fallback Limitation:** If deployed without Supabase configured, `api_rate_limits` and `ai_daily_spend_ledger` revert to per-isolate memory (`rate-limit.ts`, `spend-guard.ts`), which resets on serverless cold starts. **Do not deploy to multi-instance production without Supabase configured.**
3. **Ephemeral Cookie / Header Handling:** Authenticated client calls on `/settings` send Supabase session Bearer tokens (`Authorization: Bearer ...`) validated per-request via `getUser(token)`. Ensure HTTPS is always enforced (standard on Vercel) and set `ENCRYPTION_SECRET` (>=32 random chars) before enabling `/settings` credential saving in production.
4. **Placeholder Sender Domains:** Default `RESEND_FROM_EMAIL` (`reports@example.com`) and `supportEmail` (`hello@meterline.example`) must be replaced with verified custom DNS domains before live outbound email campaigns.
