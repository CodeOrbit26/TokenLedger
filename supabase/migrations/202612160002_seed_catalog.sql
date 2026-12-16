-- =============================================================================
-- TokenLedger (LLM Cost Optimizer) — Catalog, Pricing & Quality Tier Seed
-- Prices checked: 2026-12-16 against official provider pricing pages.
-- =============================================================================

begin;

insert into public.model_catalogue (
  provider, model_slug, display_name, tier_class, is_open_weight, hosted_by,
  context_window_tokens, supports_prompt_caching, supports_batch_api, is_active, notes
) values
  ('openai', 'gpt-6.2-astra', 'GPT-6.2 Astra', 'flagship', false, null, 272000, true, true, true, 'OpenAI flagship reasoning model'),
  ('openai', 'gpt-4o', 'GPT-4o', 'flagship', false, null, 128000, true, true, true, 'Widely deployed GPT-4-class multimodal baseline'),
  ('openai', 'gpt-4.1', 'GPT-4.1', 'flagship', false, null, 1000000, true, true, true, 'Long-context general frontier baseline'),
  ('openai', 'gpt-6.1-sol', 'GPT-6.1 Sol', 'mid_tier', false, null, 272000, true, true, true, 'OpenAI mid-tier production model'),
  ('openai', 'gpt-4.1-mini', 'GPT-4.1 mini', 'mid_tier', false, null, 1000000, true, true, true, 'Efficient instruction-following mid-tier'),
  ('openai', 'gpt-6-luna', 'GPT-6 Luna', 'smallest', false, null, 272000, true, true, true, 'OpenAI compact high-throughput tier'),
  ('openai', 'gpt-4o-mini', 'GPT-4o mini', 'smallest', false, null, 128000, true, true, true, 'Legacy compact GPT-4-class model'),

  ('anthropic', 'claude-opus-5-5', 'Claude Opus 5.5', 'flagship', false, null, 1000000, true, true, true, 'Anthropic flagship model'),
  ('anthropic', 'claude-sonnet-5-5', 'Claude Sonnet 5.5', 'mid_tier', false, null, 1000000, true, true, true, 'Balanced intelligence and latency'),
  ('anthropic', 'claude-haiku-5-5', 'Claude Haiku 5.5', 'smallest', false, null, 1000000, true, true, true, 'Anthropic fast compact tier (<=100K standard rate)'),

  ('google', 'gemini-4-carbon', 'Gemini 4 Carbon', 'flagship', false, null, 1000000, true, true, true, 'Google flagship reasoning model'),
  ('google', 'gemini-4-hydrogen', 'Gemini 4 Hydrogen', 'mid_tier', false, null, 1000000, true, true, true, 'Fast everyday Gemini 4 workhorse'),
  ('google', 'gemini-3.1-flash-lite', 'Gemini Flash-Lite', 'smallest', false, null, 1000000, true, true, true, 'High-volume budget Gemini tier'),

  ('mistral', 'mistral-large-4', 'Mistral Large 4', 'flagship', false, null, 1000000, true, true, true, 'Mistral flagship 1M-context model'),
  ('mistral', 'mistral-small-latest', 'Mistral Small 4', 'mid_tier', false, null, 256000, true, true, true, 'Mistral efficient mid-tier model'),
  ('mistral', 'ministral-3b-2512', 'Ministral 3 3B', 'smallest', false, null, 256000, true, true, true, 'Mistral edge/compact model'),

  ('deepseek', 'deepseek-v4-pro', 'DeepSeek-V4-Pro', 'flagship', true, 'DeepSeek API', 1000000, true, false, true, 'DeepSeek flagship reasoning & coding model (Peak rate)'),
  ('deepseek', 'deepseek-flash', 'DeepSeek-V4.1-Flash', 'mid_tier', true, 'DeepSeek API', 1000000, true, false, true, 'DeepSeek fast MoE model (Peak rate)'),
  ('deepseek', 'deepseek-flash-offpeak', 'DeepSeek-V4.1-Flash (Off-Peak)', 'smallest', true, 'DeepSeek API', 1000000, true, false, true, 'DeepSeek Off-Peak UTC scheduling window (50% off Peak)'),

  ('groq', 'llama-3.3-70b-versatile', 'Llama 3.3 70B Versatile', 'flagship', true, 'GroqCloud', 131072, false, false, true, 'Open-weight 70B hosted on Groq LPU'),
  ('groq', 'llama-4-maverick-17b-128e-instruct', 'Llama 4 Maverick 17B', 'mid_tier', true, 'GroqCloud', 131072, false, false, true, 'Open-weight MoE hosted on Groq LPU'),
  ('groq', 'llama-3.1-8b-instant', 'Llama 3.1 8B Instant', 'smallest', true, 'GroqCloud', 131072, false, false, true, 'Ultra-low-cost compact open-weight Llama')
on conflict (model_slug) do update set
  display_name = excluded.display_name,
  tier_class = excluded.tier_class,
  context_window_tokens = excluded.context_window_tokens,
  supports_prompt_caching = excluded.supports_prompt_caching,
  supports_batch_api = excluded.supports_batch_api,
  is_active = excluded.is_active,
  notes = excluded.notes,
  updated_at = now();

insert into public.model_pricing (
  model_id, input_per_1m_usd, output_per_1m_usd,
  cached_input_read_per_1m_usd, cached_input_write_per_1m_usd,
  batch_discount_rate, source_url, checked_on, is_current
)
select
  c.id,
  p.input_usd,
  p.output_usd,
  p.cache_read_usd,
  p.cache_write_usd,
  p.batch_discount,
  p.source_url,
  date '2026-12-16',
  true
from public.model_catalogue c
join (
  values
    ('gpt-6.2-astra', 8.00, 40.00, 0.40, 10.00, 0.50, 'https://openai.com/api/pricing/'),
    ('gpt-4o', 2.50, 10.00, 1.25, 2.50, 0.50, 'https://openai.com/api/pricing/'),
    ('gpt-4.1', 2.00, 8.00, 0.50, 2.00, 0.50, 'https://openai.com/api/pricing/'),
    ('gpt-6.1-sol', 2.00, 10.00, 0.10, 2.50, 0.50, 'https://openai.com/api/pricing/'),
    ('gpt-4.1-mini', 0.40, 1.60, 0.10, 0.40, 0.50, 'https://openai.com/api/pricing/'),
    ('gpt-6-luna', 0.10, 0.50, 0.01, 0.125, 0.50, 'https://openai.com/api/pricing/'),
    ('gpt-4o-mini', 0.15, 0.60, 0.075, 0.15, 0.50, 'https://openai.com/api/pricing/'),
    ('claude-opus-5-5', 4.00, 20.00, 0.20, 5.00, 0.50, 'https://www.anthropic.com/pricing'),
    ('claude-sonnet-5-5', 2.00, 10.00, 0.10, 2.50, 0.50, 'https://www.anthropic.com/pricing'),
    ('claude-haiku-5-5', 0.10, 0.50, 0.01, 0.125, 0.50, 'https://www.anthropic.com/pricing'),
    ('gemini-4-carbon', 4.00, 20.00, 0.20, 4.00, 0.50, 'https://ai.google.dev/gemini-api/docs/pricing'),
    ('gemini-4-hydrogen', 1.50, 7.50, 0.075, 1.50, 0.50, 'https://ai.google.dev/gemini-api/docs/pricing'),
    ('gemini-3.1-flash-lite', 0.10, 0.40, 0.025, 0.10, 0.50, 'https://ai.google.dev/gemini-api/docs/pricing'),
    ('mistral-large-4', 1.36, 4.18, 0.14, 1.36, 0.50, 'https://mistral.ai/pricing'),
    ('mistral-small-latest', 0.15, 0.60, 0.015, 0.15, 0.50, 'https://mistral.ai/pricing'),
    ('ministral-3b-2512', 0.10, 0.10, 0.01, 0.10, 0.50, 'https://mistral.ai/pricing'),
    ('deepseek-v4-pro', 1.32, 3.96, 0.044, 1.32, 0.00, 'https://api-docs.deepseek.com/quick_start/pricing'),
    ('deepseek-flash', 0.30, 1.20, 0.006, 0.30, 0.00, 'https://api-docs.deepseek.com/quick_start/pricing'),
    ('deepseek-flash-offpeak', 0.15, 0.60, 0.003, 0.15, 0.00, 'https://api-docs.deepseek.com/quick_start/pricing'),
    ('llama-3.3-70b-versatile', 0.59, 0.79, null, null, 0.00, 'https://groq.com/pricing'),
    ('llama-4-maverick-17b-128e-instruct', 0.20, 0.60, null, null, 0.00, 'https://groq.com/pricing'),
    ('llama-3.1-8b-instant', 0.05, 0.08, null, null, 0.00, 'https://groq.com/pricing')
) as p(slug, input_usd, output_usd, cache_read_usd, cache_write_usd, batch_discount, source_url)
  on p.slug = c.model_slug
on conflict (model_id) where is_current = true do update set
  input_per_1m_usd = excluded.input_per_1m_usd,
  output_per_1m_usd = excluded.output_per_1m_usd,
  cached_input_read_per_1m_usd = excluded.cached_input_read_per_1m_usd,
  cached_input_write_per_1m_usd = excluded.cached_input_write_per_1m_usd,
  batch_discount_rate = excluded.batch_discount_rate,
  source_url = excluded.source_url,
  checked_on = excluded.checked_on;

commit;
