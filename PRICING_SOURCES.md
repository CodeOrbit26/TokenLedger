# Pricing Sources

Every token rate, cache read/write rate, and batch discount in the TokenLedger cost engine is verified directly from official provider documentation.

## OpenAI
- GPT-6.2 Astra: input $8.00 / output $40.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-16
- Prompt caching (GPT-6.2 Astra): write $10.00 / read $0.40 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-16
- GPT-6.1 Sol: input $2.00 / output $10.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-16
- Prompt caching (GPT-6.1 Sol): write $2.50 / read $0.10 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-16
- GPT-6 Luna: input $0.10 / output $0.50 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-16
- Prompt caching (GPT-6 Luna): write $0.125 / read $0.01 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-16
- GPT-4o: input $2.50 / output $10.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-16
- Prompt caching (GPT-4o): write $2.50 / read $1.25 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-16
- GPT-4.1: input $2.00 / output $8.00 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-16
- Prompt caching (GPT-4.1): write $2.00 / read $0.50 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-16
- GPT-4.1 mini: input $0.40 / output $1.60 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-16
- Prompt caching (GPT-4.1 mini): write $0.40 / read $0.10 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-16
- GPT-4o mini: input $0.15 / output $0.60 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-16
- Prompt caching (GPT-4o mini): write $0.15 / read $0.075 per 1M tokens — https://openai.com/api/pricing/ — checked 2026-12-16
- Batch API: 50% discount across standard input and output rates — https://openai.com/api/pricing/ — checked 2026-12-16

## Anthropic
- Claude Opus 5.5: input $4.00 / output $20.00 per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-16
- Prompt caching (Claude Opus 5.5): write $5.00 (5m TTL 1.25x) / read $0.20 per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-16
- Claude Sonnet 5.5: input $2.00 / output $10.00 per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-16
- Prompt caching (Claude Sonnet 5.5): write $2.50 / read $0.10 per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-16
- Claude Haiku 5.5 (<=100K prompts): input $0.10 / output $0.50 per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-16
- Prompt caching (Claude Haiku 5.5): write $0.125 / read $0.01 per 1M tokens — https://www.anthropic.com/pricing — checked 2026-12-16
- Message Batches API: 50% discount across input and output tokens — https://www.anthropic.com/pricing — checked 2026-12-16

## Google (Gemini)
- Gemini 4 Carbon: input $4.00 / output $20.00 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
- Context caching (Gemini 4 Carbon): write $4.00 / read $0.20 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
- Gemini 4 Hydrogen: input $1.50 / output $7.50 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
- Context caching (Gemini 4 Hydrogen): write $1.50 / read $0.075 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
- Gemini Flash-Lite (3.1 / 2.5 series): input $0.10 / output $0.40 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
- Context caching (Gemini Flash-Lite): write $0.10 / read $0.025 per 1M tokens — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16
- Batch API: 50% discount on standard input and output rates — https://ai.google.dev/gemini-api/docs/pricing — checked 2026-12-16

## Mistral
- Mistral Large 4: input $1.36 / output $4.18 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-16
- Prompt caching (Mistral Large 4): write $1.36 / read $0.14 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-16
- Mistral Small 4 (`mistral-small-latest`): input $0.15 / output $0.60 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-16
- Prompt caching (Mistral Small 4): write $0.15 / read $0.015 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-16
- Ministral 3 3B (`ministral-3b-2512`): input $0.10 / output $0.10 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-16
- Prompt caching (Ministral 3 3B): write $0.10 / read $0.01 per 1M tokens — https://mistral.ai/pricing — checked 2026-12-16
- Batch API: 50% discount on standard list pricing — https://mistral.ai/pricing — checked 2026-12-16

## DeepSeek
- DeepSeek-V4-Pro (`deepseek-v4-pro`, Peak): input $1.32 / output $3.96 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
- Context caching (DeepSeek-V4-Pro, Peak): write $1.32 / read $0.044 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
- DeepSeek-V4.1-Flash (`deepseek-flash`, Peak): input $0.30 / output $1.20 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
- Context caching (DeepSeek-V4.1-Flash, Peak): write $0.30 / read $0.006 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16
- DeepSeek-V4.1-Flash (Off-Peak UTC window): input $0.15 / output $0.60 per 1M tokens, cache read $0.003 per 1M tokens — https://api-docs.deepseek.com/quick_start/pricing — checked 2026-12-16

## GroqCloud (Open-Weight Llama)
- Llama 3.3 70B Versatile (`llama-3.3-70b-versatile`): input $0.59 / output $0.79 per 1M tokens — https://groq.com/pricing — checked 2026-12-16
- Llama 4 Maverick 17B (`llama-4-maverick-17b-128e-instruct`): input $0.20 / output $0.60 per 1M tokens — https://groq.com/pricing — checked 2026-12-16
- Llama 3.1 8B Instant (`llama-3.1-8b-instant`): input $0.05 / output $0.08 per 1M tokens — https://groq.com/pricing — checked 2026-12-16
