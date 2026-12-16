# Requirements Traceability Matrix

This matrix maps every requirement from **Master Prompt 1** and **`Web Dev Assignment 2026 Credex.pdf`** to concrete modules, routes, database artifacts, tests, and Phase status.

---

## 1. Master Prompt 1 Requirements

| ID | Requirement | Artifact / Implementation Target | Phase Status |
| --- | --- | --- | --- |
| MP1-1 | Complete repository inspection & audit docs | `REPOSITORY_AUDIT.md`, `REQUIREMENTS_TRACEABILITY.md`, `ARCHITECTURE.md` | Phase 1 (Complete) |
| MP1-2 | Stack: Next.js App Router, React, TS strict, Tailwind, shadcn/ui primitives, Supabase Postgres, Zod, Recharts, React Hook Form, Vitest, Playwright, Resend, GitHub Actions | `package.json`, `tsconfig.json`, `vitest.config.ts`, `playwright.config.ts`, `.github/workflows/ci.yml` | Phase 1 |
| MP1-3 | Configurable Product Identity (`LLM Cost Optimizer` / `TokenLedger`) | `src/config/brand.ts` | Phase 1 |
| MP1-4 | Complete Design System (tokens + 18 reusable accessible primitives, Linear/Stripe/Vercel aesthetic) | `src/app/globals.css`, `src/lib/design-tokens.ts`, `src/components/ui/*` | Phase 1 |
| MP1-5 | Landing page with all 11 required sections | `src/app/page.tsx`, `src/components/landing/*` | Phase 1 |
| MP1-6 | Application pages without login gate: `/analyze`, `/results/[id]`, `/report/[id]`, `/privacy`, `/terms` | `src/app/analyze/page.tsx`, `src/app/results/[id]/page.tsx`, `src/app/report/[id]/page.tsx`, `src/app/privacy/page.tsx`, `src/app/terms/page.tsx` | Phase 1 |
| MP1-7 | Responsive layouts (desktop, tablet, mobile, zero horizontal overflow) | Tailwind responsive grid/container utilities + Playwright viewport verification | Phase 1 |
| MP1-8 | Strict layered separation (UI, services, API, DB, Zod schemas, catalogue, pricing, cost engine, optimization engine, reports, email) | `src/components/*`, `src/server/*`, `src/app/api/*`, `src/lib/*` | Phase 1 |
| MP1-9 | Database entities + actual migrations + indexes + constraints + RLS | `supabase/migrations/202612160001_initial_schema.sql`, `supabase/migrations/202612160002_seed_catalog.sql`, `supabase/migrations/202612160003_seed_quality_tiers.sql`, `supabase/migrations/202612160004_public_report_view.sql` | Phase 1 |
| MP1-10 | Engineering standards: ESLint, TS strict, env validation, error handling, structured logging, tests, CI | `eslint.config.mjs`, `src/config/env.ts`, `src/lib/logger.ts`, `src/lib/errors.ts`, `tests/*`, `.github/workflows/ci.yml` | Phase 1 |

---

## 2. Original Assignment PDF Traceability (`Web Dev Assignment 2026 Credex.pdf`)

| PDF Ref | Assignment Requirement | Implementation / Target | Phase Status |
| --- | --- | --- | --- |
| MVP-1 | 6+ providers (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, Groq/Llama) each with flagship, mid-tier, smallest models; multi-line workload; reload persistence | `src/lib/catalog/models.ts`, `src/lib/catalog/pricing.ts`, `src/components/analyze/*` (5-step wizard, provider/model cards, duplicate/collapse/validate, `localStorage` persistence) | Phase 2 (Complete) |
| MVP-2 | Plain-English intake -> LLM structured JSON -> Zod validation -> user review with explicit/inferred/missing badges -> graceful manual fallback -> `PROMPTS.md` | `src/lib/ai/intake-parser.ts`, `src/app/api/intake/parse/route.ts`, `src/components/analyze/plain-english-intake.tsx`, `src/components/analyze/review-assumptions-panel.tsx`, `PROMPTS.md` | Phase 2 (Complete) |
| MVP-3 | Deterministic cost engine: current spend, downgrade, prompt caching (min token floors & TTL), batch pricing, routing split, 20% Meterline committed capacity, non-double-counting stage waterfall, `MODEL_TIERS.md`, `PRICING_SOURCES.md` | `src/lib/engine/*` (`baseline.ts`, `eligibility.ts`, `levers.ts`, `comparison.ts`, `aggregator.ts`), `PRICING_SOURCES.md`, `MODEL_TIERS.md` | Phase 3 (Complete) |
| MVP-4 | Results page: 5 KPI cards, per-line breakdown table + mobile cards + 1-sentence reason, top 3 alternatives (with input/output prices & trade-offs), core lever chart vs. committed scenario, `$1,000+` Meterline CTA vs `<$50` honest alert signup | `src/app/results/[id]/page.tsx`, `src/components/results/*` | Phase 4 (Complete) |
| MVP-5 | Lead capture (email + optional company, role, spend band), DB storage, Resend transactional email, IP rate limiting, duplicate suppression, honeypot, 64KB size cap, `$5/day` hard spend cap | `src/app/api/leads/route.ts`, `src/lib/email/resend.ts`, `src/lib/security/*`, `src/server/lead-service.ts` | Phase 4 (Complete) |
| MVP-6 | Shareable public URL `/report/[id]` stripping email & company name + dynamic Open Graph & Twitter/X PNG image + social sharing modal | `src/app/report/[id]/page.tsx`, `src/app/api/og/[id]/route.tsx`, `src/components/results/share-report-dialog.tsx` | Phase 4 (Complete) |
| DOC-ENG | `README.md`, `ARCHITECTURE.md`, `BUILD_LOG.md`, `RETRO.md`, `TESTS.md`, `.github/workflows/ci.yml`, `PRICING_SOURCES.md`, `MODEL_TIERS.md`, `PROMPTS.md` | Root markdown deliverables | Phase 1 initiates `README.md`, `ARCHITECTURE.md`, `TESTS.md`, `PRICING_SOURCES.md`, `MODEL_TIERS.md`, `PROMPTS.md`, `.github/workflows/ci.yml`; `BUILD_LOG.md` & `RETRO.md` tracked daily |
| DOC-BIZ | `GTM.md`, `UNIT_ECONOMICS.md`, `CUSTOMER_CONVERSATIONS.md`, `LANDING_COPY.md`, `METRICS.md` | Entrepreneurial phase deliverables (requires real user interviews — never fabricated) | Deferred to Entrepreneurial / Post-Foundation Phase |
