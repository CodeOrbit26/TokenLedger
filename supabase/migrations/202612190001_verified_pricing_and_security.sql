-- =============================================================================
-- TokenLedger — 2026-12-19 Verified Pricing Snapshot & Security Hardening
-- Append-only migration: never mutates historical snap_2026_12_17_v1 rows.
--   1. Fixes users_read_own_reports RLS policy so authenticated users cannot
--      read anonymous users' private/revoked reports.
--   2. Revokes PUBLIC/anon/authenticated execute privileges on SECURITY DEFINER
--      rate-limit and AI spend-ledger RPCs (service_role only).
--   3. Records verified gemini-3.1-flash-lite paid-tier pricing ($0.25/$1.50)
--      and Groq Enterprise/Contact Sales notes in append-only snapshot tables.
-- =============================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Tighten RLS on public.reports (remove owner_user_id is null bypass)
-- ---------------------------------------------------------------------------
drop policy if exists "users_read_own_reports" on public.reports;
create policy "users_read_own_reports"
  on public.reports for select
  to authenticated
  using ((select auth.uid()) = owner_user_id);

-- ---------------------------------------------------------------------------
-- 2. Restrict SECURITY DEFINER RPC execution strictly to service_role
-- ---------------------------------------------------------------------------
revoke all on function public.check_and_increment_rate_limit(text, integer, integer)
  from public, anon, authenticated;
grant execute on function public.check_and_increment_rate_limit(text, integer, integer)
  to service_role;

revoke all on function public.reserve_ai_daily_spend(date, numeric, numeric)
  from public, anon, authenticated;
grant execute on function public.reserve_ai_daily_spend(date, numeric, numeric)
  to service_role;

-- ---------------------------------------------------------------------------
-- 3. Update provider billing note for Groq Enterprise/Contact Sales terms
-- ---------------------------------------------------------------------------
update public.pricing_providers
set
  billing_structure_note = 'Production availability for Llama 3.3 70B & Llama 3.1 8B operates on Enterprise / Contact Sales terms; listed rates reflect standard historical reference pricing ($0.59/$0.79, $0.05/$0.08). Caching/batch omitted conservatively.',
  updated_at = now()
where provider_id = 'groq';

-- ---------------------------------------------------------------------------
-- 4. Append 2026-12-19 verified pricing source & snapshot (preserves history)
-- ---------------------------------------------------------------------------
insert into public.pricing_sources (
  source_id, provider_id, title, official_url, verification_method, last_checked_at, notes
) values
  (
    'src_google_2026_12_19',
    'google',
    'Google Gemini Developer API Pricing (Re-verified 2026-12-19)',
    'https://ai.google.dev/gemini-api/docs/pricing',
    'official_docs_verified',
    '2026-12-19T06:00:00Z',
    'Corrected gemini-3.1-flash-lite paid tier to $0.25/$1.50 per 1M (audio input $0.50, cache storage $1.00/1M/hr, 50% batch $0.125/$0.75).'
  ),
  (
    'src_groq_2026_12_19',
    'groq',
    'GroqCloud Pricing & Model Access Notes (Re-verified 2026-12-19)',
    'https://groq.com/pricing',
    'official_docs_verified',
    '2026-12-19T06:00:00Z',
    'Standard reference rates retained ($0.59/$0.79, $0.05/$0.08); production SLA access requires Enterprise / Contact Sales.'
  )
on conflict (source_id) do nothing;

insert into public.pricing_snapshots (
  snapshot_id, pricing_version, model_slug, provider_id, availability,
  input_per_1m_usd, output_per_1m_usd, cached_input_read_per_1m_usd, cached_input_write_per_1m_usd,
  cache_min_prefix_tokens, batch_input_per_1m_usd, batch_output_per_1m_usd, batch_discount_rate,
  pricing_conditions, effective_date, last_verified_at, source_id, source_url
) values (
  'snap_2026_12_19_v1',
  '2026-12-19.v1',
  'gemini-3.1-flash-lite',
  'google',
  'available',
  0.25,
  1.5,
  0.025,
  0.25,
  2048,
  0.125,
  0.75,
  0.5,
  'Paid tier text/image/video rate ($0.25/$1.50 incl. thinking output). Audio input is $0.50/1M ($0.05 cached read); explicit cache storage bills $1.00/1M tokens/hr separately.',
  '2026-12-19',
  '2026-12-19T06:00:00Z',
  'src_google_2026_12_19',
  'https://ai.google.dev/gemini-api/docs/pricing'
)
on conflict (snapshot_id, model_slug) do nothing;

insert into public.pricing_change_logs (
  change_id, snapshot_id, previous_snapshot_id, model_slug, provider_id,
  change_type, field_changed, previous_value, new_value,
  effective_date, recorded_at, source_url, reason
) values
  (
    'chg_2026_12_19_gemini_flash_lite_input',
    'snap_2026_12_19_v1',
    'snap_2026_12_17_v1',
    'gemini-3.1-flash-lite',
    'google',
    'price_updated',
    'inputPer1mUsd',
    '0.10',
    '0.25',
    '2026-12-19',
    '2026-12-19T06:00:00Z',
    'https://ai.google.dev/gemini-api/docs/pricing',
    'Corrected Gemini 3.1 Flash-Lite paid-tier text/image/video input rate from legacy $0.10 to verified $0.25/1M.'
  ),
  (
    'chg_2026_12_19_gemini_flash_lite_output',
    'snap_2026_12_19_v1',
    'snap_2026_12_17_v1',
    'gemini-3.1-flash-lite',
    'google',
    'price_updated',
    'outputPer1mUsd',
    '0.40',
    '1.50',
    '2026-12-19',
    '2026-12-19T06:00:00Z',
    'https://ai.google.dev/gemini-api/docs/pricing',
    'Corrected Gemini 3.1 Flash-Lite paid-tier output rate (incl. thinking tokens) from legacy $0.40 to verified $1.50/1M.'
  ),
  (
    'chg_2026_12_19_gemini_flash_lite_batch_input',
    'snap_2026_12_19_v1',
    'snap_2026_12_17_v1',
    'gemini-3.1-flash-lite',
    'google',
    'price_updated',
    'batchInputPer1mUsd',
    '0.05',
    '0.125',
    '2026-12-19',
    '2026-12-19T06:00:00Z',
    'https://ai.google.dev/gemini-api/docs/pricing',
    'Updated 50% Batch API input rate to match verified $0.25/1M standard input.'
  ),
  (
    'chg_2026_12_19_gemini_flash_lite_batch_output',
    'snap_2026_12_19_v1',
    'snap_2026_12_17_v1',
    'gemini-3.1-flash-lite',
    'google',
    'price_updated',
    'batchOutputPer1mUsd',
    '0.20',
    '0.75',
    '2026-12-19',
    '2026-12-19T06:00:00Z',
    'https://ai.google.dev/gemini-api/docs/pricing',
    'Updated 50% Batch API output rate to match verified $1.50/1M standard output.'
  )
on conflict (change_id) do nothing;

commit;
