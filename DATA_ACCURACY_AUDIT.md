# Data Accuracy Audit & Corrections (`DATA_ACCURACY_AUDIT.md`)

**1. Audit Date:** `2026-12-20`  
**Repository:** `https://github.com/CodeOrbit26/TokenLedger`  
**Live Deployment Inspected:** `https://tokenledger-theta.vercel.app` (snapshot before audit: `snap_2026_12_19_v1`)  
**Updated Snapshot in Repo:** `snap_2026_12_20_v1` (`2026-12-20.v1`)

> **Production DB Status:** Code, tests, and forward-only SQL migration `supabase/migrations/202612200002_data_accuracy_audit_corrections.sql` are updated **locally** only. Per instructions, **no commit, push, deployment, or live Supabase migration execution was performed** — production currently continues serving `snap_2026_12_19_v1` until approved and deployed.

---

## 2. Sources Consulted

- OpenAI API Pricing: https://openai.com/api/pricing/
- OpenAI API Deprecations: https://platform.openai.com/docs/deprecations
- Anthropic Claude Pricing: https://www.anthropic.com/pricing
- Google Gemini Developer API Pricing: https://ai.google.dev/gemini-api/docs/pricing
- AWS Bedrock Pricing & Nova Prompt Caching: https://aws.amazon.com/bedrock/pricing/
- Mistral AI API Pricing & Caching Docs: https://mistral.ai/pricing
- DeepSeek API Pricing: https://api-docs.deepseek.com/quick_start/pricing
- Groq Pricing: https://groq.com/pricing
- Together AI Pricing & Batch API Docs: https://www.together.ai/pricing
- Fireworks AI Pricing: https://fireworks.ai/pricing
- Mid-December 2026 FX Market Averages (EUR / GBP / INR vs. USD)

---

## 3–6. Audit Scope Counts

| Dimension | Count |
| --- | :---: |
| **Providers checked** | `9` (OpenAI, Anthropic, Google Gemini, AWS Bedrock, Mistral AI, DeepSeek, Groq, Together AI, Fireworks AI) |
| **Models checked** | `35` (`31` active, `4` deprecated OpenAI baselines) |
| **Pricing snapshot fields checked** | `~420+` (`input`, `output`, `cache read`, `cache write`, `cache min floor`, `TTL`, `batch in/out/rate`, `long-context multipliers`, `regional multipliers`, `conditions`) |
| **Quality-tier records checked** | `210` (`35` models × `6` task types) |
| **FX rates checked** | `4` (`USD`, `EUR`, `GBP`, `INR`) |

---

## 7–10. Detailed Correction Table

| Provider | Model | Field | Existing value | Correct value | Source | Status |
| --- | --- | --- | --- | --- | --- | --- |
| OpenAI | `gpt-4o`, `gpt-4.1`, `gpt-4.1-mini`, `gpt-4o-mini` | `availability` / deprecation | `available` (no warning; actively recommended) | `deprecated` (notice `2026-10-14`, API shutdown **`2027-01-14`**); retained for auditing existing bills only, excluded from active recommendations | OpenAI Deprecations (`platform.openai.com/docs/deprecations`) | **OUTDATED** |
| OpenAI | `gpt-6.3-astra` | `longContextOutputMultiplier` (`>272K` ctx) | `2.0x` output (`$80/1M`) | **`1.5x` output (`$60/1M`)**, `2.0x` input/cached | OpenAI API Pricing | **INCORRECT** |
| OpenAI | `gpt-6.2-sol`, `gpt-6.1-terra`, `gpt-6-luna` | `longContextThresholdTokens` / multipliers | Missing (`undefined`) | **`272,000` threshold, `2.0x` input/cached, `1.5x` output** | OpenAI API Pricing | **INCORRECT** |
| OpenAI | GPT-6 series (`astra`, `sol`, `terra`, `luna`) | `cacheLifetimeDescription` | `"5–10m inactivity TTL (1.25x write)"` | **`"30m default TTL (1.25x write; 2.5x for 12h)"`** | OpenAI Prompt Caching Docs | **OUTDATED** |
| AWS Bedrock | `bedrock-llama-3.3-70b` | `supportsBatchApi`, batch rates | `false`, `null`, `null`, `0` | **`true`, `$0.36` in / `$0.36` out (`50%` S3 Batch Inference)** | AWS Bedrock Pricing | **INCORRECT** |
| AWS Bedrock | `amazon-nova-pro`, `lite`, `micro` | `cachedInputReadPer1mUsd`, `cacheMinPrefixTokens`, TTL, stacking | `~75%` off (`$0.20`/`$0.015`/`$0.00875`), `1,024` min, Batch+Cache stackable | **`90%` read off (`$0.08`/`$0.006`/`$0.0035`), `1,000` min / `20,000` max, `5m` TTL, zero write fee, `cacheIncompatibleWithBatch: true`** | AWS Bedrock Nova Caching Docs | **INCORRECT** |
| Mistral AI | `mistral-small-latest`, `ministral-3b-2512` | `supportsPromptCaching`, cache rates | `true`, `$0.015`/`$0.01` | **`false`, `null` (unlisted on official rate card)** | Mistral API Pricing | **UNVERIFIED** |
| Groq | `llama-4-maverick-17b-128e-instruct` | `pricingConditions` text | `"Standard reference rate ($0.05/$0.08)"` (copy-paste typo) | **`"Standard reference rate ($0.20/$0.60)"`** | Groq Pricing | **INCORRECT** |
| Together AI | All 4 models | `batchConditions` & `together-deepseek-flash` note | Blanket 50% Batch claim | **Clarified 50% applies to explicitly eligible models only**; noted `V4-Flash-0731` (`$0.14/$0.28`) vs newer `V4.1-Flash` (`~$0.30/$1.20`) | Together AI Batch Docs | **OUTDATED** |
| Fireworks AI | `fireworks-glm-5.3-flash` | `supportsPromptCaching`, `cachedInputReadPer1mUsd` | `false`, `null` | **`true`, `$0.03/1M` standard (`$0.015` Spot/Batch)** | Fireworks AI Pricing | **OUTDATED** |
| Fireworks AI | `providers.ts` summary | Model name | `"MiniMax M3.1 Flash"` (not in catalog) | **`"GLM-5.3 Flash"`** | Internal catalog check | **INCORRECT** |
| FX (`fx.ts`) | Display currencies | `EUR`, `GBP`, `INR` vs `USD` (`2026-12-17`) | `EUR: 0.95`, `GBP: 0.79`, **`INR: 84.90`** | **`EUR: 0.935`, `GBP: 0.784`, `INR: 92.31`** (`2026-12-20`) | Mid-Dec 2026 mid-market | **OUTDATED** |
| Cost Engine | `levers.ts` (`evaluatePromptCachingLever`) | `avgInputTokens` threshold lookup | Used raw `line.avgInputTokens` | Uses **post-trim `effectiveInputTokens`** for long-context tier lookup | Mathematical audit | **INCORRECT** |
| Cost Engine | `aggregator.ts` | Batch + Cache stacking on Nova | Allowed stacking both levers | Enforces **mutually exclusive non-stacking** when `cacheIncompatibleWithBatch: true` (picks higher single lever with warning) | AWS Bedrock Nova docs | **INCORRECT** |

### Confirmed Verified (No Change Required)
- **Anthropic:** `claude-opus-5-5` (`$4/$20`, cache write `$5`/read `$0.20`, batch `$2/$10`), `claude-sonnet-5-5` (`$2/$10`, write `$2.50`/read `$0.10`, batch `$1/$5`), `claude-haiku-5-5` (`$0.10/$0.50` ≤100K, `5×` >100K, `4,096` min cache, batch `$0.05/$0.25`) — **VERIFIED**.
- **Google Gemini:** `gemini-4-carbon` (`$4/$20`), `gemini-4-hydrogen` (`$1.50/$7.50`), `gemini-3.1-flash-lite` (`$0.25/$1.50`, audio `$0.50`, cached read `$0.025`, storage `$1.00/1M/hr`, 50% batch `$0.125/$0.75`) — **VERIFIED**.
- **AWS Bedrock Nova base rates:** Premier (`$2.50/$12.50`, batch `$1.25/$6.25`), Pro (`$0.80/$3.20`), Lite (`$0.06/$0.24`), Micro (`$0.035/$0.14`), Llama 3.3 70B (`$0.72/$0.72`) — **VERIFIED**.
- **Mistral Large 4:** `$0.70/$2.10`, cached `$0.07/1M`, 50% batch — **VERIFIED**.
- **DeepSeek:** `deepseek-v4-pro` (Peak `$1.32/$3.96`, Off-Peak `$0.66/$1.98`, cache `$0.044`/`$0.022`, no 24h Batch), `deepseek-flash` (Peak `$0.30/$1.20`, Off-Peak `$0.15/$0.60`, cache `$0.006`/`$0.003`, no 24h Batch) — **VERIFIED**.
- **Groq reference rates:** `llama-3.3-70b-versatile` (`$0.59/$0.79`), `llama-4-maverick-17b-128e-instruct` (`$0.20/$0.60`), `llama-3.1-8b-instant` (`$0.05/$0.08`) — **VERIFIED** (with Enterprise SLA caveat).
- **Together AI base rates:** `Llama-3.3-70B-Instruct-Turbo` (`$0.88/$0.88`), `Meta-Llama-3.1-8B-Instruct-Turbo` (`$0.18/$0.18`) — **VERIFIED**.
- **Fireworks AI base rates:** `Kimi K3.1 Pro` (`$2/$10`, `$0.20` cached), `GLM-5.3` (`$1.40/$4.40`, `$0.26` cached), `DeepSeek V4.1 Flash` (`$0.30/$1.20`, `$0.006` cached), `GLM-5.3 Flash` (`$0.15/$0.50`, `$0.03` cached) — **VERIFIED**.

---

## 9. Demo Data, Synthetic Values & Quality-Tier Claims

- **`DEMO_SUPPORT_SAAS_SUBMISSION` (`demo-support-saas`)**: Classified as **ILLUSTRATIVE**. Clearly labelled `"Modeled estimate (non-production billing telemetry)"` in `/results/demo-support-saas` and `/report/demo-support-saas`. Live production before this audit showed `gpt-4o → gpt-4.1-mini` (`$1,150.00 → $50.23`). Locally with `snap_2026_12_20_v1` and deprecated `gpt-4.1-mini` excluded, `demo-support-saas` computes **`$1,150.00 → $69.24`** (`$1,080.76/mo` savings): `Customer Support Copilot` routes `gpt-4o → llama-3.3-70b-versatile` (`$460.00 → $58.32`) and `Nightly Ticket Tagging & Extraction` routes `gpt-4o → llama-3.1-8b-instant` (`$690.00 → $10.92`), with `Jan 14, 2027` deprecation warnings surfaced (`hasDeprecationWarning: true`).
- **`LANDING_COPY.md` Social Proof:** Clearly labelled `[MOCKED SOCIAL PROOF — NOT REAL TESTIMONIALS]` and NOT rendered on the live app.
- **Quality tiers (`MODEL_TIERS.md`):** Independent benchmark scores are not fabricated; 7 models (`amazon-nova-*`, `fireworks-kimi-k3.1-pro`, `fireworks-glm-5.3`, `fireworks-glm-5.3-flash`) are conservatively gated as `unverified` and blocked from auto-recommendations. `medium` confidence engineering judgments remain explicitly noted.

---

## 11. Tests Added & Results

- Updated `tests/unit/pricing-catalog.test.ts` with a 6-part regression test covering:
  1. GPT-6 `>272K` asymmetric `2×` input/cached and `1.5×` output multipliers.
  2. Deprecated OpenAI models auditable as baseline (with `Jan 14, 2027` warning) and excluded from recommendations.
  3. AWS Bedrock Llama 3.3 70B 50% Batch API + Nova `1,000`-token floor, `90%` read discount, and non-stacking Batch/Cache guard.
  4. Mistral Small 4 / Ministral 3 3B `null` cache returning `$0`.
  5. Fireworks GLM-5.3 Flash `$0.03/1M` cache + Groq Maverick `$0.20/$0.60` condition text fix.
  6. Haiku 5.5 caching using post-trim `effectiveInputTokens` around the `100K` `5×` threshold.
- Updated snapshot/FX assertions in `optimization-strategies.test.ts`, `security-and-routes.test.ts`, `migration-blockers.test.ts`, `service-role-grants-migration.test.ts`, and `tests/e2e/smoke.spec.ts`.
- **Executed verification results (`2026-12-20`):**
  - `npm run lint` (`eslint .`) — **PASS (0 errors, 0 warnings)**
  - `npm run typecheck` (`tsc --noEmit`) — **PASS (0 errors)**
  - `npm run test` (`vitest run`) — **PASS (14/14 files, 89/89 tests, `1.45s`)**
  - `npm run build` (`next build`) — **PASS (26 routes, compiled in `1343ms`, TypeScript in `5.6s`)**
  - `npm run test:e2e` (`playwright test`) — **PASS (6/6 runs, `23.8s`)**
  - Local `GET /api/reports/demo-support-saas` verified `snap_2026_12_20_v1`, `$1,150.00 → $69.24`, and `hasDeprecationWarning: true`.

---

## 12. Remaining Unverified Information

- **Together AI per-model Batch discount eligibility:** Public docs state "up to 50% off" only on explicitly listed models; exact per-model eligibility for DeepSeek/Llama endpoints requires checking a live Together AI billing dashboard.
- **Amazon Nova Premier prompt caching:** Official rate not publicly verified here; remains `null`.
- **GroqCloud Enterprise SLA rates:** `llama-3.3-70b-versatile` and `llama-3.1-8b-instant` remain reference list rates; custom enterprise volume pricing may differ.
- **Latency (`measuredLatencyMs`):** Remains `null` across all 35 catalog models rather than guessed from marketing claims.
- **Live benchmark scores:** No raw benchmark percentages (MMLU/SWE-bench scores) are stored or displayed; tier placements rely on leaderboard categories and explicit engineering judgment notes in `MODEL_TIERS.md`.
- **Customer evidence (`CUSTOMER_CONVERSATIONS.md`):** Still `0/3` genuine interviews — nothing fabricated.

---

## 13. Production Verification Status

- **Before this audit (verified read-only via `curl`):** Production (`https://tokenledger-theta.vercel.app`) serves `snap_2026_12_19_v1` (`9` providers, `35` models, `demo-support-saas` showing `$1,150.00 → $50.23` recommending deprecated `gpt-4.1-mini`).
- **Local repo after corrections:** Updated to `snap_2026_12_20_v1` + new forward-only migration `supabase/migrations/202612200002_data_accuracy_audit_corrections.sql`.
- **Production DB & deployment:** **Not yet updated** — awaiting your explicit approval to apply migration `202612200002`, commit, push, and deploy.
