-- =============================================================================
-- TokenLedger — 2026-12-20 Full Data Accuracy Audit Corrections
-- Forward-only, idempotent migration. Preserves all prior snap_2026_12_17_v1
-- and snap_2026_12_19_v1 rows without mutation.
--
-- Corrections recorded:
--   1. OpenAI GPT-4o / GPT-4.1 / GPT-4.1 mini / GPT-4o mini marked 'deprecated'
--      (Oct 14, 2026 notice; API shutdown Jan 14, 2027).
--   2. OpenAI GPT-6 series >272K context multiplier documented (2x input / 1.5x output)
--      and cache TTL updated (30m default at 1.25x write; 2.5x for 12h).
--   3. AWS Bedrock Llama 3.3 70B S3 Batch Inference enabled ($0.36/$0.36, 50% off).
--   4. AWS Bedrock Amazon Nova Pro/Lite/Micro cache reads updated to 90% discount
--      (min 1,000 / max 20,000 tokens, 5m TTL, zero write fee, no Batch stacking).
--   5. Mistral Small 4 & Ministral 3 3B unlisted cached input rates set to NULL.
--   6. Groq Llama 4 Maverick billing note fixed ($0.20/$0.60, not $0.05/$0.08).
--   7. Fireworks GLM-5.3 Flash verified cached input rate added ($0.03/1M).
--   8. Together AI Batch API note clarified (50% applies to eligible models only).
-- =============================================================================

begin;

-- Refresh provider billing notes where verified corrections changed
update public.pricing_providers
set
  billing_structure_note = 'Automatic prompt caching (>=1,024 tokens, 30m default TTL at 1.25x write / 2.5x for 12h TTL), 50% asynchronous 24h Batch API, >272K context triggers 2x input & 1.5x output on GPT-6, ~10% US data residency premium. Legacy GPT-4o / GPT-4.1 shut down Jan 14, 2027.',
  updated_at = now()
where provider_id = 'openai';

update public.pricing_providers
set
  billing_structure_note = '50% asynchronous S3 Batch Inference (including Meta Llama 3.3 70B); Amazon Nova prompt caching gives 90% cache-read discount (zero write surcharge, min 1,000 / max 20,000 tokens, 5m TTL, incompatible with Batch). Mumbai (ap-south-1) uses Cross-Region Inference Profiles.',
  updated_at = now()
where provider_id = 'aws_bedrock';

update public.pricing_providers
set
  billing_structure_note = 'Prompt caching rate published for Mistral Large 4 ($0.07/1M read; Small 4 and Ministral 3 cached rates unlisted and conservatively omitted); Batch API offers 50% discounts; EU-pinned residency adds ~10%.',
  updated_at = now()
where provider_id = 'mistral';

update public.pricing_providers
set
  billing_structure_note = 'Batch API (up to 24h JSONL) markets up to 50% off on explicitly discounted models only—verify per-model eligibility in Together dashboard; shared prefix cache is best-effort on select models.',
  updated_at = now()
where provider_id = 'together_ai';

update public.pricing_providers
set
  summary = 'High-throughput OpenAI-compatible hosting for Kimi K3.1 Pro, GLM-5.3, DeepSeek V4.1 Flash, and GLM-5.3 Flash.',
  updated_at = now()
where provider_id = 'fireworks_ai';

-- 2026-12-20 official pricing source records
insert into public.pricing_sources (
  source_id, provider_id, title, official_url, verification_method, last_checked_at, notes
) values
  ('src_openai_2026_12_20', 'openai', 'OpenAI Official API Pricing Documentation', 'https://openai.com/api/pricing/', 'official_docs_verified', '2026-12-20T13:30:00Z', 'Verified GPT-6 rates, 30m 1.25x cache write TTL, >272K 2x in / 1.5x out multipliers, and Jan 14, 2027 deprecation of GPT-4o/4.1 families.'),
  ('src_anthropic_2026_12_20', 'anthropic', 'Anthropic Official API Pricing Documentation', 'https://www.anthropic.com/pricing', 'official_docs_verified', '2026-12-20T13:30:00Z', 'Verified Claude Opus/Sonnet/Haiku 5.5 rates, 1.25x 5m / 2x 1h cache writes, and 50% Message Batches API.'),
  ('src_google_2026_12_20', 'google', 'Google (Gemini) Official API Pricing Documentation', 'https://ai.google.dev/gemini-api/docs/pricing', 'official_docs_verified', '2026-12-20T13:30:00Z', 'Verified Gemini 4 Carbon ($4/$20), Hydrogen ($1.50/$7.50), and 3.1 Flash-Lite ($0.25/$1.50; $0.025 cached read; $1/1M/hr storage; 50% Batch).'),
  ('src_aws_bedrock_2026_12_20', 'aws_bedrock', 'AWS Bedrock Official API Pricing Documentation', 'https://aws.amazon.com/bedrock/pricing/', 'official_docs_verified', '2026-12-20T13:30:00Z', 'Verified Nova 90% cache read discount (1,000–20,000 tokens, 5m TTL, no Batch stacking) and Llama 3.3 70B 50% S3 Batch Inference.'),
  ('src_mistral_2026_12_20', 'mistral', 'Mistral AI Official API Pricing Documentation', 'https://mistral.ai/pricing', 'official_docs_verified', '2026-12-20T13:30:00Z', 'Verified Mistral Large 4 ($0.70/$2.10, $0.07 cached); Small 4 and Ministral 3 cached rates unlisted and set to NULL.'),
  ('src_deepseek_2026_12_20', 'deepseek', 'DeepSeek Official API Pricing Documentation', 'https://api-docs.deepseek.com/quick_start/pricing', 'official_docs_verified', '2026-12-20T13:30:00Z', 'Verified Peak vs. 50% Off-Peak UTC rates and KV cache hits ($0.044/$0.022 Pro; $0.006/$0.003 Flash).'),
  ('src_groq_2026_12_20', 'groq', 'Groq Official API Pricing Documentation', 'https://groq.com/pricing', 'official_docs_verified', '2026-12-20T13:30:00Z', 'Retained reference rates ($0.59/$0.79, $0.20/$0.60, $0.05/$0.08); fixed Maverick condition typo.'),
  ('src_together_ai_2026_12_20', 'together_ai', 'Together AI Official API Pricing Documentation', 'https://www.together.ai/pricing', 'official_docs_verified', '2026-12-20T13:30:00Z', 'Clarified Batch API 50% applies only to eligible models; noted V4-Flash-0731 vs V4.1-Flash pricing.'),
  ('src_fireworks_ai_2026_12_20', 'fireworks_ai', 'Fireworks AI Official API Pricing Documentation', 'https://fireworks.ai/pricing', 'official_docs_verified', '2026-12-20T13:30:00Z', 'Verified Kimi K3.1 Pro, GLM-5.3, DeepSeek V4.1 Flash, and added GLM-5.3 Flash $0.03 cached input rate.')
on conflict (source_id) do nothing;

-- Append corrected snap_2026_12_20_v1 snapshot rows (preserves historical snapshots)
insert into public.pricing_snapshots (
  snapshot_id, pricing_version, model_slug, provider_id, availability,
  input_per_1m_usd, output_per_1m_usd, cached_input_read_per_1m_usd, cached_input_write_per_1m_usd,
  cache_min_prefix_tokens, batch_input_per_1m_usd, batch_output_per_1m_usd, batch_discount_rate,
  pricing_conditions, effective_date, last_verified_at, source_id, source_url
) values
  ('snap_2026_12_20_v1', '2026-12-20.v1', 'gpt-4o', 'openai', 'deprecated', 2.5, 10.0, 1.25, 2.5, 1024, 1.25, 5.0, 0.5, 'Deprecated Oct 14, 2026; OpenAI API shutdown scheduled Jan 14, 2027. Standard <=128K rate retained for auditing existing baselines.', '2026-12-20', '2026-12-20T13:30:00Z', 'src_openai_2026_12_20', 'https://openai.com/api/pricing/'),
  ('snap_2026_12_20_v1', '2026-12-20.v1', 'gpt-4.1', 'openai', 'deprecated', 2.0, 8.0, 0.5, 2.0, 1024, 1.0, 4.0, 0.5, 'Deprecated Oct 14, 2026; OpenAI API shutdown scheduled Jan 14, 2027. Flat rate across 1M context retained for auditing existing baselines.', '2026-12-20', '2026-12-20T13:30:00Z', 'src_openai_2026_12_20', 'https://openai.com/api/pricing/'),
  ('snap_2026_12_20_v1', '2026-12-20.v1', 'gpt-4.1-mini', 'openai', 'deprecated', 0.4, 1.6, 0.1, 0.4, 1024, 0.2, 0.8, 0.5, 'Deprecated Oct 14, 2026; OpenAI API shutdown scheduled Jan 14, 2027. Flat rate across 1M context retained for auditing existing baselines.', '2026-12-20', '2026-12-20T13:30:00Z', 'src_openai_2026_12_20', 'https://openai.com/api/pricing/'),
  ('snap_2026_12_20_v1', '2026-12-20.v1', 'gpt-4o-mini', 'openai', 'deprecated', 0.15, 0.6, 0.075, 0.15, 1024, 0.075, 0.3, 0.5, 'Deprecated Oct 14, 2026; OpenAI API shutdown scheduled Jan 14, 2027. Standard <=128K rate retained for auditing existing baselines.', '2026-12-20', '2026-12-20T13:30:00Z', 'src_openai_2026_12_20', 'https://openai.com/api/pricing/'),
  ('snap_2026_12_20_v1', '2026-12-20.v1', 'gpt-6.3-astra', 'openai', 'available', 8.0, 40.0, 0.4, 10.0, 1024, 4.0, 20.0, 0.5, 'Standard <=272K context rate; >272K triggers 2x input/cached & 1.5x output; US residency adds ~10%.', '2026-12-20', '2026-12-20T13:30:00Z', 'src_openai_2026_12_20', 'https://openai.com/api/pricing/'),
  ('snap_2026_12_20_v1', '2026-12-20.v1', 'gpt-6.2-sol', 'openai', 'available', 2.0, 10.0, 0.1, 2.5, 1024, 1.0, 5.0, 0.5, 'Standard <=272K context rate; >272K triggers 2x input/cached & 1.5x output.', '2026-12-20', '2026-12-20T13:30:00Z', 'src_openai_2026_12_20', 'https://openai.com/api/pricing/'),
  ('snap_2026_12_20_v1', '2026-12-20.v1', 'gpt-6.1-terra', 'openai', 'available', 1.0, 5.0, 0.05, 1.25, 1024, 0.5, 2.5, 0.5, 'Standard <=272K context rate; >272K triggers 2x input/cached & 1.5x output.', '2026-12-20', '2026-12-20T13:30:00Z', 'src_openai_2026_12_20', 'https://openai.com/api/pricing/'),
  ('snap_2026_12_20_v1', '2026-12-20.v1', 'gpt-6-luna', 'openai', 'available', 0.1, 0.5, 0.01, 0.125, 1024, 0.05, 0.25, 0.5, 'Standard <=272K context rate; >272K triggers 2x input/cached & 1.5x output.', '2026-12-20', '2026-12-20T13:30:00Z', 'src_openai_2026_12_20', 'https://openai.com/api/pricing/'),
  ('snap_2026_12_20_v1', '2026-12-20.v1', 'amazon-nova-pro', 'aws_bedrock', 'available', 0.8, 3.2, 0.08, 0.8, 1000, 0.4, 1.6, 0.5, 'US East baseline; Nova prompt cache reads 90% off standard input (zero write fee, max 20K checkpoint; incompatible with Batch).', '2026-12-20', '2026-12-20T13:30:00Z', 'src_aws_bedrock_2026_12_20', 'https://aws.amazon.com/bedrock/pricing/'),
  ('snap_2026_12_20_v1', '2026-12-20.v1', 'amazon-nova-lite', 'aws_bedrock', 'available', 0.06, 0.24, 0.006, 0.06, 1000, 0.03, 0.12, 0.5, 'AWS Bedrock US East baseline; 90% cache-read discount (cannot stack with Batch).', '2026-12-20', '2026-12-20T13:30:00Z', 'src_aws_bedrock_2026_12_20', 'https://aws.amazon.com/bedrock/pricing/'),
  ('snap_2026_12_20_v1', '2026-12-20.v1', 'amazon-nova-micro', 'aws_bedrock', 'available', 0.035, 0.14, 0.0035, 0.035, 1000, 0.0175, 0.07, 0.5, 'Text-only AWS Bedrock US East baseline ($0.000035/1K input); 90% cache-read discount.', '2026-12-20', '2026-12-20T13:30:00Z', 'src_aws_bedrock_2026_12_20', 'https://aws.amazon.com/bedrock/pricing/'),
  ('snap_2026_12_20_v1', '2026-12-20.v1', 'bedrock-llama-3.3-70b', 'aws_bedrock', 'available', 0.72, 0.72, null, null, null, 0.36, 0.36, 0.5, 'AWS Bedrock on-demand Llama 3.3 70B US East rate ($0.36/$0.36 via S3 Batch Inference).', '2026-12-20', '2026-12-20T13:30:00Z', 'src_aws_bedrock_2026_12_20', 'https://aws.amazon.com/bedrock/pricing/'),
  ('snap_2026_12_20_v1', '2026-12-20.v1', 'mistral-small-latest', 'mistral', 'available', 0.15, 0.6, null, null, null, 0.075, 0.3, 0.5, 'Standard 256K context rate; cached input rate unlisted on official rate card.', '2026-12-20', '2026-12-20T13:30:00Z', 'src_mistral_2026_12_20', 'https://mistral.ai/pricing'),
  ('snap_2026_12_20_v1', '2026-12-20.v1', 'ministral-3b-2512', 'mistral', 'available', 0.1, 0.1, null, null, null, 0.05, 0.05, 0.5, 'Standard 256K edge model rate; cached input rate unlisted on official rate card.', '2026-12-20', '2026-12-20T13:30:00Z', 'src_mistral_2026_12_20', 'https://mistral.ai/pricing'),
  ('snap_2026_12_20_v1', '2026-12-20.v1', 'llama-4-maverick-17b-128e-instruct', 'groq', 'available', 0.2, 0.6, null, null, null, null, null, 0, 'Standard reference rate ($0.20/$0.60). Production SLA/dedicated capacity on GroqCloud requires Enterprise / Contact Sales terms; verify console plan availability.', '2026-12-20', '2026-12-20T13:30:00Z', 'src_groq_2026_12_20', 'https://groq.com/pricing'),
  ('snap_2026_12_20_v1', '2026-12-20.v1', 'fireworks-glm-5.3-flash', 'fireworks_ai', 'available', 0.15, 0.5, 0.03, 0.15, 1024, 0.075, 0.25, 0.5, 'Fireworks GLM-5.3 Flash ($0.15/$0.50; $0.03 cached read; Spot/Batch 50% off).', '2026-12-20', '2026-12-20T13:30:00Z', 'src_fireworks_ai_2026_12_20', 'https://fireworks.ai/pricing')
on conflict (snapshot_id, model_slug) do nothing;

-- Immutable changelog records for the 2026-12-20 audit
insert into public.pricing_change_logs (
  change_id, snapshot_id, previous_snapshot_id, model_slug, provider_id,
  change_type, field_changed, previous_value, new_value,
  effective_date, recorded_at, source_url, reason
) values
  ('chg_2026_12_20_openai_legacy_deprecated', 'snap_2026_12_20_v1', 'snap_2026_12_19_v1', 'gpt-4o', 'openai', 'availability_updated', 'availability', 'available', 'deprecated', '2026-12-20', '2026-12-20T13:30:00Z', 'https://platform.openai.com/docs/deprecations', 'OpenAI deprecated GPT-4o, GPT-4o mini, GPT-4.1, and GPT-4.1 mini on Oct 14, 2026 (API shutdown Jan 14, 2027).'),
  ('chg_2026_12_20_openai_long_ctx_output', 'snap_2026_12_20_v1', 'snap_2026_12_19_v1', 'gpt-6.3-astra', 'openai', 'price_updated', 'longContextOutputMultiplier', '2.0', '1.5', '2026-12-20', '2026-12-20T13:30:00Z', 'https://openai.com/api/pricing/', 'Corrected >272K context multiplier across GPT-6 series to 2x input/cached and 1.5x output; updated cache TTL to 30m default.'),
  ('chg_2026_12_20_bedrock_llama_batch', 'snap_2026_12_20_v1', 'snap_2026_12_19_v1', 'bedrock-llama-3.3-70b', 'aws_bedrock', 'price_updated', 'batchInputPer1mUsd', 'null', '0.36', '2026-12-20', '2026-12-20T13:30:00Z', 'https://aws.amazon.com/bedrock/pricing/', 'Enabled verified 50% AWS Bedrock S3 Batch Inference ($0.36/$0.36 per 1M) for Meta Llama 3.3 70B.'),
  ('chg_2026_12_20_nova_cache_90pct', 'snap_2026_12_20_v1', 'snap_2026_12_19_v1', 'amazon-nova-pro', 'aws_bedrock', 'price_updated', 'cachedInputReadPer1mUsd', '0.20', '0.08', '2026-12-20', '2026-12-20T13:30:00Z', 'https://aws.amazon.com/bedrock/pricing/', 'Updated Amazon Nova Pro/Lite/Micro prompt caching to verified 90% cache-read discount (min 1,000 / max 20,000 tokens, 5m TTL, no Batch stacking).'),
  ('chg_2026_12_20_mistral_small_cache_unlisted', 'snap_2026_12_20_v1', 'snap_2026_12_19_v1', 'mistral-small-latest', 'mistral', 'price_updated', 'cachedInputReadPer1mUsd', '0.015', 'null', '2026-12-20', '2026-12-20T13:30:00Z', 'https://mistral.ai/pricing', 'Removed unlisted cached input rates for Mistral Small 4 and Ministral 3 3B so caching savings are not fabricated.'),
  ('chg_2026_12_20_fireworks_glm_flash_cache', 'snap_2026_12_20_v1', 'snap_2026_12_19_v1', 'fireworks-glm-5.3-flash', 'fireworks_ai', 'price_updated', 'cachedInputReadPer1mUsd', 'null', '0.03', '2026-12-20', '2026-12-20T13:30:00Z', 'https://fireworks.ai/pricing', 'Added verified Fireworks AI GLM-5.3 Flash cached input rate ($0.03/1M standard; $0.015 Spot/Batch).')
on conflict (change_id) do nothing;

commit;
