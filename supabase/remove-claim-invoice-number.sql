-- Remove claim_invoice_number() (from invoices-and-tasks.sql). Run once in the Supabase SQL editor.
-- issue_invoice() (generate-invoice.sql) has numbered invoices since 21 Nov 2026; the app never calls this.
-- Removing it also stops anyone bumping the invoice counter without issuing an invoice.

-- Stops without removing anything if another database function still mentions it.
do $$
begin
  if exists (
    select 1 from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public'
      and p.proname <> 'claim_invoice_number'
      and p.prosrc ilike '%claim_invoice_number%'
  ) then
    raise exception 'claim_invoice_number() is still used by another function; not removed.';
  end if;
  drop function if exists public.claim_invoice_number();
end;
$$;
