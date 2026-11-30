-- Rates and prices (agreed 29 Nov 2026, built 30 Nov 2026).
-- 1. One default hourly rate per organisation (Settings -> Rates and prices). New projects start with it;
--    each project keeps its own rate, so changing the default never touches existing projects or logged time.
-- 2. "Raise all saved prices by __%": price suggestions come from the organisation's own past cost items
--    (latest price per item name). A raise is recorded here and applied only to suggestions for new items,
--    on top of any price last used before the raise. Nothing already entered, booked or invoiced changes.
-- Everyone in the organisation can read both; only admins can change them.
-- Adds only (no renames or drops of anything the live app uses), so it is safe to run before the merge.

alter table public.org_settings
  add column if not exists default_hourly_rate numeric(12,2)
    check (default_hourly_rate is null or default_hourly_rate >= 0);

create table if not exists public.price_raises (
  id bigint generated always as identity primary key,
  org_id text not null,
  percent numeric(5,2) not null check (percent > 0 and percent <= 100),
  raised_at timestamptz not null default now(),
  raised_by text default (auth.jwt() ->> 'sub')
);

create index if not exists price_raises_org_idx on public.price_raises (org_id, raised_at);

alter table public.price_raises enable row level security;

drop policy if exists "Org members can view price raises" on public.price_raises;
create policy "Org members can view price raises" on public.price_raises
  for select to authenticated
  using (public.jwt_org_id() = org_id);

drop policy if exists "Org admins can add price raises" on public.price_raises;
create policy "Org admins can add price raises" on public.price_raises
  for insert to authenticated
  with check (public.jwt_org_id() = org_id and public.jwt_is_org_admin());

-- Lets an admin undo a raise made by mistake (it only ever changed suggestions).
drop policy if exists "Org admins can undo price raises" on public.price_raises;
create policy "Org admins can undo price raises" on public.price_raises
  for delete to authenticated
  using (public.jwt_org_id() = org_id and public.jwt_is_org_admin());

revoke all on public.price_raises from anon;
grant select, insert, delete on public.price_raises to authenticated;
