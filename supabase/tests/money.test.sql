-- Database tests: permissions, billing, progress, invoicing, payments, credit notes and refunds.
-- Run by supabase/tests/run.sh on a throwaway database. Any failed check stops the file with an error.

create schema t;
-- Helpers: act as a user, and expect a statement to fail with a message.
create function t.act(p_org text, p_role text, p_sub text) returns void language plpgsql as $$
begin
  perform set_config('request.jwt.claims', json_build_object('org_id', p_org, 'org_role', p_role, 'sub', p_sub)::text, false);
end $$;
create function t.fails(p_sql text, p_like text) returns void language plpgsql as $$
begin
  begin
    execute p_sql;
  exception when others then
    if sqlerrm not ilike '%' || p_like || '%' then
      raise exception 'Expected "%" but got "%" from: %', p_like, sqlerrm, p_sql;
    end if;
    return;
  end;
  raise exception 'Expected an error ("%") from: %', p_like, p_sql;
end $$;
create function t.eq(p_got anyelement, p_want anyelement, p_what text) returns void language plpgsql as $$
begin
  if p_got is distinct from p_want then raise exception '%: got %, expected %', p_what, p_got, p_want; end if;
end $$;
create function t.money(p bigint) returns table(credited numeric, paid numeric, refunded numeric, balance numeric, refundable numeric) language sql security definer as $$ select * from public.invoice_money(p) $$;
grant execute on all functions in schema t to authenticated, anon;
grant usage on schema t to authenticated, anon;

set role authenticated;

-- ── Admin of org A sets up a project ────────────────────────────────────────
select t.act('orgA', 'org:admin', 'userA');
insert into projects (org_id, name, hourly_rate) values ('orgA', 'Wedding', 50);
select t.eq((select count(*) from projects)::int, 1, 'admin sees own project');
insert into org_invoice_settings (org_id, business_name) values ('orgA', 'Planner Ltd');
insert into project_categories (org_id, project_id, name, budget) select 'orgA', id, 'Flowers', 1000 from projects;
insert into cost_items (org_id, project_id, category_id, description, quantity, unit_cost)
  select 'orgA', c.project_id, c.id, 'Bouquet', 3, 33.33 from project_categories c;
insert into cost_items (org_id, project_id, category_id, description, quantity, unit_cost)
  select 'orgA', c.project_id, c.id, 'Arch', 1, 500 from project_categories c;
select t.eq((select total from cost_items where description = 'Bouquet'), 99.99::numeric, 'item total rounds to the penny');
select t.fails($$insert into cost_items (org_id, project_id, category_id, description, unit_cost)
  select 'orgA', project_id, id, 'Bad', -1 from project_categories$$, 'check');

-- Progress comes from tasks only.
insert into project_tasks (org_id, project_id, title) select 'orgA', id, 'Book venue' from projects;
insert into project_tasks (org_id, project_id, title, done) select 'orgA', id, 'Send invites', true from projects;
select t.eq((select progress from projects), 50, 'progress = done ÷ total');

-- Logged time, billed at the rate recorded when logged.
insert into time_entries (org_id, project_id, user_id, hours) select 'orgA', id, 'userA', 2.5 from projects;
update projects set hourly_rate = 80;
select t.eq((select hourly_rate from time_entries), 50::numeric, 'time keeps the rate it was logged at');

-- ── Other organisation and members can't see or change org A ────────────────
select t.act('orgB', 'org:admin', 'userB');
select t.eq((select count(*) from projects)::int, 0, 'other org sees no projects');
select t.eq((select count(*) from cost_items)::int, 0, 'other org sees no costs');
select t.fails($$select issue_invoice((select max(id) from public.projects), null, null, '', current_date, current_date, 20, '', 'X', '')$$, 'not found');

select t.act('orgA', 'org:member', 'userM');
select t.eq((select count(*) from projects)::int, 1, 'member can view');
update projects set name = 'Hacked';
select t.eq((select name from projects), 'Wedding', 'member cannot change a project');
select t.fails($$insert into public.projects (org_id, name) values ('orgA', 'X')$$, 'row-level security');
select t.fails($$select issue_invoice((select id from public.projects), null, null, '', current_date, current_date, 20, '', 'X', '')$$, 'Only organisation admins');

-- ── Invoice: items + logged time ────────────────────────────────────────────
select t.act('orgA', 'org:admin', 'userA');
select t.fails($$select issue_invoice((select id from public.projects), null, null, '', current_date, current_date, 20, '', '', '')$$, 'client');
select t.fails($$select issue_invoice((select id from public.projects), null, null, '', current_date, current_date - 1, 20, '', 'Client', '')$$, 'due date');
select issue_invoice((select id from projects), (select array_agg(id) from cost_items),
  (select array_agg(id) from time_entries), '', current_date, current_date + 14, 20, '', 'Client', 'Addr');
select t.eq((select number from invoices), 'INV-0001', 'first number');
-- 99.99 + 500 + 2.5 h × £50 = 724.99; VAT 145.00 (rounded); total 869.99
select t.eq((select subtotal from invoices), 724.99::numeric, 'subtotal');
select t.eq((select total from invoices), 869.99::numeric, 'total with 20% VAT');
select t.fails($$select issue_invoice((select id from public.projects), (select array_agg(id) from public.cost_items where description='Arch'), null, '', current_date, current_date, 20, '', 'Client', '')$$, 'already on an issued invoice');
select t.fails($$delete from public.cost_items where description = 'Arch'$$, 'invoice');

-- ── Payments ────────────────────────────────────────────────────────────────
select t.fails($$select record_payment((select id from public.invoices), 900, current_date, 'Card', '')$$, 'more than');
select t.fails($$select record_payment((select id from public.invoices), 1.001, current_date, 'Card', '')$$, '2 decimal');
select t.fails($$select record_payment((select id from public.invoices), 10, current_date, 'Cheque', '')$$, '');
select record_payment((select id from invoices), 400, current_date, 'Bank transfer', 'deposit');
select t.eq((select balance from t.money((select id from invoices))), 469.99::numeric, 'balance after part payment');

-- Members can view but not record.
select t.act('orgA', 'org:member', 'userM');
select t.eq((select count(*) from invoice_payments)::int, 1, 'member sees payments');
select t.fails($$select record_payment((select id from public.invoices), 1, current_date, 'Card', '')$$, 'Only organisation admins');
select t.act('orgA', 'org:admin', 'userA');

-- ── Credit notes: VAT pennies add up across several part credits ────────────
select issue_credit_note((select id from invoices),
  jsonb_build_array(jsonb_build_object('invoice_item_id', (select id from invoice_items where description = 'Bouquet'), 'amount', 33.33)),
  current_date, 'One bouquet not delivered');
select t.eq((select number from credit_notes), 'CN-0001', 'first credit note number');
select t.fails($$select issue_credit_note((select id from public.invoices), jsonb_build_array(jsonb_build_object('invoice_item_id', (select id from public.invoice_items where description='Arch'), 'amount', 10)), current_date, '')$$, 'reason');
select t.fails($$select issue_credit_note((select id from public.invoices), jsonb_build_array(jsonb_build_object('invoice_item_id', (select id from public.invoice_items where description='Arch'), 'amount', 10)), current_date - 1, 'x')$$, 'before its invoice');
-- Credit everything left; afterwards the credits add up exactly to the invoice.
select issue_credit_note((select id from invoices),
  (select jsonb_agg(jsonb_build_object('invoice_item_id', ii.id, 'amount',
     ii.total - coalesce((select sum(ci.amount) from credit_note_items ci where ci.invoice_item_id = ii.id), 0)))
   from invoice_items ii
   where ii.total > coalesce((select sum(ci.amount) from credit_note_items ci where ci.invoice_item_id = ii.id), 0)),
  current_date, 'Event cancelled');
select t.eq((select sum(total) from credit_notes), (select total from invoices), 'credits add up to the invoice, VAT to the penny');
select t.eq((select credited from t.money((select id from invoices))), 869.99::numeric, 'fully credited');
select t.eq((select refundable from t.money((select id from invoices))), 400::numeric, 'refund due = what was paid');
-- Fully credited lines are released and can be invoiced again.
select t.eq((select count(*) from invoice_items where cost_item_id is not null)::int, 0, 'fully credited lines released');

-- ── Refunds ─────────────────────────────────────────────────────────────────
select t.fails($$select record_refund((select max(id) from public.credit_notes), 400.01, current_date, 'Bank transfer', '')$$, '');
select record_refund((select max(id) from credit_notes), 400, current_date, 'Bank transfer', '');
select t.eq((select refundable from t.money((select id from invoices))), 0::numeric, 'nothing left to refund');
select t.fails($$select delete_payment((select id from public.invoice_payments))$$, 'refund');
select delete_refund((select id from refunds));
select delete_payment((select id from invoice_payments));
select t.eq((select count(*) from invoice_payments)::int, 0, 'payment deleted once the refund is gone');

-- ── Invoices are kept for audit when a project is deleted ───────────────────
delete from projects;
select t.eq((select count(*) from invoices)::int, 1, 'invoice kept after project deleted');
select t.eq((select project_name from invoices), 'Wedding', 'project name copied onto the invoice');

-- ── Keep-alive stays callable by anon ───────────────────────────────────────
reset role;
set role anon;
select t.eq(keep_alive()::text, 'ok', 'keep_alive() callable by anon');
