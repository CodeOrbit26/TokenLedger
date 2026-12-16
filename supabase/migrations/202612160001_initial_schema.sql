-- =============================================================================
-- TokenLedger (LLM Cost Optimizer) — Initial PostgreSQL / Supabase Migration
-- Follows Supabase Postgres Best Practices:
--   * Lowercase snake_case identifiers
--   * Identity bigint primary keys + non-guessable public_id slugs
--   * Exact numeric types for currency/rates, timestamptz for timestamps
--   * Explicit indexes on every foreign key & query lookup column
--   * Row-Level Security enabled on every public table
-- =============================================================================

begin;

-- ---------------------------------------------------------------------------
-- 1. Model Catalogue
-- ---------------------------------------------------------------------------
create table if not exists public.model_catalogue (
  id bigint generated always as identity primary key,
  provider text not null,
  model_slug text not null unique,
  display_name text not null,
  tier_class text not null check (tier_class in ('flagship', 'mid_tier', 'smallest')),
  is_open_weight boolean not null default false,
  hosted_by text,
  context_window_tokens integer not null check (context_window_tokens > 0),
  supports_prompt_caching boolean not null default false,
  supports_batch_api boolean not null default false,
  is_active boolean not null default true,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists model_catalogue_provider_active_idx
  on public.model_catalogue (provider, is_active);

-- ---------------------------------------------------------------------------
-- 2. Model Pricing (versioned per-1M token pricing registry)
-- ---------------------------------------------------------------------------
create table if not exists public.model_pricing (
  id bigint generated always as identity primary key,
  model_id bigint not null references public.model_catalogue (id) on delete cascade,
  input_per_1m_usd numeric(12, 6) not null check (input_per_1m_usd >= 0),
  output_per_1m_usd numeric(12, 6) not null check (output_per_1m_usd >= 0),
  cached_input_read_per_1m_usd numeric(12, 6) check (cached_input_read_per_1m_usd >= 0),
  cached_input_write_per_1m_usd numeric(12, 6) check (cached_input_write_per_1m_usd >= 0),
  batch_discount_rate numeric(5, 4) not null default 0 check (batch_discount_rate >= 0 and batch_discount_rate <= 0.95),
  source_url text not null,
  checked_on date not null,
  is_current boolean not null default true,
  created_at timestamptz not null default now()
);

create index if not exists model_pricing_model_id_current_idx
  on public.model_pricing (model_id, is_current);

create unique index if not exists model_pricing_one_current_per_model_uidx
  on public.model_pricing (model_id)
  where is_current = true;

-- ---------------------------------------------------------------------------
-- 3. Model Quality Tiers (per task type, benchmark-backed placement)
-- ---------------------------------------------------------------------------
create table if not exists public.model_quality_tiers (
  id bigint generated always as identity primary key,
  model_id bigint not null references public.model_catalogue (id) on delete cascade,
  task_type text not null check (
    task_type in (
      'chat',
      'classification_extraction',
      'summarisation',
      'code_generation',
      'rag_qa',
      'agentic_multi_step'
    )
  ),
  quality_tier text not null check (quality_tier in ('frontier', 'strong', 'efficient')),
  benchmark_source_name text not null,
  benchmark_source_url text not null,
  benchmark_score text,
  rationale text not null,
  created_at timestamptz not null default now(),
  unique (model_id, task_type)
);

create index if not exists model_quality_tiers_task_tier_idx
  on public.model_quality_tiers (task_type, quality_tier);

-- ---------------------------------------------------------------------------
-- 4. Workloads
-- ---------------------------------------------------------------------------
create table if not exists public.workloads (
  id bigint generated always as identity primary key,
  public_id text not null unique,
  intake_mode text not null check (intake_mode in ('manual', 'plain_english')),
  raw_prompt_text text check (raw_prompt_text is null or char_length(raw_prompt_text) <= 2000),
  ai_inferred_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 5. Workload Lines
-- ---------------------------------------------------------------------------
create table if not exists public.workload_lines (
  id bigint generated always as identity primary key,
  workload_id bigint not null references public.workloads (id) on delete cascade,
  line_order integer not null check (line_order >= 0),
  label text not null check (char_length(label) between 1 and 120),
  provider text not null,
  model_slug text not null,
  monthly_requests bigint not null check (monthly_requests > 0),
  avg_input_tokens integer not null check (avg_input_tokens > 0),
  avg_output_tokens integer not null check (avg_output_tokens >= 0),
  task_type text not null check (
    task_type in (
      'chat',
      'classification_extraction',
      'summarisation',
      'code_generation',
      'rag_qa',
      'agentic_multi_step'
    )
  ),
  quality_requirement text not null check (
    quality_requirement in ('must_stay_frontier', 'good_enough', 'cheapest_that_works')
  ),
  repeated_prefix_share numeric(5, 4) not null default 0 check (repeated_prefix_share >= 0 and repeated_prefix_share <= 1),
  batch_eligible_share numeric(5, 4) not null default 0 check (batch_eligible_share >= 0 and batch_eligible_share <= 1),
  inferred_fields jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists workload_lines_workload_id_idx
  on public.workload_lines (workload_id, line_order);

-- ---------------------------------------------------------------------------
-- 6. Reports
-- ---------------------------------------------------------------------------
create table if not exists public.reports (
  id bigint generated always as identity primary key,
  public_id text not null unique,
  workload_id bigint not null references public.workloads (id) on delete cascade,
  currency text not null default 'USD' check (currency = 'USD'),
  current_monthly_usd numeric(14, 2) not null check (current_monthly_usd >= 0),
  optimized_monthly_usd numeric(14, 2) not null check (optimized_monthly_usd >= 0),
  annual_savings_usd numeric(14, 2) not null check (annual_savings_usd >= 0),
  meterline_monthly_usd numeric(14, 2) not null check (meterline_monthly_usd >= 0),
  meterline_annual_savings_usd numeric(14, 2) not null check (meterline_annual_savings_usd >= 0),
  savings_band text not null check (savings_band in ('high', 'standard', 'minimal')),
  lever_breakdown jsonb not null,
  line_recommendations jsonb not null,
  pricing_snapshot_date date not null,
  created_at timestamptz not null default now()
);

create index if not exists reports_workload_id_idx
  on public.reports (workload_id);

create index if not exists reports_created_at_idx
  on public.reports (created_at desc);

-- ---------------------------------------------------------------------------
-- 7. Leads (PII isolated from public report views)
-- ---------------------------------------------------------------------------
create table if not exists public.leads (
  id bigint generated always as identity primary key,
  report_id bigint not null references public.reports (id) on delete cascade,
  email text not null check (position('@' in email) > 1),
  company_name text,
  role text,
  monthly_spend_band text,
  alert_opt_in boolean not null default false,
  consultation_requested boolean not null default false,
  email_sent_at timestamptz,
  resend_message_id text,
  created_at timestamptz not null default now()
);

create index if not exists leads_report_id_idx
  on public.leads (report_id);

create index if not exists leads_created_at_idx
  on public.leads (created_at desc);

-- ---------------------------------------------------------------------------
-- 8. Report Events (Audit trail & AI daily spend ledger)
-- ---------------------------------------------------------------------------
create table if not exists public.report_events (
  id bigint generated always as identity primary key,
  report_id bigint references public.reports (id) on delete set null,
  event_type text not null check (
    event_type in (
      'ai_intake_parse',
      'ai_intake_fallback',
      'report_created',
      'report_viewed',
      'public_report_shared',
      'lead_captured',
      'email_dispatched'
    )
  ),
  ip_hash text,
  estimated_cost_usd numeric(12, 6) not null default 0 check (estimated_cost_usd >= 0),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists report_events_report_id_idx
  on public.report_events (report_id);

create index if not exists report_events_type_created_idx
  on public.report_events (event_type, created_at desc);

-- ---------------------------------------------------------------------------
-- Row-Level Security & Least-Privilege Access Controls
-- ---------------------------------------------------------------------------
alter table public.model_catalogue enable row level security;
alter table public.model_pricing enable row level security;
alter table public.model_quality_tiers enable row level security;
alter table public.workloads enable row level security;
alter table public.workload_lines enable row level security;
alter table public.reports enable row level security;
alter table public.leads enable row level security;
alter table public.report_events enable row level security;

-- Lock down default grants first, then grant read-only catalog access.
revoke all on public.workloads from anon, authenticated;
revoke all on public.workload_lines from anon, authenticated;
revoke all on public.reports from anon, authenticated;
revoke all on public.leads from anon, authenticated;
revoke all on public.report_events from anon, authenticated;

grant select on public.model_catalogue to anon, authenticated;
grant select on public.model_pricing to anon, authenticated;
grant select on public.model_quality_tiers to anon, authenticated;

do $$
begin
  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'model_catalogue' and policyname = 'catalog_public_read'
  ) then
    create policy catalog_public_read on public.model_catalogue
      for select to anon, authenticated
      using (is_active = true);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'model_pricing' and policyname = 'pricing_public_read'
  ) then
    create policy pricing_public_read on public.model_pricing
      for select to anon, authenticated
      using (is_current = true);
  end if;

  if not exists (
    select 1 from pg_policies
    where schemaname = 'public' and tablename = 'model_quality_tiers' and policyname = 'quality_tiers_public_read'
  ) then
    create policy quality_tiers_public_read on public.model_quality_tiers
      for select to anon, authenticated
      using (true);
  end if;
end $$;

commit;
