-- =============================================================================
-- TokenLedger — Phase 2 Real Provider Pricing Intelligence Migration
-- Adds normalized providers, official pricing sources, immutable append-only
-- pricing snapshots, and historical price/availability change logs.
-- =============================================================================

begin;

-- Ensure model_quality_tiers permits explicit 'unverified' placements
alter table public.model_quality_tiers
  drop constraint if exists model_quality_tiers_quality_tier_check;

alter table public.model_quality_tiers
  add constraint model_quality_tiers_quality_tier_check
  check (quality_tier in ('frontier', 'strong', 'efficient', 'unverified'));

-- ---------------------------------------------------------------------------
-- 1. Pricing Providers Registry
-- ---------------------------------------------------------------------------
create table if not exists public.pricing_providers (
  provider_id text primary key,
  display_name text not null,
  short_tag text not null,
  summary text not null,
  billing_structure_note text not null,
  official_pricing_url text not null,
  supports_prompt_caching boolean not null default false,
  supports_batch_api boolean not null default false,
  supports_regional_pricing boolean not null default false,
  usage_api_support text not null check (usage_api_support in ('api_supported', 'csv_export_only', 'none')),
  usage_api_docs_url text,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 2. Official Pricing Sources
-- ---------------------------------------------------------------------------
create table if not exists public.pricing_sources (
  source_id text primary key,
  provider_id text not null references public.pricing_providers (provider_id) on delete cascade,
  title text not null,
  official_url text not null,
  verification_method text not null check (verification_method in ('official_docs_verified', 'controlled_ingestion')),
  last_checked_at timestamptz not null,
  notes text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists pricing_sources_provider_idx
  on public.pricing_sources (provider_id);

-- ---------------------------------------------------------------------------
-- 3. Immutable Pricing Snapshots (append-only historical pricing versions)
-- ---------------------------------------------------------------------------
create table if not exists public.pricing_snapshots (
  id bigint generated always as identity,
  snapshot_id text not null,
  pricing_version text not null,
  model_slug text not null,
  provider_id text not null references public.pricing_providers (provider_id) on delete cascade,
  pricing_unit text not null default 'per_1m_tokens' check (pricing_unit in ('per_1m_tokens')),
  currency text not null default 'USD' check (currency in ('USD')),
  availability text not null check (availability in ('available', 'unavailable', 'deprecated')),
  input_per_1m_usd numeric(12, 6) check (input_per_1m_usd is null or input_per_1m_usd >= 0),
  output_per_1m_usd numeric(12, 6) check (output_per_1m_usd is null or output_per_1m_usd >= 0),
  cached_input_read_per_1m_usd numeric(12, 6) check (cached_input_read_per_1m_usd is null or cached_input_read_per_1m_usd >= 0),
  cached_input_write_per_1m_usd numeric(12, 6) check (cached_input_write_per_1m_usd is null or cached_input_write_per_1m_usd >= 0),
  cache_min_prefix_tokens integer check (cache_min_prefix_tokens is null or cache_min_prefix_tokens >= 0),
  batch_input_per_1m_usd numeric(12, 6) check (batch_input_per_1m_usd is null or batch_input_per_1m_usd >= 0),
  batch_output_per_1m_usd numeric(12, 6) check (batch_output_per_1m_usd is null or batch_output_per_1m_usd >= 0),
  batch_discount_rate numeric(5, 4) not null default 0 check (batch_discount_rate >= 0 and batch_discount_rate <= 0.95),
  pricing_conditions text not null default '',
  effective_date date not null,
  last_verified_at timestamptz not null,
  source_id text not null references public.pricing_sources (source_id) on delete restrict,
  source_url text not null,
  created_at timestamptz not null default now(),
  primary key (snapshot_id, model_slug)
);

create index if not exists pricing_snapshots_model_effective_idx
  on public.pricing_snapshots (model_slug, effective_date desc);

create index if not exists pricing_snapshots_version_idx
  on public.pricing_snapshots (pricing_version, provider_id);

-- ---------------------------------------------------------------------------
-- 4. Append-only Pricing Change Log
-- ---------------------------------------------------------------------------
create table if not exists public.pricing_change_logs (
  change_id text primary key,
  snapshot_id text not null,
  previous_snapshot_id text,
  model_slug text not null,
  provider_id text not null references public.pricing_providers (provider_id) on delete cascade,
  change_type text not null check (change_type in ('added', 'price_updated', 'availability_updated')),
  field_changed text not null,
  previous_value text,
  new_value text,
  effective_date date not null,
  recorded_at timestamptz not null,
  source_url text not null,
  reason text not null default ''
);

create index if not exists pricing_change_logs_model_recorded_idx
  on public.pricing_change_logs (model_slug, recorded_at desc);

-- ---------------------------------------------------------------------------
-- 5. Row-Level Security (public read-only reference catalog, service writes)
-- ---------------------------------------------------------------------------
alter table public.pricing_providers enable row level security;
alter table public.pricing_sources enable row level security;
alter table public.pricing_snapshots enable row level security;
alter table public.pricing_change_logs enable row level security;

drop policy if exists "public_read_pricing_providers" on public.pricing_providers;
create policy "public_read_pricing_providers"
  on public.pricing_providers for select
  to anon, authenticated
  using (true);

drop policy if exists "public_read_pricing_sources" on public.pricing_sources;
create policy "public_read_pricing_sources"
  on public.pricing_sources for select
  to anon, authenticated
  using (true);

drop policy if exists "public_read_pricing_snapshots" on public.pricing_snapshots;
create policy "public_read_pricing_snapshots"
  on public.pricing_snapshots for select
  to anon, authenticated
  using (true);

drop policy if exists "public_read_pricing_change_logs" on public.pricing_change_logs;
create policy "public_read_pricing_change_logs"
  on public.pricing_change_logs for select
  to anon, authenticated
  using (true);

-- ---------------------------------------------------------------------------
-- 6. Seed 9 Providers + Sources (idempotent, preserves existing snapshots)
-- ---------------------------------------------------------------------------
insert into public.pricing_providers (
  provider_id, display_name, short_tag, summary, billing_structure_note,
  official_pricing_url, supports_prompt_caching, supports_batch_api,
  supports_regional_pricing, usage_api_support, usage_api_docs_url
) values
  ('openai', 'OpenAI', 'GPT-6 / GPT-4 Series', 'Frontier reasoning and workhorse GPT models.', 'Automatic prompt caching >=1,024 tokens, 50% 24h Batch API, ~10% US residency premium.', 'https://openai.com/api/pricing/', true, true, true, 'api_supported', 'https://platform.openai.com/docs/api-reference/usage'),
  ('anthropic', 'Anthropic', 'Claude 5.5 Family', 'Claude Opus 5.5, Sonnet 5.5, Haiku 5.5 with 1M context.', '1.25x/2x cache writes, Haiku 4,096 min cache & 5x >100K surcharge, US 1.1x zone.', 'https://www.anthropic.com/pricing', true, true, true, 'api_supported', 'https://docs.anthropic.com/en/api/usage-cost-api'),
  ('google', 'Google (Gemini)', 'Gemini 4 & Flash-Lite', 'Gemini 4 Carbon/Hydrogen and Flash-Lite with 1M context.', 'Explicit context caching (2K-4K min) + 50% Batch API.', 'https://ai.google.dev/gemini-api/docs/pricing', true, true, false, 'csv_export_only', 'https://ai.google.dev/gemini-api/docs/pricing'),
  ('aws_bedrock', 'AWS Bedrock', 'Amazon Nova & Managed Open', 'Amazon Nova Premier/Pro/Lite/Micro and Llama 3.3 inside AWS VPC.', '50% S3 Batch on Nova, ~75% cache reads, ap-south-1 via Cross-Region Inference Profiles.', 'https://aws.amazon.com/bedrock/pricing/', true, true, true, 'csv_export_only', 'https://docs.aws.amazon.com/cur/latest/userguide/what-is-cur.html'),
  ('mistral', 'Mistral AI', 'Large 4, Small 4 & Ministral', 'Mistral Large 4 ($0.70/$2.10), Small 4, and Ministral 3B.', '90% prefix cache hits, 50% Batch API, ~10% EU geo-pinning.', 'https://mistral.ai/pricing', true, true, true, 'csv_export_only', 'https://mistral.ai/pricing'),
  ('deepseek', 'DeepSeek', 'DeepSeek V4 Pro & Flash', 'MoE models with disk KV cache hits and 50% Off-Peak UTC windows.', 'Peak vs 50% Off-Peak UTC schedule; no separate 24h Batch API.', 'https://api-docs.deepseek.com/quick_start/pricing', true, false, false, 'csv_export_only', 'https://api-docs.deepseek.com/quick_start/pricing'),
  ('groq', 'Groq', 'LPU-Hosted Open-Weight', 'Deterministic LPU open-weight endpoints.', 'Flat per-token pricing without caching or batch tiers.', 'https://groq.com/pricing', false, false, false, 'csv_export_only', 'https://groq.com/pricing'),
  ('together_ai', 'Together AI', 'Serverless & Dedicated Open Weights', 'Managed DeepSeek and Llama weights with 50% Batch.', '50% Batch discounts on serverless inference.', 'https://www.together.ai/pricing', true, true, false, 'csv_export_only', 'https://www.together.ai/pricing'),
  ('fireworks_ai', 'Fireworks AI', 'Kimi, GLM & DeepSeek Fast Inference', 'FireAttention serverless models with 50% Spot batch and US geo-pinning.', '50% Spot batch on supported models; US geo-pinning 1.25x.', 'https://fireworks.ai/pricing', true, true, true, 'csv_export_only', 'https://fireworks.ai/pricing')
on conflict (provider_id) do update set
  display_name = excluded.display_name,
  billing_structure_note = excluded.billing_structure_note,
  official_pricing_url = excluded.official_pricing_url,
  supports_prompt_caching = excluded.supports_prompt_caching,
  supports_batch_api = excluded.supports_batch_api,
  supports_regional_pricing = excluded.supports_regional_pricing,
  usage_api_support = excluded.usage_api_support,
  updated_at = now();

insert into public.pricing_sources (
  source_id, provider_id, title, official_url, verification_method, last_checked_at, notes
) values
  ('src_openai_2026_12_17', 'openai', 'OpenAI API Pricing', 'https://openai.com/api/pricing/', 'official_docs_verified', '2026-12-17T05:00:00Z', 'Verified GPT-6.3 Astra, GPT-6.2 Sol, GPT-6.1 Terra, GPT-6 Luna, and GPT-4 series.'),
  ('src_anthropic_2026_12_17', 'anthropic', 'Anthropic Claude API Pricing', 'https://www.anthropic.com/pricing', 'official_docs_verified', '2026-12-17T05:00:00Z', 'Verified Claude Opus 5.5, Sonnet 5.5, and Haiku 5.5 rates + cache/zone multipliers.'),
  ('src_google_2026_12_17', 'google', 'Google Gemini Developer API Pricing', 'https://ai.google.dev/gemini-api/docs/pricing', 'official_docs_verified', '2026-12-17T05:00:00Z', 'Verified Gemini 4 Carbon, Gemini 4 Hydrogen, and Flash-Lite.'),
  ('src_bedrock_2026_12_17', 'aws_bedrock', 'AWS Bedrock On-Demand & Batch Pricing', 'https://aws.amazon.com/bedrock/pricing/', 'official_docs_verified', '2026-12-17T05:00:00Z', 'Verified Amazon Nova Premier/Pro/Lite/Micro and Bedrock Llama 3.3 70B.'),
  ('src_mistral_2026_12_17', 'mistral', 'Mistral AI Official Pricing', 'https://mistral.ai/pricing', 'official_docs_verified', '2026-12-17T05:00:00Z', 'Corrected Mistral Large 4 to $0.70/$2.10 ($0.07 cached) + Small & Ministral 3B.'),
  ('src_deepseek_2026_12_17', 'deepseek', 'DeepSeek API Peak & Off-Peak Pricing', 'https://api-docs.deepseek.com/quick_start/pricing', 'official_docs_verified', '2026-12-17T05:00:00Z', 'Verified V4 Pro & Flash Peak vs 50% Off-Peak UTC schedules.'),
  ('src_groq_2026_12_17', 'groq', 'GroqCloud LPU Pricing', 'https://groq.com/pricing', 'official_docs_verified', '2026-12-17T05:00:00Z', 'Verified Llama 3.3 70B, Llama 4 Maverick, Llama 3.1 8B.'),
  ('src_together_2026_12_17', 'together_ai', 'Together AI Serverless & Batch Pricing', 'https://www.together.ai/pricing', 'official_docs_verified', '2026-12-17T05:00:00Z', 'Verified hosted DeepSeek and Llama serverless & batch rates.'),
  ('src_fireworks_2026_12_17', 'fireworks_ai', 'Fireworks AI Serverless & Spot Pricing', 'https://fireworks.ai/pricing', 'official_docs_verified', '2026-12-17T05:00:00Z', 'Verified Kimi K3.1 Pro, GLM 5.3, DeepSeek Flash, GLM 5.3 Flash.')
on conflict (source_id) do nothing;

-- Immutable initial baseline snapshot snap_2026_12_17_v1 (never overwrites history)
insert into public.pricing_snapshots (
  snapshot_id, pricing_version, model_slug, provider_id, availability,
  input_per_1m_usd, output_per_1m_usd, cached_input_read_per_1m_usd, cached_input_write_per_1m_usd,
  cache_min_prefix_tokens, batch_input_per_1m_usd, batch_output_per_1m_usd, batch_discount_rate,
  effective_date, last_verified_at, source_id, source_url
) values
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'gpt-6.3-astra', 'openai', 'available', 8.0, 40.0, 0.4, 10.0, 1024, 4.0, 20.0, 0.5, '2026-12-17', '2026-12-17T05:00:00Z', 'src_openai_2026_12_17', 'https://openai.com/api/pricing/'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'gpt-6.2-sol', 'openai', 'available', 2.0, 10.0, 0.1, 2.5, 1024, 1.0, 5.0, 0.5, '2026-12-17', '2026-12-17T05:00:00Z', 'src_openai_2026_12_17', 'https://openai.com/api/pricing/'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'gpt-6.1-terra', 'openai', 'available', 1.0, 5.0, 0.05, 1.25, 1024, 0.5, 2.5, 0.5, '2026-12-17', '2026-12-17T05:00:00Z', 'src_openai_2026_12_17', 'https://openai.com/api/pricing/'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'gpt-6-luna', 'openai', 'available', 0.1, 0.5, 0.01, 0.125, 1024, 0.05, 0.25, 0.5, '2026-12-17', '2026-12-17T05:00:00Z', 'src_openai_2026_12_17', 'https://openai.com/api/pricing/'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'gpt-4o', 'openai', 'available', 2.5, 10.0, 1.25, 2.5, 1024, 1.25, 5.0, 0.5, '2026-12-17', '2026-12-17T05:00:00Z', 'src_openai_2026_12_17', 'https://openai.com/api/pricing/'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'gpt-4.1', 'openai', 'available', 2.0, 8.0, 0.5, 2.0, 1024, 1.0, 4.0, 0.5, '2026-12-17', '2026-12-17T05:00:00Z', 'src_openai_2026_12_17', 'https://openai.com/api/pricing/'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'gpt-4.1-mini', 'openai', 'available', 0.4, 1.6, 0.1, 0.4, 1024, 0.2, 0.8, 0.5, '2026-12-17', '2026-12-17T05:00:00Z', 'src_openai_2026_12_17', 'https://openai.com/api/pricing/'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'gpt-4o-mini', 'openai', 'available', 0.15, 0.6, 0.075, 0.15, 1024, 0.075, 0.3, 0.5, '2026-12-17', '2026-12-17T05:00:00Z', 'src_openai_2026_12_17', 'https://openai.com/api/pricing/'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'claude-opus-5-5', 'anthropic', 'available', 4.0, 20.0, 0.2, 5.0, 1024, 2.0, 10.0, 0.5, '2026-12-17', '2026-12-17T05:00:00Z', 'src_anthropic_2026_12_17', 'https://www.anthropic.com/pricing'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'claude-sonnet-5-5', 'anthropic', 'available', 2.0, 10.0, 0.1, 2.5, 1024, 1.0, 5.0, 0.5, '2026-12-17', '2026-12-17T05:00:00Z', 'src_anthropic_2026_12_17', 'https://www.anthropic.com/pricing'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'claude-haiku-5-5', 'anthropic', 'available', 0.1, 0.5, 0.01, 0.125, 4096, 0.05, 0.25, 0.5, '2026-12-17', '2026-12-17T05:00:00Z', 'src_anthropic_2026_12_17', 'https://www.anthropic.com/pricing'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'gemini-4-carbon', 'google', 'available', 4.0, 20.0, 0.2, 4.0, 4096, 2.0, 10.0, 0.5, '2026-12-17', '2026-12-17T05:00:00Z', 'src_google_2026_12_17', 'https://ai.google.dev/gemini-api/docs/pricing'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'gemini-4-hydrogen', 'google', 'available', 1.5, 7.5, 0.075, 1.5, 4096, 0.75, 3.75, 0.5, '2026-12-17', '2026-12-17T05:00:00Z', 'src_google_2026_12_17', 'https://ai.google.dev/gemini-api/docs/pricing'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'gemini-3.1-flash-lite', 'google', 'available', 0.1, 0.4, 0.025, 0.1, 2048, 0.05, 0.2, 0.5, '2026-12-17', '2026-12-17T05:00:00Z', 'src_google_2026_12_17', 'https://ai.google.dev/gemini-api/docs/pricing'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'amazon-nova-premier', 'aws_bedrock', 'available', 2.5, 12.5, null, null, null, 1.25, 6.25, 0.5, '2026-12-17', '2026-12-17T05:00:00Z', 'src_bedrock_2026_12_17', 'https://aws.amazon.com/bedrock/pricing/'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'amazon-nova-pro', 'aws_bedrock', 'available', 0.8, 3.2, 0.2, 0.8, 1024, 0.4, 1.6, 0.5, '2026-12-17', '2026-12-17T05:00:00Z', 'src_bedrock_2026_12_17', 'https://aws.amazon.com/bedrock/pricing/'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'amazon-nova-lite', 'aws_bedrock', 'available', 0.06, 0.24, 0.015, 0.06, 1024, 0.03, 0.12, 0.5, '2026-12-17', '2026-12-17T05:00:00Z', 'src_bedrock_2026_12_17', 'https://aws.amazon.com/bedrock/pricing/'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'amazon-nova-micro', 'aws_bedrock', 'available', 0.035, 0.14, 0.00875, 0.035, 1024, 0.0175, 0.07, 0.5, '2026-12-17', '2026-12-17T05:00:00Z', 'src_bedrock_2026_12_17', 'https://aws.amazon.com/bedrock/pricing/'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'bedrock-llama-3.3-70b', 'aws_bedrock', 'available', 0.72, 0.72, null, null, null, null, null, 0, '2026-12-17', '2026-12-17T05:00:00Z', 'src_bedrock_2026_12_17', 'https://aws.amazon.com/bedrock/pricing/'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'mistral-large-4', 'mistral', 'available', 0.7, 2.1, 0.07, 0.7, 1024, 0.35, 1.05, 0.5, '2026-12-17', '2026-12-17T05:00:00Z', 'src_mistral_2026_12_17', 'https://mistral.ai/pricing'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'mistral-small-latest', 'mistral', 'available', 0.15, 0.6, 0.015, 0.15, 1024, 0.075, 0.3, 0.5, '2026-12-17', '2026-12-17T05:00:00Z', 'src_mistral_2026_12_17', 'https://mistral.ai/pricing'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'ministral-3b-2512', 'mistral', 'available', 0.1, 0.1, 0.01, 0.1, 1024, 0.05, 0.05, 0.5, '2026-12-17', '2026-12-17T05:00:00Z', 'src_mistral_2026_12_17', 'https://mistral.ai/pricing'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'deepseek-v4-pro', 'deepseek', 'available', 1.32, 3.96, 0.044, 1.32, 64, null, null, 0, '2026-12-17', '2026-12-17T05:00:00Z', 'src_deepseek_2026_12_17', 'https://api-docs.deepseek.com/quick_start/pricing'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'deepseek-flash', 'deepseek', 'available', 0.3, 1.2, 0.006, 0.3, 64, null, null, 0, '2026-12-17', '2026-12-17T05:00:00Z', 'src_deepseek_2026_12_17', 'https://api-docs.deepseek.com/quick_start/pricing'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'llama-3.3-70b-versatile', 'groq', 'available', 0.59, 0.79, null, null, null, null, null, 0, '2026-12-17', '2026-12-17T05:00:00Z', 'src_groq_2026_12_17', 'https://groq.com/pricing'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'llama-4-maverick-17b-128e-instruct', 'groq', 'available', 0.2, 0.6, null, null, null, null, null, 0, '2026-12-17', '2026-12-17T05:00:00Z', 'src_groq_2026_12_17', 'https://groq.com/pricing'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'llama-3.1-8b-instant', 'groq', 'available', 0.05, 0.08, null, null, null, null, null, 0, '2026-12-17', '2026-12-17T05:00:00Z', 'src_groq_2026_12_17', 'https://groq.com/pricing'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'together-deepseek-v4-pro', 'together_ai', 'available', 1.32, 3.96, null, null, null, 0.66, 1.98, 0.5, '2026-12-17', '2026-12-17T05:00:00Z', 'src_together_2026_12_17', 'https://www.together.ai/pricing'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'together-llama-3.3-70b', 'together_ai', 'available', 0.88, 0.88, null, null, null, 0.44, 0.44, 0.5, '2026-12-17', '2026-12-17T05:00:00Z', 'src_together_2026_12_17', 'https://www.together.ai/pricing'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'together-deepseek-flash', 'together_ai', 'available', 0.14, 0.28, 0.03, 0.14, 1024, 0.07, 0.14, 0.5, '2026-12-17', '2026-12-17T05:00:00Z', 'src_together_2026_12_17', 'https://www.together.ai/pricing'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'together-llama-3.1-8b', 'together_ai', 'available', 0.18, 0.18, null, null, null, 0.09, 0.09, 0.5, '2026-12-17', '2026-12-17T05:00:00Z', 'src_together_2026_12_17', 'https://www.together.ai/pricing'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'fireworks-kimi-k3.1-pro', 'fireworks_ai', 'available', 2.0, 10.0, 0.2, 2.0, 1024, 1.0, 5.0, 0.5, '2026-12-17', '2026-12-17T05:00:00Z', 'src_fireworks_2026_12_17', 'https://fireworks.ai/pricing'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'fireworks-glm-5.3', 'fireworks_ai', 'available', 1.4, 4.4, 0.26, 1.4, 1024, 0.7, 2.2, 0.5, '2026-12-17', '2026-12-17T05:00:00Z', 'src_fireworks_2026_12_17', 'https://fireworks.ai/pricing'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'fireworks-deepseek-v4.1-flash', 'fireworks_ai', 'available', 0.3, 1.2, 0.006, 0.3, 1024, 0.15, 0.6, 0.5, '2026-12-17', '2026-12-17T05:00:00Z', 'src_fireworks_2026_12_17', 'https://fireworks.ai/pricing'),
  ('snap_2026_12_17_v1', '2026-12-17.v1', 'fireworks-glm-5.3-flash', 'fireworks_ai', 'available', 0.15, 0.5, null, null, null, 0.075, 0.25, 0.5, '2026-12-17', '2026-12-17T05:00:00Z', 'src_fireworks_2026_12_17', 'https://fireworks.ai/pricing')
on conflict (snapshot_id, model_slug) do nothing;

commit;
