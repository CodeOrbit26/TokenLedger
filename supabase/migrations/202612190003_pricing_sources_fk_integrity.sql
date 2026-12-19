-- =============================================================================
-- TokenLedger — Pricing Sources FK Integrity for snap_2026_12_19_v1
-- Forward-only, idempotent migration preserving all prior source IDs and
-- historical snapshots.
--
-- Provenance honesty:
--   * google & groq were re-verified live on 2026-12-19 in 202612190001.
--   * The remaining 7 providers are inserted as 'controlled_ingestion'
--     carry-forward entries retaining their actual prior verification timestamp
--     (2026-12-17T05:00:00Z), NOT marked newly verified on 2026-12-19.
-- =============================================================================

begin;

insert into public.pricing_sources (
  source_id,
  provider_id,
  title,
  official_url,
  verification_method,
  last_checked_at,
  notes
) values
  (
    'src_openai_2026_12_19',
    'openai',
    'OpenAI Official API Pricing Documentation (Carry-Forward)',
    'https://openai.com/api/pricing/',
    'controlled_ingestion',
    '2026-12-17T05:00:00Z',
    'Catalog snapshot carry-forward referencing prior official-docs verification from 2026-12-17T05:00:00Z; not re-fetched live on 2026-12-19.'
  ),
  (
    'src_anthropic_2026_12_19',
    'anthropic',
    'Anthropic Official API Pricing Documentation (Carry-Forward)',
    'https://www.anthropic.com/pricing',
    'controlled_ingestion',
    '2026-12-17T05:00:00Z',
    'Catalog snapshot carry-forward referencing prior official-docs verification from 2026-12-17T05:00:00Z; not re-fetched live on 2026-12-19.'
  ),
  (
    'src_aws_bedrock_2026_12_19',
    'aws_bedrock',
    'AWS Bedrock Official API Pricing Documentation (Carry-Forward)',
    'https://aws.amazon.com/bedrock/pricing/',
    'controlled_ingestion',
    '2026-12-17T05:00:00Z',
    'Catalog snapshot carry-forward referencing prior official-docs verification from 2026-12-17T05:00:00Z; not re-fetched live on 2026-12-19.'
  ),
  (
    'src_mistral_2026_12_19',
    'mistral',
    'Mistral AI Official API Pricing Documentation (Carry-Forward)',
    'https://mistral.ai/pricing',
    'controlled_ingestion',
    '2026-12-17T05:00:00Z',
    'Catalog snapshot carry-forward referencing prior official-docs verification from 2026-12-17T05:00:00Z; not re-fetched live on 2026-12-19.'
  ),
  (
    'src_deepseek_2026_12_19',
    'deepseek',
    'DeepSeek Official API Pricing Documentation (Carry-Forward)',
    'https://api-docs.deepseek.com/quick_start/pricing',
    'controlled_ingestion',
    '2026-12-17T05:00:00Z',
    'Catalog snapshot carry-forward referencing prior official-docs verification from 2026-12-17T05:00:00Z; not re-fetched live on 2026-12-19.'
  ),
  (
    'src_together_ai_2026_12_19',
    'together_ai',
    'Together AI Official API Pricing Documentation (Carry-Forward)',
    'https://www.together.ai/pricing',
    'controlled_ingestion',
    '2026-12-17T05:00:00Z',
    'Catalog snapshot carry-forward referencing prior official-docs verification from 2026-12-17T05:00:00Z; not re-fetched live on 2026-12-19.'
  ),
  (
    'src_fireworks_ai_2026_12_19',
    'fireworks_ai',
    'Fireworks AI Official API Pricing Documentation (Carry-Forward)',
    'https://fireworks.ai/pricing',
    'controlled_ingestion',
    '2026-12-17T05:00:00Z',
    'Catalog snapshot carry-forward referencing prior official-docs verification from 2026-12-17T05:00:00Z; not re-fetched live on 2026-12-19.'
  )
on conflict (source_id) do nothing;

commit;
