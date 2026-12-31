-- Customer page: a customer's finished services, grouped by vehicle.
-- Opened with the same private link as the repair page. It returns only what an invoice already shows the customer:
-- no costs, no internal notes, no technician hours, no other customer's work.
create or replace function public.get_service_history(p_token text)
returns jsonb language plpgsql security definer set search_path to '' as $$
declare l public.customer_links; w public.work_orders; res jsonb;
begin
  if p_token is null or length(p_token) < 20 then return jsonb_build_object('error','not_found'); end if;
  select * into l from public.customer_links where token = p_token;
  if not found or l.revoked_at is not null then return jsonb_build_object('error','not_found'); end if;
  select * into w from public.work_orders where id = l.wo_id;
  if not found then return jsonb_build_object('error','not_found'); end if;
  if coalesce(w.customer_id,'') = '' then return jsonb_build_object('vehicles','[]'::jsonb); end if;
  with wo as (
    select o.id, o.number, o.year, o.make, o.model, o.vin, o.mileage, o.title, o.completed_at, o.labor, o.parts,
           coalesce(nullif(o.vehicle_id,''), nullif(upper(btrim(o.vin)),''), lower(concat_ws(' ',o.year,o.make,o.model))) as vkey,
           private.wo_totals(o) as t
      from public.work_orders o
     where o.customer_id = w.customer_id and o.status in ('completed','picked_up') and not coalesce(o.is_sample,false)
     order by o.completed_at desc nulls last limit 80
  ), svc as (
    select wo.vkey, wo.completed_at, wo.year, wo.make, wo.model, wo.vin,
      jsonb_build_object(
        'number', wo.number, 'at', wo.completed_at, 'mileage', nullif(btrim(coalesce(wo.mileage,'')),''),
        'title', nullif(btrim(coalesce(wo.title,'')),''), 'current', wo.id = w.id,
        'labor', wo.t->'labor', 'parts', wo.t->'parts', 'tax', wo.t->'tax', 'fees', wo.t->'fees', 'discount', wo.t->'discount', 'total', wo.t->'total',
        'jobs', coalesce((
          select jsonb_agg(jsonb_build_object('title', coalesce(nullif(btrim(coalesce(q.r->>0,'')),''),'Parts'),
                   'lines', coalesce((select jsonb_agg(btrim(c.x->>0) order by c.i) from jsonb_array_elements(coalesce(wo.labor,'[]'::jsonb)) with ordinality c(x,i)
                              where jsonb_typeof(c.x)='array' and c.x->>6 = q.r->>4 and coalesce(c.x->>5,'false')<>'true' and btrim(coalesce(c.x->>0,''))<>''),'[]'::jsonb),
                   'parts', coalesce((select jsonb_agg(jsonb_build_object('qty', p.x->'qty', 'desc', btrim(p.x->>'desc')) order by p.i) from jsonb_array_elements(coalesce(wo.parts,'[]'::jsonb)) with ordinality p(x,i)
                              where p.x->>'jobKey' = q.r->>4 and coalesce(p.x->>'declined','false')<>'true' and btrim(coalesce(p.x->>'desc',''))<>''),'[]'::jsonb)) order by q.i)
            from jsonb_array_elements(coalesce(wo.labor,'[]'::jsonb)) with ordinality q(r,i)
           where jsonb_typeof(q.r)='array' and coalesce(q.r->>5,'false')<>'true'
             and (coalesce(q.r->>6,'')='' or not exists (select 1 from jsonb_array_elements(wo.labor) z where jsonb_typeof(z)='array' and z->>4 = q.r->>6 and coalesce(z->>6,'')=''))
             and (btrim(coalesce(q.r->>0,''))<>'' or exists (select 1 from jsonb_array_elements(coalesce(wo.parts,'[]'::jsonb)) p where p->>'jobKey' = q.r->>4 and coalesce(p->>'declined','false')<>'true' and btrim(coalesce(p->>'desc',''))<>''))
        ),'[]'::jsonb),
        'other_parts', coalesce((select jsonb_agg(jsonb_build_object('qty', p.x->'qty', 'desc', btrim(p.x->>'desc')) order by p.i) from jsonb_array_elements(coalesce(wo.parts,'[]'::jsonb)) with ordinality p(x,i)
                    where coalesce(p.x->>'declined','false')<>'true' and btrim(coalesce(p.x->>'desc',''))<>''
                      and not exists (select 1 from jsonb_array_elements(coalesce(wo.labor,'[]'::jsonb)) z where jsonb_typeof(z)='array' and z->>4 is not null and z->>4 = p.x->>'jobKey')),'[]'::jsonb)
      ) as s
    from wo
  ), veh as (
    select vkey, max(completed_at) as last_at,
           (array_agg(nullif(btrim(concat_ws(' ',year,make,model)),'') order by completed_at desc nulls last))[1] as label,
           (array_agg(nullif(upper(btrim(vin)),'') order by completed_at desc nulls last))[1] as vin,
           jsonb_agg(s order by completed_at desc nulls last) as services
      from svc group by vkey
  )
  select coalesce(jsonb_agg(jsonb_build_object('label', coalesce(label,'Vehicle'), 'vin', vin, 'services', services) order by last_at desc nulls last),'[]'::jsonb) into res from veh;
  return jsonb_build_object('vehicles', res);
end $$;
revoke all on function public.get_service_history(text) from public;
grant execute on function public.get_service_history(text) to anon, authenticated, service_role;
