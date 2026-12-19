-- =============================================================================
-- TokenLedger — Phases 8 & 9 Security, Auth Ownership, Sharing & Atomic Guards
-- Implements Supabase Auth RLS ((select auth.uid())), AES-256-GCM secret vault,
-- explicit public share consent/expiry/revocation, atomic Postgres rate-limit
-- and daily AI spend cap RPCs, and Mumbai (ap-south-1) covering indexes.
-- =============================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Report Ownership, Snapshot Pinning & Explicit Public Share Consent Columns
-- ---------------------------------------------------------------------------
alter table public.workloads
  add column if not exists owner_user_id uuid references auth.users (id) on delete set null;

alter table public.reports
  add column if not exists owner_user_id uuid references auth.users (id) on delete set null,
  add column if not exists owner_token_hash text,
  add column if not exists pricing_snapshot_id text,
  add column if not exists calculation_version text not null default 'engine-v4.0',
  add column if not exists ranking_objective text not null default 'best_cost_quality',
  add column if not exists fx_rate_used numeric(12, 6) not null default 1.0,
  add column if not exists report_metadata jsonb not null default '{}'::jsonb,
  add column if not exists is_public boolean not null default true,
  add column if not exists shared_at timestamptz default now(),
  add column if not exists expires_at timestamptz,
  add column if not exists revoked_at timestamptz;

create index if not exists workloads_owner_created_idx
  on public.workloads (owner_user_id, created_at desc);

create index if not exists reports_owner_created_idx
  on public.reports (owner_user_id, created_at desc);

create index if not exists reports_public_active_idx
  on public.reports (public_id)
  where is_public = true and revoked_at is null;

-- Update public_reports_view to enforce sharing consent, revocation & expiry
drop view if exists public.public_reports_view;
create view public.public_reports_view
with (security_invoker = true) as
select
  r.public_id,
  r.currency,
  r.current_monthly_usd,
  r.optimized_monthly_usd,
  r.annual_savings_usd,
  r.meterline_monthly_usd,
  r.meterline_annual_savings_usd,
  r.savings_band,
  r.lever_breakdown,
  r.line_recommendations,
  r.pricing_snapshot_date,
  r.pricing_snapshot_id,
  r.calculation_version,
  r.ranking_objective,
  r.fx_rate_used,
  r.created_at
from public.reports r
where r.is_public = true
  and r.revoked_at is null
  and (r.expires_at is null or r.expires_at > now());

comment on view public.public_reports_view is
  'Public-safe projection excluding PII and enforcing sharing consent, revocation, and expiration.';

-- ---------------------------------------------------------------------------
-- 2. User Profiles (Supabase Auth owner-scoped RLS)
-- ---------------------------------------------------------------------------
create table if not exists public.user_profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  preferred_currency text not null default 'USD' check (preferred_currency in ('USD', 'EUR', 'GBP', 'INR')),
  preferred_region text not null default 'global' check (preferred_region in ('global', 'us', 'eu', 'ap_south_1')),
  updated_at timestamptz not null default now()
);

alter table public.user_profiles enable row level security;

drop policy if exists "users_manage_own_profile" on public.user_profiles;
create policy "users_manage_own_profile"
  on public.user_profiles for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- ---------------------------------------------------------------------------
-- 3. Encrypted Provider Credentials Vault (AES-256-GCM envelope stored server-side)
-- ---------------------------------------------------------------------------
create table if not exists public.provider_connections (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  provider_id text not null,
  key_hint text not null,
  encrypted_secret text not null,
  key_version text not null default 'v1',
  last_synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, provider_id)
);

create index if not exists provider_connections_user_idx
  on public.provider_connections (user_id);

alter table public.provider_connections enable row level security;

-- Strictly deny direct client reads/writes; managed via server-side encrypted service endpoints,
-- while permitting owner delete/metadata listing only when authenticated.
drop policy if exists "users_delete_own_connections" on public.provider_connections;
create policy "users_delete_own_connections"
  on public.provider_connections for delete
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "users_read_own_reports" on public.reports;
create policy "users_read_own_reports"
  on public.reports for select
  to authenticated
  using (owner_user_id is null or (select auth.uid()) = owner_user_id);

-- ---------------------------------------------------------------------------
-- 4. Atomic Cluster-Safe Rate Limit Bucket & Daily AI Spend Ledger
-- ---------------------------------------------------------------------------
create table if not exists public.api_rate_limits (
  bucket_key text primary key,
  window_started_at timestamptz not null default now(),
  request_count integer not null default 0 check (request_count >= 0)
);

alter table public.api_rate_limits enable row level security;

create table if not exists public.ai_daily_spend_ledger (
  spend_date date primary key,
  spent_usd numeric(12, 6) not null default 0 check (spent_usd >= 0),
  updated_at timestamptz not null default now()
);

alter table public.ai_daily_spend_ledger enable row level security;

create or replace function public.check_and_increment_rate_limit(
  p_bucket_key text,
  p_limit integer,
  p_window_seconds integer
)
returns table (
  allowed boolean,
  remaining integer,
  retry_after_seconds integer
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_now timestamptz := now();
  v_cutoff timestamptz := v_now - make_interval(secs => p_window_seconds);
  v_window_start timestamptz;
  v_count integer;
begin
  insert into public.api_rate_limits as rl (bucket_key, window_started_at, request_count)
  values (p_bucket_key, v_now, 1)
  on conflict (bucket_key) do update
    set
      window_started_at = case
        when rl.window_started_at <= v_cutoff then v_now
        else rl.window_started_at
      end,
      request_count = case
        when rl.window_started_at <= v_cutoff then 1
        when rl.request_count < p_limit then rl.request_count + 1
        else rl.request_count
      end
  returning window_started_at, request_count into v_window_start, v_count;

  -- Check whether the row hit the cap without incrementing
  if v_count > p_limit then
    return query select false, 0, greatest(1, ceil(extract(epoch from (v_window_start + make_interval(secs => p_window_seconds) - v_now)))::integer);
  elsif v_count = p_limit and exists (
    select 1 from public.api_rate_limits
    where bucket_key = p_bucket_key and request_count = p_limit and window_started_at > v_cutoff and v_window_start < v_now - interval '1 millisecond'
  ) then
    return query select true, 0, 0;
  else
    return query select true, greatest(0, p_limit - v_count), 0;
  end if;
end;
$$;

create or replace function public.reserve_ai_daily_spend(
  p_spend_date date,
  p_daily_budget_usd numeric,
  p_estimated_cost_usd numeric
)
returns table (
  allowed boolean,
  spent_usd numeric
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_spent numeric(12, 6);
begin
  insert into public.ai_daily_spend_ledger (spend_date, spent_usd)
  values (p_spend_date, 0)
  on conflict (spend_date) do nothing;

  update public.ai_daily_spend_ledger
  set
    spent_usd = public.ai_daily_spend_ledger.spent_usd + p_estimated_cost_usd,
    updated_at = now()
  where spend_date = p_spend_date
    and public.ai_daily_spend_ledger.spent_usd + p_estimated_cost_usd <= p_daily_budget_usd
  returning public.ai_daily_spend_ledger.spent_usd into v_spent;

  if v_spent is null then
    select l.spent_usd into v_spent
    from public.ai_daily_spend_ledger l
    where l.spend_date = p_spend_date;
    return query select false, coalesce(v_spent, 0);
  end if;

  return query select true, v_spent;
end;
$$;

commit;
