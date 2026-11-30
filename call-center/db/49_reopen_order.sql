-- =====================================================================
--  49 — «إعادة فتح الطلب»: a cancelled order comes back as «جديد».
--
--  CONFIRMED:
--    • the call center and the admin, from the cancelled order's page;
--    • only an order cancelled BEFORE the driver left with it (it never went «خرج مع الطيار»),
--      and only on the same working day (2 AM → 2 AM) it was cancelled;
--    • the order keeps its number, items, prices and address; the branch starts it again from
--      «جديد» (nobody has it, no driver, no preparation times); who opened it and when is kept
--      and shown to the branch («اتفتح تاني بعد الإلغاء») and in the order's history.
--
--  CALL-CENTER ONLY: three new columns on cc_orders, one new function, and a new body for
--  cc_prep_orders (48_order_adjust.sql) with 2 more fields. Orders already there are not touched.
--  Safe to re-run.
-- =====================================================================

alter table public.cc_orders add column if not exists reopened_at      timestamptz;
alter table public.cc_orders add column if not exists reopened_by_name text;
alter table public.cc_orders add column if not exists reopen_count     integer not null default 0;

create or replace function public.cc_reopen_order(p_order_id uuid, p_agent_id uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_o     public.cc_orders;
  v_agent public.cc_agents;
begin
  if not public.cc_is_staff() then
    raise exception 'غير مصرح' using errcode = '42501';
  end if;
  v_agent := public.cc_require_agent(p_agent_id);
  select * into v_o from public.cc_orders where id = p_order_id for update;
  if not found then
    raise exception 'الطلب غير موجود' using errcode = 'P0002';
  end if;
  if v_o.status <> 'cancelled' then
    raise exception 'الطلب مش ملغي' using errcode = '22023', hint = 'stale';
  end if;
  if v_o.out_at is not null or coalesce(v_o.stage, 'new') = 'out' then
    raise exception 'الطيار كان خرج بالطلب ده — اعمل طلب جديد' using errcode = '22023', hint = 'out';
  end if;
  if v_o.cancelled_at is null or v_o.cancelled_at < public.cc_work_day_start() then
    raise exception 'عدّى يوم الشغل اللي اتلغى فيه — اعمل طلب جديد' using errcode = '22023', hint = 'day';
  end if;

  update public.cc_orders
     set status = 'new', cancelled_at = null, cancelled_by = null, cancelled_by_name = null,
         cancelled_by_agent = null, cancel_reason = null,
         -- the branch starts again: nobody has it, no driver, nothing done yet
         stage = 'new', preparing_at = null, at_cashier_at = null, out_at = null,
         prep_user_id = null, prep_name = null, prep_claimed_at = null,
         driver = null, driver_user_id = null, assigned_at = null,
         trip_id = null, trip_seq = null, trip_size = null, out_by_admin = false,
         reopened_at = clock_timestamp(), reopened_by_name = v_agent.name, reopen_count = reopen_count + 1
   where id = p_order_id
  returning * into v_o;
  -- the history: «اتفتح تاني» (reason = 'reopened' marks it)
  insert into public.cc_order_events (order_id, status, by, by_name, reason)
  values (p_order_id, 'new', auth.uid(), v_agent.name, 'reopened');
  insert into public.cc_order_stage_events (order_id, stage, by_user, by_name)
  values (p_order_id, 'new', auth.uid(), v_agent.name);
  return jsonb_build_object('id', v_o.id, 'status', v_o.status, 'stage', v_o.stage, 'reopened_at', v_o.reopened_at);
end;
$$;

-- cc_prep_orders: same as in 48_order_adjust.sql + reopened_at, reopened_by (an order the call center opened again).
create or replace function public.cc_prep_orders()
returns setof jsonb
language plpgsql stable security definer
set search_path = ''
as $$
declare
  v_day_start timestamptz := public.cc_work_day_start();   -- 2 AM Cairo
begin
  if coalesce(public.cc_my_role(), '') not in ('prep', 'admin') then
    raise exception 'شاشة التجهيز للفرع بس' using errcode = '42501';
  end if;
  return query
    select jsonb_build_object(
      'id', o.id, 'order_no', o.order_no, 'created_at', o.created_at,
      'status', o.status, 'cancel_reason', o.cancel_reason, 'cancelled_at', o.cancelled_at,
      'stage', o.stage, 'preparing_at', o.preparing_at, 'at_cashier_at', o.at_cashier_at, 'out_at', o.out_at,
      'driver', o.driver,
      'prep_user_id', o.prep_user_id, 'prep_name', o.prep_name, 'prep_claimed_at', o.prep_claimed_at,
      'prep_mine', o.prep_user_id = auth.uid(),
      'customer_name', o.customer_name, 'customer_phone', o.customer_phone, 'customer_phone2', o.customer_phone2,
      'area_name', o.area_name, 'address_label', o.address_label, 'street', o.street,
      'housing_type', o.housing_type, 'address_notes', o.address_notes,
      'note', o.note, 'agent_name', coalesce(o.agent_name, o.created_by_name),
      'edited_at', o.edited_at, 'edit_count', o.edit_count, 'edit_changes', o.edit_changes, 'edit_seen_at', o.edit_seen_at,
      'fee_removed', o.fee_removed, 'discount_kind', o.discount_kind, 'discount_value', o.discount_value,
      'discount_amount', public.cc_discount_amount(o.subtotal, o.discount_kind, o.discount_value),
      'reopened_at', o.reopened_at, 'reopened_by', o.reopened_by_name,
      'items', coalesce((select jsonb_agg(jsonb_build_object(
                  'name', i.product_name, 'qty', i.qty, 'weight_grams', i.weight_grams, 'note', i.note,
                  'modifiers', i.modifiers)
                  order by i.line_no)
                from public.cc_order_items i where i.order_id = o.id), '[]'::jsonb))
      from public.cc_orders o
     where o.created_at >= v_day_start
        or (o.status <> 'cancelled' and o.stage <> 'out' and o.created_at > now() - interval '3 days')
     order by o.created_at;
end;
$$;

revoke all on function public.cc_reopen_order(uuid, uuid) from public, anon;
grant execute on function public.cc_reopen_order(uuid, uuid) to authenticated;
-- cc_prep_orders keeps its grants (create or replace does not change them)
