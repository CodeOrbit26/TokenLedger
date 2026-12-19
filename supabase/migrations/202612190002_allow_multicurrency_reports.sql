-- =============================================================================
-- TokenLedger — Allow Multi-Currency Reports (USD, EUR, GBP, INR)
-- Forward-only migration: never modifies 202612160001_initial_schema.sql.
-- Existing rows all satisfy currency = 'USD', which remains valid.
-- Safe and idempotent to rerun.
-- =============================================================================

begin;

do $$
declare
  v_con record;
begin
  for v_con in
    select conname
    from pg_constraint
    where conrelid = 'public.reports'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) ilike '%currency%'
  loop
    execute format('alter table public.reports drop constraint if exists %I', v_con.conname);
  end loop;
end $$;

alter table public.reports
  add constraint reports_currency_check
  check (currency in ('USD', 'EUR', 'GBP', 'INR'));

commit;
