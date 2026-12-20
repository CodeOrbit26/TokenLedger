# Pricing Sources & Conditions (`PRICING_SOURCES.md`)

**Pricing Version:** `2026-12-20.v1`  
**Snapshot ID:** `snap_2026_12_20_v1`  
**Verification Date:** `2026-12-20` (`2026-12-20T13:30:00Z`)  
**Currency:** USD per 1,000,000 tokens (`per_1m_tokens`)  
**Coverage:** 9 providers · 35 models (31 active, 4 deprecated OpenAI baselines retained for bill auditing only)

Every price, cache minimum token floor, cache lifetime, regional multiplier, and batch rule in [`src/lib/catalog/pricing.ts`](./src/lib/catalog/pricing.ts) traces to an official provider pricing document. Fields that cannot be verified are explicitly recorded as `null` (`unverified`/unlisted) and excluded from optimization credits. Non-USD display uses indicative mid-December 2026 reference multipliers (`USD=1.0`, `EUR=0.935`, `GBP=0.784`, `INR=92.31`, updated `2026-12-20`).

---

## Change Summary (`snap_2026_12_19_v1` → `snap_2026_12_20_v1`)

1. **OpenAI legacy deprecations:** `gpt-4o`, `gpt-4.1`, `gpt-4.1-mini`, and `gpt-4o-mini` marked `deprecated` (Oct 14, 2026 notice; API shutdown **Jan 14, 2027**). Retained so existing bills can be audited with a shutdown warning, and excluded from active recommendations.
2. **OpenAI GPT-6 long-context & cache TTL:** Corrected `>272K` multiplier across `gpt-6.3-astra`, `gpt-6.2-sol`, `gpt-6.1-terra`, and `gpt-6-luna` to **2× input/cached, 1.5× output**; updated default cache TTL to **30m (1.25× write; 2.5× for 12h)**.
3. **AWS Bedrock:** Enabled **50% S3 Batch Inference** on `bedrock-llama-3.3-70b` (`$0.36/$0.36`). Updated Amazon Nova Pro/Lite/Micro prompt caching to **90% read discount**, zero write surcharge, `1,000`-token minimum / `20,000`-token checkpoint max, `5m` TTL, and non-stacking Batch guard.
4. **Mistral AI:** Removed unlisted cached input prices on `mistral-small-latest` and `ministral-3b-2512` (marked `null`).
5. **Groq:** Fixed copy-paste typo in `llama-4-maverick-17b-128e-instruct` billing note (`$0.20/$0.60`, not `$0.05/$0.08`).
6. **Together AI:** Clarified Batch API 50% applies only to explicitly listed models; noted `DeepSeek-V4-Flash-0731` (`$0.14/$0.28`) vs newer `V4.1-Flash` (`~$0.30/$1.20`).
7. **Fireworks AI:** Added verified `fireworks-glm-5.3-flash` cached input rate (`$0.03/1M` standard; `$0.015` Spot/Batch); replaced non-catalog `"MiniMax M3.1 Flash"` summary mention with `"GLM-5.3 Flash"`.
8. **Indicative FX rates:** Updated `INR` (`84.90 → 92.31`), `EUR` (`0.95 → 0.935`), and `GBP` (`0.79 → 0.784`).

*(Prior `2026-12-19` correction of `gemini-3.1-flash-lite` to `$0.25/$1.50` and `2026-12-17` correction of `mistral-large-4` to `$0.70/$2.10` remain preserved in history.)*

---

## OpenAI
**Official Pricing:** https://openai.com/api/pricing/ · **Deprecations:** https://platform.openai.com/docs/deprecations — checked `2026-12-20`  
**Conditions:** Prompt caching `>=1,024` tokens, **30m default TTL (`1.25×` write; `2.5×` for 12h TTL)**; 50% async 24h Batch API; **`>272K` input triggers `2×` input/cached & `1.5×` output** across GPT-6; US data residency `~1.1×`.

- `gpt-6.3-astra` (**GPT-6.3 Astra**, Flagship, 272K std ctx): `$8.00` in / `$40.00` out · cache write `$10.00` / read `$0.40` · batch `$4.00` / `$20.00` · `>272K`: `$16.00` / `$60.00` (`$0.80` cached)
- `gpt-6.2-sol` (**GPT-6.2 Sol**, Mid-tier, 272K std ctx): `$2.00` in / `$10.00` out · cache write `$2.50` / read `$0.10` · batch `$1.00` / `$5.00` · `>272K`: `$4.00` / `$15.00` (`$0.20` cached)
- `gpt-6.1-terra` (**GPT-6.1 Terra**, Mid-tier, 272K std ctx): `$1.00` in / `$5.00` out · cache write `$1.25` / read `$0.05` · batch `$0.50` / `$2.50` · `>272K`: `$2.00` / `$7.50` (`$0.10` cached)
- `gpt-6-luna` (**GPT-6 Luna**, Smallest, 272K std ctx): `$0.10` in / `$0.50` out · cache write `$0.125` / read `$0.01` · batch `$0.05` / `$0.25` · `>272K`: `$0.20` / `$0.75` (`$0.02` cached)
- `gpt-4o` *(DEPRECATED — API shutdown `2027-01-14`)*: `$2.50` in / `$10.00` out · cache write `$2.50` / read `$1.25` · batch `$1.25` / `$5.00`
- `gpt-4.1` *(DEPRECATED — API shutdown `2027-01-14`)*: `$2.00` in / `$8.00` out · cache write `$2.00` / read `$0.50` · batch `$1.00` / `$4.00`
- `gpt-4.1-mini` *(DEPRECATED — API shutdown `2027-01-14`)*: `$0.40` in / `$1.60` out · cache write `$0.40` / read `$0.10` · batch `$0.20` / `$0.80`
- `gpt-4o-mini` *(DEPRECATED — API shutdown `2027-01-14`)*: `$0.15` in / `$0.60` out · cache write `$0.15` / read `$0.075` · batch `$0.075` / `$0.30`

*(Canonical aliases: `gpt-6.2-astra` → `gpt-6.3-astra`; `gpt-6.1-sol` → `gpt-6.2-sol`.)*

---

## Anthropic
**Official Pricing:** https://www.anthropic.com/pricing — checked `2026-12-20`  
**Conditions:** 5m TTL (`1.25×` write) or 1h TTL (`2×` write); Opus/Sonnet min `1,024` tokens, Haiku min **`4,096` tokens**; 50% Message Batches API (stacks best-effort with caching); US-only inference adds `1.1×`; Haiku 5.5 jumps **`5×`** above 100K input tokens.

- `claude-opus-5-5` (**Claude Opus 5.5**, Flagship, 1M ctx): `$4.00` in / `$20.00` out · cache write `$5.00` / read `$0.20` · batch `$2.00` / `$10.00`
- `claude-sonnet-5-5` (**Claude Sonnet 5.5**, Mid-tier, 1M ctx): `$2.00` in / `$10.00` out · cache write `$2.50` / read `$0.10` · batch `$1.00` / `$5.00`
- `claude-haiku-5-5` (**Claude Haiku 5.5**, Smallest, 1M ctx): `$0.10` / `$0.50` (≤100K) or `$0.50` / `$2.50` (>100K) · cache write `$0.125` / read `$0.01` (`$0.625`/`$0.05` >100K; min `4,096`) · batch `$0.05` / `$0.25`

---

## Google (Gemini)
**Official Pricing:** https://ai.google.dev/gemini-api/docs/pricing — checked `2026-12-20`  
**Conditions:** Context caching min `4,096` on Gemini 4 (implicit), `2,048` on Flash-Lite (`$1.00/1M/hr` explicit storage); Batch API discounts standard rates by **50%**. Thinking tokens bill as output.

- `gemini-4-carbon` (**Gemini 4 Carbon**, Flagship, 1M ctx): `$4.00` in / `$20.00` out · cache write `$4.00` / read `$0.20` · batch `$2.00` / `$10.00`
- `gemini-4-hydrogen` (**Gemini 4 Hydrogen**, Mid-tier, 1M ctx): `$1.50` in / `$7.50` out · cache write `$1.50` / read `$0.075` · batch `$0.75` / `$3.75`
- `gemini-3.1-flash-lite` (**Gemini 3.1 Flash-Lite**, Smallest, 1M ctx): `$0.25` in / `$1.50` out (audio `$0.50/1M`) · cache write `$0.25` / read `$0.025` (audio `$0.05`; storage `$1.00/1M/hr`) · batch `$0.125` / `$0.75`

---

## AWS Bedrock
**Official Pricing:** https://aws.amazon.com/bedrock/pricing/ — checked `2026-12-20`  
**Conditions:** US East baseline; Mumbai (`ap-south-1`) routes via Cross-Region Inference Profiles. S3 Batch Inference discounts Nova **and Meta Llama 3.3 70B** by **50%**. Amazon Nova prompt caching grants **90% read discount** with **zero write surcharge** (min `1,000` / max `20,000` tokens, up to 4 checkpoints, `5m` TTL) and **cannot stack with Batch Inference**.

- `amazon-nova-premier` (**Amazon Nova Premier**): `$2.50` in / `$12.50` out · cache `null` (unverified) · batch `$1.25` / `$6.25`
- `amazon-nova-pro` (**Amazon Nova Pro**): `$0.80` in / `$3.20` out · cache write `$0.80` / read **`$0.08`** (min `1,000`, max `20,000`) · batch `$0.40` / `$1.60`
- `amazon-nova-lite` (**Amazon Nova Lite**): `$0.06` in / `$0.24` out · cache write `$0.06` / read **`$0.006`** (min `1,000`, max `20,000`) · batch `$0.03` / `$0.12`
- `amazon-nova-micro` (**Amazon Nova Micro**): `$0.035` in / `$0.14` out · cache write `$0.035` / read **`$0.0035`** (min `1,000`, max `20,000`) · batch `$0.0175` / `$0.07`
- `bedrock-llama-3.3-70b` (**Llama 3.3 70B on Bedrock**): `$0.72` in / `$0.72` out · cache `null` · batch **`$0.36` / `$0.36`**

---

## Mistral AI
**Official Pricing:** https://mistral.ai/pricing — checked `2026-12-20`  
**Conditions:** Cached input rate verified on Mistral Large 4 (`$0.07/1M`, 90% off); Small 4 and Ministral 3 3B cached rates are unlisted on the official pricing table and set to `null`. Batch API offers 50%; EU-pinned residency adds `~1.1×`.

- `mistral-large-4` (**Mistral Large 4**, Flagship, 1M ctx): `$0.70` in / `$2.10` out · cache write `$0.70` / read `$0.07` · batch `$0.35` / `$1.05`
- `mistral-small-latest` (**Mistral Small 4**, Mid-tier, 256K ctx): `$0.15` in / `$0.60` out · cache **`null`** (unlisted) · batch `$0.075` / `$0.30`
- `ministral-3b-2512` (**Ministral 3 3B**, Smallest, 256K ctx): `$0.10` in / `$0.10` out · cache **`null`** (unlisted) · batch `$0.05` / `$0.05`

---

## DeepSeek
**Official Pricing:** https://api-docs.deepseek.com/quick_start/pricing — checked `2026-12-20`  
**Conditions:** Automatic disk-backed KV cache (`>=512` tokens). **No separate 24h Batch API**; automatic **50% Off-Peak UTC** outside 01:00–04:00 & 06:00–10:00 UTC Mon–Fri (weekends & Chinese public holidays all Off-Peak).

- `deepseek-v4-pro` (**DeepSeek-V4-Pro**, Flagship, 1M ctx): Peak `$1.32` / `$3.96` · Off-Peak `$0.66` / `$1.98` · cache read `$0.044` Peak / `$0.022` Off-Peak · batch `null`
- `deepseek-flash` (**DeepSeek-V4.1-Flash**, Mid-tier, 1M ctx): Peak `$0.30` / `$1.20` · Off-Peak `$0.15` / `$0.60` · cache read `$0.006` Peak / `$0.003` Off-Peak · batch `null`

*(Canonical alias: `deepseek-flash-offpeak` → `deepseek-flash`.)*

---

## Groq (LPU-Hosted Open-Weight)
**Official Pricing:** https://groq.com/pricing — checked `2026-12-20`  
**Conditions:** Standard reference list rates retained below; production SLAs and volume capacity operate under **Enterprise / Contact Sales** agreements. Prompt caching and guaranteed 24h batch percentages are conservatively set to `null` / `0`.

- `llama-3.3-70b-versatile` (**Llama 3.3 70B Versatile**, 131K ctx): `$0.59` in / `$0.79` out · cache `null` · batch `null`
- `llama-4-maverick-17b-128e-instruct` (**Llama 4 Maverick 17B**, 131K ctx): `$0.20` in / `$0.60` out · cache `null` · batch `null`
- `llama-3.1-8b-instant` (**Llama 3.1 8B Instant**, 131K ctx): `$0.05` in / `$0.08` out · cache `null` · batch `null`

---

## Together AI
**Official Pricing:** https://www.together.ai/pricing — checked `2026-12-20`  
**Conditions:** Together's 24h JSONL Batch API markets **up to 50% off on explicitly discounted models only**—verify per-model eligibility inside the Together dashboard before assuming 50%. Prefix caching is best-effort on select models.

- `together-deepseek-v4-pro` (**DeepSeek V4 Pro — Together**, 1M ctx): `$1.32` in / `$3.96` out · cache `null` · batch `$0.66` / `$1.98` (if batch-eligible)
- `together-llama-3.3-70b` (**Llama 3.3 70B — Together**, 128K ctx): `$0.88` in / `$0.88` out · cache `null` · batch `$0.44` / `$0.44` (if batch-eligible)
- `together-deepseek-flash` (**DeepSeek V4 Flash — Together**, 1M ctx): `$0.14` in / `$0.28` out (`DeepSeek-V4-Flash-0731`; newer `V4.1-Flash` lists `~$0.30/$1.20`, cached `$0.006`) · cache read `$0.03` (min `1,024`) · batch `$0.07` / `$0.14` (if batch-eligible)
- `together-llama-3.1-8b` (**Llama 3.1 8B — Together**, 128K ctx): `$0.18` in / `$0.18` out · cache `null` · batch `$0.09` / `$0.09` (if batch-eligible)

---

## Fireworks AI
**Official Pricing:** https://fireworks.ai/pricing — checked `2026-12-20`  
**Conditions:** **50% Spot / Batch discount** (spare capacity / async); US geo-pinned routing adds `~1.25×`.

- `fireworks-kimi-k3.1-pro` (**Kimi K3.1 Pro — Fireworks**): `$2.00` in / `$10.00` out · cache write `$2.00` / read `$0.20` (min `1,024`) · batch `$1.00` / `$5.00`
- `fireworks-glm-5.3` (**GLM-5.3 — Fireworks**): `$1.40` in / `$4.40` out · cache write `$1.40` / read `$0.26` (min `1,024`) · batch `$0.70` / `$2.20`
- `fireworks-deepseek-v4.1-flash` (**DeepSeek V4.1 Flash — Fireworks**): `$0.30` in / `$1.20` out · cache write `$0.30` / read `$0.006` (min `512`) · batch `$0.15` / `$0.60`
- `fireworks-glm-5.3-flash` (**GLM-5.3 Flash — Fireworks**): `$0.15` in / `$0.50` out · cache write `$0.15` / read **`$0.03`** (min `1,024`; `$0.015` Spot/Batch) · batch `$0.075` / `$0.25`
