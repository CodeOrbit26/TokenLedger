-- =============================================================================
-- TokenLedger (LLM Cost Optimizer) — Task-Specific Model Quality Tiers Seed
-- Aligns 1:1 with MODEL_TIERS.md and src/lib/catalog/quality-tiers.ts
-- =============================================================================

begin;

with tier_seed(slug, task_type, quality_tier, benchmark_source_name, benchmark_source_url, benchmark_score, rationale) as (
  values
    -- OpenAI GPT-6.2 Astra
    ('gpt-6.2-astra', 'chat', 'frontier', 'Artificial Analysis Intelligence Index', 'https://artificialanalysis.ai/leaderboards/models', 'Top-3 frontier composite', 'Flagship conversational accuracy and instruction adherence'),
    ('gpt-6.2-astra', 'classification_extraction', 'frontier', 'Artificial Analysis Intelligence Index', 'https://artificialanalysis.ai/leaderboards/models', 'Top-3 frontier composite', 'Maximum schema precision with higher per-token cost'),
    ('gpt-6.2-astra', 'summarisation', 'frontier', 'Artificial Analysis Knowledge Work', 'https://artificialanalysis.ai/leaderboards/models', 'Top-3 frontier composite', 'Dense synthesis across complex documents'),
    ('gpt-6.2-astra', 'code_generation', 'frontier', 'Artificial Analysis Coding Index', 'https://artificialanalysis.ai/leaderboards/models', 'Top-3 coding benchmark', 'Strong architectural code generation and multi-file edits'),
    ('gpt-6.2-astra', 'rag_qa', 'frontier', 'Artificial Analysis Knowledge Work', 'https://artificialanalysis.ai/leaderboards/models', 'Top-3 frontier composite', 'High citation faithfulness under dense context'),
    ('gpt-6.2-astra', 'agentic_multi_step', 'frontier', 'Artificial Analysis Agentic Reasoning', 'https://artificialanalysis.ai/leaderboards/models', 'Top-3 agentic reasoning', 'Reliable tool orchestration across multi-step plans'),

    -- OpenAI GPT-4o & GPT-4.1 (widely deployed baselines)
    ('gpt-4o', 'chat', 'frontier', 'OpenAI Model Card & Leaderboards', 'https://openai.com/api/pricing/', 'GPT-4-class flagship', 'Commonly deployed production baseline for conversational bots'),
    ('gpt-4o', 'classification_extraction', 'strong', 'OpenAI Model Card & Leaderboards', 'https://openai.com/api/pricing/', 'GPT-4-class flagship', 'Accurate classification, over-provisioned for simple tagging'),
    ('gpt-4o', 'summarisation', 'frontier', 'OpenAI Model Card & Leaderboards', 'https://openai.com/api/pricing/', 'GPT-4-class flagship', 'Reliable general document summarisation'),
    ('gpt-4o', 'code_generation', 'strong', 'OpenAI Model Card & Leaderboards', 'https://openai.com/api/pricing/', 'GPT-4-class flagship', 'Solid code generation superseded in efficiency by newer tiers'),
    ('gpt-4o', 'rag_qa', 'frontier', 'OpenAI Model Card & Leaderboards', 'https://openai.com/api/pricing/', 'GPT-4-class flagship', 'Dependable grounded synthesis baseline'),
    ('gpt-4o', 'agentic_multi_step', 'strong', 'OpenAI Model Card & Leaderboards', 'https://openai.com/api/pricing/', 'GPT-4-class flagship', 'Capable tool calling, outperformed by newer reasoning models'),

    ('gpt-4.1', 'chat', 'frontier', 'OpenAI GPT-4.1 Benchmarks', 'https://openai.com/api/pricing/', '1M context baseline', 'Strong instruction-following up to 1M context'),
    ('gpt-4.1', 'classification_extraction', 'frontier', 'OpenAI GPT-4.1 Benchmarks', 'https://openai.com/api/pricing/', '1M context baseline', 'High precision extraction at flagship price'),
    ('gpt-4.1', 'summarisation', 'strong', 'OpenAI GPT-4.1 Benchmarks', 'https://openai.com/api/pricing/', '1M context baseline', 'Handles long-document consolidation cleanly'),
    ('gpt-4.1', 'code_generation', 'frontier', 'OpenAI GPT-4.1 Benchmarks', 'https://openai.com/api/pricing/', '1M context baseline', 'Strong coding precision across long repositories'),
    ('gpt-4.1', 'rag_qa', 'frontier', 'OpenAI GPT-4.1 Benchmarks', 'https://openai.com/api/pricing/', '1M context baseline', 'Long-context retrieval fidelity'),
    ('gpt-4.1', 'agentic_multi_step', 'strong', 'OpenAI GPT-4.1 Benchmarks', 'https://openai.com/api/pricing/', '1M context baseline', 'Predictable structured tool invocations'),

    -- OpenAI mid & compact
    ('gpt-6.1-sol', 'chat', 'strong', 'Artificial Analysis Intelligence Index', 'https://artificialanalysis.ai/leaderboards/models', 'Mid-tier high efficiency', 'Balances frontier conversational polish at 4x lower cost than Astra'),
    ('gpt-6.1-sol', 'classification_extraction', 'strong', 'Artificial Analysis Intelligence Index', 'https://artificialanalysis.ai/leaderboards/models', 'Mid-tier high efficiency', 'Consistent JSON compliance for structured pipelines'),
    ('gpt-6.1-sol', 'summarisation', 'strong', 'Artificial Analysis Knowledge Work', 'https://artificialanalysis.ai/leaderboards/models', 'Mid-tier high efficiency', 'Low hallucination rate on multi-document summaries'),
    ('gpt-6.1-sol', 'code_generation', 'strong', 'Artificial Analysis Coding Index', 'https://artificialanalysis.ai/leaderboards/models', 'Mid-tier high efficiency', 'Strong day-to-day code synthesis and refactoring'),
    ('gpt-6.1-sol', 'rag_qa', 'strong', 'Artificial Analysis Knowledge Work', 'https://artificialanalysis.ai/leaderboards/models', 'Mid-tier high efficiency', 'High grounded accuracy with 95% cache read discount'),
    ('gpt-6.1-sol', 'agentic_multi_step', 'strong', 'Artificial Analysis Agentic Reasoning', 'https://artificialanalysis.ai/leaderboards/models', 'Mid-tier high efficiency', 'Reliable multi-step tool chains without flagship pricing'),

    ('gpt-4.1-mini', 'chat', 'strong', 'OpenAI Model Benchmarks', 'https://openai.com/api/pricing/', 'High-value mini tier', 'Fast production chat with strong instruction adherence'),
    ('gpt-4.1-mini', 'classification_extraction', 'strong', 'OpenAI Model Benchmarks', 'https://openai.com/api/pricing/', 'High-value mini tier', 'Accurate schema extraction at 5x lower cost than GPT-4.1'),
    ('gpt-4.1-mini', 'summarisation', 'strong', 'OpenAI Model Benchmarks', 'https://openai.com/api/pricing/', 'High-value mini tier', 'Concise reliable summaries for long documents'),
    ('gpt-4.1-mini', 'code_generation', 'efficient', 'OpenAI Model Benchmarks', 'https://openai.com/api/pricing/', 'High-value mini tier', 'Good for boilerplate and scripted completions'),
    ('gpt-4.1-mini', 'rag_qa', 'strong', 'OpenAI Model Benchmarks', 'https://openai.com/api/pricing/', 'High-value mini tier', 'Strong retrieval QA fidelity for SaaS copilots'),
    ('gpt-4.1-mini', 'agentic_multi_step', 'efficient', 'OpenAI Model Benchmarks', 'https://openai.com/api/pricing/', 'High-value mini tier', 'Suitable for bounded workflows with strict schema guards'),

    ('gpt-6-luna', 'chat', 'efficient', 'Artificial Analysis Speed & Cost', 'https://artificialanalysis.ai/leaderboards/models', 'Ultra-low-cost compact', 'Fast low-cost triage and FAQ conversational turns'),
    ('gpt-6-luna', 'classification_extraction', 'efficient', 'Artificial Analysis Speed & Cost', 'https://artificialanalysis.ai/leaderboards/models', 'Ultra-low-cost compact', 'Ideal for high-volume ticket tagging and routing'),
    ('gpt-6-luna', 'summarisation', 'efficient', 'Artificial Analysis Speed & Cost', 'https://artificialanalysis.ai/leaderboards/models', 'Ultra-low-cost compact', 'Cost-effective digest generation'),
    ('gpt-6-luna', 'code_generation', 'efficient', 'Artificial Analysis Speed & Cost', 'https://artificialanalysis.ai/leaderboards/models', 'Ultra-low-cost compact', 'Best kept for small boilerplate transforms'),
    ('gpt-6-luna', 'rag_qa', 'efficient', 'Artificial Analysis Speed & Cost', 'https://artificialanalysis.ai/leaderboards/models', 'Ultra-low-cost compact', 'Works well on concise, well-chunked retrieval contexts'),
    ('gpt-6-luna', 'agentic_multi_step', 'efficient', 'Artificial Analysis Speed & Cost', 'https://artificialanalysis.ai/leaderboards/models', 'Ultra-low-cost compact', 'Recommended only for simple single-branch routing'),

    ('gpt-4o-mini', 'chat', 'efficient', 'OpenAI Pricing & Benchmarks', 'https://openai.com/api/pricing/', 'Compact GPT-4-class', 'Budget chat baseline'),
    ('gpt-4o-mini', 'classification_extraction', 'efficient', 'OpenAI Pricing & Benchmarks', 'https://openai.com/api/pricing/', 'Compact GPT-4-class', 'Proven compact classifier'),
    ('gpt-4o-mini', 'summarisation', 'efficient', 'OpenAI Pricing & Benchmarks', 'https://openai.com/api/pricing/', 'Compact GPT-4-class', 'Compact summarisation option'),
    ('gpt-4o-mini', 'code_generation', 'efficient', 'OpenAI Pricing & Benchmarks', 'https://openai.com/api/pricing/', 'Compact GPT-4-class', 'Lightweight scripting helper'),
    ('gpt-4o-mini', 'rag_qa', 'efficient', 'OpenAI Pricing & Benchmarks', 'https://openai.com/api/pricing/', 'Compact GPT-4-class', 'Compact RAG fallback'),
    ('gpt-4o-mini', 'agentic_multi_step', 'efficient', 'OpenAI Pricing & Benchmarks', 'https://openai.com/api/pricing/', 'Compact GPT-4-class', 'Basic single-step tool invocations'),

    -- Anthropic
    ('claude-opus-5-5', 'chat', 'frontier', 'Artificial Analysis Intelligence Index', 'https://artificialanalysis.ai/leaderboards/models', 'Top-2 frontier composite', 'Top-tier nuance and safety in customer-facing chat'),
    ('claude-opus-5-5', 'classification_extraction', 'frontier', 'Artificial Analysis Intelligence Index', 'https://artificialanalysis.ai/leaderboards/models', 'Top-2 frontier composite', 'Maximum reasoning accuracy for ambiguous edge cases'),
    ('claude-opus-5-5', 'summarisation', 'frontier', 'Artificial Analysis Knowledge Work', 'https://artificialanalysis.ai/leaderboards/models', 'Top-2 frontier composite', 'Frontier executive synthesis with 1M context'),
    ('claude-opus-5-5', 'code_generation', 'frontier', 'Artificial Analysis Coding Index', 'https://artificialanalysis.ai/leaderboards/models', 'Leader in coding', 'Industry-leading multi-file code architecture'),
    ('claude-opus-5-5', 'rag_qa', 'frontier', 'Artificial Analysis Knowledge Work', 'https://artificialanalysis.ai/leaderboards/models', 'Top-2 frontier composite', 'Strict grounding across huge document sets'),
    ('claude-opus-5-5', 'agentic_multi_step', 'frontier', 'Artificial Analysis Agentic Reasoning', 'https://artificialanalysis.ai/leaderboards/models', 'Top-2 agentic reasoning', 'Flagship reliability for autonomous tool pipelines'),

    ('claude-sonnet-5-5', 'chat', 'strong', 'Artificial Analysis Intelligence Index', 'https://artificialanalysis.ai/leaderboards/models', 'Strong mid-tier leader', 'High-quality SaaS assistant at half the cost of Opus'),
    ('claude-sonnet-5-5', 'classification_extraction', 'strong', 'Artificial Analysis Intelligence Index', 'https://artificialanalysis.ai/leaderboards/models', 'Strong mid-tier leader', 'Near-frontier extraction reliability'),
    ('claude-sonnet-5-5', 'summarisation', 'strong', 'Artificial Analysis Knowledge Work', 'https://artificialanalysis.ai/leaderboards/models', 'Strong mid-tier leader', 'Crisp structured summarisation with 95% cache read discount'),
    ('claude-sonnet-5-5', 'code_generation', 'strong', 'Artificial Analysis Coding Index', 'https://artificialanalysis.ai/leaderboards/models', 'Strong coding mid-tier', 'Preferred everyday engineering assistant'),
    ('claude-sonnet-5-5', 'rag_qa', 'strong', 'Artificial Analysis Knowledge Work', 'https://artificialanalysis.ai/leaderboards/models', 'Strong mid-tier leader', 'High citation discipline for enterprise Q&A'),
    ('claude-sonnet-5-5', 'agentic_multi_step', 'strong', 'Artificial Analysis Agentic Reasoning', 'https://artificialanalysis.ai/leaderboards/models', 'Strong agentic mid-tier', 'Balanced multi-step tool execution'),

    ('claude-haiku-5-5', 'chat', 'efficient', 'Anthropic Model Docs & AA', 'https://www.anthropic.com/pricing', 'Compact speed tier', 'Fast low-latency support chat'),
    ('claude-haiku-5-5', 'classification_extraction', 'efficient', 'Anthropic Model Docs & AA', 'https://www.anthropic.com/pricing', 'Compact speed tier', 'High-precision tagging at $0.10/1M input'),
    ('claude-haiku-5-5', 'summarisation', 'efficient', 'Anthropic Model Docs & AA', 'https://www.anthropic.com/pricing', 'Compact speed tier', 'Fast digests and meeting notes'),
    ('claude-haiku-5-5', 'code_generation', 'efficient', 'Anthropic Model Docs & AA', 'https://www.anthropic.com/pricing', 'Compact speed tier', 'Fast inline completions and simple unit scripts'),
    ('claude-haiku-5-5', 'rag_qa', 'efficient', 'Anthropic Model Docs & AA', 'https://www.anthropic.com/pricing', 'Compact speed tier', 'Low-latency Q&A on concise context windows'),
    ('claude-haiku-5-5', 'agentic_multi_step', 'efficient', 'Anthropic Model Docs & AA', 'https://www.anthropic.com/pricing', 'Compact speed tier', 'Sub-agent router and lightweight tool calls'),

    -- Google Gemini
    ('gemini-4-carbon', 'chat', 'frontier', 'Artificial Analysis Intelligence Index', 'https://artificialanalysis.ai/leaderboards/models', 'Top-3 frontier composite', 'Flagship multimodal reasoning and conversation'),
    ('gemini-4-carbon', 'classification_extraction', 'frontier', 'Artificial Analysis Intelligence Index', 'https://artificialanalysis.ai/leaderboards/models', 'Top-3 frontier composite', 'Frontier classification across massive inputs'),
    ('gemini-4-carbon', 'summarisation', 'frontier', 'Artificial Analysis Knowledge Work', 'https://artificialanalysis.ai/leaderboards/models', 'Top-3 frontier composite', 'Deep 1M-context document synthesis'),
    ('gemini-4-carbon', 'code_generation', 'frontier', 'Artificial Analysis Coding Index', 'https://artificialanalysis.ai/leaderboards/models', 'Top-3 coding benchmark', 'Strong full-stack code generation'),
    ('gemini-4-carbon', 'rag_qa', 'frontier', 'Artificial Analysis Knowledge Work', 'https://artificialanalysis.ai/leaderboards/models', 'Top-3 frontier composite', 'Excels at large-corpus retrieval Q&A'),
    ('gemini-4-carbon', 'agentic_multi_step', 'frontier', 'Artificial Analysis Agentic Reasoning', 'https://artificialanalysis.ai/leaderboards/models', 'Top-3 agentic reasoning', 'Reliable complex planning and verification'),

    ('gemini-4-hydrogen', 'chat', 'strong', 'Google Gemini API Docs', 'https://ai.google.dev/gemini-api/docs/pricing', 'Fast everyday Gemini 4', 'High throughput with strong reasoning quality'),
    ('gemini-4-hydrogen', 'classification_extraction', 'strong', 'Google Gemini API Docs', 'https://ai.google.dev/gemini-api/docs/pricing', 'Fast everyday Gemini 4', 'Accurate structured output with 95% context cache savings'),
    ('gemini-4-hydrogen', 'summarisation', 'strong', 'Google Gemini API Docs', 'https://ai.google.dev/gemini-api/docs/pricing', 'Fast everyday Gemini 4', 'Strong 1M-context summarisation workhorse'),
    ('gemini-4-hydrogen', 'code_generation', 'strong', 'Google Gemini API Docs', 'https://ai.google.dev/gemini-api/docs/pricing', 'Fast everyday Gemini 4', 'Strong daily coding partner at 2.6x lower cost than Carbon'),
    ('gemini-4-hydrogen', 'rag_qa', 'strong', 'Google Gemini API Docs', 'https://ai.google.dev/gemini-api/docs/pricing', 'Fast everyday Gemini 4', 'Well suited for high-volume knowledge-base Q&A'),
    ('gemini-4-hydrogen', 'agentic_multi_step', 'strong', 'Google Gemini API Docs', 'https://ai.google.dev/gemini-api/docs/pricing', 'Fast everyday Gemini 4', 'Dependable multi-step agent execution'),

    ('gemini-3.1-flash-lite', 'chat', 'efficient', 'Google Gemini API Docs', 'https://ai.google.dev/gemini-api/docs/pricing', 'High-volume Flash-Lite', 'Economical high-throughput customer chat'),
    ('gemini-3.1-flash-lite', 'classification_extraction', 'efficient', 'Google Gemini API Docs', 'https://ai.google.dev/gemini-api/docs/pricing', 'High-volume Flash-Lite', 'Ultra-low-cost batch tagging and moderation'),
    ('gemini-3.1-flash-lite', 'summarisation', 'efficient', 'Google Gemini API Docs', 'https://ai.google.dev/gemini-api/docs/pricing', 'High-volume Flash-Lite', 'Affordable large-scale transcript summarisation'),
    ('gemini-3.1-flash-lite', 'code_generation', 'efficient', 'Google Gemini API Docs', 'https://ai.google.dev/gemini-api/docs/pricing', 'High-volume Flash-Lite', 'Simple snippet generation only'),
    ('gemini-3.1-flash-lite', 'rag_qa', 'efficient', 'Google Gemini API Docs', 'https://ai.google.dev/gemini-api/docs/pricing', 'High-volume Flash-Lite', 'Cost-effective simple lookup Q&A'),
    ('gemini-3.1-flash-lite', 'agentic_multi_step', 'efficient', 'Google Gemini API Docs', 'https://ai.google.dev/gemini-api/docs/pricing', 'High-volume Flash-Lite', 'Best reserved for deterministic router hops'),

    -- Mistral
    ('mistral-large-4', 'chat', 'strong', 'Artificial Analysis & Mistral Docs', 'https://mistral.ai/pricing', '1M context enterprise', 'Strong multilingual enterprise chat at $1.36/$4.18'),
    ('mistral-large-4', 'classification_extraction', 'strong', 'Artificial Analysis & Mistral Docs', 'https://mistral.ai/pricing', '1M context enterprise', 'Accurate structured entity extraction'),
    ('mistral-large-4', 'summarisation', 'strong', 'Artificial Analysis & Mistral Docs', 'https://mistral.ai/pricing', '1M context enterprise', 'Long-context European/multilingual synthesis'),
    ('mistral-large-4', 'code_generation', 'strong', 'Artificial Analysis & Mistral Docs', 'https://mistral.ai/pricing', '1M context enterprise', 'Competent coding at competitive token pricing'),
    ('mistral-large-4', 'rag_qa', 'strong', 'Artificial Analysis & Mistral Docs', 'https://mistral.ai/pricing', '1M context enterprise', 'Strong enterprise RAG accuracy'),
    ('mistral-large-4', 'agentic_multi_step', 'strong', 'Artificial Analysis & Mistral Docs', 'https://mistral.ai/pricing', '1M context enterprise', 'Solid tool calling with batch & caching support'),

    ('mistral-small-latest', 'chat', 'efficient', 'Mistral Pricing & AA', 'https://mistral.ai/pricing', 'Efficient 256K mid-tier', 'Crisp fast responses at $0.15/$0.60'),
    ('mistral-small-latest', 'classification_extraction', 'efficient', 'Mistral Pricing & AA', 'https://mistral.ai/pricing', 'Efficient 256K mid-tier', 'Fast schema extraction with 90% cache read savings'),
    ('mistral-small-latest', 'summarisation', 'efficient', 'Mistral Pricing & AA', 'https://mistral.ai/pricing', 'Efficient 256K mid-tier', 'Economical summarisation up to 256K context'),
    ('mistral-small-latest', 'code_generation', 'efficient', 'Mistral Pricing & AA', 'https://mistral.ai/pricing', 'Efficient 256K mid-tier', 'Good for straightforward code fixes'),
    ('mistral-small-latest', 'rag_qa', 'efficient', 'Mistral Pricing & AA', 'https://mistral.ai/pricing', 'Efficient 256K mid-tier', 'Good cost-to-quality ratio for RAG'),
    ('mistral-small-latest', 'agentic_multi_step', 'efficient', 'Mistral Pricing & AA', 'https://mistral.ai/pricing', 'Efficient 256K mid-tier', 'Simple routing and structured actions'),

    ('ministral-3b-2512', 'chat', 'efficient', 'Mistral Pricing & Model Card', 'https://mistral.ai/pricing', 'Edge 3B compact', 'Lightweight conversational triage'),
    ('ministral-3b-2512', 'classification_extraction', 'efficient', 'Mistral Pricing & Model Card', 'https://mistral.ai/pricing', 'Edge 3B compact', 'Lowest-cost Mistral classifier ($0.10/$0.10)'),
    ('ministral-3b-2512', 'summarisation', 'efficient', 'Mistral Pricing & Model Card', 'https://mistral.ai/pricing', 'Edge 3B compact', 'Short-form extractive summaries'),
    ('ministral-3b-2512', 'code_generation', 'efficient', 'Mistral Pricing & Model Card', 'https://mistral.ai/pricing', 'Edge 3B compact', 'Not recommended for complex coding'),
    ('ministral-3b-2512', 'rag_qa', 'efficient', 'Mistral Pricing & Model Card', 'https://mistral.ai/pricing', 'Edge 3B compact', 'Basic lookup Q&A only'),
    ('ministral-3b-2512', 'agentic_multi_step', 'efficient', 'Mistral Pricing & Model Card', 'https://mistral.ai/pricing', 'Edge 3B compact', 'Single-intent routing only'),

    -- DeepSeek
    ('deepseek-v4-pro', 'chat', 'strong', 'Artificial Analysis Intelligence Index', 'https://api-docs.deepseek.com/quick_start/pricing', 'High-value frontier MoE', 'Near-frontier reasoning at $1.32/$3.96 Peak'),
    ('deepseek-v4-pro', 'classification_extraction', 'strong', 'Artificial Analysis Intelligence Index', 'https://api-docs.deepseek.com/quick_start/pricing', 'High-value frontier MoE', 'High-precision classification with extreme cache savings'),
    ('deepseek-v4-pro', 'summarisation', 'strong', 'Artificial Analysis Knowledge Work', 'https://api-docs.deepseek.com/quick_start/pricing', 'High-value frontier MoE', 'Deep analytical synthesis across 1M tokens'),
    ('deepseek-v4-pro', 'code_generation', 'frontier', 'Artificial Analysis Coding Index', 'https://api-docs.deepseek.com/quick_start/pricing', 'Top-tier coding value', 'Frontier coding capability at a fraction of US frontier rates'),
    ('deepseek-v4-pro', 'rag_qa', 'strong', 'Artificial Analysis Knowledge Work', 'https://api-docs.deepseek.com/quick_start/pricing', 'High-value frontier MoE', 'Strong long-context reasoning'),
    ('deepseek-v4-pro', 'agentic_multi_step', 'frontier', 'Artificial Analysis Agentic Reasoning', 'https://api-docs.deepseek.com/quick_start/pricing', 'Frontier reasoning mode', 'Unified thinking mode handles complex multi-step loops'),

    ('deepseek-flash', 'chat', 'efficient', 'DeepSeek API Docs & AA', 'https://api-docs.deepseek.com/quick_start/pricing', 'Fast MoE Peak tier', 'Fast interactive chat with $0.006 cache hits'),
    ('deepseek-flash', 'classification_extraction', 'efficient', 'DeepSeek API Docs & AA', 'https://api-docs.deepseek.com/quick_start/pricing', 'Fast MoE Peak tier', 'High-throughput structured extraction'),
    ('deepseek-flash', 'summarisation', 'efficient', 'DeepSeek API Docs & AA', 'https://api-docs.deepseek.com/quick_start/pricing', 'Fast MoE Peak tier', 'Strong budget summarisation'),
    ('deepseek-flash', 'code_generation', 'strong', 'DeepSeek API Docs & AA', 'https://api-docs.deepseek.com/quick_start/pricing', 'Strong coding value', 'Excellent cost-adjusted coding loop performance'),
    ('deepseek-flash', 'rag_qa', 'efficient', 'DeepSeek API Docs & AA', 'https://api-docs.deepseek.com/quick_start/pricing', 'Fast MoE Peak tier', 'High value when repeated context hits KV cache'),
    ('deepseek-flash', 'agentic_multi_step', 'efficient', 'DeepSeek API Docs & AA', 'https://api-docs.deepseek.com/quick_start/pricing', 'Fast MoE Peak tier', 'Fast worker steps inside larger agent pipelines'),

    ('deepseek-flash-offpeak', 'chat', 'efficient', 'DeepSeek Off-Peak Schedule', 'https://api-docs.deepseek.com/quick_start/pricing', '50% Off-Peak UTC rate', 'Lowest DeepSeek rate outside peak UTC windows'),
    ('deepseek-flash-offpeak', 'classification_extraction', 'efficient', 'DeepSeek Off-Peak Schedule', 'https://api-docs.deepseek.com/quick_start/pricing', '50% Off-Peak UTC rate', 'Ideal for scheduled nightly tagging jobs'),
    ('deepseek-flash-offpeak', 'summarisation', 'efficient', 'DeepSeek Off-Peak Schedule', 'https://api-docs.deepseek.com/quick_start/pricing', '50% Off-Peak UTC rate', 'Ideal for nightly async summarisation'),
    ('deepseek-flash-offpeak', 'code_generation', 'strong', 'DeepSeek Off-Peak Schedule', 'https://api-docs.deepseek.com/quick_start/pricing', '50% Off-Peak UTC rate', 'Offline refactoring and test generation jobs'),
    ('deepseek-flash-offpeak', 'rag_qa', 'efficient', 'DeepSeek Off-Peak Schedule', 'https://api-docs.deepseek.com/quick_start/pricing', '50% Off-Peak UTC rate', 'Offline batch document Q&A'),
    ('deepseek-flash-offpeak', 'agentic_multi_step', 'efficient', 'DeepSeek Off-Peak Schedule', 'https://api-docs.deepseek.com/quick_start/pricing', '50% Off-Peak UTC rate', 'Scheduled asynchronous agent sweeps'),

    -- Groq (Open-Weight Llama)
    ('llama-3.3-70b-versatile', 'chat', 'strong', 'Artificial Analysis Open-Weight Index', 'https://groq.com/pricing', 'Open-weight 70B LPU', 'Fast open-weight conversational tier'),
    ('llama-3.3-70b-versatile', 'classification_extraction', 'strong', 'Artificial Analysis Open-Weight Index', 'https://groq.com/pricing', 'Open-weight 70B LPU', 'High-speed structured extraction without vendor lock-in'),
    ('llama-3.3-70b-versatile', 'summarisation', 'strong', 'Artificial Analysis Open-Weight Index', 'https://groq.com/pricing', 'Open-weight 70B LPU', 'Reliable open-weight summaries'),
    ('llama-3.3-70b-versatile', 'code_generation', 'strong', 'Artificial Analysis Open-Weight Index', 'https://groq.com/pricing', 'Open-weight 70B LPU', 'Capable open-weight code assistant'),
    ('llama-3.3-70b-versatile', 'rag_qa', 'strong', 'Artificial Analysis Open-Weight Index', 'https://groq.com/pricing', 'Open-weight 70B LPU', 'Fast low-latency RAG generation'),
    ('llama-3.3-70b-versatile', 'agentic_multi_step', 'efficient', 'Artificial Analysis Open-Weight Index', 'https://groq.com/pricing', 'Open-weight 70B LPU', 'Moderate tool reliability for bounded loops'),

    ('llama-4-maverick-17b-128e-instruct', 'chat', 'efficient', 'Groq & Artificial Analysis', 'https://groq.com/pricing', 'Open-weight MoE 17B', 'Very fast low-cost open-weight chat'),
    ('llama-4-maverick-17b-128e-instruct', 'classification_extraction', 'efficient', 'Groq & Artificial Analysis', 'https://groq.com/pricing', 'Open-weight MoE 17B', 'Strong low-cost classification and extraction'),
    ('llama-4-maverick-17b-128e-instruct', 'summarisation', 'efficient', 'Groq & Artificial Analysis', 'https://groq.com/pricing', 'Open-weight MoE 17B', 'Rapid summary generation'),
    ('llama-4-maverick-17b-128e-instruct', 'code_generation', 'efficient', 'Groq & Artificial Analysis', 'https://groq.com/pricing', 'Open-weight MoE 17B', 'Simple code helpers'),
    ('llama-4-maverick-17b-128e-instruct', 'rag_qa', 'efficient', 'Groq & Artificial Analysis', 'https://groq.com/pricing', 'Open-weight MoE 17B', 'Fast grounded Q&A'),
    ('llama-4-maverick-17b-128e-instruct', 'agentic_multi_step', 'efficient', 'Groq & Artificial Analysis', 'https://groq.com/pricing', 'Open-weight MoE 17B', 'Fast routing node'),

    ('llama-3.1-8b-instant', 'chat', 'efficient', 'Groq & Artificial Analysis', 'https://groq.com/pricing', 'Ultra-low-cost 8B', 'Sub-second simple responses at $0.05/$0.08'),
    ('llama-3.1-8b-instant', 'classification_extraction', 'efficient', 'Groq & Artificial Analysis', 'https://groq.com/pricing', 'Ultra-low-cost 8B', 'Cheapest hosted option for binary/multi-class tagging'),
    ('llama-3.1-8b-instant', 'summarisation', 'efficient', 'Groq & Artificial Analysis', 'https://groq.com/pricing', 'Ultra-low-cost 8B', 'Short snippet summaries'),
    ('llama-3.1-8b-instant', 'code_generation', 'efficient', 'Groq & Artificial Analysis', 'https://groq.com/pricing', 'Ultra-low-cost 8B', 'Not recommended for non-trivial code'),
    ('llama-3.1-8b-instant', 'rag_qa', 'efficient', 'Groq & Artificial Analysis', 'https://groq.com/pricing', 'Ultra-low-cost 8B', 'Simple fact extraction'),
    ('llama-3.1-8b-instant', 'agentic_multi_step', 'efficient', 'Groq & Artificial Analysis', 'https://groq.com/pricing', 'Ultra-low-cost 8B', 'Intent router only')
)
insert into public.model_quality_tiers (
  model_id, task_type, quality_tier, benchmark_source_name, benchmark_source_url, benchmark_score, rationale
)
select
  c.id,
  t.task_type,
  t.quality_tier,
  t.benchmark_source_name,
  t.benchmark_source_url,
  t.benchmark_score,
  t.rationale
from tier_seed t
join public.model_catalogue c on c.model_slug = t.slug
on conflict (model_id, task_type) do update set
  quality_tier = excluded.quality_tier,
  benchmark_source_name = excluded.benchmark_source_name,
  benchmark_source_url = excluded.benchmark_source_url,
  benchmark_score = excluded.benchmark_score,
  rationale = excluded.rationale;

commit;
