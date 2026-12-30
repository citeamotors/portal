-- Read-only reporting layer for the portal assistant.
-- The assistant's SQL runs as ai_reader, a role that can read ONLY the views in schema "ai".
-- Each view checks who is asking; money is for full-access managers, the same as the Accounting page.
create schema if not exists ai;
do $$ begin if not exists (select 1 from pg_roles where rolname='ai_reader') then create role ai_reader nologin noinherit; end if; end $$;
grant ai_reader to postgres;
revoke all on schema ai from public;
grant usage on schema ai to ai_reader;

-- same totals the screens show, callable from the views without giving ai_reader the tables behind it
create or replace function private.ai_wo_totals(w public.work_orders) returns jsonb language sql stable security definer set search_path='' as $$ select private.wo_totals(w) $$;
create or replace function private.ai_ts(ms bigint) returns timestamp language sql stable set search_path='' as $$ select to_timestamp(ms/1000.0) at time zone 'America/Los_Angeles' $$;
create or replace function private.ai_name(u uuid) returns text language sql stable security definer set search_path='' as $$ select name from public.profiles where id=u $$;
revoke all on function private.ai_wo_totals(public.work_orders), private.ai_name(uuid) from public;
grant execute on function private.ai_wo_totals(public.work_orders), private.ai_ts(bigint), private.ai_name(uuid), private.is_owner(), private.is_mgr(), private.page_ok(text), private.can_do(text) to ai_reader;

create or replace view ai.work_orders as
select w.number ro, w.id wo_id, w.date::date ro_date, w.title, w.status, w.extra->>'waitReason' wait_reason, w.customer_id, c.name customer,
  regexp_replace(lower(coalesce(c.name,'')),'[^a-z]','','g')='citeamotors' shop_own_car,
  w.vehicle_id, w.year, w.make, w.model, w.engine, w.vin, w.mileage, private.ai_name(w.assignee) lead_tech,
  (select array_agg(private.ai_name(t)) from unnest(w.techs) t) helper_techs, w.priority, nullif(w.promised,'') promised, w.notes,
  w.created_at at time zone 'America/Los_Angeles' created_at, private.ai_ts(w.completed_at) finished_at,
  (t.j->>'hours')::numeric billed_hours, (t.j->>'tech_hours')::numeric tech_hours,
  case when f.ok then (t.j->>'rate')::numeric end labor_rate, case when f.ok then (t.j->>'labor')::numeric end labor, case when f.ok then (t.j->>'parts')::numeric end parts,
  case when f.ok then (t.j->>'discount')::numeric end discount, case when f.ok then (t.j->>'tax')::numeric end tax, case when f.ok then (t.j->>'fees')::numeric end shop_fees,
  case when f.ok then (t.j->>'total')::numeric end total,
  case when f.ok then (select round(coalesce(sum(coalesce(nullif(p->>'qty','')::numeric,0)*nullif(k.costs->>(p->>'lid'),'')::numeric),0),2) from jsonb_array_elements(coalesce(w.parts,'[]')) p where coalesce(p->>'declined','false')<>'true') end parts_cost_known,
  case when f.ok then coalesce(y.paid,0) end paid, case when f.ok then greatest(0,(t.j->>'total')::numeric-coalesce(y.paid,0)) end balance_due
from public.work_orders w left join public.customers c on c.id=w.customer_id left join public.wo_costs k on k.wo_id=w.id
cross join lateral (select private.is_owner() ok) f cross join lateral (select private.ai_wo_totals(w) j) t
left join lateral (select sum((case when p.kind='refund' then -1 else 1 end)*(coalesce(p.amount,0)+coalesce(p.discount,0))) paid from public.payments p where p.wo_id=w.id and p.voided_at is null) y on true
where (select private.is_mgr()) and w.customer_id is not null and not coalesce(w.is_sample,false);

create or replace view ai.jobs as
select w.number ro, w.id wo_id, w.date::date ro_date, w.status ro_status, w.make, w.model, w.year, l.x->>4 job_key, nullif(l.x->>6,'') part_of_job_key, btrim(l.x->>0) job,
  nullif(l.x->>1,'')::numeric hours, nullif(l.x->>3,'')::numeric tech_hours, coalesce(l.x->>5,'false')='true' declined, nullif(l.x->>7,'') note,
  case when private.is_owner() then round(coalesce(nullif(l.x->>2,'')::numeric, coalesce(nullif(l.x->>1,'')::numeric,0)*coalesce(nullif(w.rate,0),case when w.make ilike '%tesla%' then s.rate_tesla else s.rate_std end)),2) end labor_amount
from public.work_orders w cross join (select rate_std,rate_tesla from public.shop_settings where id=1) s
cross join lateral jsonb_array_elements(coalesce(w.labor,'[]')) l(x)
where (select private.is_mgr()) and w.customer_id is not null and not coalesce(w.is_sample,false) and jsonb_typeof(l.x)='array' and btrim(coalesce(l.x->>0,''))<>'';

create or replace view ai.parts as
select w.number ro, w.id wo_id, w.date::date ro_date, w.status ro_status, w.make, w.model, w.year, p.x->>'jobKey' job_key, p.x->>'desc' part, nullif(p.x->>'partNo','') part_no,
  nullif(p.x->>'qty','')::numeric qty, coalesce(p.x->>'declined','false')='true' declined,
  case when private.is_owner() then nullif(p.x->>'price','')::numeric end price_each,
  case when private.is_owner() then nullif(k.costs->>(p.x->>'lid'),'')::numeric end our_cost_each
from public.work_orders w left join public.wo_costs k on k.wo_id=w.id cross join lateral jsonb_array_elements(coalesce(w.parts,'[]')) p(x)
where (select private.is_mgr()) and w.customer_id is not null and not coalesce(w.is_sample,false) and btrim(coalesce(p.x->>'desc',''))<>'';

create or replace view ai.payments as
select w.number ro, p.wo_id, c.name customer, p.created_at at time zone 'America/Los_Angeles' paid_at, p.method, p.kind, (case when p.kind='refund' then -1 else 1 end)*p.amount amount, p.discount cash_discount, p.surcharge card_surcharge, p.fee, p.note, private.ai_name(p.received_by) received_by
from public.payments p left join public.work_orders w on w.id=p.wo_id left join public.customers c on c.id=w.customer_id
where (select private.is_owner()) and p.voided_at is null;

create or replace view ai.customers as
select id customer_id, name, phone, email, notes, created_at at time zone 'America/Los_Angeles' added_at from public.customers where (select private.is_mgr()) and not coalesce(is_sample,false);
create or replace view ai.vehicles as
select v.id vehicle_id, v.customer_id, c.name customer, v.year, v.make, v.model, v.vin, v.engine, v.mileage, v.plate from public.vehicles v left join public.customers c on c.id=v.customer_id where (select private.is_mgr()) and not coalesce(v.is_sample,false);
create or replace view ai.appointments as
select a.date::date appt_date, a.start start_time, a.mins, c.name customer, coalesce(nullif(concat_ws(' ',v.year,v.make,v.model),''),a.vehicle) vehicle, a.concern, private.ai_name(a.tech) tech, a.type, a.status, a.notes, a.wo_id, a.created_at at time zone 'America/Los_Angeles' booked_at
from public.appointments a left join public.customers c on c.id=a.customer_id left join public.vehicles v on v.id=a.vehicle_id where (select private.is_mgr()) and not coalesce(a.is_sample,false);

create or replace view ai.estimates as
select w.number ro, e.wo_id, c.name customer, e.status, e.created_at at time zone 'America/Los_Angeles' sent_at, e.seen_at at time zone 'America/Los_Angeles' seen_at, e.decided_at at time zone 'America/Los_Angeles' decided_at, private.ai_name(e.created_by) sent_by,
  jsonb_array_length(case when jsonb_typeof(e.approved_jobs)='array' then e.approved_jobs else '[]' end) jobs_approved, jsonb_array_length(case when jsonb_typeof(e.declined_jobs)='array' then e.declined_jobs else '[]' end) jobs_declined,
  case when private.is_owner() then nullif(e.snapshot->>'total','')::numeric end estimate_total, case when private.is_owner() then e.approved_total end approved_total
from public.estimate_requests e left join public.work_orders w on w.id=e.wo_id left join public.customers c on c.id=w.customer_id where (select private.is_mgr());
create or replace view ai.quick_estimates as
select q.data->>'name' customer, q.data->>'phone' phone, q.data->>'year' "year", q.data->>'make' make, q.data->>'model' model, (select string_agg(j->>'title','; ') from jsonb_array_elements(case when jsonb_typeof(q.data->'jobs')='array' then q.data->'jobs' else '[]' end) j) jobs, q.total, q.converted_wo is not null became_work_order, q.converted_wo wo_id, private.ai_name(q.created_by) made_by, q.created_at at time zone 'America/Los_Angeles' made_at
from public.quick_estimates q where (select private.is_mgr());

create or replace view ai.team as
select p.name, r.name role, p.active, case when private.is_owner() then t.pay_type end pay_type, case when private.is_owner() then t.hourly_rate end hourly_rate, case when private.is_owner() then t.flag_rate end flag_rate, k.skills
from public.profiles p left join public.team_roles r on r.id=p.role_id left join public.team_pay t on t.user_id=p.id left join public.tech_skills k on k.user_id=p.id where (select private.is_mgr()) and p.login<>'zz.deploy';
create or replace view ai.time_clock as
select p.name, private.ai_ts(u.in_ms) clock_in, private.ai_ts(u.out_ms) clock_out, round((coalesce(u.out_ms,(extract(epoch from now())*1000)::bigint)-u.in_ms)/3600000.0,2) hours, u.out_ms is null still_on_clock
from public.punches u join public.profiles p on p.id=u.user_id where (select private.is_mgr()) and (select private.page_ok('timesheets'));
create or replace view ai.job_time as
select p.name tech, w.number ro, t.job_id wo_id, t.line_key job_key, private.ai_ts(t.start_ms) started, private.ai_ts(t.end_ms) stopped, round((coalesce(t.end_ms,(extract(epoch from now())*1000)::bigint)-t.start_ms)/3600000.0,2) hours, t.end_ms is null still_running
from public.job_time t join public.profiles p on p.id=t.user_id left join public.work_orders w on w.id=t.job_id where (select private.is_mgr());
create or replace function private.ai_payroll(d date) returns jsonb language sql stable security definer set search_path='' as $$ select case when private.is_owner() then private.payroll(d)->'team' else '[]'::jsonb end $$;
revoke all on function private.ai_payroll(date) from public; grant execute on function private.ai_payroll(date) to ai_reader;
create or replace view ai.payroll_weeks as
select g.d::date week_start_friday, (g.d+interval '6 day')::date week_end_thursday, x->>'name' name, x->>'pay_type' pay_type, (x->>'clocked_hours')::numeric clocked_hours, (x->>'flag_hours')::numeric flag_hours, (x->>'hourly_pay')::numeric hourly_pay, (x->>'flag_pay')::numeric flag_pay, (x->>'total')::numeric total_pay
from generate_series(date '2026-11-13', (now() at time zone 'America/Los_Angeles')::date, interval '7 day') g(d) cross join lateral jsonb_array_elements(private.ai_payroll(g.d::date)) x where (select private.is_owner());

create or replace view ai.expenses as
select date, category, vendor, description, amount, method, repeat, repeat_until, bank_txn_id is not null from_bank from public.expenses where (select private.is_owner());
create or replace view ai.bank_transactions as
select b.date, a.institution, a.name account, a.type account_type, b.name description, b.merchant, -b.amount amount_in, b.pending, b.status, b.category, b.note from public.bank_txns b left join public.bank_accounts a on a.account_id=b.account_id where (select private.is_owner());
create or replace view ai.bank_accounts as
select institution, name, type, subtype, balance, updated_at at time zone 'America/Los_Angeles' as_of from public.bank_accounts where (select private.is_owner());
create or replace view ai.balance_items as select kind, category, name, amount, note, as_of from public.balance_items where (select private.is_owner());
create or replace view ai.amazon_orders as select order_id, order_date, total, items from public.amazon_orders where (select private.is_owner());
create or replace view ai.car_deals as
select v.year, v.make, v.model, v.vin, d.buy_price, d.buy_date, d.other_costs, d.sold_price, d.sold_date, d.notes, d.vehicle_id from public.car_deals d left join public.vehicles v on v.id=d.vehicle_id where (select private.is_owner());
create or replace view ai.cars_for_sale as
select status, year, make, model, trim, price, miles, vin, stock, created_at::date listed_on, sold_at::date sold_on from public.listings where (select private.is_mgr()) and (select private.page_ok('forsale'));

create or replace view ai.inventory as
select i.part_no, i.description, i.location, i.vendor, i.qty, i.min reorder_at, i.price, case when private.can_do('costs') then k.cost end our_cost from public.inventory i left join public.part_costs k on k.part_id=i.id where (select private.is_mgr()) and not coalesce(i.is_sample,false);
create or replace view ai.parts_requests as
select w.number ro, r.vehicle, r.descr part, r.part_no, r.qty, r.urgency, r.status, r.requested_name requested_by, r.created_at at time zone 'America/Los_Angeles' requested_at, r.arrived_at at time zone 'America/Los_Angeles' arrived_at, o.supplier, o.cost option_cost, o.arrival_date
from public.parts_requests r left join public.work_orders w on w.id=r.wo_id left join public.parts_options o on o.id=r.chosen_option where (select private.is_mgr()) and (select private.can_do('costs')) and (select private.page_ok('parts')) and not coalesce(r.is_sample,false);
create or replace view ai.parts_orders as
select supplier, order_no, total, promised, status, approved_by_name approved_by, created_at at time zone 'America/Los_Angeles' ordered_at from public.parts_orders where (select private.is_mgr()) and (select private.can_do('costs')) and (select private.page_ok('parts'));

create or replace view ai.inspections as
select w.number ro, s.wo_id, g.stage, i.key item, i.value->>'r' result, nullif(i.value->>'f','') finding, s.progress worksheet_pct, s.updated_at at time zone 'America/Los_Angeles' updated_at
from public.worksheets s join public.work_orders w on w.id=s.wo_id
cross join lateral (values ('before repair',s.data->'pre'->'items'),('inspection',s.data->'items'),('after repair',s.data->'post'->'items')) g(stage,items)
cross join lateral jsonb_each(case when jsonb_typeof(g.items)='object' then g.items else '{}' end) i where (select private.is_mgr()) and jsonb_typeof(i.value)='object';
create or replace view ai.leads as
select kind, name, phone, email, message, status, private.ai_name(handled_by) handled_by, created_at at time zone 'America/Los_Angeles' came_in_at from public.leads where (select private.is_mgr()) and (select private.page_ok('leads'));
create or replace view ai.website_events as
select vid visitor, sid visit, kind, page, label, target, ms, src source, device, new_visitor, created_at at time zone 'America/Los_Angeles' at from public.site_events where (select private.is_mgr()) and page not like 'demo:%';
create or replace view ai.deleted_work_orders as
select wo_number ro, reason, deleted_by_name deleted_by, deleted_at at time zone 'America/Los_Angeles' deleted_at from public.deleted_work_orders where (select private.is_mgr()) and (select private.can_do('delete'));
create or replace view ai.assistant_costs as
select private.ai_name(user_id) name, feature, model, input_tokens, output_tokens, cost, created_at at time zone 'America/Los_Angeles' at from public.ai_token_log where (select private.is_mgr());
create or replace view ai.training_results as
select p.name, q.procedure_id, q.score, q.total, q.passed, q.at at time zone 'America/Los_Angeles' at from public.quiz_attempts q join public.profiles p on p.id=q.user_id where (select private.is_mgr()) and (select private.page_ok('team'));
create or replace view ai.shop_settings as
select rate_std labor_rate, rate_tesla tesla_labor_rate, tax parts_tax, open_time, close_time, card_fee_pct, cash_discount_pct from public.shop_settings where (select private.is_mgr());

revoke all on all tables in schema ai from public, anon, authenticated;
grant select on all tables in schema ai to ai_reader;

-- runs one SELECT as ai_reader for the person asking. Only the assistant's server function may call it.
create or replace function public.ai_query(p_user uuid, p_sql text) returns jsonb language plpgsql security definer set search_path='ai' as $$
declare q text := regexp_replace(btrim(p_sql),';\s*$',''); r jsonb;
begin
  if length(q)>6000 or q !~* '^\s*(select|with)\M' then raise exception 'One SELECT only.'; end if;
  if q ~ ';' then raise exception 'One statement only, with no semicolons.'; end if;
  if q ~* '(set_config|current_setting|_to_xml|ts_stat|ts_rewrite|u&\s*["'']|pg_sleep|pg_read|pg_ls|pg_stat|lo_import|lo_export|dblink|http_|ai_query|advisory)' then raise exception 'That function is not available.'; end if;
  perform set_config('request.jwt.claims', jsonb_build_object('sub',p_user,'role','authenticated')::text, true);
  perform set_config('request.jwt.claim.sub', p_user::text, true);
  perform set_config('transaction_read_only','on',true);
  execute 'select jsonb_build_object(''rows'',coalesce(jsonb_agg(to_jsonb(q)),''[]''::jsonb)) from (select * from ('||q||E'\n) z limit 301) q' into r;
  return r;
end $$;
grant create on schema public to ai_reader;
alter function public.ai_query(uuid,text) owner to ai_reader;
revoke create on schema public from ai_reader;
revoke all on function public.ai_query(uuid,text) from public, anon, authenticated;
grant execute on function public.ai_query(uuid,text) to service_role;
