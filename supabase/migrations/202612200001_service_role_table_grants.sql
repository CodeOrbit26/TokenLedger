-- Forward-only least-privilege SQL grants for server-side service_role access.
--
-- Root cause (verified read-only on TokenLedger ihvbfgkpmvsjonwpgiuq):
--   pg_default_acl for owner `postgres` in schema `public` only grants `Dxtm`
--   (TRUNCATE, REFERENCES, TRIGGER, MAINTAIN) to `service_role` on tables and
--   omits `service_role` on sequences. Because `rolbypassrls = true` does not
--   bypass SQL GRANT checks, PostgREST returns PostgreSQL 42501
--   (`insufficient_privilege`) on server-side queries such as /api/health.
--
-- Safety guarantees:
--   - Idempotent PostgreSQL GRANT statements (safe to re-run).
--   - Grants strictly least-privilege DML required by actual application code.
--   - Keeps pricing_sources, pricing_snapshots, and pricing_change_logs append-only
--     (ingestion uses ignoreDuplicates: true -> ON CONFLICT DO NOTHING).
--   - Does NOT grant table privileges on api_rate_limits or ai_daily_spend_ledger
--     (both remain isolated behind existing SECURITY DEFINER RPCs owned by postgres).
--   - Does NOT alter RLS policies or expand anon / authenticated permissions.

-- Read-only reference tables & public view
grant select on table public.model_catalogue to service_role;
grant select on table public.model_pricing to service_role;
grant select on table public.model_quality_tiers to service_role;
grant select on table public.pricing_providers to service_role;
grant select on table public.public_reports_view to service_role;

-- Append-only pricing intelligence ingestion tables (ignoreDuplicates: true)
grant select, insert on table public.pricing_sources to service_role;
grant select, insert on table public.pricing_snapshots to service_role;
grant select, insert on table public.pricing_change_logs to service_role;

-- Workload, report, lead, and event tables
grant select, insert, delete on table public.workloads to service_role;
grant select, insert on table public.workload_lines to service_role;
grant select, insert, update, delete on table public.reports to service_role;
grant select, insert on table public.leads to service_role;
grant select, insert on table public.report_events to service_role;

-- Authenticated workspace settings & encrypted credential vault tables
grant select, insert, update, delete on table public.user_profiles to service_role;
grant select, insert, update, delete on table public.provider_connections to service_role;

-- Sequence privileges required for INSERT into GENERATED ALWAYS AS IDENTITY tables
grant usage, select on sequence
  public.leads_id_seq,
  public.pricing_snapshots_id_seq,
  public.provider_connections_id_seq,
  public.report_events_id_seq,
  public.reports_id_seq,
  public.workload_lines_id_seq,
  public.workloads_id_seq
to service_role;
