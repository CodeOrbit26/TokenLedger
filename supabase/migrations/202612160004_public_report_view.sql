-- =============================================================================
-- TokenLedger (LLM Cost Optimizer) — Security-Invoker Sanitized Public Report View
-- Strips PII (leads.email, leads.company_name, leads.role) from any public query.
-- =============================================================================

begin;

create or replace view public.public_reports_view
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
  r.created_at
from public.reports r;

comment on view public.public_reports_view is
  'Public-safe projection of optimization reports excluding lead PII (email, company_name, role).';

commit;
