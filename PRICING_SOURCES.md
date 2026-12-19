# Pricing Sources & Conditions (`PRICING_SOURCES.md`)

**Pricing Version:** `2026-12-19.v1`  
**Snapshot ID:** `snap_2026_12_19_v1`  
**Verification Date:** `2026-12-19` (`2026-12-19T06:00:00Z`)  
**Currency:** USD per 1,000,000 tokens (`per_1m_tokens`)  
**Coverage:** 9 providers · 35 models  

Every price, cache minimum token floor, cache lifetime, regional multiplier, and batch rule in `src/lib/catalog/pricing.ts` is traced to an official provider pricing document. Fields that cannot be verified are explicitly recorded as `null` (`unavailable`) and excluded from optimization credits. Non-USD currency display uses indicative reference FX multipliers (`USD=1.0`, `EUR=0.95`, `GBP=0.79`, `INR=84.90`, snapshot `2026-12-17`).

---

## Change Summary (`snap_2026_12_17_v1` → `snap_2026_12_19_v1`)

1. **Google `gemini-3.1-flash-lite` corrected:** Paid-tier text/image/video input updated from legacy `$0.10` to verified **`$0.25 / 1M`**, output (incl. thinking tokens) from `$0.40` to **`$1.50 / 1M`**, 50% Batch API updated to **`$0.125 / $0.75`**, audio input noted at `$0.50/1M` (`$0.05` cached read), and explicit cache storage noted at `$1.00/1M tokens/hr`.
2. **Groq availability note updated:** `llama-3.3-70b-versatile` (`$0.59/$0.79`) and `llama-3.1-8b-instant` (`$0.05/$0.08`) reflect historical/standard reference pricing; production SLAs and dedicated throughput operate under **Enterprise / Contact Sales** terms.
3. **Prior `2026-12-17` reconciliation retained in history:** `mistral-large-4` remains verified at **`$0.70 / $2.10`** (`$0.07` cached, corrected from legacy `$1.36 / $4.18`); AWS Bedrock, Together AI, and Fireworks AI remain included.

---

## OpenAI
**Official Pricing:** https://openai.com/api/pricing/  
**Conditions:** Automatic prefix caching >= **1,024 tokens** (5–10m inactivity TTL); 50% asynchronous 24h Batch API; 2x input/output multiplier past 272K context on GPT-6 series; US data residency ~1.1x.

- `gpt-6.3-astra` (**GPT-6.3 Astra**, Flagship, 272K std ctx): `$8.00` in / `$40.00` out · cache write `$10.00` / read `$0.40` · batch `$4.00` / `$20.00`
- `gpt-4o` (**GPT-4o**, Flagship legacy baseline, 128K ctx): `$2.50` in / `$10.00` out · cache write `$2.50` / read `$1.25` · batch `$1.25` / `$5.00`
- `gpt-4.1` (**GPT-4.1**, Flagship long-context, 1M ctx): `$2.00` in / `$8.00` out · cache write `$2.00` / read `$0.50` · batch `$1.00` / `$4.00`
- `gpt-6.2-sol` (**GPT-6.2 Sol**, Mid-tier, 272K std ctx): `$2.00` in / `$10.00` out · cache write `$2.50` / read `$0.10` · batch `$1.00` / `$5.00`
- `gpt-6.1-terra` (**GPT-6.1 Terra**, Mid-tier, 272K std ctx): `$1.00` in / `$5.00` out · cache write `$1.25` / read `$0.05` · batch `$0.50` / `$2.50`
- `gpt-4.1-mini` (**GPT-4.1 mini**, Mid-tier, 1M ctx): `$0.40` in / `$1.60` out · cache write `$0.40` / read `$0.10` · batch `$0.20` / `$0.80`
- `gpt-6-luna` (**GPT-6 Luna**, Smallest, 272K std ctx): `$0.10` in / `$0.50` out · cache write `$0.125` / read `$0.01` · batch `$0.05` / `$0.25`
- `gpt-4o-mini` (**GPT-4o mini**, Smallest legacy baseline, 128K ctx): `$0.15` in / `$0.60` out · cache write `$0.15` / read `$0.075` · batch `$0.075` / `$0.30`

*(Canonical aliases: `gpt-6.2-astra` → `gpt-6.3-astra`; `gpt-6.1-sol` → `gpt-6.2-sol`.)*

---

## Anthropic
**Official Pricing:** https://www.anthropic.com/pricing  
**Conditions:** 5m sliding cache TTL (`1.25x` write; 1h extended TTL is `2x`); Opus/Sonnet min `1,024` tokens, Haiku min **`4,096` tokens**; 50% Message Batches API; US-only inference zone adds `1.1x`; Haiku 5.5 jumps **5x** above 100K input tokens.

- `claude-opus-5-5` (**Claude Opus 5.5**, Flagship, 1M ctx): `$4.00` in / `$20.00` out · cache write `$5.00` / read `$0.20` · batch `$2.00` / `$10.00`
- `claude-sonnet-5-5` (**Claude Sonnet 5.5**, Mid-tier, 1M ctx): `$2.00` in / `$10.00` out · cache write `$2.50` / read `$0.10` · batch `$1.00` / `$5.00`
- `claude-haiku-5-5` (**Claude Haiku 5.5**, Smallest, 1M ctx): `$0.10` / `$0.50` (<=100K) or `$0.50` / `$2.50` (>100K) · cache write `$0.125` / read `$0.01` (min 4,096) · batch `$0.05` / `$0.25`

---

## Google (Gemini)
**Official Pricing:** https://ai.google.dev/gemini-api/docs/pricing — `gemini-3.1-flash-lite` re-verified `2026-12-19`  
**Conditions:** Explicit context caching defaults to 60m TTL (min `4,096` on Gemini 4, `2,048` on Flash-Lite); Batch API discounts standard rates by **50%**. Thinking tokens bill as output.

- `gemini-4-carbon` (**Gemini 4 Carbon**, Flagship, 1M ctx): `$4.00` in / `$20.00` out · cache write `$4.00` / read `$0.20` · batch `$2.00` / `$10.00`
- `gemini-4-hydrogen` (**Gemini 4 Hydrogen**, Mid-tier, 1M ctx): `$1.50` in / `$7.50` out · cache write `$1.50` / read `$0.075` · batch `$0.75` / `$3.75`
- `gemini-3.1-flash-lite` (**Gemini 3.1 Flash-Lite**, Smallest, 1M ctx): **`$0.25` in / `$1.50` out** (text/image/video; audio input `$0.50/1M`) · cache write `$0.25` / read `$0.025` (storage `$1.00/1M/hr` separate; audio read `$0.05/1M`) · batch **`$0.125` / `$0.75`**

---

## AWS Bedrock
**Official Pricing:** https://aws.amazon.com/bedrock/pricing/  
**Conditions:** US East baseline; Mumbai (`ap-south-1`) routes via Cross-Region Inference Profiles. S3 Batch Inference discounts Nova models by 50%. Cross-task independent quality benchmarks for Nova remain `unverified`.

- `amazon-nova-premier` (**Amazon Nova Premier**): `$2.50` in / `$12.50` out · cache `null` (unverified) · batch `$1.25` / `$6.25`
- `amazon-nova-pro` (**Amazon Nova Pro**): `$0.80` in / `$3.20` out · cache write `$0.80` / read `$0.20` (min `1,024`) · batch `$0.40` / `$1.60`
- `amazon-nova-lite` (**Amazon Nova Lite**): `$0.06` in / `$0.24` out · cache write `$0.06` / read `$0.015` (min `1,024`) · batch `$0.03` / `$0.12`
- `amazon-nova-micro` (**Amazon Nova Micro**): `$0.035` in / `$0.14` out · cache write `$0.035` / read `$0.00875` (min `1,024`) · batch `$0.0175` / `$0.07`
- `bedrock-llama-3.3-70b` (**Llama 3.3 70B on Bedrock**): `$0.72` in / `$0.72` out · cache `null` · batch `null`

---

## Mistral AI
**Official Pricing:** https://mistral.ai/pricing  
**Conditions:** Ephemeral prefix cache (`>=1,024` tokens, `<5m` window) cuts reads to ~10%; 50% Batch API; EU-pinned residency adds `~1.1x`.

- `mistral-large-4` (**Mistral Large 4**, Flagship, 1M ctx): **`$0.70` in / `$2.10` out** (corrected from legacy `$1.36/$4.18`) · cache write `$0.70` / read `$0.07` · batch `$0.35` / `$1.05`
- `mistral-small-latest` (**Mistral Small 4**, Mid-tier, 256K ctx): `$0.15` in / `$0.60` out · cache write `$0.15` / read `$0.015` · batch `$0.075` / `$0.30`
- `ministral-3b-2512` (**Ministral 3 3B**, Smallest, 256K ctx): `$0.10` in / `$0.10` out · cache write `$0.10` / read `$0.01` · batch `$0.05` / `$0.05`

---

## DeepSeek
**Official Pricing:** https://api-docs.deepseek.com/quick_start/pricing  
**Conditions:** Automatic disk-backed KV cache (`>=512` tokens, hours–days TTL). **No separate 24h Batch API**; automatic **50% Off-Peak UTC** applies outside 01:00–04:00 & 06:00–10:00 UTC Mon–Fri (modeled via `workloadDistribution`).

- `deepseek-v4-pro` (**DeepSeek-V4-Pro**, Flagship, 1M ctx): Peak `$1.32` / `$3.96` · Off-Peak `$0.66` / `$1.98` · cache read `$0.044` Peak / `$0.022` Off-Peak · batch `null`
- `deepseek-flash` (**DeepSeek-V4.1-Flash**, Mid-tier, 1M ctx): Peak `$0.30` / `$1.20` · Off-Peak `$0.15` / `$0.60` · cache read `$0.006` Peak / `$0.003` Off-Peak · batch `null`

*(Canonical alias: `deepseek-flash-offpeak` → `deepseek-flash`.)*

---

## GroqCloud (LPU-Hosted Open-Weight)
**Official Pricing:** https://groq.com/pricing — access terms re-verified `2026-12-19`  
**Conditions:** Standard reference list rates retained below; production SLAs and dedicated throughput for Llama 3.3 70B & Llama 3.1 8B require **Enterprise / Contact Sales** agreements. Prompt caching and guaranteed 24h batch percentages vary by plan and are conservatively set to `null` / `0`.

- `llama-3.3-70b-versatile` (**Llama 3.3 70B Versatile**, 131K ctx): `$0.59` in / `$0.79` out (reference rate; Enterprise SLA) · cache `null` · batch `null`
- `llama-4-maverick-17b-128e-instruct` (**Llama 4 Maverick 17B**, 131K ctx): `$0.20` in / `$0.60` out · cache `null` · batch `null`
- `llama-3.1-8b-instant` (**Llama 3.1 8B Instant**, 131K ctx): `$0.05` in / `$0.08` out (reference rate; Enterprise SLA) · cache `null` · batch `null`

---

## Together AI
**Official Pricing:** https://www.together.ai/pricing  
**Conditions:** 50% asynchronous 24h JSONL Batch API discount across serverless endpoints; best-effort shared prefix caching modeled only where rate-verified.

- `together-deepseek-v4-pro` (**DeepSeek V4 Pro — Together**, 1M ctx): `$1.32` in / `$3.96` out · cache `null` · batch `$0.66` / `$1.98`
- `together-llama-3.3-70b` (**Llama 3.3 70B — Together**, 128K ctx): `$0.88` in / `$0.88` out · cache `null` · batch `$0.44` / `$0.44`
- `together-deepseek-flash` (**DeepSeek Flash — Together**, 1M ctx): `$0.14` in / `$0.28` out · cache write `$0.14` / read `$0.03` (min `1,024`) · batch `$0.07` / `$0.14`
- `together-llama-3.1-8b` (**Llama 3.1 8B — Together**, 128K ctx): `$0.18` in / `$0.18` out · cache `null` · batch `$0.09` / `$0.09`

---

## Fireworks AI
**Official Pricing:** https://fireworks.ai/pricing  
**Conditions:** 50% Spot / Async mode (best-effort Tier 3+); US geo-pinned routing adds `~1.25x`. Kimi K3.1 Pro, GLM-5.3, and GLM-5.3 Flash cross-task quality benchmarks remain `unverified`.

- `fireworks-kimi-k3.1-pro` (**Kimi K3.1 Pro — Fireworks**): `$2.00` in / `$10.00` out · cache write `$2.00` / read `$0.20` (min `1,024`) · batch `$1.00` / `$5.00`
- `fireworks-glm-5.3` (**GLM-5.3 — Fireworks**): `$1.40` in / `$4.40` out · cache write `$1.40` / read `$0.26` (min `1,024`) · batch `$0.70` / `$2.20`
- `fireworks-deepseek-v4.1-flash` (**DeepSeek V4.1 Flash — Fireworks**): `$0.30` in / `$1.20` out · cache write `$0.30` / read `$0.006` (min `512`) · batch `$0.15` / `$0.60`
- `fireworks-glm-5.3-flash` (**GLM-5.3 Flash — Fireworks**): `$0.15` in / `$0.50` out · cache `null` · batch `$0.075` / `$0.25`
