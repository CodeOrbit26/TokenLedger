# Model Quality Tiers & Defensibility (`MODEL_TIERS.md`)

Every model recommendation in TokenLedger must satisfy the user's stated quality bar (`must_stay_frontier`, `good_enough`, or `cheapest_that_works`) for the specific `task_type`. Cost alone never overrides quality eligibility.

---

## Eligibility Rules by Quality Requirement

| Requirement | Eligible Quality Tiers | Guardrail |
| --- | --- | --- |
| `must_stay_frontier` | `frontier` only | Excludes `strong` and `efficient` models and disables 30% compact-model routing. |
| `good_enough` | `frontier`, `strong` (and `efficient` strictly for `classification_extraction` & `summarisation`) | Protects `chat`, `code_generation`, `rag_qa`, and `agentic_multi_step` from under-powered tiny models. |
| `cheapest_that_works` | `frontier`, `strong`, `efficient` | Excludes ultra-small 3B edge models (`ministral-3b-2512`) from `code_generation` and `agentic_multi_step`. |

---

## Task-Specific Quality Placements

Sources referenced across placements:
- **Artificial Analysis Intelligence, Coding, Knowledge & Agentic Leaderboards:** https://artificialanalysis.ai/leaderboards/models
- **Provider Documentation:** [OpenAI](https://openai.com/api/pricing/), [Anthropic](https://www.anthropic.com/pricing), [Google Gemini](https://ai.google.dev/gemini-api/docs/pricing), [Mistral](https://mistral.ai/pricing), [DeepSeek](https://api-docs.deepseek.com/quick_start/pricing), [Groq](https://groq.com/pricing)

### 1. Chat (`chat`)
| Model | Quality Tier | Leaderboard / Docs | Reason for Placement | Known Limitations | Confidence |
| --- | --- | --- | --- | --- | --- |
| GPT-6.2 Astra | `frontier` | AA Intelligence Index + OpenAI | Top-3 conversational nuance & complex tone control | High cost ($8/$40) overkill for FAQ replies | High |
| Claude Opus 5.5 | `frontier` | AA Intelligence Index + Anthropic | Leading empathy, refusal calibration, and long-turn coherence | 5x output multiplier raises verbose chat bills | High |
| Gemini 4 Carbon | `frontier` | AA Intelligence Index + Google | Top-tier multimodal reasoning across 1M context | High context-cache floor (4,096 tokens) | High |
| GPT-4o / GPT-4.1 | `frontier` | OpenAI Model Cards | Established production conversational baselines | Superseded in cost-efficiency by GPT-6.1 Sol / Hydrogen | High |
| GPT-6.1 Sol | `strong` | AA Intelligence Index + OpenAI | Near-frontier polish at 4x lower price than Astra | Slightly weaker on open-ended creative synthesis | High |
| Claude Sonnet 5.5 | `strong` | AA Intelligence Index + Anthropic | Preferred SaaS assistant tier balancing latency & nuance | 5m sliding cache TTL drops on low-traffic apps | High |
| Gemini 4 Hydrogen | `strong` | Google Gemini Docs | Fast everyday chat across 1M context at $1.50/$7.50 | Higher cache floor (4,096 tokens) | High |
| Mistral Large 4 | `strong` | Mistral Docs + AA | Strong multilingual European chat at $1.36/$4.18 | Smaller ecosystem tooling than OpenAI/Anthropic | Medium |
| DeepSeek-V4-Pro | `strong` | AA Intelligence Index + DeepSeek | Strong analytical chat at $1.32/$3.96 Peak | Peak UTC latency variability & data residency checks | Medium |
| Llama 3.3 70B (Groq) | `strong` | AA Open-Weight + Groq | Fast LPU open-weight chat | 131K context cap; no prefix caching discount | High |
| GPT-6 Luna / GPT-4o mini / Haiku 5.5 / Flash-Lite / Mistral Small 4 / DeepSeek-Flash / Maverick 17B / Llama 3.1 8B | `efficient` | Provider Docs & AA Speed | Low-cost FAQ & triage chat | Less reliable on ambiguous multi-turn escalation | High |

### 2. Classification & Extraction (`classification_extraction`)
| Model | Quality Tier | Leaderboard / Docs | Reason for Placement | Known Limitations | Confidence |
| --- | --- | --- | --- | --- | --- |
| GPT-6.2 Astra / GPT-4.1 / Claude Opus 5.5 / Gemini 4 Carbon | `frontier` | AA Intelligence Index | Maximum edge-case schema fidelity | High over-provisioning cost for standard labels | High |
| GPT-6.1 Sol / GPT-4.1 mini / GPT-4o / Claude Sonnet 5.5 / Gemini 4 Hydrogen / Mistral Large 4 / DeepSeek-V4-Pro / Llama 3.3 70B | `strong` | AA Knowledge & Provider Cards | High JSON compliance with few-shot examples | Higher per-token cost than compact extractors | High |
| GPT-6 Luna / GPT-4o mini / Claude Haiku 5.5 / Gemini Flash-Lite / Mistral Small 4 / Ministral 3 3B / DeepSeek-Flash / Llama 4 Maverick / Llama 3.1 8B | `efficient` | AA Speed & Cost + Groq/Mistral Docs | Ideal cost-to-accuracy for deterministic schema tagging | May require strict JSON schema mode on nested extraction | High |

### 3. Summarisation (`summarisation`)
| Model | Quality Tier | Leaderboard / Docs | Reason for Placement | Known Limitations | Confidence |
| --- | --- | --- | --- | --- | --- |
| GPT-6.2 Astra / GPT-4o / Claude Opus 5.5 / Gemini 4 Carbon | `frontier` | AA Knowledge Work | Dense executive synthesis with minimal omission | Expensive on high input-token transcripts | High |
| GPT-6.1 Sol / GPT-4.1 / GPT-4.1 mini / Claude Sonnet 5.5 / Gemini 4 Hydrogen / Mistral Large 4 / DeepSeek-V4-Pro / Llama 3.3 70B | `strong` | AA Knowledge Work + Provider Docs | Strong faithfulness on multi-page docs | Watch context cap (131K) on Llama 3.3 70B | High |
| GPT-6 Luna / GPT-4o mini / Claude Haiku 5.5 / Gemini Flash-Lite / Mistral Small 4 / Ministral 3 3B / DeepSeek-Flash / Llama 4 Maverick / Llama 3.1 8B | `efficient` | Provider Docs & AA | Strong cost-efficiency for routine digests & call notes | Edge models (`3B`/`8B`) may miss subtle nuance on huge docs | Medium |

### 4. Code Generation (`code_generation`)
| Model | Quality Tier | Leaderboard / Docs | Reason for Placement | Known Limitations | Confidence |
| --- | --- | --- | --- | --- | --- |
| GPT-6.2 Astra / GPT-4.1 / Claude Opus 5.5 / Gemini 4 Carbon / DeepSeek-V4-Pro | `frontier` | AA Coding Index | Top multi-file architecture & debugging accuracy | High token spend on long repo contexts | High |
| GPT-6.1 Sol / GPT-4o / Claude Sonnet 5.5 / Gemini 4 Hydrogen / Mistral Large 4 / DeepSeek-Flash / Llama 3.3 70B | `strong` | AA Coding Index + DeepSeek Docs | Reliable daily PR review, unit tests & refactoring | DeepSeek-Flash may need explicit lint verification on complex types | High |
| GPT-4.1 mini / GPT-6 Luna / GPT-4o mini / Claude Haiku 5.5 / Gemini Flash-Lite / Mistral Small 4 / Llama 4 Maverick / Llama 3.1 8B | `efficient` | Provider Docs | Inline autocomplete and simple script generation | Higher retry rate on multi-file architectural edits | Medium |
| Ministral 3 3B | `efficient` (restricted) | Mistral Card | Edge-size 3B footprint | **Excluded from `code_generation` recommendations** due to syntax/logic drop-off | High |

### 5. RAG / Q&A (`rag_qa`)
| Model | Quality Tier | Leaderboard / Docs | Reason for Placement | Known Limitations | Confidence |
| --- | --- | --- | --- | --- | --- |
| GPT-6.2 Astra / GPT-4o / GPT-4.1 / Claude Opus 5.5 / Gemini 4 Carbon | `frontier` | AA Knowledge Work | Strict citation grounding under conflicting sources | High cost when sending large top-k chunks uncached | High |
| GPT-6.1 Sol / GPT-4.1 mini / Claude Sonnet 5.5 / Gemini 4 Hydrogen / Mistral Large 4 / DeepSeek-V4-Pro / Llama 3.3 70B | `strong` | AA Knowledge Work + Provider Cards | High retrieval accuracy paired with prompt caching | Llama 3.3 70B capped at 131K tokens & no prefix cache | High |
| GPT-6 Luna / GPT-4o mini / Claude Haiku 5.5 / Gemini Flash-Lite / Mistral Small 4 / Ministral 3 3B / DeepSeek-Flash / Llama 4 Maverick / Llama 3.1 8B | `efficient` | Provider Docs | Fast lookup over concise curated passages | Higher hallucination risk on noisy multi-hop chunks | Medium |

### 6. Agentic / Multi-step (`agentic_multi_step`)
| Model | Quality Tier | Leaderboard / Docs | Reason for Placement | Known Limitations | Confidence |
| --- | --- | --- | --- | --- | --- |
| GPT-6.2 Astra / Claude Opus 5.5 / Gemini 4 Carbon / DeepSeek-V4-Pro | `frontier` | AA Agentic Reasoning | Strong long-horizon planning, tool selection, and error recovery | Reasoning tokens billed as expensive output tokens | High |
| GPT-6.1 Sol / GPT-4.1 / GPT-4o / Claude Sonnet 5.5 / Gemini 4 Hydrogen / Mistral Large 4 | `strong` | AA Agentic Reasoning + Provider Docs | Reliable multi-step tool execution for bounded workflows | Occasional tool-argument drift on deeply nested schemas | High |
| GPT-4.1 mini / GPT-6 Luna / GPT-4o mini / Claude Haiku 5.5 / Gemini Flash-Lite / Mistral Small 4 / DeepSeek-Flash / Llama 3.3 70B / Llama 4 Maverick / Llama 3.1 8B | `efficient` | Provider Docs | Fast single-hop sub-agent workers and intent routers | Fragile on open-ended 5+ step agent loops | Medium |
| Ministral 3 3B | `efficient` (restricted) | Mistral Card | Lightweight 3B router | **Excluded from `agentic_multi_step` recommendations** due to tool-call failure rates | High |

---

## Engineering Judgment Notes

1. **No Cheap-Only Recommendations:** `Ministral 3 3B` (`$0.10/$0.10`) is explicitly excluded from `code_generation` and `agentic_multi_step` even under `cheapest_that_works`, because failed multi-step retries cost more than a slightly pricier `strong` model.
2. **Minimum Context & Cache Threshold Safety:** Candidate models must fit `avgInputTokens + avgOutputTokens <= contextWindowTokens`, and prompt caching never unlocks below the model's official minimum prefix threshold (`512`–`4,096` tokens).
