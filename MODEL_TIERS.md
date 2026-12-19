# Model Quality Tiers & Defensibility (`MODEL_TIERS.md`)

**Catalog Version:** `2026-12-19.v1` (`snap_2026_12_19_v1`)  
**Source of Truth:** `src/lib/catalog/quality-tiers.ts`  
**Coverage:** 9 providers · 35 models  

Every recommendation in TokenLedger must satisfy the workload's `qualityRequirement` (`must_stay_frontier`, `good_enough`, or `cheapest_that_works`), `taskType`, context window, modality, tool-calling, structured-output, and latency constraints. **Price alone never overrides quality eligibility.**

---

## Eligibility Guardrails

| Quality Requirement | Allowed Tiers | Automatic Safety Rule |
| --- | --- | --- |
| `must_stay_frontier` | `frontier` only | Blocks `strong`, `efficient`, and `unverified`; disables 30% compact-model routing. |
| `good_enough` | `frontier`, `strong` (`efficient` only for `classification_extraction` & `summarisation`) | Protects `chat`, `code_generation`, `rag_qa`, and `agentic_multi_step`. |
| `cheapest_that_works` | `frontier`, `strong`, `efficient` | Blocks `ministral-3b-2512` from `code_generation` and `agentic_multi_step`. |
| *(Any requirement)* | **`unverified` is NEVER auto-recommended** | Prevents recommending Amazon Nova or Fireworks Kimi/GLM models lacking independent cross-task leaderboard parity. |

Latency SLA guard: `measuredLatencyMs` is currently `null` across unbenchmarked catalog models rather than guessed; specifying a strict `latencySlaMs` filter excludes unmeasured candidates rather than fabricating latency numbers.

---

## Verified Model Placements (Matches `src/lib/catalog/quality-tiers.ts`)

Reference sources:
- [Artificial Analysis Model Leaderboards](https://artificialanalysis.ai/leaderboards/models)
- Official docs: [OpenAI](https://openai.com/api/pricing/), [Anthropic](https://www.anthropic.com/pricing), [Google Gemini](https://ai.google.dev/gemini-api/docs/pricing), [AWS Bedrock](https://aws.amazon.com/bedrock/pricing/), [Mistral](https://mistral.ai/pricing), [DeepSeek](https://api-docs.deepseek.com/quick_start/pricing), [Groq](https://groq.com/pricing), [Together AI](https://www.together.ai/pricing), [Fireworks AI](https://fireworks.ai/pricing)

| Model Slug | Provider | Chat | Class./Ext. | Summ. | Code Gen | RAG/Q&A | Agentic | Notes / Confidence |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `gpt-6.3-astra` | OpenAI | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | Flagship reasoning ($8/$40); 2x >272K ctx. |
| `gpt-4o` | OpenAI | `frontier` | `strong` | `frontier` | `strong` | `frontier` | `strong` | Established 128K baseline. |
| `gpt-4.1` | OpenAI | `frontier` | `frontier` | `strong` | `frontier` | `frontier` | `strong` | 1M ctx flat rate. |
| `gpt-6.2-sol` | OpenAI | `strong` | `strong` | `strong` | `strong` | `strong` | `strong` | Primary workhorse ($2/$10). |
| `gpt-6.1-terra` | OpenAI | `strong` | `strong` | `strong` | `strong` | `strong` | `strong` | Fast mid-tier ($1/$5). |
| `gpt-4.1-mini` | OpenAI | `efficient` | `efficient` | `efficient` | `efficient` | `strong` | `efficient` | 1M ctx compact option. |
| `gpt-6-luna` | OpenAI | `efficient` | `efficient` | `efficient` | `efficient` | `efficient` | `efficient` | High-volume budget endpoint ($0.10/$0.50). |
| `gpt-4o-mini` | OpenAI | `efficient` | `efficient` | `efficient` | `efficient` | `efficient` | `efficient` | Legacy compact baseline ($0.15/$0.60). |
| `claude-opus-5-5` | Anthropic | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | Top-tier reasoning ($4/$20). |
| `claude-sonnet-5-5` | Anthropic | `strong` | `strong` | `strong` | `strong` | `strong` | `strong` | Balanced SaaS default ($2/$10). |
| `claude-haiku-5-5` | Anthropic | `efficient` | `efficient` | `efficient` | `efficient` | `efficient` | `efficient` | Min 4,096 cache tokens; 5x >100K input. |
| `gemini-4-carbon` | Google | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | `frontier` | Flagship 1M ctx ($4/$20); min 4,096 cache. |
| `gemini-4-hydrogen` | Google | `strong` | `strong` | `strong` | `strong` | `strong` | `strong` | Fast workhorse ($1.50/$7.50); min 4,096 cache. |
| `gemini-3.1-flash-lite` | Google | `efficient` | `efficient` | `efficient` | `efficient` | `efficient` | `efficient` | Verified **$0.25/$1.50** (2,048 min cache). |
| `amazon-nova-premier` | AWS Bedrock | `unverified` | `unverified` | `unverified` | `unverified` | `unverified` | `unverified` | Excluded from auto-downgrades. |
| `amazon-nova-pro` | AWS Bedrock | `unverified` | `unverified` | `unverified` | `unverified` | `unverified` | `unverified` | Excluded from auto-downgrades. |
| `amazon-nova-lite` | AWS Bedrock | `unverified` | `unverified` | `unverified` | `unverified` | `unverified` | `unverified` | Excluded from auto-downgrades. |
| `amazon-nova-micro` | AWS Bedrock | `unverified` | `unverified` | `unverified` | `unverified` | `unverified` | `unverified` | Text-only; excluded from auto-downgrades. |
| `bedrock-llama-3.3-70b` | AWS Bedrock | `strong` | `strong` | `strong` | `strong` | `strong` | `efficient` | Medium conf.; 128K ctx; no cache/batch. |
| `mistral-large-4` | Mistral | `strong` | `strong` | `strong` | `strong` | `strong` | `strong` | Medium conf.; verified **$0.70/$2.10**. |
| `mistral-small-latest` | Mistral | `efficient` | `efficient` | `efficient` | `efficient` | `efficient` | `efficient` | 256K ctx; 90% cache read discount. |
| `ministral-3b-2512` | Mistral | `efficient` | `efficient` | `efficient` | *restricted* | `efficient` | *restricted* | Edge 3B blocked on code & agentic tasks. |
| `deepseek-v4-pro` | DeepSeek | `strong` | `strong` | `strong` | `frontier` | `strong` | `frontier` | Medium conf.; Peak $1.32/$3.96; no 24h Batch. |
| `deepseek-flash` | DeepSeek | `efficient` | `efficient` | `efficient` | `strong` | `efficient` | `efficient` | Peak $0.30/$1.20; 50% Off-Peak UTC. |
| `llama-3.3-70b-versatile` | Groq | `strong` | `strong` | `strong` | `strong` | `strong` | `efficient` | 131K ctx; Enterprise SLA; no cache/batch. |
| `llama-4-maverick-17b-128e-instruct` | Groq | `efficient` | `efficient` | `efficient` | `efficient` | `efficient` | `efficient` | 131K ctx; no cache/batch modeled. |
| `llama-3.1-8b-instant` | Groq | `efficient` | `efficient` | `efficient` | `efficient` | `efficient` | `efficient` | 8B compact; Enterprise SLA; no cache/batch. |
| `together-deepseek-v4-pro` | Together AI | `strong` | `strong` | `strong` | `frontier` | `strong` | `frontier` | Medium conf.; US-hosted + 50% Batch API. |
| `together-llama-3.3-70b` | Together AI | `strong` | `strong` | `strong` | `strong` | `strong` | `efficient` | Medium conf.; 128K ctx; 50% Batch API. |
| `together-deepseek-flash` | Together AI | `efficient` | `efficient` | `efficient` | `strong` | `efficient` | `efficient` | Medium conf.; cache read + 50% Batch API. |
| `together-llama-3.1-8b` | Together AI | `efficient` | `efficient` | `efficient` | `efficient` | `efficient` | `efficient` | Medium conf.; 50% Batch API. |
| `fireworks-kimi-k3.1-pro` | Fireworks | `unverified` | `unverified` | `unverified` | `unverified` | `unverified` | `unverified` | Excluded from auto-downgrades. |
| `fireworks-glm-5.3` | Fireworks | `unverified` | `unverified` | `unverified` | `unverified` | `unverified` | `unverified` | Excluded from auto-downgrades. |
| `fireworks-deepseek-v4.1-flash` | Fireworks | `efficient` | `efficient` | `efficient` | `strong` | `efficient` | `efficient` | Medium conf.; 50% Spot async; US 1.25x. |
| `fireworks-glm-5.3-flash` | Fireworks | `unverified` | `unverified` | `unverified` | `unverified` | `unverified` | `unverified` | Excluded from auto-downgrades. |

*(Canonical legacy aliases resolve cleanly: `gpt-6.2-astra` → `gpt-6.3-astra`, `gpt-6.1-sol` → `gpt-6.2-sol`, `deepseek-flash-offpeak` → `deepseek-flash`.)*
