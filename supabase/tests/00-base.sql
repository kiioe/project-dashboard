-- Test-only: what Supabase provides, plus the tables first made in the dashboard (before supabase/*.sql existed).
-- Never run this on a real database.
create schema if not exists auth;
create or replace function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
$$;
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;
grant usage on schema public, auth to anon, authenticated;
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on sequences to anon, authenticated;

create table public.projects (
  id bigserial primary key,
  org_id text not null,
  name text not null,
  status text default 'Planning',
  start_date date, end_date date,
  owner text,
  budget numeric default 0,
  spent numeric default 0,
  progress integer default 0,
  hourly_rate numeric,
  currency text not null default 'GBP',
  created_at timestamptz default now()
);
alter table public.projects enable row level security;
create policy "Org members can view projects" on public.projects for select to authenticated
  using (coalesce(auth.jwt()->>'org_id', auth.jwt()->'o'->>'id') = org_id);
create policy "Org admins can add projects" on public.projects for insert to authenticated
  with check (coalesce(auth.jwt()->>'org_id', auth.jwt()->'o'->>'id') = org_id
    and coalesce(auth.jwt()->>'org_role', 'org:' || (auth.jwt()->'o'->>'rol')) = 'org:admin');
create policy "Org admins can delete projects" on public.projects for delete to authenticated
  using (coalesce(auth.jwt()->>'org_id', auth.jwt()->'o'->>'id') = org_id
    and coalesce(auth.jwt()->>'org_role', 'org:' || (auth.jwt()->'o'->>'rol')) = 'org:admin');

create table public.time_entries (
  id bigserial primary key,
  org_id text not null,
  project_id bigint not null references public.projects(id) on delete cascade,
  user_id text not null,
  entry_date date not null default current_date,
  hours numeric not null check (hours > 0 and hours <= 24),
  note text,
  hourly_rate numeric,
  created_at timestamptz default now()
);
alter table public.time_entries enable row level security;
create policy "Org members can view time" on public.time_entries for select to authenticated
  using (coalesce(auth.jwt()->>'org_id', auth.jwt()->'o'->>'id') = org_id);
create policy "Org admins can log own time" on public.time_entries for insert to authenticated
  with check (coalesce(auth.jwt()->>'org_id', auth.jwt()->'o'->>'id') = org_id
    and coalesce(auth.jwt()->>'org_role', 'org:' || (auth.jwt()->'o'->>'rol')) = 'org:admin'
    and auth.jwt()->>'sub' = user_id);
create policy "Org admins can delete own time entries" on public.time_entries for delete to authenticated
  using (coalesce(auth.jwt()->>'org_id', auth.jwt()->'o'->>'id') = org_id and auth.jwt()->>'sub' = user_id);

create or replace function public.set_time_entry_rate() returns trigger language plpgsql as $$
begin
  select hourly_rate into new.hourly_rate from public.projects where id = new.project_id;
  return new;
end $$;
create trigger time_entries_set_rate before insert on public.time_entries
  for each row execute function public.set_time_entry_rate();
