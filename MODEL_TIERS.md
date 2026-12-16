# Model Quality Tiers per Task Type

Every model downgrade recommendation in TokenLedger must satisfy the user's stated `quality_requirement` (`must_stay_frontier`, `good_enough`, or `cheapest_that_works`) for the workload's `task_type`.

## Tier Definitions

- **`frontier`:** Satisfies `must_stay_frontier`, `good_enough`, and `cheapest_that_works`. Reserved for flagship/frontier models verified near the top of the Artificial Analysis Intelligence Index (`https://artificialanalysis.ai/leaderboards/models`) and official provider model cards.
- **`strong`:** Satisfies `good_enough` and `cheapest_that_works`. Balanced mid-tier or high-efficiency flagship models suitable for production chat, RAG/Q&A, summarisation, and standard code workflows with negligible quality loss.
- **`efficient`:** Satisfies `cheapest_that_works` (and `good_enough` ONLY for deterministic `classification_extraction` and `summarisation`). Compact / high-throughput models tailored for tagging, routing, extraction, and structured summaries.

## Task-Specific Quality Matrix & Sources

| Task Type | `frontier` Tier Models | `strong` Tier Models | `efficient` Tier Models | Primary Sources |
| --- | --- | --- | --- | --- |
| **Chat** | GPT-6.2 Astra, GPT-4o, GPT-4.1, Claude Opus 5.5, Gemini 4 Carbon | GPT-6.1 Sol, GPT-4.1 mini, Claude Sonnet 5.5, Gemini 4 Hydrogen, Mistral Large 4, DeepSeek-V4-Pro, Llama 3.3 70B | GPT-6 Luna, GPT-4o mini, Claude Haiku 5.5, Gemini Flash-Lite, Mistral Small 4, DeepSeek-V4.1-Flash, Llama 4 Maverick, Llama 3.1 8B | Artificial Analysis Intelligence Index (`https://artificialanalysis.ai/leaderboards/models`), Provider model docs |
| **Classification & Extraction** | GPT-6.2 Astra, GPT-4.1, Claude Opus 5.5, Gemini 4 Carbon | GPT-6.1 Sol, GPT-4.1 mini, Claude Sonnet 5.5, Gemini 4 Hydrogen, Mistral Large 4, DeepSeek-V4-Pro | GPT-6 Luna, GPT-4o mini, Claude Haiku 5.5, Gemini Flash-Lite, Mistral Small 4, Ministral 3 3B, DeepSeek-V4.1-Flash, Llama 4 Maverick, Llama 3.1 8B | Artificial Analysis Speed & Cost-per-Task (`https://artificialanalysis.ai/`), Groq & Mistral model cards |
| **Summarisation** | GPT-6.2 Astra, GPT-4o, Claude Opus 5.5, Gemini 4 Carbon | GPT-6.1 Sol, GPT-4.1 mini, Claude Sonnet 5.5, Gemini 4 Hydrogen, Mistral Large 4, DeepSeek-V4-Pro | GPT-6 Luna, GPT-4o mini, Claude Haiku 5.5, Gemini Flash-Lite, Mistral Small 4, DeepSeek-V4.1-Flash, Llama 4 Maverick | Artificial Analysis Long-Context & Knowledge Work (`https://artificialanalysis.ai/leaderboards/models`) |
| **Code Generation** | GPT-6.2 Astra, GPT-4.1, Claude Opus 5.5, Gemini 4 Carbon, DeepSeek-V4-Pro | GPT-6.1 Sol, Claude Sonnet 5.5, Gemini 4 Hydrogen, Mistral Large 4, DeepSeek-V4.1-Flash, Llama 3.3 70B | GPT-4.1 mini, GPT-6 Luna, Claude Haiku 5.5, Gemini Flash-Lite, Mistral Small 4, Llama 4 Maverick | Artificial Analysis Coding Pillar (`https://artificialanalysis.ai/leaderboards/models`), DeepSeek V4 docs |
| **RAG / Q&A** | GPT-6.2 Astra, GPT-4o, GPT-4.1, Claude Opus 5.5, Gemini 4 Carbon | GPT-6.1 Sol, GPT-4.1 mini, Claude Sonnet 5.5, Gemini 4 Hydrogen, Mistral Large 4, DeepSeek-V4-Pro, Llama 3.3 70B | GPT-6 Luna, GPT-4o mini, Claude Haiku 5.5, Gemini Flash-Lite, Mistral Small 4, DeepSeek-V4.1-Flash, Llama 4 Maverick | Artificial Analysis Knowledge Work & Context Benchmarks (`https://artificialanalysis.ai/`) |
| **Agentic / Multi-step** | GPT-6.2 Astra, Claude Opus 5.5, Gemini 4 Carbon, DeepSeek-V4-Pro | GPT-6.1 Sol, GPT-4.1, Claude Sonnet 5.5, Gemini 4 Hydrogen, Mistral Large 4 | GPT-4.1 mini, GPT-6 Luna, Claude Haiku 5.5, Gemini Flash-Lite, DeepSeek-V4.1-Flash | Artificial Analysis Tool-Use & Agentic Reasoning (`https://artificialanalysis.ai/`) |

## Engineering Judgment Notes

1. **Protecting Agentic & Code Quality:** Even when a compact model is cheap, we keep compact/edge models (`Ministral 3 3B`, `Llama 3.1 8B Instant`) out of `good_enough` for `code_generation` and `agentic_multi_step`, because multi-step tool failure retries erase nominal token savings.
2. **Legacy Frontier Baselines (`GPT-4o`, `GPT-4.1`):** Placed in `frontier` for general tasks where teams originally deployed them as frontier defaults, enabling the engine to surface modern higher-efficiency replacements (`DeepSeek-V4-Pro`, `Mistral Large 4`, `GPT-6.1 Sol`, `Gemini 4 Hydrogen`) with explicit trade-off summaries.
3. **Structured Classification Tolerance:** For `classification_extraction`, compact models (`Gemini Flash-Lite`, `Claude Haiku 5.5`, `GPT-6 Luna`, `Llama 3.1 8B`) satisfy `good_enough` because deterministic JSON schema constraints and few-shot labels bound variance.
