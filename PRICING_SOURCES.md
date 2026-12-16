# Pricing Sources & Conditions (`PRICING_SOURCES.md`)

**Pricing Version:** `2026-12-16.v1`  
**Verification Date:** `2026-12-16`  
**Currency:** USD per 1,000,000 tokens  

Every price, cache minimum token floor, cache lifetime, and batch rule in `src/lib/catalog/pricing.ts` is traced to an official provider pricing document. Models whose pricing cannot be verified are marked unavailable and excluded from optimization calculations.

---

## OpenAI
**Official Pricing:** https://openai.com/api/pricing/ — checked 2026-12-16  
**Prompt Caching Conditions:** Automatic prefix caching requires at least **1,024 tokens** (128-token increments thereafter); inactivity TTL is **5–10 minutes** (up to 24h with extended cache options).  
**Batch API Conditions:** 50% discount for asynchronous jobs completing within a **24-hour** window.  
**Context Conditions:** GPT-6 models apply 2x input / 1.5x output multipliers past 272K context (within their 272K standard envelope).

- `gpt-6.2-astra` (**GPT-6.2 Astra**, Flagship, 272K ctx): input `$8.00` / output `$40.00` per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-16
  - Prompt caching: write `$10.00` (1.25x) / read `$0.40` per 1M tokens · min `1,024` tokens · TTL `5–10m` — https://openai.com/api/pricing/ — checked 2026-12-16
  - Batch API: `50%` off (`$4.00` in / `$20.00` out) · 24h SLA — https://openai.com/api/pricing/ — checked 2026-12-16
- `gpt-4o` (**GPT-4o**, Flagship baseline, 128K ctx): input `$2.50` / output `$10.00` per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-16
  - Prompt caching: write `$2.50` / read `$1.25` per 1M tokens · min `1,024` tokens · TTL `5–10m` — https://openai.com/api/pricing/ — checked 2026-12-16
  - Batch API: `50%` off (`$1.25` in / `$5.00` out) — https://openai.com/api/pricing/ — checked 2026-12-16
- `gpt-4.1` (**GPT-4.1**, Flagship long-context, 1M ctx): input `$2.00` / output `$8.00` per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-16
  - Prompt caching: write `$2.00` / read `$0.50` per 1M tokens · min `1,024` tokens · TTL `5–10m` — https://openai.com/api/pricing/ — checked 2026-12-16
  - Batch API: `50%` off — https://openai.com/api/pricing/ — checked 2026-12-16
- `gpt-6.1-sol` (**GPT-6.1 Sol**, Mid-tier, 272K ctx): input `$2.00` / output `$10.00` per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-16
  - Prompt caching: write `$2.50` / read `$0.10` per 1M tokens · min `1,024` tokens · TTL `5–10m` — https://openai.com/api/pricing/ — checked 2026-12-16
  - Batch API: `50%` off — https://openai.com/api/pricing/ — checked 2026-12-16
- `gpt-4.1-mini` (**GPT-4.1 mini**, Mid-tier, 1M ctx): input `$0.40` / output `$1.60` per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-16
  - Prompt caching: write `$0.40` / read `$0.10` per 1M tokens · min `1,024` tokens · TTL `5–10m` — https://openai.com/api/pricing/ — checked 2026-12-16
  - Batch API: `50%` off — https://openai.com/api/pricing/ — checked 2026-12-16
- `gpt-6-luna` (**GPT-6 Luna**, Smallest, 272K ctx): input `$0.10` / output `$0.50` per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-16
  - Prompt caching: write `$0.125` / read `$0.01` per 1M tokens · min `1,024` tokens · TTL `5–10m` — https://openai.com/api/pricing/ — checked 2026-12-16
  - Batch API: `50%` off — https://openai.com/api/pricing/ — checked 2026-12-16
- `gpt-4o-mini` (**GPT-4o mini**, Smallest legacy baseline, 128K ctx): input `$0.15` / output `$0.60` per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-16
  - Prompt caching: write `$0.15` / read `$0.075` per 1M tokens · min `1,024` tokens · TTL `5–10m` — https://openai.com/api/pricing/ — checked 2026-12-16
  - Batch API: `50%` off — https://openai.com/api/pricing/ — checked 2026-12-16

---

## Anthropic
**Official Pricing:** https://www.anthropic.com/pricing — checked 2026-12-16  
**Prompt Caching Conditions:** Default **5-minute sliding TTL** (`1.25x` write multiplier; 1-hour extended TTL carries `2x` write). Opus/Sonnet require **1,024 tokens** minimum; **Haiku requires 4,096 tokens** minimum (requests shorter than the threshold silently ignore caching).  
**Batch API Conditions:** Message Batches API provides a flat **50% discount** for async jobs within 24 hours.  
**Context Conditions:** Haiku 5.5 jumps from `$0.10/$0.50` (`<=100K` input tokens) to `$0.50/$2.50` (`>100K` input tokens). US-only `inference_geo` adds 1.1x (not applied unless specified).

- `claude-opus-5-5` (**Claude Opus 5.5**, Flagship, 1M ctx): input `$4.00` / output `$20.00` per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-16
  - Prompt caching: write `$5.00` / read `$0.20` per 1M tokens · min `1,024` tokens · TTL `5m sliding` — https://www.anthropic.com/pricing — checked 2026-12-16
  - Batch API: `50%` off — https://www.anthropic.com/pricing — checked 2026-12-16
- `claude-sonnet-5-5` (**Claude Sonnet 5.5**, Mid-tier, 1M ctx): input `$2.00` / output `$10.00` per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-16
  - Prompt caching: write `$2.50` / read `$0.10` per 1M tokens · min `1,024` tokens · TTL `5m sliding` — https://www.anthropic.com/pricing — checked 2026-12-16
  - Batch API: `50%` off — https://www.anthropic.com/pricing — checked 2026-12-16
- `claude-haiku-5-5` (**Claude Haiku 5.5**, Smallest, 1M ctx): input `$0.10` (`<=100K`) or `$0.50` (`>100K`) / output `$0.50` (`<=100K`) or `$2.50` (`>100K`) per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-16
  - Prompt caching: write `$0.125` (`<=100K`) / read `$0.01` (`<=100K`) per 1M tokens · min `4,096` tokens · TTL `5m sliding` — https://www.anthropic.com/pricing — checked 2026-12-16
  - Batch API: `50%` off — https://www.anthropic.com/pricing — checked 2026-12-16

---

## Google (Gemini)
**Official Pricing:** https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16  
**Prompt Caching Conditions:** Context caching requires **4,096 tokens** minimum on Gemini 4 (`2,048` on Flash-Lite); explicit caching defaults to a **60-minute TTL** (with separate hourly storage billing for persistent explicit caches).  
**Batch API Conditions:** Asynchronous Batch API reduces standard input and output rates by **50%** within a 24h SLA.

- `gemini-4-carbon` (**Gemini 4 Carbon**, Flagship, 1M ctx): input `$4.00` / output `$20.00` per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
  - Context caching: write `$4.00` / read `$0.20` per 1M tokens · min `4,096` tokens · TTL `60m` — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
  - Batch API: `50%` off — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
- `gemini-4-hydrogen` (**Gemini 4 Hydrogen**, Mid-tier, 1M ctx): input `$1.50` / output `$7.50` per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
  - Context caching: write `$1.50` / read `$0.075` per 1M tokens · min `4,096` tokens · TTL `60m` — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
  - Batch API: `50%` off — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
- `gemini-3.1-flash-lite` (**Gemini Flash-Lite**, Smallest, 1M ctx): input `$0.10` / output `$0.40` per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
  - Context caching: write `$0.10` / read `$0.025` per 1M tokens · min `2,048` tokens · TTL `60m` — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
  - Batch API: `50%` off — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16

---

## Mistral
**Official Pricing:** https://mistral.ai/pricing — checked 2026-12-16  
**Prompt Caching Conditions:** Ephemeral prefix cache (~1,024-token block floor, `<5m` server-managed window) cuts cached input tokens to ~10% of standard list rate.  
**Batch API Conditions:** Asynchronous Batch API provides **50%** off standard rates.

- `mistral-large-4` (**Mistral Large 4**, Flagship, 1M ctx): input `$1.36` / output `$4.18` per 1M tokens — https://mistral.ai/pricing — checked 2026-12-16
  - Prompt caching: write `$1.36` / read `$0.14` per 1M tokens · min `1,024` tokens · TTL `<5m` — https://mistral.ai/pricing — checked 2026-12-16
  - Batch API: `50%` off — https://mistral.ai/pricing — checked 2026-12-16
- `mistral-small-latest` (**Mistral Small 4**, Mid-tier, 256K ctx): input `$0.15` / output `$0.60` per 1M tokens — https://mistral.ai/pricing — checked 2026-12-16
  - Prompt caching: write `$0.15` / read `$0.015` per 1M tokens · min `1,024` tokens · TTL `<5m` — https://mistral.ai/pricing — checked 2026-12-16
  - Batch API: `50%` off — https://mistral.ai/pricing — checked 2026-12-16
- `ministral-3b-2512` (**Ministral 3 3B**, Smallest, 256K ctx): input `$0.10` / output `$0.10` per 1M tokens — https://mistral.ai/pricing — checked 2026-12-16
  - Prompt caching: write `$0.10` / read `$0.01` per 1M tokens · min `1,024` tokens · TTL `<5m` — https://mistral.ai/pricing — checked 2026-12-16
  - Batch API: `50%` off — https://mistral.ai/pricing — checked 2026-12-16

---

## DeepSeek
**Official Pricing:** https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16  
**Prompt Caching Conditions:** Automatic disk-backed KV caching (~512-token block minimum; persistent **hours to days**).  
**Batch / Scheduling Conditions:** DeepSeek does not expose a separate 24h Batch API discount; instead, **Off-Peak UTC hours** (outside 01:00–04:00 & 06:00–10:00 UTC Mon–Fri) receive a **50% discount**, modeled explicitly via `deepseek-flash-offpeak` for scheduled async jobs.

- `deepseek-v4-pro` (**DeepSeek-V4-Pro**, Flagship Peak, 1M ctx): input `$1.32` / output `$3.96` per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
  - Context caching: write `$1.32` / read `$0.044` per 1M tokens · min `512` tokens · TTL `Hours–Days` — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
- `deepseek-flash` (**DeepSeek-V4.1-Flash**, Mid-tier Peak, 1M ctx): input `$0.30` / output `$1.20` per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
  - Context caching: write `$0.30` / read `$0.006` per 1M tokens · min `512` tokens · TTL `Hours–Days` — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
- `deepseek-flash-offpeak` (**DeepSeek-V4.1-Flash Off-Peak**, Smallest-cost async window, 1M ctx): input `$0.15` / output `$0.60` per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
  - Context caching: write `$0.15` / read `$0.003` per 1M tokens · min `512` tokens · TTL `Hours–Days` — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16

---

## GroqCloud (Hosted Open-Weight Llama)
**Official Pricing:** https://groq.com/pricing — checked 2026-12-16  
**Unsupported Optimization Guards:** Prefix caching pricing and fixed percentage Batch API discounts are not uniformly published for all Groq LPU tiers; therefore `supportsPromptCaching = false` and `batchDiscountRate = 0` so zero unsupported savings are fabricated.

- `llama-3.3-70b-versatile` (**Llama 3.3 70B Versatile**, Flagship Open-Weight, 131K ctx): input `$0.59` / output `$0.79` per 1M tokens — https://groq.com/pricing — checked 2026-12-16
- `llama-4-maverick-17b-128e-instruct` (**Llama 4 Maverick 17B**, Mid-tier Open-Weight, 131K ctx): input `$0.20` / output `$0.60` per 1M tokens — https://groq.com/pricing — checked 2026-12-16
- `llama-3.1-8b-instant` (**Llama 3.1 8B Instant**, Smallest Open-Weight, 131K ctx): input `$0.05` / output `$0.08` per 1M tokens — https://groq.com/pricing — checked 2026-12-16
