-- Rates and prices (29 Nov 2026, planned chat 2).
-- 1. One default hourly rate per organisation (Settings → Rates and prices); new projects start with it.
-- 2. Price suggestions learned from the organisation's own cost items: the latest price per item name,
--    in the project's currency, with its supplier and the date it was last used. Nothing to maintain.
-- 3. "Raise all saved prices by __%": each raise is recorded; suggestions from items entered before a
--    raise are increased by it. Existing items, logged time and invoices are never changed.
-- Run once in the Supabase SQL editor, after credit-notes.sql.

alter table public.org_settings
  add column if not exists default_hourly_rate numeric(12,2) check (default_hourly_rate >= 0);

create table if not exists public.org_price_raises (
  id bigint generated always as identity primary key,
  org_id text not null,
  percent numeric(5,2) not null check (percent > 0 and percent <= 100),
  raised_at timestamptz not null default now()
);
create index if not exists org_price_raises_org_idx on public.org_price_raises (org_id, raised_at);

alter table public.org_price_raises enable row level security;

drop policy if exists "Org members can view price raises" on public.org_price_raises;
create policy "Org members can view price raises" on public.org_price_raises
  for select to authenticated
  using (public.jwt_org_id() = org_id);

drop policy if exists "Org admins can add price raises" on public.org_price_raises;
create policy "Org admins can add price raises" on public.org_price_raises
  for insert to authenticated
  with check (public.jwt_org_id() = org_id and public.jwt_is_org_admin());

revoke all on public.org_price_raises from anon;
grant select, insert on public.org_price_raises to authenticated;

-- Suggestions: latest item per name (ignoring case and spaces) and currency; one currency, or all if null.
-- Runs with the caller's rights, so row-level security keeps it to their own organisation.
-- Lines created by billing logged time are left out.
create or replace function public.price_suggestions(p_currency text default null)
returns table (description text, supplier text, unit_cost numeric, currency text, last_used date)
language sql stable security invoker set search_path = public as $$
  with latest as (
    select distinct on (p.currency, lower(trim(ci.description)))
      trim(ci.description) as description, ci.supplier, ci.unit_cost, p.currency, ci.created_at, ci.org_id
    from cost_items ci
    join projects p on p.id = ci.project_id
    where ci.org_id = jwt_org_id()
      and (p_currency is null or p.currency = p_currency)
      and not exists (select 1 from time_entries te where te.cost_item_id = ci.id)
    order by p.currency, lower(trim(ci.description)), ci.created_at desc, ci.id desc
  )
  select l.description, l.supplier,
    round(l.unit_cost * coalesce((
      select exp(sum(ln(1 + r.percent / 100)))
      from org_price_raises r
      where r.org_id = l.org_id and r.raised_at > l.created_at
    ), 1), 2) as unit_cost,
    l.currency, (l.created_at at time zone 'Europe/London')::date as last_used
  from latest l
  order by l.created_at desc
$$;

revoke all on function public.price_suggestions(text) from public, anon;
grant execute on function public.price_suggestions(text) to authenticated;
