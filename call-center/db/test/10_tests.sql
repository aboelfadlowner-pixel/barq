-- =====================================================================
--  Call-center tests — TEST PROJECT / LOCAL SANDBOX ONLY.
--  Each block switches to a user (anon / the call-center account / outsider)
--  and raises "FAIL ..." if a rule is broken, or prints "PASS ...".
--  Guard: every block first checks the CC_TEST_STUB tag and stops otherwise;
--  setup statements before a block (T09, T12, T14) are inside begin…rollback.
-- =====================================================================

-- Setup (local sandbox only): the older tests below call the core functions cc_create_order /
-- cc_cancel_order directly; on the real database only the role-checked wrappers can (10_edit_order.sql).
-- T32 checks that real setup.
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  grant execute on function public.cc_create_order(uuid, jsonb, jsonb, jsonb, text) to authenticated;
  grant execute on function public.cc_cancel_order(uuid, text) to authenticated;
end $$;

-- T01 — no login: nothing is readable or callable
begin;
set local role anon;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  begin perform 1 from public.cc_orders limit 1;    raise exception 'FAIL T01 anon read cc_orders';    exception when insufficient_privilege then null; end;
  begin perform 1 from public.cc_customers limit 1; raise exception 'FAIL T01 anon read cc_customers'; exception when insufficient_privilege then null; end;
  begin perform 1 from public.cc_staff limit 1;     raise exception 'FAIL T01 anon read cc_staff';     exception when insufficient_privilege then null; end;
  begin perform public.cc_create_order(gen_random_uuid(), '{}', '{}', '[]');
        raise exception 'FAIL T01 anon create order'; exception when insufficient_privilege then null; end;
  raise notice 'PASS T01 anon has no access';
end $$;
rollback;

-- T02 — signed in but not staff: sees no rows, cannot create orders
begin;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'outsider@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  if (select count(*) from public.cc_delivery_areas) <> 0 then raise exception 'FAIL T02 outsider sees areas'; end if;
  begin perform public.cc_create_order(gen_random_uuid(), '{}', '{}', '[{"sku":"T-201","qty":1}]');
        raise exception 'FAIL T02 outsider created order'; exception when insufficient_privilege then null; end;
  raise notice 'PASS T02 non-staff user is blocked';
end $$;
rollback;

-- T03 — products: staff only, 4 columns only, keyset pages of at most 1,000 (M3)
begin;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$
declare n1 int; n2 int; n3 int; n4 int; last1 text; last2 text; total int; cols text;
begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  select count(*) into total from public.cc_list_products(null, 1000);
  if total < 4 then raise exception 'FAIL T03 account sees % products', total; end if;   -- 5 in the stub, T-900 (price 0) hidden
  select count(*), max(sku) into n1, last1 from public.cc_list_products(null, 2);
  select count(*), max(sku) into n2, last2 from public.cc_list_products(last1, 2);
  select count(*) into n3 from public.cc_list_products(last2, 2);
  if n1 <> 2 or n2 <> 2 or last2 <= last1 then raise exception 'FAIL T03 paging % % % %', n1, n2, last1, last2; end if;
  if n1 + n2 + n3 <> total then raise exception 'FAIL T03 pages do not add up (% + % + % <> %)', n1, n2, n3, total; end if;
  select count(*) into n4 from public.cc_list_products(null, 5000);
  if n4 > 1000 then raise exception 'FAIL T03 limit not capped'; end if;
  select pg_get_function_result('public.cc_list_products(text,int)'::regprocedure) into cols;
  if cols ~* 'cost|margin' then raise exception 'FAIL T03 cost/margin exposed: %', cols; end if;
  if (select string_agg(sku || '=' || sold_by, ',' order by sku) from public.cc_list_products(null, 1000))
     <> 'T-101=weight,T-104=weight,T-201=unit,T-203=unit' then   -- T-900 (price 0) not listed (12_active_products)
    raise exception 'FAIL T03 sold_by: %', (select string_agg(sku || '=' || sold_by, ',' order by sku) from public.cc_list_products(null, 1000));
  end if;
  raise notice 'PASS T03 products: % rows, pages 2+2+%, result columns = %', total, n3, cols;
end $$;
rollback;

begin;
set local role anon;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  begin perform * from public.cc_list_products(null, 10); raise exception 'FAIL T03b anon listed products';
  exception when insufficient_privilege then null; end;
  begin perform 1 from public.cc_products limit 1; raise exception 'FAIL T03b old view still exists';
  exception when undefined_table then null; end;
  raise notice 'PASS T03b anon cannot list products; old cc_products view is gone';
end $$;
rollback;

begin;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'outsider@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  begin perform * from public.cc_list_products(null, 10); raise exception 'FAIL T03c outsider listed products';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS T03c signed-in non-staff cannot list products';
end $$;
rollback;

-- T04 — the account creates an order; prices come from the database, sent prices are ignored
begin;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$
declare o public.cc_orders; area uuid;
begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  select id into area from public.cc_delivery_areas where name = 'منطقة اختبار 1';
  o := public.cc_create_order(
    'aaaaaaaa-0000-0000-0000-000000000001',
    '{"name":"عميل اختبار","phone":"01011112222"}',
    json_build_object('area_id', area, 'street', 'شارع اختبار', 'label', 'البيت', 'housing_type', 'building', 'notes', 'الدور 3 — بجوار الاختبار')::jsonb,
    '[{"sku":"T-104","weight_grams":500,"price":1,"note":"شرائح"},
      {"sku":"T-201","qty":2,"price":1,"unit_price":1}]',
    'اتصل قبل الوصول');
  if o.subtotal <> 164.00 then raise exception 'FAIL T04 subtotal % (expected 164.00)', o.subtotal; end if;
  if o.delivery_fee <> 20.00 or o.total <> 184.00 then raise exception 'FAIL T04 fee/total % / %', o.delivery_fee, o.total; end if;
  if not o.is_estimated then raise exception 'FAIL T04 weighted order not marked estimated'; end if;
  if o.order_no not like 'CC-%' then raise exception 'FAIL T04 order number %', o.order_no; end if;
  if (select line_total from public.cc_order_items where order_id = o.id and sku = 'T-104') <> 80.00 then
    raise exception 'FAIL T04 weight line (500 g × 160/kg should be 80.00)'; end if;
  if (select count(*) from public.cc_order_events where order_id = o.id) <> 1 then raise exception 'FAIL T04 history'; end if;
  raise notice 'PASS T04 order % created: 500 g = 80.00, 2 × 42 = 84.00, fee 20, total 184.00', o.order_no;
end $$;
commit;

-- T05 — the same draft submitted twice creates ONE order
begin;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$
declare o1 public.cc_orders; o2 public.cc_orders; before int; area uuid;
begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  select count(*) into before from public.cc_orders;
  select id into area from public.cc_delivery_areas where name = 'منطقة اختبار 1';
  o2 := public.cc_create_order(
    'aaaaaaaa-0000-0000-0000-000000000001',
    '{"name":"اسم مختلف","phone":"01099998888"}',
    json_build_object('area_id', area, 'street', 'x', 'label', 'البيت')::jsonb,
    '[{"sku":"T-203","qty":9}]');
  select * into o1 from public.cc_orders where client_request_id = 'aaaaaaaa-0000-0000-0000-000000000001';
  if o2.id <> o1.id then raise exception 'FAIL T05 duplicate order created'; end if;
  if (select count(*) from public.cc_orders) <> before then raise exception 'FAIL T05 order count changed'; end if;
  if exists (select 1 from public.cc_customers where phone = '01099998888') then raise exception 'FAIL T05 customer created by repeat'; end if;
  raise notice 'PASS T05 repeat submit returned the same order %', o1.order_no;
end $$;
commit;

-- T06 — the account cannot write tables directly (only through the functions)
begin;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$
declare oid uuid;
begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  select id into oid from public.cc_orders where client_request_id = 'aaaaaaaa-0000-0000-0000-000000000001';
  begin insert into public.cc_delivery_areas (name, fee) values ('مباشر', 1); raise exception 'FAIL T06 inserted area directly'; exception when insufficient_privilege then null; end;
  begin update public.cc_orders set total = 1 where id = oid; raise exception 'FAIL T06 updated order'; exception when insufficient_privilege then null; end;
  begin insert into public.cc_customers (name, phone) values ('x', '01000000000'); raise exception 'FAIL T06 inserted customer'; exception when insufficient_privilege then null; end;
  begin delete from public.cc_orders where id = oid; raise exception 'FAIL T06 deleted order'; exception when insufficient_privilege then null; end;
  raise notice 'PASS T06 no direct writes to orders, customers or areas';
end $$;
rollback;

-- T07 — invalid input is rejected and nothing is saved
begin;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$
declare before int; cust uuid; addr uuid; off_area uuid;
begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  select count(*) into before from public.cc_orders;
  select id into cust from public.cc_customers where phone = '01011112222';
  select id into addr from public.cc_addresses where customer_id = cust limit 1;
  select id into off_area from public.cc_delivery_areas where not active limit 1;
  begin perform public.cc_create_order(gen_random_uuid(), json_build_object('id', cust)::jsonb, json_build_object('id', addr)::jsonb,
          '[{"sku":"T-104","qty":1,"weight_grams":500}]'); raise exception 'FAIL T07 qty+weight accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.cc_create_order(gen_random_uuid(), json_build_object('id', cust)::jsonb, json_build_object('id', addr)::jsonb,
          '[{"sku":"T-104","weight_grams":5}]'); raise exception 'FAIL T07 5 g accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.cc_create_order(gen_random_uuid(), json_build_object('id', cust)::jsonb, json_build_object('id', addr)::jsonb,
          '[{"sku":"NOPE","qty":1}]'); raise exception 'FAIL T07 unknown sku accepted';
  exception when no_data_found then null; end;
  begin perform public.cc_create_order(gen_random_uuid(), json_build_object('id', cust)::jsonb,
          json_build_object('area_id', off_area, 'street', 's', 'label', 'البيت')::jsonb,
          '[{"sku":"T-201","qty":1}]'); raise exception 'FAIL T07 inactive area accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.cc_create_order(gen_random_uuid(), '{"name":"مكرر","phone":"01011112222"}',
          json_build_object('id', addr)::jsonb, '[{"sku":"T-201","qty":1}]'); raise exception 'FAIL T07 duplicate phone accepted';
  exception when unique_violation then null; end;
  if (select count(*) from public.cc_orders) <> before then raise exception 'FAIL T07 a rejected order was saved'; end if;
  raise notice 'PASS T07 bad quantity/weight, unknown sku, inactive area, duplicate phone rejected';
end $$;
rollback;

-- T08 — existing customer + saved address; zero-price product allowed
begin;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$
declare o public.cc_orders; cust uuid; addr uuid;
begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  select id into cust from public.cc_customers where phone = '01011112222';
  select id into addr from public.cc_addresses where customer_id = cust limit 1;
  o := public.cc_create_order('aaaaaaaa-0000-0000-0000-000000000002',
         json_build_object('id', cust)::jsonb, json_build_object('id', addr)::jsonb,
         '[{"sku":"T-900","qty":1},{"sku":"T-203","qty":3}]');
  if o.subtotal <> 27.00 or o.is_estimated then raise exception 'FAIL T08 totals % / %', o.subtotal, o.is_estimated; end if;
  if (select count(*) from public.cc_addresses where customer_id = cust) <> 1 then raise exception 'FAIL T08 address duplicated'; end if;
  raise notice 'PASS T08 repeat customer, saved address, zero-price line = 0.00';
end $$;
commit;

-- T09 — price changes in the sheet do not change existing orders (test data only)
begin;
update public.products_master set price = 999 where sku = 'T-104';
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  if (select line_total from public.cc_order_items i join public.cc_orders o on o.id = i.order_id
       where o.client_request_id = 'aaaaaaaa-0000-0000-0000-000000000001' and i.sku = 'T-104') <> 80.00 then
    raise exception 'FAIL T09 old order changed after price update'; end if;
  raise notice 'PASS T09 order keeps the price it was created with';
end $$;
rollback;

-- T10 — cancel needs a reason, works once, and is recorded
begin;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$
declare o public.cc_orders; oid uuid;
begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  select id into oid from public.cc_orders where client_request_id = 'aaaaaaaa-0000-0000-0000-000000000002';
  begin perform public.cc_cancel_order(oid, '  '); raise exception 'FAIL T10 empty reason accepted';
  exception when invalid_parameter_value then null; end;
  o := public.cc_cancel_order(oid, 'العميل لغى');
  if o.status <> 'cancelled' or o.cancel_reason <> 'العميل لغى' then raise exception 'FAIL T10 not cancelled'; end if;
  if (select count(*) from public.cc_order_events where order_id = oid) <> 2 then raise exception 'FAIL T10 history'; end if;
  begin perform public.cc_cancel_order(oid, 'مرة تانية'); raise exception 'FAIL T10 cancelled twice';
  exception when no_data_found then null; end;
  raise notice 'PASS T10 cancel with reason, once, recorded';
end $$;
commit;

-- T11 — the account manages areas and sees the result
begin;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$
declare a public.cc_delivery_areas;
begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  a := public.cc_save_area(null, 'منطقة اختبار 2', 25, true);
  a := public.cc_save_area(a.id, 'منطقة اختبار 2', 27.5, true);
  if a.fee <> 27.50 then raise exception 'FAIL T11 fee update'; end if;
  begin perform public.cc_save_area(null, 'سالبة', -1, true); raise exception 'FAIL T11 negative fee';
  exception when invalid_parameter_value then null; end;
  raise notice 'PASS T11 adds and edits areas';
end $$;
commit;

begin;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  if not exists (select 1 from public.cc_delivery_areas where name = 'منطقة اختبار 2' and fee = 27.50) then
    raise exception 'FAIL T11 cannot see new area'; end if;
  raise notice 'PASS T11b updated area is visible';
end $$;
rollback;

-- T12 — duplicated sku in products_master (M4): not listed, cannot be ordered (test data only, rolled back)
begin;
alter table public.products_master drop constraint products_master_pkey;
insert into public.products_master (sku, name, price) values ('T-201', 'لبن مكرر (تجريبي)', 99);
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$
declare cust uuid; addr uuid;
begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  if exists (select 1 from public.cc_list_products(null, 1000) where sku = 'T-201') then
    raise exception 'FAIL T12 duplicated sku is listed'; end if;
  select id into cust from public.cc_customers where phone = '01011112222';
  select id into addr from public.cc_addresses where customer_id = cust limit 1;
  begin perform public.cc_create_order(gen_random_uuid(), json_build_object('id', cust)::jsonb,
          json_build_object('id', addr)::jsonb, '[{"sku":"T-201","qty":1}]');
        raise exception 'FAIL T12 order with duplicated sku accepted';
  exception when sqlstate 'P0003' then null; end;
  raise notice 'PASS T12 duplicated sku hidden from the list and rejected with a clear message';
end $$;
rollback;

-- T13 — address length limits with clear messages and field hints (L5)
begin;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$
declare cust uuid; area uuid; msg text; hnt text; f record;
begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  select id into cust from public.cc_customers where phone = '01011112222';
  select id into area from public.cc_delivery_areas where name = 'منطقة اختبار 1';
  for f in select * from (values
      ('label', repeat('ب', 41), 'label'), ('label', '  ', 'label'), ('street', repeat('ش', 151), 'street'),
      ('street', '   ', 'street'), ('housing_type', 'castle', 'housingType'), ('notes', repeat('م', 201), 'notes'),
      ('area_id', '', 'areaId')
    ) as t(field, val, hint) loop
    begin
      perform public.cc_create_order(gen_random_uuid(), json_build_object('id', cust)::jsonb,
        (json_build_object('label', 'البيت', 'area_id', area, 'street', 'شارع')::jsonb) || jsonb_build_object(f.field, f.val),
        '[{"sku":"T-203","qty":1}]');
      raise exception 'FAIL T13 % = "%" accepted', f.field, f.val;
    exception when invalid_parameter_value then
      get stacked diagnostics msg = message_text, hnt = pg_exception_hint;
      if hnt <> f.hint then raise exception 'FAIL T13 hint % for field %', hnt, f.field; end if;
    end;
  end loop;
  begin perform public.cc_create_order(gen_random_uuid(), '{"name":"عميل","phone":"0123"}',
          json_build_object('area_id', area, 'street', 'ش', 'label', 'البيت')::jsonb, '[{"sku":"T-203","qty":1}]');
        raise exception 'FAIL T13 bad phone accepted';
  exception when invalid_parameter_value then get stacked diagnostics hnt = pg_exception_hint;
        if hnt <> 'phone' then raise exception 'FAIL T13 phone hint %', hnt; end if; end;
  raise notice 'PASS T13 address name/street/housing type/notes/area checked with field hints, bad phone rejected (last message: %)', msg;
end $$;
rollback;

-- T14 — a deactivated staff account loses access immediately
begin;
update public.cc_staff set active = false where user_id = (select id from auth.users where email = 'staff@cc.test');
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  if (select count(*) from public.cc_orders) <> 0 then raise exception 'FAIL T14 inactive account reads orders'; end if;
  begin perform * from public.cc_list_products(null, 10); raise exception 'FAIL T14 inactive account lists products';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS T14 deactivated account sees nothing';
end $$;
rollback;

-- T15 — the account cannot add staff or change its own staff row (no write path to cc_staff)
begin;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  begin update public.cc_staff set display_name = 'x' where user_id = auth.uid(); raise exception 'FAIL T15 updated own staff row';
  exception when insufficient_privilege then null; end;
  begin insert into public.cc_staff (user_id, display_name) values ((select id from auth.users where email = 'outsider@cc.test'), 'x');
        raise exception 'FAIL T15 added a staff account';
  exception when insufficient_privilege then null; end;
  if not public.cc_is_staff() then raise exception 'FAIL T15 lost access'; end if;
  raise notice 'PASS T15 cannot add staff or change its own staff row';
end $$;
rollback;

-- T16 — every cc_* function is SECURITY DEFINER with an empty search_path; anon cannot execute any (L1)
do $$
declare bad text;
begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  select string_agg(p.proname, ', ') into bad
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace
   where n.nspname = 'public' and p.proname like 'cc\_%'
     and (not p.prosecdef or p.proconfig is null or not ('search_path=""' = any(p.proconfig))
          or has_function_privilege('anon', p.oid, 'execute'));
  if bad is not null then raise exception 'FAIL T16 %', bad; end if;
  raise notice 'PASS T16 all cc_* functions: SECURITY DEFINER, search_path empty, no anon EXECUTE';
end $$;

-- T20 — sold by unit vs by weight (Storage Unit): decimals rejected for unit products,
--       kg lines only for كيلو products, لتر counts as unit; nothing saved on rejection
begin;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$
declare before int; cust uuid; addr uuid; msg text; o public.cc_orders;
begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  select count(*) into before from public.cc_orders;
  select id into cust from public.cc_customers where phone = '01011112222';
  select id into addr from public.cc_addresses where customer_id = cust limit 1;
  begin perform public.cc_create_order(gen_random_uuid(), json_build_object('id', cust)::jsonb, json_build_object('id', addr)::jsonb,
          '[{"sku":"T-203","qty":1.5}]'); raise exception 'FAIL T20 decimal qty accepted';
  exception when invalid_parameter_value then get stacked diagnostics msg = message_text; end;
  if msg not like 'لا يمكن أن تحتوي الكمية على أرقام عشرية%' then raise exception 'FAIL T20 decimal message: %', msg; end if;
  begin perform public.cc_create_order(gen_random_uuid(), json_build_object('id', cust)::jsonb, json_build_object('id', addr)::jsonb,
          '[{"sku":"T-203","qty":"1.5"}]'); raise exception 'FAIL T20 decimal qty (text) accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.cc_create_order(gen_random_uuid(), json_build_object('id', cust)::jsonb, json_build_object('id', addr)::jsonb,
          '[{"sku":"T-203","weight_grams":500}]'); raise exception 'FAIL T20 weight on unit product accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.cc_create_order(gen_random_uuid(), json_build_object('id', cust)::jsonb, json_build_object('id', addr)::jsonb,
          '[{"sku":"T-201","weight_grams":1000}]'); raise exception 'FAIL T20 liter product sold by weight';
  exception when invalid_parameter_value then null; end;
  begin perform public.cc_create_order(gen_random_uuid(), json_build_object('id', cust)::jsonb, json_build_object('id', addr)::jsonb,
          '[{"sku":"T-900","weight_grams":500}]'); raise exception 'FAIL T20 no-unit product sold by weight';
  exception when invalid_parameter_value then null; end;
  begin perform public.cc_create_order(gen_random_uuid(), json_build_object('id', cust)::jsonb, json_build_object('id', addr)::jsonb,
          '[{"sku":"T-101","qty":1}]'); raise exception 'FAIL T20 piece qty on kilo product accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.cc_create_order(gen_random_uuid(), json_build_object('id', cust)::jsonb, json_build_object('id', addr)::jsonb,
          '[{"sku":"T-101","weight_grams":250.5}]'); raise exception 'FAIL T20 fractional grams accepted';
  exception when invalid_parameter_value then null; end;
  if (select count(*) from public.cc_orders) <> before then raise exception 'FAIL T20 a rejected order was saved'; end if;
  o := public.cc_create_order(gen_random_uuid(), json_build_object('id', cust)::jsonb, json_build_object('id', addr)::jsonb,
         '[{"sku":"T-101","weight_grams":250},{"sku":"T-201","qty":2}]');
  if o.subtotal <> 189.00 or not o.is_estimated then raise exception 'FAIL T20 totals % / %', o.subtotal, o.is_estimated; end if;
  raise notice 'PASS T20 unit products whole numbers only (Arabic decimal message), كيلو by weight, لتر/no unit by unit';
end $$;
rollback;

-- T21 — the internal helper cc_sold_by is not callable by signed-in users
begin;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  begin perform public.cc_sold_by('T-101'); raise exception 'FAIL T21 account called cc_sold_by directly';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS T21 cc_sold_by is internal only';
end $$;
rollback;

-- T22 — no order source; new address fields; second number; editing a saved address
begin;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$
declare o public.cc_orders; o2 public.cc_orders; cust uuid; addr uuid; area uuid; old_area uuid; n_addr int;
begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  if exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'cc_orders' and column_name = 'source') then
    raise exception 'FAIL T22 cc_orders still has a source column'; end if;
  select id into cust from public.cc_customers where phone = '01011112222';
  select id, area_id into addr, old_area from public.cc_addresses where customer_id = cust limit 1;
  select count(*) into n_addr from public.cc_addresses where customer_id = cust;
  if (select label from public.cc_addresses where id = addr) <> 'البيت'
     or (select housing_type from public.cc_addresses where id = addr) <> 'building' then
    raise exception 'FAIL T22 new address fields not saved'; end if;

  -- second number for a customer who has none → saved on the customer and on the order
  o := public.cc_create_order(gen_random_uuid(), json_build_object('id', cust, 'phone2', '01233334444')::jsonb,
         json_build_object('id', addr)::jsonb, '[{"sku":"T-203","qty":1}]');
  if o.customer_phone2 is distinct from '01233334444' then raise exception 'FAIL T22 order phone2 %', o.customer_phone2; end if;
  if (select phone2 from public.cc_customers where id = cust) is distinct from '01233334444' then raise exception 'FAIL T22 customer phone2 not saved'; end if;
  if o.address_label <> 'البيت' or o.housing_type <> 'building' or o.address_notes not like 'الدور 3%' then
    raise exception 'FAIL T22 order address snapshot % / % / %', o.address_label, o.housing_type, o.address_notes; end if;
  -- an existing second number is not overwritten (copied onto the order only)
  o := public.cc_create_order(gen_random_uuid(), json_build_object('id', cust, 'phone2', '01255556666')::jsonb,
         json_build_object('id', addr)::jsonb, '[{"sku":"T-203","qty":1}]');
  if (select phone2 from public.cc_customers where id = cust) <> '01233334444' then raise exception 'FAIL T22 phone2 overwritten'; end if;
  if o.customer_phone2 <> '01255556666' then raise exception 'FAIL T22 order phone2 not the typed one'; end if;
  begin perform public.cc_create_order(gen_random_uuid(), json_build_object('id', cust, 'phone2', '123')::jsonb,
          json_build_object('id', addr)::jsonb, '[{"sku":"T-203","qty":1}]'); raise exception 'FAIL T22 bad phone2 accepted';
  exception when invalid_parameter_value then null; end;

  -- editing the saved address: same row updated (no new address), order uses the new data
  o2 := public.cc_create_order(gen_random_uuid(), json_build_object('id', cust)::jsonb,
          json_build_object('id', addr, 'label', 'الشغل', 'area_id', old_area, 'street', 'شارع جديد 12', 'housing_type', 'office', 'notes', '')::jsonb,
          '[{"sku":"T-203","qty":1}]');
  if (select count(*) from public.cc_addresses where customer_id = cust) <> n_addr then raise exception 'FAIL T22 edit created a new address'; end if;
  if (select label || '|' || street || '|' || housing_type || '|' || coalesce(notes, '-') || '|' || (updated_by is not null)::text
        from public.cc_addresses where id = addr) <> 'الشغل|شارع جديد 12|office|-|true' then
    raise exception 'FAIL T22 address not updated'; end if;
  if o2.address_label <> 'الشغل' or o2.street <> 'شارع جديد 12' or o2.housing_type <> 'office' then raise exception 'FAIL T22 edited snapshot'; end if;
  if (select street from public.cc_orders where id = o.id) <> 'شارع اختبار' then raise exception 'FAIL T22 old order changed by address edit'; end if;
  -- someone else's address cannot be edited through a customer
  begin perform public.cc_create_order(gen_random_uuid(), '{"name":"عميل تاني","phone":"01577778888"}',
          json_build_object('id', addr, 'label', 'x', 'area_id', old_area, 'street', 'سرقة')::jsonb, '[{"sku":"T-203","qty":1}]');
        raise exception 'FAIL T22 edited another customer''s address';
  exception when no_data_found then null; end;
  if (select street from public.cc_addresses where id = addr) <> 'شارع جديد 12' then raise exception 'FAIL T22 foreign edit changed address'; end if;
  raise notice 'PASS T22 no source; label/housing type/notes saved; phone2 saved once + copied to order; saved address edited in place';
end $$;
rollback;

-- T23 — employee names: add, no duplicates (case/space), rename, deactivate
begin;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$
declare a public.cc_agents; b public.cc_agents;
begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  a := public.cc_save_agent(null, 'عمر', true);
  begin perform public.cc_save_agent(null, '  عمر ', true); raise exception 'FAIL T23 duplicate name accepted';
  exception when unique_violation then null; end;
  b := public.cc_save_agent(null, 'Omar', true);
  begin perform public.cc_save_agent(null, 'OMAR', true); raise exception 'FAIL T23 case duplicate accepted';
  exception when unique_violation then null; end;
  begin perform public.cc_save_agent(null, '   ', true); raise exception 'FAIL T23 empty name accepted';
  exception when invalid_parameter_value then null; end;
  b := public.cc_save_agent(b.id, 'كريم', false);
  if b.name <> 'كريم' or b.active then raise exception 'FAIL T23 rename/deactivate'; end if;
  if (select count(*) from public.cc_agents) <> 2 then raise exception 'FAIL T23 agents not readable'; end if;
  begin insert into public.cc_agents (name) values ('مباشر'); raise exception 'FAIL T23 direct insert';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS T23 names: add, no duplicates (spaces/case), rename, deactivate, no direct writes';
end $$;
rollback;

-- T24 — orders and cancels carry the employee name; repeat keeps the first name; inactive/unknown rejected
begin;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$
declare omar public.cc_agents; mona public.cc_agents; old public.cc_agents; o public.cc_orders; o2 public.cc_orders; c public.cc_orders;
        cust uuid; addr uuid; req uuid := gen_random_uuid();
begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  omar := public.cc_save_agent(null, 'عمر', true);
  mona := public.cc_save_agent(null, 'منى', true);
  old  := public.cc_save_agent(null, 'قديم', false);
  select id into cust from public.cc_customers where phone = '01011112222';
  select id into addr from public.cc_addresses where customer_id = cust limit 1;
  o := public.cc_place_order(omar.id, req, json_build_object('id', cust)::jsonb, json_build_object('id', addr)::jsonb, '[{"sku":"T-203","qty":2}]');
  if o.agent_id <> omar.id or o.agent_name <> 'عمر' or o.created_by_name <> 'مركز الاتصال' then raise exception 'FAIL T24 agent % %', o.agent_name, o.created_by_name; end if;
  if (select by_name from public.cc_order_events where order_id = o.id and status = 'new') <> 'عمر' then raise exception 'FAIL T24 event name'; end if;
  o2 := public.cc_place_order(mona.id, req, json_build_object('id', cust)::jsonb, json_build_object('id', addr)::jsonb, '[{"sku":"T-203","qty":5}]');
  if o2.id <> o.id or o2.agent_name <> 'عمر' then raise exception 'FAIL T24 repeat changed the order/name'; end if;
  begin perform public.cc_place_order(old.id, gen_random_uuid(), json_build_object('id', cust)::jsonb, json_build_object('id', addr)::jsonb, '[{"sku":"T-203","qty":1}]');
        raise exception 'FAIL T24 inactive agent accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.cc_place_order(null, gen_random_uuid(), json_build_object('id', cust)::jsonb, json_build_object('id', addr)::jsonb, '[{"sku":"T-203","qty":1}]');
        raise exception 'FAIL T24 no agent accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.cc_cancel_order_as(mona.id, o.id, '  '); raise exception 'FAIL T24 cancel without reason';
  exception when invalid_parameter_value then null; end;
  c := public.cc_cancel_order_as(mona.id, o.id, 'العميل لغى');
  if c.status <> 'cancelled' or c.cancelled_by_agent <> 'منى' or c.agent_name <> 'عمر' then raise exception 'FAIL T24 cancel names % %', c.cancelled_by_agent, c.agent_name; end if;
  if (select by_name from public.cc_order_events where order_id = o.id and status = 'cancelled') <> 'منى' then raise exception 'FAIL T24 cancel event name'; end if;
  raise notice 'PASS T24 order by عمر, repeat keeps عمر, inactive/no name rejected, cancelled by منى';
end $$;
rollback;

-- T25 — signed-out and non-staff users cannot use the employee functions
begin;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'outsider@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  begin perform public.cc_save_agent(null, 'دخيل', true); raise exception 'FAIL T25 outsider saved a name';
  exception when insufficient_privilege then null; end;
  begin perform public.cc_place_order(gen_random_uuid(), gen_random_uuid(), '{}', '{}', '[]'); raise exception 'FAIL T25 outsider placed order';
  exception when insufficient_privilege then null; end;
  if (select count(*) from public.cc_agents) <> 0 then raise exception 'FAIL T25 outsider reads names'; end if;
  raise notice 'PASS T25 non-staff cannot read names, add names or place orders';
end $$;
rollback;
begin;
set local role anon;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  begin perform public.cc_place_order(gen_random_uuid(), gen_random_uuid(), '{}', '{}', '[]'); raise exception 'FAIL T25 anon placed order';
  exception when insufficient_privilege then null; end;
  begin perform 1 from public.cc_agents; raise exception 'FAIL T25 anon read names';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS T25b signed-out users have no access to names or ordering';
end $$;
rollback;

-- T26 — "sold by weight" from the products sheet wins over the storage unit; fallback still works
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
-- setup as the table owner (the edge function writes with the service role)
insert into public.cc_product_sale_unit (sku, sold_by_weight) values ('T-101', false), ('T-203', true);
insert into public.cc_sync_status (name, finished_at, ok, rows_total, message) values ('sale_unit', now(), true, 2, 'ok');
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$
declare got text; o public.cc_orders; ag public.cc_agents; cust uuid; addr uuid; st record;
begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  select string_agg(sku || '=' || sold_by, ',' order by sku) into got from public.cc_list_products(null, 1000);
  -- T-101 storage كيلو but sheet No → unit; T-203 storage Unit but sheet Yes → weight;
  -- T-104 not in the sheet list → storage كيلو → weight; T-201 لتر → unit; T-900 nothing → unit
  if got <> 'T-101=unit,T-104=weight,T-201=unit,T-203=weight' then raise exception 'FAIL T26 list %', got; end if;
  ag := public.cc_save_agent(null, 'اختبار الوزن', true);
  select id into cust from public.cc_customers where phone = '01011112222';
  select id into addr from public.cc_addresses where customer_id = cust limit 1;
  begin perform public.cc_place_order(ag.id, gen_random_uuid(), json_build_object('id', cust)::jsonb, json_build_object('id', addr)::jsonb, '[{"sku":"T-101","weight_grams":500}]');
        raise exception 'FAIL T26 weight accepted for a sheet-unit product';
  exception when invalid_parameter_value then null; end;
  o := public.cc_place_order(ag.id, gen_random_uuid(), json_build_object('id', cust)::jsonb, json_build_object('id', addr)::jsonb,
         '[{"sku":"T-101","qty":2},{"sku":"T-203","weight_grams":250}]');
  if o.subtotal <> 842.25 or not o.is_estimated then raise exception 'FAIL T26 order % %', o.subtotal, o.is_estimated; end if;
  select * into st from public.cc_sale_unit_status();
  if not st.ok or st.rows_total <> 2 then raise exception 'FAIL T26 status'; end if;
  begin perform 1 from public.cc_product_sale_unit; raise exception 'FAIL T26 app read the sheet table directly';
  exception when insufficient_privilege then null; end;
  begin perform 1 from public.cc_sync_status; raise exception 'FAIL T26 app read the status table directly';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS T26 sheet flag wins (T-101 unit, T-203 weight), storage-unit fallback, order rules follow it, tables not readable directly';
end $$;
rollback;
begin;
set local role anon;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  begin perform * from public.cc_sale_unit_status(); raise exception 'FAIL T26b anon read sync status';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS T26b signed-out users cannot read the sync status';
end $$;
rollback;

-- T27 — registration code: set by staff only, never stored as text, wrong code counted, right code links the account
begin;
insert into auth.users (id, email) values (gen_random_uuid(), 'newbie@cc.test'), (gen_random_uuid(), 'newbie2@cc.test');
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'outsider@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  begin perform public.cc_set_signup_code('12345678'); raise exception 'FAIL T27 outsider set the code';
  exception when insufficient_privilege then null; end;
  if public.cc_join_with_code('anything') then raise exception 'FAIL T27 joined with no code set'; end if;
exception when invalid_parameter_value then null;   -- "no code yet" is the expected error
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare st record; begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  begin perform public.cc_set_signup_code('1234'); raise exception 'FAIL T27 short code accepted';
  exception when invalid_parameter_value then null; end;
  perform public.cc_set_signup_code('Abu-2026x');
  select * into st from public.cc_signup_code_status();
  if not st.is_set then raise exception 'FAIL T27 status'; end if;
  begin perform 1 from public.cc_settings; raise exception 'FAIL T27 settings readable';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  if exists (select 1 from public.cc_settings where value_hash like '%Abu-2026x%' or salt like '%Abu-2026x%') then raise exception 'FAIL T27 code stored as text'; end if;
end $$;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'newbie@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  if public.cc_is_staff() then raise exception 'FAIL T27 newbie is staff before joining'; end if;
  if (select count(*) from public.cc_orders) <> 0 or (select count(*) from public.cc_customers) <> 0 then raise exception 'FAIL T27 newbie reads data before joining'; end if;
  if public.cc_join_with_code('wrong-code') then raise exception 'FAIL T27 wrong code accepted'; end if;
  if not public.cc_join_with_code('  Abu-2026x ') then raise exception 'FAIL T27 right code refused'; end if;
  if not public.cc_is_staff() then raise exception 'FAIL T27 not linked after the right code'; end if;
  if not public.cc_join_with_code('anything') then raise exception 'FAIL T27 already-linked should return true'; end if;
end $$;
reset role;
do $$ begin
  if (select count(*) from public.cc_join_attempts where not ok) <> 1 then raise exception 'FAIL T27 wrong try not recorded'; end if;
  raise notice 'PASS T27 code: staff-only, hashed, wrong try recorded, right code links the account';
end $$;
-- 5 wrong tries in an hour lock that account
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'newbie2@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare i int; begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  for i in 1..5 loop perform public.cc_join_with_code('nope'); end loop;
  begin perform public.cc_join_with_code('Abu-2026x'); raise exception 'FAIL T27 lock not applied';
  exception when program_limit_exceeded then null; end;
  if public.cc_is_staff() then raise exception 'FAIL T27 locked account got in'; end if;
  raise notice 'PASS T27b 5 wrong tries lock the account for an hour';
end $$;
rollback;

-- T28 — a stopped (inactive) account cannot rejoin with the code; signed-out cannot call the functions
begin;
update public.cc_staff set active = false where user_id = (select id from auth.users where email = 'staff@cc.test');
insert into public.cc_settings (key, salt, value_hash) values ('signup_code', 's', public.cc_code_hash('s', 'Abu-2026x'));
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  begin perform public.cc_join_with_code('Abu-2026x'); raise exception 'FAIL T28 stopped account rejoined';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS T28 a stopped account stays stopped';
end $$;
rollback;
begin;
set local role anon;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  begin perform public.cc_join_with_code('x'); raise exception 'FAIL T28b anon joined';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS T28b signed-out users cannot use the code';
end $$;
rollback;

-- T29 — categories: staff sees active categories with their products; empty/inactive hidden; tables closed to the app
begin;
insert into public.cc_categories (reference, name, sort_order, active) values
  ('c01', 'مخبوزات ابو الفضل', 2, true), ('c02', 'اجبان', 1, true), ('c03', 'فاضي', 3, true), ('c04', 'قديم', 4, false);
insert into public.cc_product_categories (sku, reference) values
  ('T-101', 'c02'), ('T-104', 'c02'), ('T-203', 'c01'), ('T-201', null), ('T-102', 'c04');
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare got text; begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  select string_agg(name || ':' || array_to_string(skus, '+'), ',') into got from public.cc_list_categories();
  if got is distinct from 'اجبان:T-101+T-104,مخبوزات ابو الفضل:T-203' then raise exception 'FAIL T29 list = %', got; end if;
  begin perform * from public.cc_categories; raise exception 'FAIL T29 table readable';
  exception when insufficient_privilege then null; end;
  begin insert into public.cc_product_categories (sku, reference) values ('X', 'c01'); raise exception 'FAIL T29 table writable';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS T29 categories listed with their products (empty/old hidden), tables closed to the app';
end $$;
rollback;
begin;
update public.cc_staff set active = false where user_id = (select id from auth.users where email = 'staff@cc.test');
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  begin perform * from public.cc_list_categories(); raise exception 'FAIL T29b stopped account listed categories';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS T29b stopped account cannot list categories';
end $$;
rollback;

-- T30 — roles: admin manages settings and accounts; call_center works orders but no settings; prep sees nothing yet
begin;
insert into auth.users (id, email) values (gen_random_uuid(), 'cc@cc.test'), (gen_random_uuid(), 'prep@cc.test');
insert into public.cc_staff (user_id, display_name, role)
select id, 'x', case email when 'cc@cc.test' then 'call_center' else 'prep' end from auth.users where email in ('cc@cc.test', 'prep@cc.test');
insert into public.cc_settings (key, salt, value_hash) values ('signup_code', 's', public.cc_code_hash('s', 'Abu-2026x'))
on conflict (key) do nothing;
-- call_center
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'cc@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  if public.cc_my_role() <> 'call_center' or not public.cc_is_staff() or public.cc_is_admin() then raise exception 'FAIL T30 call_center role'; end if;
  if (select count(*) from public.cc_delivery_areas) = 0 then raise exception 'FAIL T30 call_center cannot read areas'; end if;
  begin perform public.cc_save_area(null, 'منطقة كول سنتر', 10, true); raise exception 'FAIL T30 call_center saved an area';
  exception when insufficient_privilege then null; end;
  begin perform public.cc_save_agent(null, 'اسم', true); raise exception 'FAIL T30 call_center saved a name';
  exception when insufficient_privilege then null; end;
  begin perform public.cc_set_signup_code('12345678x'); raise exception 'FAIL T30 call_center set the code';
  exception when insufficient_privilege then null; end;
  begin perform * from public.cc_list_staff(); raise exception 'FAIL T30 call_center listed accounts';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS T30 call_center: reads orders/areas, no settings, no accounts';
end $$;
reset role;
-- prep
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'prep@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  if public.cc_my_role() <> 'prep' or public.cc_is_staff() then raise exception 'FAIL T30 prep role'; end if;
  if (select count(*) from public.cc_delivery_areas) + (select count(*) from public.cc_customers) + (select count(*) from public.cc_orders) <> 0 then raise exception 'FAIL T30 prep reads data'; end if;
  begin perform * from public.cc_list_products(null, 10); raise exception 'FAIL T30 prep lists products';
  exception when insufficient_privilege then null; end;
  if public.cc_join_with_code('Abu-2026x') is not true then raise exception 'FAIL T30 prep join'; end if;
  if public.cc_my_role() <> 'prep' then raise exception 'FAIL T30 code changed the prep role'; end if;
  raise notice 'PASS T30b prep: sees no customers/orders/products, cannot order, the code does not change the role';
end $$;
reset role;
-- admin
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare n int; begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  select count(*) into n from public.cc_list_staff() where email in ('staff@cc.test', 'cc@cc.test', 'prep@cc.test');
  if n <> 3 then raise exception 'FAIL T30 admin list %', n; end if;
  perform public.cc_save_area(null, 'منطقة أدمن', 10, true);
  perform public.cc_set_staff((select user_id from public.cc_list_staff() where email = 'cc@cc.test'), 'prep', false);
  if (select role || '/' || active from public.cc_list_staff() where email = 'cc@cc.test') <> 'prep/false' then raise exception 'FAIL T30 set_staff'; end if;
  begin perform public.cc_set_staff(auth.uid(), 'call_center', true); raise exception 'FAIL T30 admin changed own role';
  exception when invalid_parameter_value then null; end;
  begin perform public.cc_set_staff((select user_id from public.cc_list_staff() where email = 'prep@cc.test'), 'boss', true); raise exception 'FAIL T30 unknown role accepted';
  exception when invalid_parameter_value then null; end;
  raise notice 'PASS T30c admin: settings, list accounts, change role/stop others, not own account, unknown role refused';
end $$;
reset role;
-- first run: the accounts in use become admin only while there is no admin
do $$ begin
  update public.cc_staff set role = 'call_center';
  update public.cc_staff set role = 'admin' where active and not exists (select 1 from public.cc_staff where role = 'admin');
  if (select count(*) from public.cc_staff where role = 'admin') <> (select count(*) from public.cc_staff where active) then raise exception 'FAIL T30 first run'; end if;
  update public.cc_staff set role = 'prep' where user_id = (select id from auth.users where email = 'prep@cc.test');
  update public.cc_staff set role = 'admin' where active and not exists (select 1 from public.cc_staff where role = 'admin');
  if (select role from public.cc_staff where user_id = (select id from auth.users where email = 'prep@cc.test')) <> 'prep' then raise exception 'FAIL T30 re-run promoted again'; end if;
  raise notice 'PASS T30d first run makes the current accounts admin; re-running changes nothing';
end $$;
rollback;

-- T31 — preparation: prep sees today's orders (no prices) and moves them one step; call center sees the stage
begin;
insert into auth.users (id, email) values (gen_random_uuid(), 'prep2@cc.test'), (gen_random_uuid(), 'cc2@cc.test');
insert into public.cc_staff (user_id, display_name, role)
select id, 'x', case email when 'prep2@cc.test' then 'prep' else 'call_center' end from auth.users where email in ('prep2@cc.test', 'cc2@cc.test');
select set_config('cc.oid', (select id::text from public.cc_orders where status = 'new' order by created_at limit 1), true);
select set_config('cc.cancelled', coalesce((select id::text from public.cc_orders where status = 'cancelled' limit 1), ''), true);
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'prep2@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare oid uuid := current_setting('cc.oid')::uuid; r jsonb; o jsonb; begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  select x into o from public.cc_prep_orders() x where x->>'id' = oid::text;
  if o is null then raise exception 'FAIL T31 order not in the prep list'; end if;
  if jsonb_array_length(o->'items') = 0 or o ? 'total' or (o->'items'->0) ? 'unit_price' then raise exception 'FAIL T31 items/prices %', o; end if;
  if o->>'stage' <> 'new' then raise exception 'FAIL T31 starts at %', o->>'stage'; end if;
  begin perform public.cc_set_stage(oid, 'at_cashier'); raise exception 'FAIL T31 skipped a step';
  exception when invalid_parameter_value then null; end;
  r := public.cc_set_stage(oid, 'preparing');
  if r->>'stage' <> 'preparing' or r->>'preparing_at' is null then raise exception 'FAIL T31 preparing %', r; end if;
  r := public.cc_set_stage(oid, 'preparing');   -- double tap: no error, no change
  r := public.cc_set_stage(oid, 'new');         -- wrong tap: one step back
  if r->>'stage' <> 'new' or r->>'preparing_at' is not null then raise exception 'FAIL T31 back %', r; end if;
  perform public.cc_set_stage(oid, 'preparing');
  perform public.cc_set_stage(oid, 'at_cashier');
  -- 18_driver_tracking.sql: «خرج» is the driver's tap now, not the branch's
  begin perform public.cc_set_stage(oid, 'out'); raise exception 'FAIL T31 branch sent out';
  exception when invalid_parameter_value then null; end;
  if (select at_cashier_at is null or preparing_at is null from public.cc_orders where id = oid) then raise exception 'FAIL T31 times'; end if;
  if current_setting('cc.cancelled') <> '' then
    begin perform public.cc_set_stage(current_setting('cc.cancelled')::uuid, 'preparing'); raise exception 'FAIL T31 cancelled order moved';
    exception when invalid_parameter_value then null; end;
  end if;
  begin perform public.cc_set_stage(oid, 'boss'); raise exception 'FAIL T31 unknown stage';
  exception when invalid_parameter_value then null; end;
  begin perform * from public.cc_order_stage_events; raise exception 'FAIL T31 log readable';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS T31 prep: list without prices, one step at a time, double tap safe, one step back, cancelled blocked';
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'cc2@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare oid uuid := current_setting('cc.oid')::uuid; begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  if (select stage from public.cc_orders where id = oid) <> 'at_cashier' or (select at_cashier_at from public.cc_orders where id = oid) is null then raise exception 'FAIL T31b call center does not see the stage'; end if;
  begin perform public.cc_set_stage(oid, 'preparing'); raise exception 'FAIL T31b call center moved a stage';
  exception when insufficient_privilege then null; end;
  begin perform * from public.cc_prep_orders(); raise exception 'FAIL T31b call center opened the prep list';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS T31b call center sees stage and times, cannot change them';
end $$;
reset role;
do $$ begin
  if (select count(*) from public.cc_order_stage_events where order_id = current_setting('cc.oid')::uuid) <> 4 then raise exception 'FAIL T31c log count'; end if;
  raise notice 'PASS T31c every tap is logged with who and when';
end $$;
rollback;

-- T32 — edit an order until «على الكاشير»; the branch sees «اتعدّل» with what changed; old lines kept in the log
begin;
revoke execute on function public.cc_create_order(uuid, jsonb, jsonb, jsonb, text) from authenticated;
revoke execute on function public.cc_cancel_order(uuid, text) from authenticated;
insert into auth.users (id, email) values (gen_random_uuid(), 'prep3@cc.test');
insert into public.cc_staff (user_id, display_name, role) select id, 'x', 'prep' from auth.users where email = 'prep3@cc.test';
insert into public.cc_agents (name) values ('موظف تعديل') on conflict do nothing;
select set_config('cc.agent', (select id::text from public.cc_agents where name = 'موظف تعديل'), true);
select set_config('cc.area2', (select id::text from public.cc_delivery_areas where active order by name desc limit 1), true);
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare o public.cc_orders; begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  -- the core functions are closed; the wrappers work
  begin perform public.cc_cancel_order(gen_random_uuid(), 'x'); raise exception 'FAIL T32 core cancel callable';
  exception when insufficient_privilege then null; end;
  o := public.cc_place_order(current_setting('cc.agent')::uuid, gen_random_uuid(), '{"name": "عميل تعديل", "phone": "01055555555"}',
         jsonb_build_object('label', 'البيت', 'area_id', (select id from public.cc_delivery_areas where active order by name limit 1), 'street', 'شارع التعديل'),
         '[{"sku": "T-101", "weight_grams": 1000}, {"sku": "T-201", "qty": 2}]', null);
  perform set_config('cc.edited', o.id::text, true);
end $$;
reset role;
select set_config('cc.old101', (select price::text from public.products_master where sku = 'T-101'), true);
update public.products_master set price = price + 100 where sku in ('T-101', 'T-203');   -- prices change in the sheet
select set_config('cc.new203', (select price::text from public.products_master where sku = 'T-203'), true);
set local role authenticated;
do $$ declare o public.cc_orders; oid uuid := current_setting('cc.edited')::uuid; old_price numeric := current_setting('cc.old101')::numeric; begin
  begin perform public.cc_edit_order(current_setting('cc.agent')::uuid, oid, null, '[{"sku": "T-101", "weight_grams": 1000}, {"sku": "T-201", "qty": 2}]', null);
    raise exception 'FAIL T32 no-change edit accepted';
  exception when invalid_parameter_value then null; end;
  o := public.cc_edit_order(current_setting('cc.agent')::uuid, oid,
         jsonb_build_object('area_id', current_setting('cc.area2'), 'street', 'شارع جديد'),
         '[{"sku": "T-101", "weight_grams": 500}, {"sku": "T-203", "qty": 3, "note": "بارد"}]', 'اتصل قبل الوصول');
  if (select unit_price from public.cc_order_items where order_id = oid and sku = 'T-101') <> old_price then raise exception 'FAIL T32 kept line price changed'; end if;
  if (select unit_price from public.cc_order_items where order_id = oid and sku = 'T-203') <> current_setting('cc.new203')::numeric then raise exception 'FAIL T32 new line price'; end if;
  if o.total <> (select sum(line_total) from public.cc_order_items where order_id = oid) + o.delivery_fee then raise exception 'FAIL T32 totals'; end if;
  if o.edit_count <> 1 or o.edited_by_name <> 'موظف تعديل' or o.street <> 'شارع جديد' or o.note <> 'اتصل قبل الوصول' then raise exception 'FAIL T32 order fields'; end if;
  if (select string_agg(c->>'kind', ',' order by c->>'kind') from jsonb_array_elements(o.edit_changes) c) <> 'added,address,amount,order_note,removed' then
    raise exception 'FAIL T32 changes %', o.edit_changes; end if;
  if exists (select 1 from public.cc_addresses where street = 'شارع جديد') then raise exception 'FAIL T32 saved address changed'; end if;
end $$;
reset role;
-- the branch: «اتعدّل» shows until «شُفت التعديل»; then the order reaches the cashier and editing stops
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'prep3@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare oid uuid := current_setting('cc.edited')::uuid; x jsonb; begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  select y into x from public.cc_prep_orders() y where y->>'id' = oid::text;
  if x->>'edited_at' is null or x->>'edit_seen_at' is not null or jsonb_array_length(x->'edit_changes') <> 5 then raise exception 'FAIL T32 prep mark %', x; end if;
  begin perform public.cc_edit_order(null, oid, null, '[]', null); raise exception 'FAIL T32 prep edited';
  exception when insufficient_privilege then null; end;
  if not public.cc_ack_edit(oid) then raise exception 'FAIL T32 ack'; end if;
  perform public.cc_set_stage(oid, 'preparing');
  perform public.cc_set_stage(oid, 'at_cashier');
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare oid uuid := current_setting('cc.edited')::uuid; begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  if (select edit_seen_at from public.cc_orders where id = oid) is null then raise exception 'FAIL T32 ack not saved'; end if;
  begin perform public.cc_edit_order(current_setting('cc.agent')::uuid, oid, null, '[{"sku": "T-201", "qty": 1}]', null); raise exception 'FAIL T32 edited at the cashier';
  exception when invalid_parameter_value then null; end;
end $$;
reset role;
do $$ declare oid uuid := current_setting('cc.edited')::uuid; begin
  if (select count(*) from public.cc_order_edits where order_id = oid) <> 1 then raise exception 'FAIL T32 log'; end if;
  if (select jsonb_array_length(old_items) from public.cc_order_edits where order_id = oid) <> 2 then raise exception 'FAIL T32 old lines not kept'; end if;
  raise notice 'PASS T32 edit: kept lines keep their price, new lines today''s price, totals recomputed, changes listed, saved address untouched, branch mark + ack, blocked at the cashier, old lines logged, core create/cancel closed';
end $$;
rollback;

-- T33 — the branch no longer types the driver: «خرج مع الطيار» is the driver's own tap (18_driver_tracking.sql)
begin;
insert into auth.users (id, email) values (gen_random_uuid(), 'prep4@cc.test');
insert into public.cc_staff (user_id, display_name, role) select id, 'x', 'prep' from auth.users where email = 'prep4@cc.test';
select set_config('cc.oid', (select id::text from public.cc_orders where status = 'new' order by created_at limit 1), true);
update public.cc_orders set stage = 'at_cashier', at_cashier_at = now() where id = current_setting('cc.oid')::uuid;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'prep4@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare oid uuid := current_setting('cc.oid')::uuid; begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
  begin perform public.cc_send_out(oid, 'محمد (01012345678)'); raise exception 'FAIL T33 branch typed the driver';
  exception when invalid_parameter_value then null; end;
  begin perform public.cc_set_stage(oid, 'out'); raise exception 'FAIL T33 branch sent out';
  exception when invalid_parameter_value then null; end;
  if (select stage from public.cc_orders where id = oid) <> 'at_cashier' then raise exception 'FAIL T33 stage changed'; end if;
  raise notice 'PASS T33 the branch cannot send an order out or type the driver any more (the driver taps «خرجت»)';
end $$;
rollback;

-- T34 — like Foodics: only active products from the current sheet, priced above zero (12_active_products.sql)
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
-- a stand-in for the data-center sheet table (inside this transaction only; rolled back below)
create table public.dc_products (sku text primary key, name text, price numeric, is_active boolean);
insert into public.dc_products values ('T-101', 'x', 420, true), ('T-201', 'x', 42, false), ('T-203', 'x', 9, null), ('T-900', 'x', 0, true);
-- T-104 is not in the sheet at all
grant select on public.dc_products to authenticated;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$
declare got text;
begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP'; end if;
  select string_agg(sku, ',' order by sku) into got from public.cc_list_products(null, 1000);
  -- T-101 active → shown · T-201 inactive → hidden · T-203 active not set → shown · T-900 price 0 → hidden · T-104 not in sheet → hidden
  if got is distinct from 'T-101,T-203' then raise exception 'FAIL T34 list %', got; end if;
  raise notice 'PASS T34 only active products from the sheet with a price above zero are listed';
end $$;
rollback;

-- T35 — add-ons like Foodics (13_modifiers.sql): admin links groups to a product with min/max; prices from the
-- database; required group; limits; repeated draft unchanged; edit keeps an add-on's price; branch sees add-ons
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
insert into public.cc_modifier_groups (id, name) values
  ('00000000-0000-4000-8000-0000000000a1', 'اضافة ارز بلبن'), ('00000000-0000-4000-8000-0000000000a2', 'الطعم');
insert into public.cc_modifier_options (id, group_id, name, price, active, sort) values
  ('00000000-0000-4000-8000-0000000000b1', '00000000-0000-4000-8000-0000000000a1', 'عسل', 5, true, 1),
  ('00000000-0000-4000-8000-0000000000b2', '00000000-0000-4000-8000-0000000000a1', 'مكسرات', 20, true, 2),
  ('00000000-0000-4000-8000-0000000000b3', '00000000-0000-4000-8000-0000000000a2', 'فانيليا', 0, true, 1),
  ('00000000-0000-4000-8000-0000000000b4', '00000000-0000-4000-8000-0000000000a2', 'موقوف', 0, false, 2);
insert into auth.users (id, email) values (gen_random_uuid(), 'cc35@cc.test');
insert into public.cc_staff (user_id, display_name, role) select id, 'x', 'call_center' from auth.users where email = 'cc35@cc.test';
insert into public.cc_agents (name) values ('موظف إضافات') on conflict do nothing;
select set_config('cc.agent', (select id::text from public.cc_agents where name = 'موظف إضافات'), true);
select set_config('cc.req', gen_random_uuid()::text, true);
select set_config('cc.p203', (select price::text from public.products_master where sku = 'T-203'), true);
-- call_center: can read the add-ons, cannot change the links
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'cc35@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP'; end if;
  begin perform public.cc_save_product_modifiers('T-203', '[]'); raise exception 'FAIL T35 call_center saved links';
  exception when insufficient_privilege then null; end;
  begin perform 1 from public.cc_modifier_options limit 1; raise exception 'FAIL T35 table readable';
  exception when insufficient_privilege then null; end;
  begin perform public.cc_price_modifiers('T-203', '[]', 1, null); raise exception 'FAIL T35 pricing callable';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare o public.cc_orders; o2 public.cc_orders; l jsonb; d jsonb; area uuid := (select id from public.cc_delivery_areas where active order by name limit 1);
  items jsonb := '[{"sku": "T-203", "qty": 2, "modifiers": [{"id": "00000000-0000-4000-8000-0000000000b1", "qty": 2}, {"id": "00000000-0000-4000-8000-0000000000b2", "qty": 1}, {"id": "00000000-0000-4000-8000-0000000000b3", "qty": 1}]}, {"sku": "T-201", "qty": 1}]';
  price203 numeric := current_setting('cc.p203')::numeric;
begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP'; end if;
  begin perform public.cc_save_product_modifiers('T-203', '[{"group_id": "00000000-0000-4000-8000-0000000000a1", "min": 2, "max": 1}]'); raise exception 'FAIL T35 min > max accepted';
  exception when invalid_parameter_value then null; end;
  if public.cc_save_product_modifiers('T-203', '[{"group_id": "00000000-0000-4000-8000-0000000000a1", "min": 0, "max": 5},
                                               {"group_id": "00000000-0000-4000-8000-0000000000a2", "min": 1, "max": 1}]') <> 2 then raise exception 'FAIL T35 save'; end if;
  begin perform public.cc_save_product_modifiers('T-203', '[{"group_id": "00000000-0000-4000-8000-0000000000a1", "min": 0, "max": 5, "default": "00000000-0000-4000-8000-0000000000b3"}]');
    raise exception 'FAIL T35 default from another group accepted';
  exception when invalid_parameter_value then null; end;
  perform public.cc_save_product_modifiers('T-203', '[{"group_id": "00000000-0000-4000-8000-0000000000a1", "min": 0, "max": 5},
                                               {"group_id": "00000000-0000-4000-8000-0000000000a2", "min": 1, "max": 1, "default": "00000000-0000-4000-8000-0000000000b3"}]');
  d := public.cc_list_modifiers();
  if (select x->>'default' from jsonb_array_elements(d->'links') x where x->>'group_id' = '00000000-0000-4000-8000-0000000000a2') <> '00000000-0000-4000-8000-0000000000b3' then raise exception 'FAIL T35 default %', d->'links'; end if;
  if jsonb_array_length(d->'links') <> 2 or jsonb_array_length(d->'groups') <> 2
     or (select jsonb_array_length(g->'options') from jsonb_array_elements(d->'groups') g where g->>'name' = 'الطعم') <> 1 then raise exception 'FAIL T35 list %', d; end if;

  -- required flavour missing / over the limit / add-on of another product / inactive option
  begin perform public.cc_place_order(current_setting('cc.agent')::uuid, gen_random_uuid(), '{"name": "عميل إضافات", "phone": "01066666666"}',
      jsonb_build_object('label', 'البيت', 'area_id', area, 'street', 'ش'), '[{"sku": "T-203", "qty": 1}]', null);
    raise exception 'FAIL T35 required group skipped';
  exception when invalid_parameter_value then null; end;
  begin perform public.cc_place_order(current_setting('cc.agent')::uuid, gen_random_uuid(), '{"name": "عميل إضافات", "phone": "01066666666"}',
      jsonb_build_object('label', 'البيت', 'area_id', area, 'street', 'ش'),
      '[{"sku": "T-203", "qty": 1, "modifiers": [{"id": "00000000-0000-4000-8000-0000000000b1", "qty": 6}, {"id": "00000000-0000-4000-8000-0000000000b3", "qty": 1}]}]', null);
    raise exception 'FAIL T35 max ignored';
  exception when invalid_parameter_value then null; end;
  begin perform public.cc_place_order(current_setting('cc.agent')::uuid, gen_random_uuid(), '{"name": "عميل إضافات", "phone": "01066666666"}',
      jsonb_build_object('label', 'البيت', 'area_id', area, 'street', 'ش'),
      '[{"sku": "T-201", "qty": 1, "modifiers": [{"id": "00000000-0000-4000-8000-0000000000b1", "qty": 1}]}]', null);
    raise exception 'FAIL T35 add-on of another product';
  exception when no_data_found then null; end;
  begin perform public.cc_place_order(current_setting('cc.agent')::uuid, gen_random_uuid(), '{"name": "عميل إضافات", "phone": "01066666666"}',
      jsonb_build_object('label', 'البيت', 'area_id', area, 'street', 'ش'),
      '[{"sku": "T-203", "qty": 1, "modifiers": [{"id": "00000000-0000-4000-8000-0000000000b4", "qty": 1}]}]', null);
    raise exception 'FAIL T35 inactive option';
  exception when no_data_found then null; end;

  -- 2 × (product + عسل×2 + مكسرات + فانيليا) = 2 × product + 2 × 30
  o := public.cc_place_order(current_setting('cc.agent')::uuid, current_setting('cc.req')::uuid, '{"name": "عميل إضافات", "phone": "01066666666"}',
         jsonb_build_object('label', 'البيت', 'area_id', area, 'street', 'ش'), items, null);
  select to_jsonb(i) into l from public.cc_order_items i where i.order_id = o.id and i.sku = 'T-203';
  if (l->>'line_total')::numeric <> price203 * 2 + 60 or jsonb_array_length(l->'modifiers') <> 3 then raise exception 'FAIL T35 line %', l; end if;
  if o.subtotal <> (select sum(line_total) from public.cc_order_items where order_id = o.id) or o.total <> o.subtotal + o.delivery_fee then raise exception 'FAIL T35 totals'; end if;
  o2 := public.cc_place_order(current_setting('cc.agent')::uuid, current_setting('cc.req')::uuid, '{"name": "عميل إضافات", "phone": "01066666666"}',
         jsonb_build_object('label', 'البيت', 'area_id', area, 'street', 'ش'), items, null);
  if o2.id <> o.id or o2.total <> o.total then raise exception 'FAIL T35 repeated draft changed the order'; end if;
  perform set_config('cc.o35', o.id::text, true);
end $$;
reset role;
update public.cc_modifier_options set price = 7 where id = '00000000-0000-4000-8000-0000000000b1';   -- عسل price changes
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare o public.cc_orders; oid uuid := current_setting('cc.o35')::uuid; l jsonb; x jsonb;
  price203 numeric := (select unit_price from public.cc_order_items where order_id = current_setting('cc.o35')::uuid and sku = 'T-203');
begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP'; end if;
  -- only the add-ons change: مكسرات 1 → 2 (عسل keeps 5)
  o := public.cc_edit_order(current_setting('cc.agent')::uuid, oid, null,
         '[{"sku": "T-203", "qty": 2, "modifiers": [{"id": "00000000-0000-4000-8000-0000000000b1", "qty": 2}, {"id": "00000000-0000-4000-8000-0000000000b2", "qty": 2}, {"id": "00000000-0000-4000-8000-0000000000b3", "qty": 1}]}, {"sku": "T-201", "qty": 1}]', null);
  select to_jsonb(i) into l from public.cc_order_items i where i.order_id = oid and i.sku = 'T-203';
  if (l->>'line_total')::numeric <> price203 * 2 + 100 then raise exception 'FAIL T35 edit price %', l; end if;
  if (select string_agg(c->>'kind', ',') from jsonb_array_elements(o.edit_changes) c) <> 'modifiers' then raise exception 'FAIL T35 edit changes %', o.edit_changes; end if;
  if o.total <> (select sum(line_total) from public.cc_order_items where order_id = oid) + o.delivery_fee then raise exception 'FAIL T35 edit totals'; end if;
  select y into x from public.cc_prep_orders() y where y->>'id' = oid::text;
  if (select jsonb_array_length(i->'modifiers') from jsonb_array_elements(x->'items') i where i->>'name' = l->>'product_name') <> 3 then raise exception 'FAIL T35 prep %', x; end if;
  raise notice 'PASS T35 add-ons: admin-only links with min/max, database prices, option chosen in advance, required group, limits, other product/inactive refused, repeat unchanged, edit keeps add-on price, prep sees add-ons';
end $$;
rollback;

-- T36 — one account per person (14_account_names.sql): the code + a name links the account with that name;
-- the name is used on orders whatever the app sends; old accounts write their name once; admin sees names
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
insert into auth.users (id, email) values (gen_random_uuid(), 'new36@cc.test'), (gen_random_uuid(), 'other36@cc.test');
insert into public.cc_agents (name) values ('كريم 36') on conflict do nothing;   -- a name added earlier from the list
select set_config('cc.other_agent', (select id::text from public.cc_agents where name = 'كريم 36'), true);
-- the admin sets a code
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin perform public.cc_set_signup_code('code-3636'); end $$;
reset role;
-- a new person: wrong code → false; no name → refused; right code + name → linked with that name
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'new36@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare o public.cc_orders; begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP'; end if;
  if public.cc_join_with_code('wrong-code', 'سارة 36') then raise exception 'FAIL T36 wrong code joined'; end if;
  begin perform public.cc_join_with_code('code-3636', ' '); raise exception 'FAIL T36 empty name';
  exception when invalid_parameter_value then null; end;
  if not public.cc_join_with_code('code-3636', '  سارة   36 ') then raise exception 'FAIL T36 right code'; end if;
  if public.cc_my_role() <> 'call_center' then raise exception 'FAIL T36 role'; end if;
  begin perform public.cc_set_my_name('اسم تاني'); raise exception 'FAIL T36 renamed itself';
  exception when invalid_parameter_value then null; end;
  -- the app sends another person's name: the order is still saved with this account's name
  o := public.cc_place_order(current_setting('cc.other_agent')::uuid, gen_random_uuid(), '{"name": "عميل 36", "phone": "01036363636"}',
         jsonb_build_object('label', 'البيت', 'area_id', (select id from public.cc_delivery_areas where active order by name limit 1), 'street', 'ش 36'),
         '[{"sku": "T-201", "qty": 1}]', null);
  if o.agent_name <> 'سارة 36' then raise exception 'FAIL T36 order name %', o.agent_name; end if;
end $$;
reset role;
-- another new person cannot take a name already used by an account; can take a list name nobody uses
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'other36@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP'; end if;
  begin perform public.cc_join_with_code('code-3636', 'سارة 36'); raise exception 'FAIL T36 same name twice';
  exception when unique_violation then null; end;
  if not public.cc_join_with_code('code-3636', 'كريم 36') then raise exception 'FAIL T36 list name'; end if;
end $$;
reset role;
-- an old account without a name writes it once; the admin list shows names
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare n text; begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP'; end if;
  if (public.cc_set_my_name('المسؤول 36')).name <> 'المسؤول 36' then raise exception 'FAIL T36 set my name'; end if;
  select string_agg(coalesce(a.name, '-'), ',' order by a.name) into n from public.cc_list_accounts() a where a.email like '%36@cc.test' or a.email = 'staff@cc.test';
  if n <> 'المسؤول 36,سارة 36,كريم 36' then raise exception 'FAIL T36 list %', n; end if;
  if (select other_agent from (select (select agent_id from public.cc_staff where user_id = auth.uid()) other_agent) x) is null then raise exception 'FAIL T36 link'; end if;
  raise notice 'PASS T36 accounts with names: code + name links the account, orders always carry the account''s own name, no duplicate names, list names taken over, old accounts name themselves once, admin list shows names';
end $$;
rollback;

-- T37 — customers page (15_customer_profile.sql): list with totals, search, sort; a customer's numbers and favourites
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
insert into public.cc_agents (name) values ('موظف 37') on conflict do nothing;
insert into auth.users (id, email) values (gen_random_uuid(), 'prep37@cc.test');
insert into public.cc_staff (user_id, display_name, role) select id, 'x', 'prep' from auth.users where email = 'prep37@cc.test';
select set_config('cc.agent', (select id::text from public.cc_agents where name = 'موظف 37'), true);
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare o1 public.cc_orders; o3 public.cc_orders; s jsonb; cid uuid; r record;
  addr jsonb := jsonb_build_object('label', 'البيت', 'area_id', (select id from public.cc_delivery_areas where active order by name limit 1), 'street', 'ش 37');
begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP'; end if;
  o1 := public.cc_place_order(current_setting('cc.agent')::uuid, gen_random_uuid(), '{"name": "عميلة المفضل", "phone": "01037373737"}', addr,
          '[{"sku": "T-201", "qty": 2}, {"sku": "T-203", "qty": 1}]', null);
  cid := o1.customer_id;
  perform public.cc_place_order(current_setting('cc.agent')::uuid, gen_random_uuid(), jsonb_build_object('id', cid), jsonb_build_object('id', o1.address_id),
          '[{"sku": "T-201", "qty": 1}]', null);
  o3 := public.cc_place_order(current_setting('cc.agent')::uuid, gen_random_uuid(), jsonb_build_object('id', cid), jsonb_build_object('id', o1.address_id),
          '[{"sku": "T-203", "qty": 5}]', null);
  perform public.cc_cancel_order_as(current_setting('cc.agent')::uuid, o3.id, 'تجربة');
  s := public.cc_customer_stats(cid);
  if (s->>'orders')::int <> 2 or (s->>'cancelled')::int <> 1 then raise exception 'FAIL T37 counts %', s; end if;
  if (s->>'total')::numeric <> (select sum(total) from public.cc_orders where customer_id = cid and status <> 'cancelled') then raise exception 'FAIL T37 total %', s; end if;
  if s->'top_products'->0->>'sku' <> 'T-201' or (s->'top_products'->0->>'orders')::int <> 2 then raise exception 'FAIL T37 favourite %', s->'top_products'; end if;
  if s->'top_area'->>'name' is null then raise exception 'FAIL T37 area'; end if;
  select * into r from public.cc_list_customers('7373', 'orders', 50, 0) limit 1;
  if r.id <> cid or r.orders <> 2 then raise exception 'FAIL T37 search by phone'; end if;
  select * into r from public.cc_list_customers('المفضل', 'last', 50, 0) limit 1;
  if r.id <> cid then raise exception 'FAIL T37 search by name'; end if;
  select * into r from public.cc_list_customers(null, 'orders', 1, 0);
  if r.orders < 2 then raise exception 'FAIL T37 sort by orders'; end if;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'prep37@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP'; end if;
  begin perform public.cc_list_customers(null, 'last', 10, 0); raise exception 'FAIL T37 prep listed customers';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS T37 customers page: list with call-center totals, search by name/phone, sort, customer numbers (orders, cancelled, total, favourite product, usual area), prep blocked';
end $$;
rollback;

-- T38 — blocked numbers (16_blocked_numbers.sql): blocked number refused, who/when kept, unblock, list; prep cannot
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
insert into public.cc_agents (name) values ('موظف 38') on conflict do nothing;
insert into auth.users (id, email) values (gen_random_uuid(), 'prep38@cc.test');
insert into public.cc_staff (user_id, display_name, role) select id, 'x', 'prep' from auth.users where email = 'prep38@cc.test';
insert into public.cc_blocked_phones (phone, source) values ('01038383800', 'foodics');
select set_config('cc.agent', (select id::text from public.cc_agents where name = 'موظف 38'), true);
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare o1 public.cc_orders; o2 public.cc_orders; cid uuid; r record; n int; req uuid := gen_random_uuid();
  addr jsonb := jsonb_build_object('label', 'البيت', 'area_id', (select id from public.cc_delivery_areas where active order by name limit 1), 'street', 'ش 38');
begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP'; end if;
  -- a number blocked on Foodics cannot order, even as a new customer
  begin
    perform public.cc_place_order(current_setting('cc.agent')::uuid, gen_random_uuid(), '{"name": "محظور فودكس", "phone": "01038383800"}', addr, '[{"sku": "T-201", "qty": 1}]', null);
    raise exception 'FAIL T38 Foodics-blocked number ordered';
  exception when invalid_parameter_value then
    if sqlerrm not like '%القائمة السوداء%' then raise; end if;
  end;
  if exists (select 1 from public.cc_customers where phone = '01038383800') then raise exception 'FAIL T38 customer created for a blocked number'; end if;
  -- a customer with a second number; block them from the call center → both numbers blocked
  o1 := public.cc_place_order(current_setting('cc.agent')::uuid, req, '{"name": "عميل 38", "phone": "01038383801", "phone2": "01038383802"}', addr, '[{"sku": "T-201", "qty": 1}]', null);
  cid := o1.customer_id;
  n := public.cc_set_blocked(array['01038383801', '01038383802'], true);
  if n <> 2 then raise exception 'FAIL T38 block count %', n; end if;
  select * into r from public.cc_blocked_of(array['01038383802', '01099999999']);
  if r.phone <> '01038383802' or r.blocked_by_name is null or r.blocked_at is null or r.source <> 'call_center' then raise exception 'FAIL T38 who/when %', r; end if;
  if (select count(*) from public.cc_blocked_of(array['01038383802', '01099999999'])) <> 1 then raise exception 'FAIL T38 only blocked numbers returned'; end if;
  begin
    perform public.cc_place_order(current_setting('cc.agent')::uuid, gen_random_uuid(), jsonb_build_object('id', cid), jsonb_build_object('id', o1.address_id), '[{"sku": "T-201", "qty": 1}]', null);
    raise exception 'FAIL T38 blocked customer ordered';
  exception when invalid_parameter_value then
    if sqlerrm not like '%القائمة السوداء%' then raise; end if;
  end;
  -- the draft that was already sent still comes back (no error, no second order)
  o2 := public.cc_place_order(current_setting('cc.agent')::uuid, req, jsonb_build_object('id', cid), jsonb_build_object('id', o1.address_id), '[{"sku": "T-201", "qty": 1}]', null);
  if o2.id <> o1.id then raise exception 'FAIL T38 resent draft'; end if;
  -- list shows the customer's name; unknown number has none
  select * into r from public.cc_list_blocked() where phone = '01038383801';
  if r.customer_id <> cid or r.customer_name <> 'عميل 38' then raise exception 'FAIL T38 list %', r; end if;
  select * into r from public.cc_list_blocked() where phone = '01038383800';
  if r.customer_id is not null or r.source <> 'foodics' then raise exception 'FAIL T38 Foodics row %', r; end if;
  -- blocking again changes nothing; bad number refused
  if public.cc_set_blocked(array['01038383801'], true) <> 0 then raise exception 'FAIL T38 double block'; end if;
  begin perform public.cc_set_blocked(array['123'], true); raise exception 'FAIL T38 bad number';
  exception when invalid_parameter_value then null; end;
  -- unblock → can order again
  if public.cc_set_blocked(array['01038383801', '01038383802'], false) <> 2 then raise exception 'FAIL T38 unblock'; end if;
  perform public.cc_place_order(current_setting('cc.agent')::uuid, gen_random_uuid(), jsonb_build_object('id', cid), jsonb_build_object('id', o1.address_id), '[{"sku": "T-201", "qty": 1}]', null);
end $$;
do $$ begin
  begin perform 1 from public.cc_blocked_phones; raise exception 'FAIL T38 table readable directly';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'prep38@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP'; end if;
  begin perform public.cc_set_blocked(array['01038383801'], true); raise exception 'FAIL T38 prep blocked a number';
  exception when insufficient_privilege then null; end;
  begin perform public.cc_list_blocked(); raise exception 'FAIL T38 prep listed blocked';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS T38 blocked numbers: Foodics/call-center blocked number refused (new and saved customer), both numbers blocked together, who/when kept, list with customer name, unblock, resent draft unaffected, prep cannot';
end $$;
rollback;

-- T39 — only the admin unblocks (17_admin_unblock.sql); the call center still blocks
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
insert into auth.users (id, email) values (gen_random_uuid(), 'cc39@cc.test');
insert into public.cc_staff (user_id, display_name, role) select id, 'x', 'call_center' from auth.users where email = 'cc39@cc.test';
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'cc39@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP'; end if;
  if public.cc_set_blocked(array['01039393900'], true) <> 1 then raise exception 'FAIL T39 call center could not block'; end if;
  begin perform public.cc_set_blocked(array['01039393900'], false); raise exception 'FAIL T39 call center unblocked';
  exception when insufficient_privilege then null; end;
  if (select count(*) from public.cc_blocked_of(array['01039393900'])) <> 1 then raise exception 'FAIL T39 number unblocked'; end if;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP'; end if;
  if not public.cc_is_admin() then raise exception 'FAIL T39 staff@cc.test is not admin'; end if;
  if public.cc_set_blocked(array['01039393900'], false) <> 1 then raise exception 'FAIL T39 admin could not unblock'; end if;
  raise notice 'PASS T39 only the admin unblocks; the call center blocks but cannot unblock';
end $$;
rollback;

-- T40 — drivers (18_driver_tracking.sql): the branch picks the driver at the cashier (can change him), the driver sees
--        only his picked orders (number + address), «خرجت» once for all = one trip, «سلّمت» needs his photo path,
--        branch «الطيار رجع» for the trip, admin report / fixes, who can do what
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
insert into auth.users (id, email) values (gen_random_uuid(), 'drv40@cc.test'), (gen_random_uuid(), 'drv40b@cc.test'), (gen_random_uuid(), 'prep40@cc.test'), (gen_random_uuid(), 'cc40@cc.test');
insert into public.cc_staff (user_id, display_name, role)
select u.id, 'x', case when u.email like 'prep%' then 'prep' else 'call_center' end
  from auth.users u where u.email in ('prep40@cc.test', 'cc40@cc.test');
-- the drivers are added by the admin (cc-drivers function → cc_driver_setup), each with his own link
select set_config('cc.tok', public.cc_driver_setup((select id from auth.users where email = 'drv40@cc.test'), '  طيار   40 ', '010 4040 4040'), true);
select set_config('cc.tokb', public.cc_driver_setup((select id from auth.users where email = 'drv40b@cc.test'), 'طيار 40ب', '01040404041'), true);
do $$ begin
  if public.cc_driver_by_link(current_setting('cc.tok')) is distinct from (select id from auth.users where email = 'drv40@cc.test') then raise exception 'FAIL T40 link → driver'; end if;
  if public.cc_driver_by_link('wrong') is not null or public.cc_driver_by_link(null) is not null then raise exception 'FAIL T40 wrong link opened'; end if;
  if (select display_name from public.cc_staff where user_id = public.cc_driver_by_link(current_setting('cc.tok'))) <> 'طيار 40' then raise exception 'FAIL T40 name'; end if;
  if exists (select 1 from public.cc_agents where name like 'طيار 40%') then raise exception 'FAIL T40 driver in employee names'; end if;
  begin perform public.cc_driver_setup(gen_random_uuid(), 'طيار 40', '01000000000'); raise exception 'FAIL T40 same name twice';
  exception when unique_violation then null; end;
end $$;
insert into public.cc_branch (id, lat, lng, radius_m) values (1, 31.2000, 29.9000, 300);
-- three orders ready at the cashier (placed by the call center inside this test)
insert into public.cc_agents (name) values ('موظف 40') on conflict do nothing;
select set_config('cc.agent', (select id::text from public.cc_agents where name = 'موظف 40'), true);
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare addr jsonb := jsonb_build_object('label', 'البيت', 'area_id', (select id from public.cc_delivery_areas where active order by name limit 1), 'street', 'ش 40');
  o public.cc_orders; i int; begin
  for i in 1..3 loop
    o := public.cc_place_order(current_setting('cc.agent')::uuid, gen_random_uuid(),
           jsonb_build_object('name', 'عميل 40-' || i, 'phone', '0104040410' || i), addr, '[{"sku": "T-201", "qty": 1}]', null);
    perform set_config('cc.o' || i, o.id::text, true);
  end loop;
end $$;
reset role;
update public.cc_orders set stage = 'at_cashier', preparing_at = now(), at_cashier_at = now()
 where id::text in (current_setting('cc.o1'), current_setting('cc.o2'), current_setting('cc.o3'));
select set_config('cc.drv', (select id::text from auth.users where email = 'drv40@cc.test'), true);
select set_config('cc.drvb', (select id::text from auth.users where email = 'drv40b@cc.test'), true);
select set_config('cc.cc40', (select id::text from auth.users where email = 'cc40@cc.test'), true);

-- the branch picks the drivers: o2 then o1 for drv, o3 for drvb first then changed to drv b … and back
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'prep40@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP'; end if;
  begin perform public.cc_assign_driver(current_setting('cc.o1')::uuid, current_setting('cc.cc40')::uuid); raise exception 'FAIL T40 picked a non-driver';
  exception when invalid_parameter_value then null; end;
  perform public.cc_assign_driver(current_setting('cc.o2')::uuid, current_setting('cc.drv')::uuid);
  perform pg_sleep(0.01);
  perform public.cc_assign_driver(current_setting('cc.o1')::uuid, current_setting('cc.drv')::uuid);
  perform public.cc_assign_driver(current_setting('cc.o3')::uuid, current_setting('cc.drv')::uuid);
  perform public.cc_assign_driver(current_setting('cc.o3')::uuid, current_setting('cc.drvb')::uuid);   -- changed his mind
  if public.cc_assign_driver(current_setting('cc.o3')::uuid, null) is not null then raise exception 'FAIL T40 unpick'; end if;
  perform public.cc_assign_driver(current_setting('cc.o3')::uuid, current_setting('cc.drvb')::uuid);
  begin perform public.cc_set_stage(current_setting('cc.o1')::uuid, 'out'); raise exception 'FAIL T40 branch sent out';
  exception when invalid_parameter_value then null; end;
end $$;
reset role;

-- the driver
select set_config('request.jwt.claims', json_build_object('sub', current_setting('cc.drv'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare d jsonb; r jsonb; o1 uuid := current_setting('cc.o1')::uuid; o2 uuid := current_setting('cc.o2')::uuid; at timestamptz; begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP'; end if;
  if exists (select 1 from public.cc_orders) or exists (select 1 from public.cc_customers) then raise exception 'FAIL T40 driver reads tables'; end if;
  d := public.cc_driver_orders();
  if d->>'phone' <> '01040404040' or jsonb_array_length(d->'ready') <> 2 then raise exception 'FAIL T40 only my picked orders %', d; end if;
  if d->'ready'->0->>'id' <> o2::text then raise exception 'FAIL T40 picked order first'; end if;
  r := d->'ready'->0;
  if r ? 'customer_name' or r ? 'customer_phone' or r ? 'total' or not r ? 'street' or not r ? 'order_no' then raise exception 'FAIL T40 driver sees too much %', r; end if;
  if public.cc_driver_take() <> 2 then raise exception 'FAIL T40 take'; end if;
  d := public.cc_driver_orders();
  if jsonb_array_length(d->'ready') <> 0 or jsonb_array_length(d->'mine') <> 2 or (d->'mine'->0->>'trip_size')::int <> 2 then raise exception 'FAIL T40 mine %', d; end if;
  begin perform public.cc_driver_take(); raise exception 'FAIL T40 took twice';
  exception when invalid_parameter_value then null; end;
  begin perform public.cc_assign_driver(o1, null); raise exception 'FAIL T40 driver picks drivers';
  exception when insufficient_privilege then null; end;
  begin perform public.cc_driver_delivered(o2, 'someone-else/x.jpg', 31.2, 29.9, 20); raise exception 'FAIL T40 foreign photo';
  exception when invalid_parameter_value then null; end;
  begin perform public.cc_driver_delivered(o2, null, null, null, null); raise exception 'FAIL T40 no photo';
  exception when invalid_parameter_value then null; end;
  at := public.cc_driver_delivered(o2, current_setting('cc.drv') || '/o2.jpg', 31.2, 29.9, 15);
  if at is null or public.cc_driver_delivered(o2, current_setting('cc.drv') || '/o2-again.jpg', null, null, null) <> at then raise exception 'FAIL T40 delivered'; end if;
  begin perform public.cc_admin_drivers(); raise exception 'FAIL T40 driver listed drivers';
  exception when insufficient_privilege then null; end;
  begin perform public.cc_driver_by_link('x'); raise exception 'FAIL T40 app opened a link itself';
  exception when insufficient_privilege then null; end;
  begin perform public.cc_driver_setup(gen_random_uuid(), 'طيار', '01000000000'); raise exception 'FAIL T40 app made a driver itself';
  exception when insufficient_privilege then null; end;
  begin perform public.cc_new_driver_link(current_setting('cc.drv')::uuid); raise exception 'FAIL T40 driver made a link';
  exception when insufficient_privilege then null; end;
  begin perform public.cc_delivery_report(current_date - 1, current_date); raise exception 'FAIL T40 driver opened the report';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  if (select driver from public.cc_orders where id = current_setting('cc.o2')::uuid) <> 'طيار 40 (01040404040)' then raise exception 'FAIL T40 label %', (select driver from public.cc_orders where id = current_setting('cc.o2')::uuid); end if;
  if (select trip_seq from public.cc_orders where id = current_setting('cc.o2')::uuid) <> 1 or (select assigned_at is null from public.cc_orders where id = current_setting('cc.o1')::uuid) then raise exception 'FAIL T40 trip order'; end if;
end $$;

-- the other driver sees only his own and cannot deliver someone else's
select set_config('request.jwt.claims', json_build_object('sub', current_setting('cc.drvb'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare d jsonb; begin
  d := public.cc_driver_orders();
  if jsonb_array_length(d->'ready') <> 1 or d->'ready'->0->>'id' <> current_setting('cc.o3') then raise exception 'FAIL T40 driver b list %', d; end if;
  begin perform public.cc_driver_delivered(current_setting('cc.o2')::uuid, current_setting('cc.drvb') || '/y.jpg', null, null, null); raise exception 'FAIL T40 delivered another''s';
  exception when invalid_parameter_value then null; end;
end $$;
reset role;

-- the branch: cannot re-pick an order already out; «الطيار رجع» for the trip; back to «قيد التجهيز» drops the pick
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'prep40@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare r record; begin
  begin perform public.cc_assign_driver(current_setting('cc.o1')::uuid, current_setting('cc.drvb')::uuid); raise exception 'FAIL T40 re-picked an order out';
  exception when invalid_parameter_value then null; end;
  begin perform public.cc_driver_returned(31.2, 29.9, 10); raise exception 'FAIL T40 branch marked a return';
  exception when insufficient_privilege then null; end;
  perform public.cc_set_stage(current_setting('cc.o3')::uuid, 'preparing');
  begin perform public.cc_delivery_report(current_date - 1, current_date); raise exception 'FAIL T40 branch opened the report';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
do $$ begin
  if (select driver_user_id is not null or assigned_at is not null from public.cc_orders where id = current_setting('cc.o3')::uuid) then raise exception 'FAIL T40 pick kept after going back'; end if;
end $$;

-- «الطيارين دلوقتي»: his screen sends his place while he is out; the admin sees it; nobody else
reset role;
insert into public.cc_driver_track (user_id, lat, lng, at) values (current_setting('cc.drv')::uuid, 1, 1, now() - interval '8 days');
select set_config('request.jwt.claims', json_build_object('sub', current_setting('cc.drv'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  if public.cc_driver_ping(31.2050, 29.9010, 12) is not true then raise exception 'FAIL T40 ping while out'; end if;
  perform public.cc_driver_ping(1, 1, 5);              -- again within 15 s: kept the first
  if public.cc_driver_ping(null, null, null) then raise exception 'FAIL T40 empty ping'; end if;
  begin perform public.cc_drivers_now(); raise exception 'FAIL T40 driver saw drivers now';
  exception when insufficient_privilege then null; end;
  begin perform public.cc_drivers_trails(); raise exception 'FAIL T40 driver saw trails';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', current_setting('cc.drvb'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  if public.cc_driver_ping(31.2, 29.9, 10) then raise exception 'FAIL T40 place kept with nothing out'; end if;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare r record; begin
  select * into r from public.cc_drivers_now() where user_id = current_setting('cc.drv')::uuid;
  if r.orders <> 2 or r.lat <> 31.2050 or r.seen_at is null or r.name <> 'طيار 40' then raise exception 'FAIL T40 drivers now %', r; end if;
  -- «خط سير المشوار»: one point kept (the second ping within 15 s is not), the 8-day-old one removed
  select * into r from public.cc_drivers_trails() where user_id = current_setting('cc.drv')::uuid;
  if jsonb_array_length(r.points) <> 1 or (r.points->0->>0)::float <> 31.2050 then raise exception 'FAIL T40 trail %', r; end if;
  if jsonb_array_length(r.stops) <> 1 or r.stops->0->>'order_no' is null or r.stops->0->>'lat' is null then raise exception 'FAIL T40 trail stops %', r.stops; end if;
  if r.stops->0->>'street' is null or r.stops->0->>'area_name' is null or r.stops->0->>'photo_path' is null then raise exception 'FAIL T40 stop address %', r.stops; end if;
  if exists (select 1 from public.cc_drivers_now() where user_id = current_setting('cc.drvb')::uuid) then raise exception 'FAIL T40 driver not out listed'; end if;
end $$;
reset role;
do $$ begin
  if exists (select 1 from public.cc_driver_track where at < now() - interval '7 days') then raise exception 'FAIL T40 old trail kept'; end if;
end $$;

-- the driver taps «رجعت الفرع» 1.1 km away from the branch → «بعيد عن الفرع»; again → nothing left
select set_config('request.jwt.claims', json_build_object('sub', current_setting('cc.drv'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare r jsonb; begin
  r := public.cc_driver_returned(31.2100, 29.9000, 15);
  if (r->>'orders')::int <> 2 or (r->>'far')::boolean is not true or (r->>'distance_m')::int not between 1050 and 1150 then raise exception 'FAIL T40 return %', r; end if;
  begin perform public.cc_driver_returned(31.2, 29.9, 10); raise exception 'FAIL T40 returned twice';
  exception when invalid_parameter_value then null; end;
  if jsonb_array_length(public.cc_driver_orders()->'mine') <> 0 then raise exception 'FAIL T40 returned orders still mine'; end if;
  if public.cc_driver_ping(31.2, 29.9, 10) then raise exception 'FAIL T40 place kept after «رجعت الفرع»'; end if;
end $$;
reset role;
-- the branch sees he is back (times only)
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'prep40@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  if (select count(*) from public.cc_prep_deliveries() where returned_at is not null
       and order_id in (current_setting('cc.o1')::uuid, current_setting('cc.o2')::uuid)) <> 2 then raise exception 'FAIL T40 branch does not see the return'; end if;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', current_setting('cc.drv'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  begin perform public.cc_prep_deliveries(); raise exception 'FAIL T40 driver read branch deliveries';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
-- the second driver returns AT the branch (accuracy does not count against him) → not far
update public.cc_orders set stage = 'out', out_at = now(), driver_user_id = current_setting('cc.drvb')::uuid
 where id = current_setting('cc.o1')::uuid and false;   -- (no order: nothing to return)
select set_config('request.jwt.claims', json_build_object('sub', current_setting('cc.drvb'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  begin perform public.cc_driver_returned(31.2005, 29.9, 30); raise exception 'FAIL T40 return with nothing out';
  exception when invalid_parameter_value then null; end;
end $$;
reset role;
do $$ begin
  if public.cc_distance_m(31.2, 29.9, 31.2005, 29.9) not between 50 and 60 then raise exception 'FAIL T40 distance'; end if;
end $$;

-- the call center: sees the times, not the photo or the place; cannot record
select set_config('request.jwt.claims', json_build_object('sub', current_setting('cc.cc40'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare d jsonb; begin
  d := public.cc_order_delivery_of(current_setting('cc.o2')::uuid);
  if d->>'delivered_at' is null or d->>'returned_at' is null or d->>'assigned_at' is null or d ? 'photo_path' or d ? 'lat' then raise exception 'FAIL T40 call center view %', d; end if;
  begin perform public.cc_admin_delivery(current_setting('cc.o1')::uuid, 'delivered'); raise exception 'FAIL T40 call center recorded';
  exception when insufficient_privilege then null; end;
  begin perform public.cc_assign_driver(current_setting('cc.o3')::uuid, null); raise exception 'FAIL T40 call center picked';
  exception when insufficient_privilege then null; end;
  begin perform 1 from public.cc_order_delivery; raise exception 'FAIL T40 proof table readable';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

-- the admin: report with photo/place/trip/pick time; records a step for a driver (marked)
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare r jsonb; d jsonb; begin
  select x into r from public.cc_delivery_report(current_date - 1, current_date + 1) x where x->>'id' = current_setting('cc.o2');
  if r->>'photo_path' is null or (r->>'lat')::float <> 31.2 or r->>'returned_at' is null or (r->>'trip_size')::int <> 2 or r->>'assigned_at' is null or r->>'delivered_admin' <> 'false' then raise exception 'FAIL T40 report %', r; end if;
  perform public.cc_admin_delivery(current_setting('cc.o1')::uuid, 'delivered');
  d := public.cc_order_delivery_of(current_setting('cc.o1')::uuid);
  if d->>'delivered_admin' <> 'true' or d->>'delivered_at' is null then raise exception 'FAIL T40 admin record %', d; end if;
  begin perform public.cc_delivery_report(current_date, current_date - 1); raise exception 'FAIL T40 bad period';
  exception when invalid_parameter_value then null; end;
  if not exists (select 1 from public.cc_list_drivers() where user_id = current_setting('cc.drv')::uuid) then raise exception 'FAIL T40 drivers list'; end if;
  if (select count(*) from public.cc_admin_drivers() where name in ('طيار 40', 'طيار 40ب') and has_link) <> 2 then raise exception 'FAIL T40 admin drivers list'; end if;
  perform public.cc_admin_update_driver(current_setting('cc.drv')::uuid, 'طيار أربعين', '01140404040', true);
  if (select driver from public.cc_orders where id = current_setting('cc.o2')::uuid) <> 'طيار 40 (01040404040)' then raise exception 'FAIL T40 back orders relabelled'; end if;
  begin perform public.cc_admin_update_driver(current_setting('cc.drv')::uuid, 'طيار 40ب', '01140404040', true); raise exception 'FAIL T40 duplicate name';
  exception when unique_violation then null; end;
  if public.cc_new_driver_link(current_setting('cc.drv')::uuid) = current_setting('cc.tok') then raise exception 'FAIL T40 same link'; end if;
  perform public.cc_admin_update_driver(current_setting('cc.drvb')::uuid, 'طيار 40ب', '01040404041', false);
  if (select has_link or active from public.cc_admin_drivers() where user_id = current_setting('cc.drvb')::uuid) then raise exception 'FAIL T40 stopped driver keeps link'; end if;
  begin perform public.cc_set_branch_place(48.85, 2.35); raise exception 'FAIL T40 branch outside Egypt';
  exception when invalid_parameter_value then null; end;
  perform public.cc_set_branch_place(31.1, 29.8);
  if (public.cc_branch_place()->>'lat')::float <> 31.1 then raise exception 'FAIL T40 branch place'; end if;
  select x into r from public.cc_delivery_report(current_date - 1, current_date + 1) x where x->>'id' = current_setting('cc.o2');
  if r->>'returned_far' <> 'true' or r->>'returned_lat' is null then raise exception 'FAIL T40 report return place %', r; end if;
  if (r->>'total')::numeric <= 0 or r->>'delivery_fee' is null then raise exception 'FAIL T40 report money %', r; end if;
  raise notice 'PASS T40 drivers: admin adds drivers with a personal link (new link replaces the old, stop ends it), not in employee names; branch picks/changes the driver; driver sees only his picked orders (number+address); «خرجت» once = one trip; photo in his folder; the DRIVER taps «رجعت الفرع» with his place (the branch sees it), his place while out for the admin only, «بعيد عن الفرع» from the branch place; admin report and records; call center sees times only';
end $$;
reset role;

-- T41 — «سجل الطلبات» 50 a page with filters on the server; «نسخة احتياطية» for the admin only
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'cc40@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare r jsonb; n int; v_no text; begin
  r := public.cc_order_log(null, null, null, null, null, 2, 0);
  n := (r->>'count')::int;
  if n < 3 or jsonb_array_length(r->'ids') <> 2 then raise exception 'FAIL T41 page %', r; end if;
  if (public.cc_order_log(null, null, null, null, null, 2, 2)->'ids'->>0) = (r->'ids'->>0) then raise exception 'FAIL T41 next page repeats'; end if;
  if (r->>'sum')::numeric <= 0 then raise exception 'FAIL T41 sum %', r; end if;
  select order_no into v_no from public.cc_orders where id = (r->'ids'->>0)::uuid;
  if (public.cc_order_log(null, null, null, null, v_no, 50, 0)->>'count')::int <> 1 then raise exception 'FAIL T41 search by number'; end if;
  if (public.cc_order_log(null, null, null, null, (select customer_phone from public.cc_orders where order_no = v_no), 50, 0)->>'count')::int < 1 then raise exception 'FAIL T41 search by phone'; end if;
  if (public.cc_order_log(null, null, 'cancelled', null, null, 50, 0)->>'count')::int
     <> (select count(*) from public.cc_orders where status = 'cancelled') then raise exception 'FAIL T41 status filter'; end if;
  if (public.cc_order_log(now() + interval '1 day', null, null, null, null, 50, 0)->>'count')::int <> 0 then raise exception 'FAIL T41 date filter'; end if;
  if (public.cc_order_log(null, null, null, array['nobody-xyz'], null, 50, 0)->>'count')::int <> 0 then raise exception 'FAIL T41 employee filter'; end if;
  if (public.cc_order_log(null, null, null, null, '%', 50, 0)->>'count')::int <> 0 then raise exception 'FAIL T41 %% is not a wildcard'; end if;
  begin perform public.cc_backup_export(); raise exception 'FAIL T41 call center made a backup';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'prep40@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  begin perform public.cc_order_log(null, null, null, null, null, 50, 0); raise exception 'FAIL T41 branch read the orders log';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare b jsonb; begin
  b := public.cc_backup_export();
  if jsonb_array_length(b->'orders') < 3 or jsonb_array_length(b->'customers') < 1 or b->'order_items' is null then raise exception 'FAIL T41 backup %', left(b::text, 200); end if;
  if b::text like '%login_token_hash%' or b::text like '%value_hash%' then raise exception 'FAIL T41 backup has secrets'; end if;
  raise notice 'PASS T41 orders log page by page (server filters: date, status, employee, number/name/phone; totals for the whole filter); backup for the admin only, no secrets';
end $$;
reset role;
-- T42 — the nightly job (the server key, no signed-in user) takes the backup (23_daily_backup.sql)
select set_config('request.jwt.claims', json_build_object('role', 'service_role')::text, true);
do $$ begin
  if jsonb_array_length(public.cc_backup_export()->'orders') < 3 then raise exception 'FAIL T42 nightly backup'; end if;
  raise notice 'PASS T42 the nightly job (server key) takes the backup';
end $$;
rollback;

-- T43 — the driver sees the customer's numbers (24_driver_customer_phone.sql): only for orders out with him and
--        not delivered; both numbers when there are two; none at the cashier, after «سلّمت», or when cancelled
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
insert into auth.users (id, email) values (gen_random_uuid(), 'drv43@cc.test');
select set_config('cc.drv43', (select id::text from auth.users where email = 'drv43@cc.test'), true);
select public.cc_driver_setup(current_setting('cc.drv43')::uuid, 'طيار 43', '01043434343');
insert into public.cc_agents (name) values ('موظف 43') on conflict do nothing;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare addr jsonb := jsonb_build_object('label', 'البيت', 'area_id', (select id from public.cc_delivery_areas where active order by name limit 1), 'street', 'ش 43');
  o public.cc_orders; i int; begin
  for i in 1..4 loop
    o := public.cc_place_order((select id from public.cc_agents where name = 'موظف 43'), gen_random_uuid(),
           jsonb_build_object('name', 'عميل 43-' || i, 'phone', '0104343430' || i, 'phone2', case when i = 1 then '01143434301' end),
           addr, '[{"sku": "T-201", "qty": 1}]', null);
    perform set_config('cc.p' || i, o.id::text, true);
  end loop;
end $$;
reset role;
-- p1, p2, p3 out with him (p2 delivered, p3 cancelled); p4 still at the cashier, picked for him
update public.cc_orders set stage = 'out', driver_user_id = current_setting('cc.drv43')::uuid, out_at = now(),
       trip_id = gen_random_uuid(), trip_seq = 1, trip_size = 1
 where id::text in (current_setting('cc.p1'), current_setting('cc.p2'), current_setting('cc.p3'));
update public.cc_orders set status = 'cancelled', cancelled_at = now(), cancel_reason = 'تجربة 43' where id::text = current_setting('cc.p3');
insert into public.cc_order_delivery (order_id, delivered_at) values (current_setting('cc.p2')::uuid, now());
update public.cc_orders set stage = 'at_cashier', driver_user_id = current_setting('cc.drv43')::uuid, assigned_at = now()
 where id::text = current_setting('cc.p4');
select set_config('request.jwt.claims', json_build_object('sub', current_setting('cc.drv43'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare d jsonb; m jsonb; begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP'; end if;
  d := public.cc_driver_orders();
  select x into m from jsonb_array_elements(d->'mine') x where x->>'id' = current_setting('cc.p1');
  if m->'phones' <> '["01043434301", "01143434301"]'::jsonb then raise exception 'FAIL T43 both numbers while out %', m->'phones'; end if;
  select x into m from jsonb_array_elements(d->'mine') x where x->>'id' = current_setting('cc.p2');
  if jsonb_array_length(m->'phones') <> 0 then raise exception 'FAIL T43 number after «سلّمت»'; end if;
  select x into m from jsonb_array_elements(d->'mine') x where x->>'id' = current_setting('cc.p3');
  if jsonb_array_length(m->'phones') <> 0 then raise exception 'FAIL T43 number on a cancelled order'; end if;
  if (d->'ready'->0) ? 'phones' or (d->'ready'->0) ? 'customer_phone' then raise exception 'FAIL T43 number at the cashier'; end if;
  if (d->'mine'->0) ? 'customer_name' or (d->'mine'->0) ? 'total' then raise exception 'FAIL T43 driver sees too much'; end if;
  raise notice 'PASS T43 the driver sees the customer''s numbers only while the order is with him';
end $$;
reset role;
rollback;

-- T44 — the owner (25_owner.sql): another admin cannot change the owner's role, stop the owner, or rename/stop the
--        owner's name; the owner still manages everyone else; only one owner
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
insert into auth.users (id, email) values (gen_random_uuid(), 'own44@cc.test'), (gen_random_uuid(), 'adm44@cc.test'), (gen_random_uuid(), 'cc44@cc.test');
insert into public.cc_agents (name) values ('المالك 44'), ('أدمن 44') on conflict do nothing;
insert into public.cc_staff (user_id, display_name, role, agent_id, is_owner)
select u.id, 'x', case when u.email like 'cc44%' then 'call_center' else 'admin' end,
       (select id from public.cc_agents where name = case when u.email like 'own44%' then 'المالك 44' when u.email like 'adm44%' then 'أدمن 44' end),
       u.email like 'own44%'
  from auth.users u where u.email in ('own44@cc.test', 'adm44@cc.test', 'cc44@cc.test');
do $$ begin
  begin update public.cc_staff set is_owner = true where user_id = (select id from auth.users where email = 'adm44@cc.test');
    raise exception 'FAIL T44 two owners'; exception when unique_violation then null; end;
end $$;
select set_config('cc.own', (select id::text from auth.users where email = 'own44@cc.test'), true);
select set_config('cc.adm', (select id::text from auth.users where email = 'adm44@cc.test'), true);
select set_config('cc.cc44', (select id::text from auth.users where email = 'cc44@cc.test'), true);
-- the other admin
select set_config('request.jwt.claims', json_build_object('sub', current_setting('cc.adm'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP'; end if;
  if public.cc_owner_id() is distinct from current_setting('cc.own')::uuid then raise exception 'FAIL T44 owner id'; end if;
  begin perform public.cc_set_staff(current_setting('cc.own')::uuid, 'call_center', true); raise exception 'FAIL T44 demoted the owner';
  exception when insufficient_privilege then null; end;
  begin perform public.cc_set_staff(current_setting('cc.own')::uuid, 'admin', false); raise exception 'FAIL T44 stopped the owner';
  exception when insufficient_privilege then null; end;
  begin perform public.cc_save_agent((select id from public.cc_agents where name = 'المالك 44'), 'اسم تاني', true); raise exception 'FAIL T44 renamed the owner';
  exception when insufficient_privilege then null; end;
  perform public.cc_set_staff(current_setting('cc.cc44')::uuid, 'prep', true);     -- others: still allowed
  perform public.cc_save_agent((select id from public.cc_agents where name = 'أدمن 44'), 'أدمن 44', true);
end $$;
reset role;
-- the owner manages the other admin, keeps her own name
select set_config('request.jwt.claims', json_build_object('sub', current_setting('cc.own'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP'; end if;
  perform public.cc_set_staff(current_setting('cc.adm')::uuid, 'call_center', true);
  perform public.cc_save_agent((select id from public.cc_agents where name = 'المالك 44'), 'المالك 44', true);
  begin perform public.cc_set_staff(current_setting('cc.own')::uuid, 'call_center', true); raise exception 'FAIL T44 owner changed herself';
  exception when invalid_parameter_value then null; end;
end $$;
reset role;
do $$ begin
  if (select role from public.cc_staff where user_id = current_setting('cc.own')::uuid) <> 'admin'
     or not (select active from public.cc_staff where user_id = current_setting('cc.own')::uuid) then raise exception 'FAIL T44 owner changed'; end if;
  if (select role from public.cc_staff where user_id = current_setting('cc.adm')::uuid) <> 'call_center' then raise exception 'FAIL T44 owner could not manage'; end if;
  raise notice 'PASS T44 the owner''s account and name are locked for other admins; the owner still manages everyone else; one owner only';
end $$;
rollback;

-- T45 — which phone opened a driver's link (26_driver_devices.sql): the first phone on the current link is the main
--        one; another phone works but alerts the admin with its type; «شفته» hides it; a new link starts over;
--        only the driver records, only the admin reads
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
insert into auth.users (id, email) values (gen_random_uuid(), 'drv45@cc.test'), (gen_random_uuid(), 'adm45@cc.test');
insert into public.cc_staff (user_id, display_name, role) select id, 'x', 'admin' from auth.users where email = 'adm45@cc.test';
select set_config('cc.drv45', (select id::text from auth.users where email = 'drv45@cc.test'), true);
select set_config('cc.adm45', (select id::text from auth.users where email = 'adm45@cc.test'), true);
select public.cc_driver_setup(current_setting('cc.drv45')::uuid, 'طيار 45', '01045454545');
-- his phone, then another phone, then his phone again
select set_config('request.jwt.claims', json_build_object('sub', current_setting('cc.drv45'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP'; end if;
  perform public.cc_driver_device('phoneA-0001', 'iPhone – Safari');
  perform pg_sleep(0.01);
  perform public.cc_driver_device('phoneB-0002', 'Android – SM-A515F – Chrome');
  perform public.cc_driver_device('phoneA-0001', 'iPhone – Safari');
  begin perform public.cc_driver_device('bad id!', 'x'); raise exception 'FAIL T45 bad id accepted';
  exception when invalid_parameter_value then null; end;
  begin perform public.cc_driver_device_alerts(); raise exception 'FAIL T45 driver read alerts';
  exception when insufficient_privilege then null; end;
  begin perform 1 from public.cc_driver_devices; raise exception 'FAIL T45 driver reads the table';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
-- the admin
select set_config('request.jwt.claims', json_build_object('sub', current_setting('cc.adm45'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare a jsonb; begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP'; end if;
  if public.cc_driver_device('phoneC-0003', 'x') then raise exception 'FAIL T45 admin recorded a phone'; end if;   -- no personal link: nothing recorded
  select x into a from jsonb_array_elements(public.cc_driver_device_alerts()) x where x->>'user_id' = current_setting('cc.drv45');
  if a is null or a->'main'->>'label' <> 'iPhone – Safari' or jsonb_array_length(a->'others') <> 1
     or a->'others'->0->>'label' <> 'Android – SM-A515F – Chrome' then raise exception 'FAIL T45 alert %', a; end if;
  if public.cc_driver_device_seen(current_setting('cc.drv45')::uuid) < 1 then raise exception 'FAIL T45 seen'; end if;
  if exists (select 1 from jsonb_array_elements(public.cc_driver_device_alerts()) x where x->>'user_id' = current_setting('cc.drv45')) then raise exception 'FAIL T45 alert after «شفته»'; end if;
  perform public.cc_new_driver_link(current_setting('cc.drv45')::uuid);    -- a new link
end $$;
reset role;
-- the new link opened on phone B first: B is the main phone now, no alert
select set_config('request.jwt.claims', json_build_object('sub', current_setting('cc.drv45'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin perform public.cc_driver_device('phoneB-0002', 'Android – SM-A515F – Chrome'); end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', current_setting('cc.adm45'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  if exists (select 1 from jsonb_array_elements(public.cc_driver_device_alerts()) x where x->>'user_id' = current_setting('cc.drv45')) then raise exception 'FAIL T45 alert on a fresh link'; end if;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', current_setting('cc.drv45'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin perform public.cc_driver_device('phoneA-0001', 'iPhone – Safari'); end $$;   -- old phone on the new link
reset role;
select set_config('request.jwt.claims', json_build_object('sub', current_setting('cc.adm45'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare a jsonb; begin
  select x into a from jsonb_array_elements(public.cc_driver_device_alerts()) x where x->>'user_id' = current_setting('cc.drv45');
  if a is null or a->'main'->>'label' <> 'Android – SM-A515F – Chrome' or a->'others'->0->>'label' <> 'iPhone – Safari' then raise exception 'FAIL T45 new link main %', a; end if;
  raise notice 'PASS T45 another phone on a driver''s link alerts the admin (phone type, times); «شفته» hides it; a new link starts over; driver records, admin reads';
end $$;
reset role;
rollback;

-- T46 — «التقارير» (27_reports.sql): admin only; sales/average skip cancelled orders; per hour, weekday, employee;
--        cancel reasons and who cancelled; the previous period for comparison
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
insert into auth.users (id, email) values (gen_random_uuid(), 'adm46@cc.test'), (gen_random_uuid(), 'cc46@cc.test');
insert into public.cc_staff (user_id, display_name, role)
select id, 'x', case when email like 'adm%' then 'admin' else 'call_center' end from auth.users where email in ('adm46@cc.test', 'cc46@cc.test');
insert into public.cc_agents (name) values ('موظف 46أ'), ('موظف 46ب') on conflict do nothing;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare addr jsonb := jsonb_build_object('label', 'البيت', 'area_id', (select id from public.cc_delivery_areas where active order by name limit 1), 'street', 'ش 46');
  o public.cc_orders; i int; begin
  for i in 1..4 loop
    o := public.cc_place_order((select id from public.cc_agents where name = case when i <= 3 then 'موظف 46أ' else 'موظف 46ب' end),
           gen_random_uuid(), jsonb_build_object('name', 'عميل 46-' || i, 'phone', '0104646460' || i), addr, '[{"sku": "T-201", "qty": 1}]', null);
    perform set_config('cc.r' || i, o.id::text, true);
  end loop;
end $$;
reset role;
-- move them to a known far day so other tests' orders don't mix in: 2020-03-05 (a Thursday) 20:30 Cairo; one the day before
update public.cc_orders set created_at = ('2020-03-05 20:30'::timestamp at time zone 'Africa/Cairo')
 where id::text in (current_setting('cc.r1'), current_setting('cc.r2'), current_setting('cc.r3'));
update public.cc_orders set created_at = ('2020-03-04 11:10'::timestamp at time zone 'Africa/Cairo') where id::text = current_setting('cc.r4');
update public.cc_orders set status = 'cancelled', cancelled_at = ('2020-03-05 20:45'::timestamp at time zone 'Africa/Cairo'),
       cancel_reason = 'العميل مردّش', cancelled_by_agent = 'موظف 46أ'
 where id::text = current_setting('cc.r3');
select set_config('cc.t1', (select total::text from public.cc_orders where id::text = current_setting('cc.r1')), true);
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'cc46@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  begin perform public.cc_report('2020-03-05', '2020-03-05'); raise exception 'FAIL T46 call center read the report';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'adm46@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare r jsonb; t numeric := current_setting('cc.t1')::numeric; a jsonb; begin
  r := public.cc_report('2020-03-05', '2020-03-05');
  if (r->'summary'->>'orders')::int <> 2 or (r->'summary'->>'cancelled')::int <> 1 or (r->'summary'->>'all')::int <> 3 then raise exception 'FAIL T46 summary %', r->'summary'; end if;
  if (r->'summary'->>'sales')::numeric <> 2 * t or (r->'summary'->>'avg')::numeric <> t then raise exception 'FAIL T46 sales skip cancelled %', r->'summary'; end if;
  if (r->'previous'->>'orders')::int <> 1 then raise exception 'FAIL T46 previous day %', r->'previous'; end if;
  if (r->'hours'->20->>'n')::int <> 2 or jsonb_array_length(r->'hours') <> 24 then raise exception 'FAIL T46 hours'; end if;
  if (r->'weekdays'->4->>'n')::int <> 2 then raise exception 'FAIL T46 weekday (Thursday)'; end if;
  select x into a from jsonb_array_elements(r->'agents') x where x->>'name' = 'موظف 46أ';
  if (a->>'orders')::int <> 2 or (a->>'cancelled')::int <> 1 then raise exception 'FAIL T46 agent %', a; end if;
  if r->'cancel'->'reasons'->0->>'reason' <> 'العميل مردّش' or r->'cancel'->'by'->0->>'name' <> 'موظف 46أ'
     or jsonb_array_length(r->'cancel'->'orders') <> 1 then raise exception 'FAIL T46 cancel %', r->'cancel'; end if;
  begin perform public.cc_report('2020-03-05', '2020-01-01'); raise exception 'FAIL T46 bad range';
  exception when invalid_parameter_value then null; end;
  raise notice 'PASS T46 reports for the admin only: summary without cancelled, previous period, hours, weekdays, employees, cancel reasons';
end $$;
reset role;
rollback;

-- T47 — the working day is 2 AM → 2 AM Cairo (28_work_day.sql): 1:30 AM belongs to the evening before,
--        2:10 AM is the next day; the report and the day start agree
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
do $$ begin
  if public.cc_work_day_from('2020-03-05') <> ('2020-03-05 02:00'::timestamp at time zone 'Africa/Cairo') then raise exception 'FAIL T47 day from'; end if;
  if public.cc_work_day_start() > now() or public.cc_work_day_start() <= now() - interval '1 day' then raise exception 'FAIL T47 day start %', public.cc_work_day_start(); end if;
  if extract(hour from public.cc_work_day_start() at time zone 'Africa/Cairo') <> 2 then raise exception 'FAIL T47 day start is not 2 AM'; end if;
end $$;
insert into auth.users (id, email) values (gen_random_uuid(), 'adm47@cc.test');
insert into public.cc_staff (user_id, display_name, role) select id, 'x', 'admin' from auth.users where email = 'adm47@cc.test';
insert into public.cc_agents (name) values ('موظف 47') on conflict do nothing;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare addr jsonb := jsonb_build_object('label', 'البيت', 'area_id', (select id from public.cc_delivery_areas where active order by name limit 1), 'street', 'ش 47');
  o public.cc_orders; i int; begin
  for i in 1..3 loop
    o := public.cc_place_order((select id from public.cc_agents where name = 'موظف 47'),
           gen_random_uuid(), jsonb_build_object('name', 'عميل 47-' || i, 'phone', '0104747470' || i), addr, '[{"sku": "T-201", "qty": 1}]', null);
    perform set_config('cc.w' || i, o.id::text, true);
  end loop;
end $$;
reset role;
-- 2020-04-07 23:00, 2020-04-08 01:30 (same working day) and 2020-04-08 02:10 (the next day)
update public.cc_orders set created_at = ('2020-04-07 23:00'::timestamp at time zone 'Africa/Cairo') where id::text = current_setting('cc.w1');
update public.cc_orders set created_at = ('2020-04-08 01:30'::timestamp at time zone 'Africa/Cairo') where id::text = current_setting('cc.w2');
update public.cc_orders set created_at = ('2020-04-08 02:10'::timestamp at time zone 'Africa/Cairo') where id::text = current_setting('cc.w3');
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'adm47@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare r jsonb; begin
  r := public.cc_report('2020-04-07', '2020-04-07');
  if (r->'summary'->>'all')::int <> 2 then raise exception 'FAIL T47 7 April should have 23:00 and 1:30 %', r->'summary'; end if;
  r := public.cc_report('2020-04-08', '2020-04-08');
  if (r->'summary'->>'all')::int <> 1 or (r->'previous'->>'all')::int <> 2 then raise exception 'FAIL T47 8 April starts at 2 AM % %', r->'summary', r->'previous'; end if;
  raise notice 'PASS T47 working day 2 AM → 2 AM: 1:30 AM is the evening before, 2:10 AM is a new day';
end $$;
reset role;
rollback;

-- T48 — «التقارير» phase 2 (29_reports_ops.sql): admin only; minutes of each step; areas; items; add-ons; no cancelled
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
insert into auth.users (id, email) values (gen_random_uuid(), 'adm48@cc.test'), (gen_random_uuid(), 'cc48@cc.test');
insert into public.cc_staff (user_id, display_name, role)
select id, 'x', case when email like 'adm%' then 'admin' else 'call_center' end from auth.users where email in ('adm48@cc.test', 'cc48@cc.test');
insert into public.cc_agents (name) values ('موظف 48') on conflict do nothing;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare addr jsonb := jsonb_build_object('label', 'البيت', 'area_id', (select id from public.cc_delivery_areas where active order by name limit 1), 'street', 'ش 48');
  o public.cc_orders; i int; begin
  for i in 1..3 loop
    o := public.cc_place_order((select id from public.cc_agents where name = 'موظف 48'),
           gen_random_uuid(), jsonb_build_object('name', 'عميل 48-' || i, 'phone', '0104848480' || i), addr,
           case when i = 2 then '[{"sku": "T-201", "qty": 3}]' else '[{"sku": "T-201", "qty": 1}]' end::jsonb, null);
    perform set_config('cc.x' || i, o.id::text, true);
  end loop;
end $$;
reset role;
-- 2020-05-10 20:00 Cairo: prep after 5 / 9 min, 10 / 14 min of prep, 3 / 7 min waiting; the third one is cancelled
update public.cc_orders set created_at = t0, preparing_at = t0 + interval '5 min', at_cashier_at = t0 + interval '15 min',
       out_at = t0 + interval '18 min', stage = 'out'
  from (select '2020-05-10 20:00'::timestamp at time zone 'Africa/Cairo' t0) z where id::text = current_setting('cc.x1');
update public.cc_orders set created_at = t0, preparing_at = t0 + interval '9 min', at_cashier_at = t0 + interval '23 min',
       out_at = t0 + interval '30 min', stage = 'out'
  from (select '2020-05-10 20:00'::timestamp at time zone 'Africa/Cairo' t0) z where id::text = current_setting('cc.x2');
update public.cc_orders set created_at = '2020-05-10 20:00'::timestamp at time zone 'Africa/Cairo', status = 'cancelled',
       cancelled_at = '2020-05-10 20:05'::timestamp at time zone 'Africa/Cairo', cancel_reason = 'تجربة'
 where id::text = current_setting('cc.x3');
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'cc48@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  begin perform public.cc_report_ops('2020-05-10', '2020-05-10'); raise exception 'FAIL T48 call center read the report';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'adm48@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare r jsonb; it jsonb; begin
  r := public.cc_report_ops('2020-05-10', '2020-05-10');
  if (r->'speed'->>'orders')::int <> 2 then raise exception 'FAIL T48 cancelled counted %', r->'speed'; end if;
  if (r->'speed'->'to_prep'->>'avg')::int <> 7 or (r->'speed'->'prep'->>'mid')::int <> 12 or (r->'speed'->'wait'->>'avg')::int <> 5
     or (r->'speed'->'total'->>'avg')::int <> 24 then raise exception 'FAIL T48 speed %', r->'speed'; end if;
  if r->'slow'->0->>'total' <> '30' then raise exception 'FAIL T48 slowest %', r->'slow'; end if;
  if (r->'areas'->0->>'orders')::int <> 2 then raise exception 'FAIL T48 areas %', r->'areas'; end if;
  select x into it from jsonb_array_elements(r->'items') x where x->>'sku' = 'T-201';
  if (it->>'orders')::int <> 2 or (it->>'qty')::int <> 4 then raise exception 'FAIL T48 items %', it; end if;
  if jsonb_typeof(r->'modifiers') <> 'array' then raise exception 'FAIL T48 modifiers'; end if;
  begin perform public.cc_report_ops('2020-05-10', '2020-01-01'); raise exception 'FAIL T48 bad range';
  exception when invalid_parameter_value then null; end;
  raise notice 'PASS T48 reports phase 2 for the admin only: speed of each step, slowest orders, areas, items, add-ons, no cancelled';
end $$;
reset role;
rollback;

-- T49 — «الشات» (30_driver_chat.sql): each driver sees only his conversation; the call center / admin see all;
--        unread counts both ways; 💬 orders; automatic lines (خرج / سلّم / رجع / اتلغى); prep has no chat;
--        «اتصل بـ…» numbers: admin manages, drivers read the active ones
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
insert into auth.users (id, email) values (gen_random_uuid(), 'drv49a@cc.test'), (gen_random_uuid(), 'drv49b@cc.test'),
  (gen_random_uuid(), 'adm49@cc.test'), (gen_random_uuid(), 'cc49@cc.test'), (gen_random_uuid(), 'prep49@cc.test');
select set_config('cc.da', (select id::text from auth.users where email = 'drv49a@cc.test'), true);
select set_config('cc.db', (select id::text from auth.users where email = 'drv49b@cc.test'), true);
select public.cc_driver_setup(current_setting('cc.da')::uuid, 'طيار 49أ', '01049494901');
select public.cc_driver_setup(current_setting('cc.db')::uuid, 'طيار 49ب', '01049494902');
insert into public.cc_staff (user_id, display_name, role)
select id, 'x', case when email like 'adm%' then 'admin' when email like 'cc%' then 'call_center' else 'prep' end
  from auth.users where email in ('adm49@cc.test', 'cc49@cc.test', 'prep49@cc.test');
insert into public.cc_agents (name) values ('موظف 49') on conflict do nothing;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare addr jsonb := jsonb_build_object('label', 'البيت', 'area_id', (select id from public.cc_delivery_areas where active order by name limit 1), 'street', 'ش 49');
  o public.cc_orders; i int; begin
  for i in 1..3 loop
    o := public.cc_place_order((select id from public.cc_agents where name = 'موظف 49'), gen_random_uuid(),
           jsonb_build_object('name', 'عميل 49-' || i, 'phone', '0104949490' || i), addr, '[{"sku": "T-201", "qty": 1}]', null);
    perform set_config('cc.o' || i, o.id::text, true);
  end loop;
end $$;
reset role;
-- o1, o2 picked for driver A and out on one trip (two separate updates, like the app); o3 for driver B at the cashier
select set_config('cc.trip', gen_random_uuid()::text, true);
update public.cc_orders set stage = 'at_cashier', driver_user_id = current_setting('cc.da')::uuid, assigned_at = now()
 where id::text in (current_setting('cc.o1'), current_setting('cc.o2'));
update public.cc_orders set stage = 'out', out_at = now(), trip_id = current_setting('cc.trip')::uuid, trip_seq = 1, trip_size = 2 where id::text = current_setting('cc.o1');
update public.cc_orders set stage = 'out', out_at = now(), trip_id = current_setting('cc.trip')::uuid, trip_seq = 2, trip_size = 2 where id::text = current_setting('cc.o2');
update public.cc_orders set stage = 'at_cashier', driver_user_id = current_setting('cc.db')::uuid, assigned_at = now() where id::text = current_setting('cc.o3');
do $$ begin
  if (select count(*) from public.cc_chat_messages where driver_id = current_setting('cc.da')::uuid and kind = 'out') <> 1
     or (select body from public.cc_chat_messages where driver_id = current_setting('cc.da')::uuid and kind = 'out') not like '%2 طلبات%' then
    raise exception 'FAIL T49 one «خرج» line per trip %', (select jsonb_agg(body) from public.cc_chat_messages where driver_id = current_setting('cc.da')::uuid);
  end if;
end $$;
-- driver A writes about o1; not about o3 (not his)
select set_config('request.jwt.claims', json_build_object('sub', current_setting('cc.da'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare m jsonb; begin
  m := public.cc_chat_send(null, 'العميل مش بيرد', current_setting('cc.o1')::uuid);
  if m->>'from' <> 'driver' or m->>'order_no' is null or (m->>'mine')::boolean is not true then raise exception 'FAIL T49 driver send %', m; end if;
  begin perform public.cc_chat_send(null, 'x', current_setting('cc.o3')::uuid); raise exception 'FAIL T49 driver wrote about another driver''s order';
  exception when invalid_parameter_value then null; end;
  begin perform public.cc_chat_send(null, '   ', null); raise exception 'FAIL T49 empty message';
  exception when invalid_parameter_value then null; end;
  begin perform 1 from public.cc_chat_messages; raise exception 'FAIL T49 driver read the table';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
-- driver B: writing to A is ignored (goes to his own); sees none of A's lines
select set_config('request.jwt.claims', json_build_object('sub', current_setting('cc.db'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare t jsonb; begin
  perform public.cc_chat_send(current_setting('cc.da')::uuid, 'من ب', null);
  t := public.cc_chat_thread(current_setting('cc.da')::uuid, 0);
  if t->>'driver_id' <> current_setting('cc.db') or jsonb_array_length(t->'messages') <> 1 then raise exception 'FAIL T49 driver B sees only his own %', t; end if;
end $$;
reset role;
-- call center: unread 2 (A 1, B 1), o1 marked 💬; reading A's thread clears A; reply → A has 1 unread
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'cc49@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare u jsonb; t jsonb; begin
  u := public.cc_chat_unread();
  if (u->>'unread')::int <> 2 or not (u->'orders' ? current_setting('cc.o1')) or u->'newest'->>'driver_name' is null then raise exception 'FAIL T49 staff unread %', u; end if;
  t := public.cc_chat_thread(current_setting('cc.da')::uuid, 0);
  if jsonb_array_length(t->'messages') <> 2 then raise exception 'FAIL T49 A thread % ', t; end if;
  if (public.cc_chat_unread()->>'unread')::int <> 1 then raise exception 'FAIL T49 read clears'; end if;
  perform public.cc_chat_send(current_setting('cc.da')::uuid, 'هكلّم العميل وأرد عليك', current_setting('cc.o1')::uuid);
  begin perform public.cc_save_contact_number(null, 'الكول سنتر', '0123', true, 0); raise exception 'FAIL T49 call center saved a number';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
-- cancelling o2 (out with A) alerts A; delivery and return add lines (return once)
update public.cc_orders set status = 'cancelled', cancelled_at = now(), cancel_reason = 'تجربة 49' where id::text = current_setting('cc.o2');
insert into public.cc_order_delivery (order_id, delivered_at) values (current_setting('cc.o1')::uuid, now());
update public.cc_order_delivery set returned_at = now() where order_id::text = current_setting('cc.o1');
insert into public.cc_order_delivery (order_id, returned_at) values (current_setting('cc.o2')::uuid, now());
-- admin: numbers (one stopped)
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'adm49@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare c jsonb; begin
  c := public.cc_save_contact_number(null, 'الكول سنتر', '0120 000 0001', true, 1);
  if c->>'phone' <> '01200000001' then raise exception 'FAIL T49 phone cleaned %', c; end if;
  perform public.cc_save_contact_number(null, 'رقم قديم', '01200000002', false, 2);
  begin perform public.cc_save_contact_number(null, 'غلط', 'abc', true, 0); raise exception 'FAIL T49 bad number';
  exception when invalid_parameter_value then null; end;
  if jsonb_array_length(public.cc_contact_numbers()) <> 2 then raise exception 'FAIL T49 admin sees all numbers'; end if;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', current_setting('cc.da'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare u jsonb; t jsonb; begin
  u := public.cc_chat_unread();
  if (u->>'unread')::int <> 2 then raise exception 'FAIL T49 driver unread (reply + cancelled) %', u; end if;
  t := public.cc_chat_thread(null, 0);
  if (select count(*) from jsonb_array_elements(t->'messages') x where x->>'kind' = 'returned') <> 1
     or (select count(*) from jsonb_array_elements(t->'messages') x where x->>'kind' = 'delivered') <> 1
     or (select count(*) from jsonb_array_elements(t->'messages') x where x->>'kind' = 'cancelled') <> 1 then raise exception 'FAIL T49 automatic lines %', t; end if;
  if (public.cc_chat_unread()->>'unread')::int <> 0 then raise exception 'FAIL T49 driver read clears'; end if;
  if jsonb_array_length(public.cc_contact_numbers()) <> 1 then raise exception 'FAIL T49 driver sees active numbers only'; end if;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'prep49@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  begin perform public.cc_chat_unread(); raise exception 'FAIL T49 prep read the chat';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS T49 chat: own conversation per driver, call center sees all, unread both ways, 💬 orders, automatic lines, numbers for drivers';
end $$;
reset role;
rollback;

-- T50 — «استلمت» (32_prep_claim.sql): «ابدأ التجهيز» makes the order the person's; the other prep person cannot
--        move it until «خده مني»; back to «جديد» frees it; the admin can always move it; names on screens / report
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
insert into auth.users (id, email) values (gen_random_uuid(), 'pa50@cc.test'), (gen_random_uuid(), 'pb50@cc.test'), (gen_random_uuid(), 'adm50@cc.test');
insert into public.cc_staff (user_id, display_name, role)
select id, case email when 'pa50@cc.test' then 'نادية' when 'pb50@cc.test' then 'كريم' else 'x' end,
       case when email like 'adm%' then 'admin' else 'prep' end
  from auth.users where email in ('pa50@cc.test', 'pb50@cc.test', 'adm50@cc.test');
insert into public.cc_agents (name) values ('موظف 50') on conflict do nothing;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare addr jsonb := jsonb_build_object('label', 'البيت', 'area_id', (select id from public.cc_delivery_areas where active order by name limit 1), 'street', 'ش 50');
  o public.cc_orders; i int; begin
  for i in 1..2 loop
    o := public.cc_place_order((select id from public.cc_agents where name = 'موظف 50'), gen_random_uuid(),
           jsonb_build_object('name', 'عميل 50-' || i, 'phone', '0105050500' || i), addr, '[{"sku": "T-201", "qty": 1}]', null);
    perform set_config('cc.q' || i, o.id::text, true);
  end loop;
end $$;
reset role;
-- A (نادية) starts q1 → it is hers
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'pa50@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare p jsonb; begin
  perform public.cc_set_stage(current_setting('cc.q1')::uuid, 'preparing');
  select x into p from public.cc_prep_orders() x where x->>'id' = current_setting('cc.q1');
  if p->>'prep_name' <> 'نادية' or (p->>'prep_mine')::boolean is not true then raise exception 'FAIL T50 claim on start %', p; end if;
end $$;
reset role;
-- B (كريم) cannot move it; «خده مني» then he can; A then cannot
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'pb50@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare p jsonb; begin
  select x into p from public.cc_prep_orders() x where x->>'id' = current_setting('cc.q1');
  if (p->>'prep_mine')::boolean then raise exception 'FAIL T50 B sees it as his'; end if;
  begin perform public.cc_set_stage(current_setting('cc.q1')::uuid, 'at_cashier'); raise exception 'FAIL T50 B moved A''s order';
  exception when invalid_parameter_value then null; end;
  begin perform public.cc_prep_claim(current_setting('cc.q2')::uuid); raise exception 'FAIL T50 claim a new order';
  exception when invalid_parameter_value then null; end;
  perform public.cc_prep_claim(current_setting('cc.q1')::uuid);
  perform public.cc_set_stage(current_setting('cc.q1')::uuid, 'at_cashier');
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'pa50@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  begin perform public.cc_set_stage(current_setting('cc.q1')::uuid, 'preparing'); raise exception 'FAIL T50 A moved after take-over';
  exception when invalid_parameter_value then null; end;
end $$;
reset role;
-- admin moves it back to «جديد» → nobody's; names in the history
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'adm50@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  perform public.cc_set_stage(current_setting('cc.q1')::uuid, 'preparing');
  perform public.cc_set_stage(current_setting('cc.q1')::uuid, 'new');
end $$;
reset role;
do $$ begin
  if (select prep_user_id from public.cc_orders where id::text = current_setting('cc.q1')) is not null then raise exception 'FAIL T50 back to new frees it'; end if;
  if not exists (select 1 from public.cc_order_stage_events where order_id::text = current_setting('cc.q1') and by_name = 'كريم' and stage = 'at_cashier') then
    raise exception 'FAIL T50 name in history %', (select jsonb_agg(by_name) from public.cc_order_stage_events where order_id::text = current_setting('cc.q1'));
  end if;
end $$;
-- report: per person
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'pa50@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
select public.cc_set_stage(current_setting('cc.q2')::uuid, 'preparing');
select public.cc_set_stage(current_setting('cc.q2')::uuid, 'at_cashier');
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'adm50@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare r jsonb; begin
  r := public.cc_report_ops(public.cc_work_day_from(current_date)::date - 1, current_date);
  if not exists (select 1 from jsonb_array_elements(r->'prep_people') x where x->>'name' = 'نادية' and (x->>'orders')::int >= 1) then
    raise exception 'FAIL T50 report prep_people %', r->'prep_people';
  end if;
  raise notice 'PASS T50 «استلمت»: one person per order, «خده مني», back to new frees it, admin can move, names in history and report';
end $$;
reset role;
rollback;

-- T51 — «مسودة» in the database (33_drafts.sql): each employee saves / sees / removes his own drafts; the admin sees
--        everyone's (read only); a sent draft disappears; prep cannot use drafts
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
insert into auth.users (id, email) values (gen_random_uuid(), 'ca51@cc.test'), (gen_random_uuid(), 'cb51@cc.test'), (gen_random_uuid(), 'adm51@cc.test'), (gen_random_uuid(), 'pr51@cc.test');
insert into public.cc_staff (user_id, display_name, role)
select id, 'x', case when email like 'adm%' then 'admin' when email like 'pr%' then 'prep' else 'call_center' end
  from auth.users where email in ('ca51@cc.test', 'cb51@cc.test', 'adm51@cc.test', 'pr51@cc.test');
select set_config('cc.d1', gen_random_uuid()::text, true);
select set_config('cc.d2', gen_random_uuid()::text, true);
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'ca51@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  perform public.cc_draft_save(current_setting('cc.d1')::uuid, '{"customer": {"name": "عميل 51"}, "cart": [{"name": "صنف"}]}', 'منى');
  perform public.cc_draft_save(current_setting('cc.d2')::uuid, '{"cart": []}', 'منى');
  perform public.cc_draft_save(current_setting('cc.d1')::uuid, '{"customer": {"name": "عميل 51 معدّل"}, "cart": []}', 'منى');
  if jsonb_array_length(public.cc_draft_list()) <> 2 then raise exception 'FAIL T51 my drafts'; end if;
  if public.cc_draft_list()->1->'data'->'customer'->>'name' <> 'عميل 51 معدّل' then raise exception 'FAIL T51 update %', public.cc_draft_list(); end if;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'cb51@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  if jsonb_array_length(public.cc_draft_list()) <> 0 then raise exception 'FAIL T51 B sees A''s drafts'; end if;
  begin perform public.cc_draft_save(current_setting('cc.d1')::uuid, '{}', 'x'); raise exception 'FAIL T51 B changed A''s draft';
  exception when insufficient_privilege then null; end;
  if public.cc_draft_delete(current_setting('cc.d1')::uuid) then raise exception 'FAIL T51 B removed A''s draft'; end if;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'adm51@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare l jsonb; begin
  l := public.cc_draft_list();
  if jsonb_array_length(l) <> 2 or (l->0->>'mine')::boolean or l->0->>'agent_name' <> 'منى' then raise exception 'FAIL T51 admin sees all %', l; end if;
end $$;
reset role;
-- d1 sent as an order → gone from the list
update public.cc_orders set client_request_id = current_setting('cc.d1')::uuid
 where id = (select id from public.cc_orders order by created_at limit 1);
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'ca51@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  if (select count(*) from public.cc_orders) > 0 and jsonb_array_length(public.cc_draft_list()) <> 1 then raise exception 'FAIL T51 sent draft still listed'; end if;
  if not public.cc_draft_delete(current_setting('cc.d2')::uuid) then raise exception 'FAIL T51 delete mine'; end if;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'pr51@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  begin perform public.cc_draft_list(); raise exception 'FAIL T51 prep read drafts';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS T51 drafts: own drafts saved/updated/removed, others'' drafts untouchable, admin sees all, sent draft disappears, prep has none';
end $$;
reset role;
rollback;

-- T52 — «متسلّمش» (34_driver_refused.sql): the driver marks an order the customer did not take (reason, time, place);
--        the call center gets a chat message about it; only his orders that are out; «سلّمت» still works after it
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
insert into auth.users (id, email) values (gen_random_uuid(), 'drv52@cc.test'), (gen_random_uuid(), 'drv52b@cc.test'), (gen_random_uuid(), 'cc52@cc.test');
select set_config('cc.dr', (select id::text from auth.users where email = 'drv52@cc.test'), true);
select public.cc_driver_setup(current_setting('cc.dr')::uuid, 'طيار 52', '01052525252');
select public.cc_driver_setup((select id from auth.users where email = 'drv52b@cc.test'), 'طيار 52ب', '01052525253');
insert into public.cc_staff (user_id, display_name, role) select id, 'x', 'call_center' from auth.users where email = 'cc52@cc.test';
insert into public.cc_agents (name) values ('موظف 52') on conflict do nothing;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare addr jsonb := jsonb_build_object('label', 'البيت', 'area_id', (select id from public.cc_delivery_areas where active order by name limit 1), 'street', 'ش 52');
  o public.cc_orders; i int; begin
  for i in 1..2 loop
    o := public.cc_place_order((select id from public.cc_agents where name = 'موظف 52'), gen_random_uuid(),
           jsonb_build_object('name', 'عميل 52-' || i, 'phone', '0105252520' || i), addr, '[{"sku": "T-201", "qty": 1}]', null);
    perform set_config('cc.r' || i, o.id::text, true);
  end loop;
end $$;
reset role;
update public.cc_orders set stage = 'out', driver_user_id = current_setting('cc.dr')::uuid, out_at = now(), trip_id = gen_random_uuid(), trip_seq = 1, trip_size = 2
 where id::text in (current_setting('cc.r1'), current_setting('cc.r2'));
-- another driver cannot mark his order
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'drv52b@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  begin perform public.cc_driver_refused(current_setting('cc.r1')::uuid, 'مش بيرد', null, null, null); raise exception 'FAIL T52 other driver';
  exception when invalid_parameter_value then null; end;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', current_setting('cc.dr'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare m jsonb; begin
  begin perform public.cc_driver_refused(current_setting('cc.r1')::uuid, '  ', null, null, null); raise exception 'FAIL T52 empty reason';
  exception when invalid_parameter_value then null; end;
  perform public.cc_driver_refused(current_setting('cc.r1')::uuid, 'مش بيرد', 31.1, 29.8, 20);
  perform public.cc_driver_refused(current_setting('cc.r1')::uuid, 'مش بيرد', 31.1, 29.8, 20);   -- double tap
  select x into m from jsonb_array_elements(public.cc_driver_orders()->'mine') x where x->>'id' = current_setting('cc.r1');
  if m->>'refused_reason' <> 'مش بيرد' or m->>'refused_at' is null then raise exception 'FAIL T52 driver sees it %', m; end if;
  perform public.cc_driver_returned(null, null, null);
  if jsonb_array_length(public.cc_driver_orders()->'mine') <> 0 or jsonb_array_length(public.cc_driver_orders()->'today') <> 2
     or (select count(*) from jsonb_array_elements(public.cc_driver_orders()->'today') x where x->>'refused_reason' = 'مش بيرد') <> 1
     or exists (select 1 from jsonb_array_elements(public.cc_driver_orders()->'today') x where x ? 'phones') then
    raise exception 'FAIL T52 «طلباتي» after back at the branch %', public.cc_driver_orders()->'today';
  end if;
  -- the customer takes it after all: «سلّمت» still works
end $$;
reset role;
-- the board line (35): shown while he is still out with it …
update public.cc_order_delivery set returned_at = null where order_id::text in (current_setting('cc.r1'), current_setting('cc.r2'));
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'cc52@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare r jsonb := public.cc_refused_orders(); begin
  if jsonb_array_length(r) <> 1 or r->0->>'order_id' <> current_setting('cc.r1') or r->0->>'reason' <> 'مش بيرد' then
    raise exception 'FAIL T52 board line %', r;
  end if;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', current_setting('cc.dr'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  begin perform public.cc_refused_orders(); raise exception 'FAIL T52 driver reads the board line';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
-- … and gone once he is back at the branch
update public.cc_order_delivery set returned_at = now() where order_id::text in (current_setting('cc.r1'), current_setting('cc.r2'));
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'cc52@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare u jsonb; d jsonb; begin
  if jsonb_array_length(public.cc_refused_orders()) <> 0 then raise exception 'FAIL T52 board line stays after «رجعت الفرع»'; end if;
  u := public.cc_chat_unread();
  if not (u->'orders' ? current_setting('cc.r1')) or (select count(*) from jsonb_array_elements(u->'drivers') x where (x->>'unread')::int = 1) <> 1 then
    raise exception 'FAIL T52 call center told %', u;
  end if;
  d := public.cc_order_delivery_of(current_setting('cc.r1')::uuid);
  if d->>'refused_reason' <> 'مش بيرد' then raise exception 'FAIL T52 order page %', d; end if;
  raise notice 'PASS T52 «متسلّمش»: his order only, reason required, once, the call center is told, shown on the order page; «طلباتي» stays after «رجعت الفرع»';
end $$;
reset role;
rollback;

-- T53 — «العميل هيستلم من الفرع» (36_pickup.sql): only at the cashier, the branch only; «العميل استلم» ends the order
--        (out + delivered, no driver, no chat line); a driver can still be picked instead before that; fee unchanged
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
insert into auth.users (id, email) values (gen_random_uuid(), 'p53@cc.test'), (gen_random_uuid(), 'd53@cc.test'), (gen_random_uuid(), 'c53@cc.test');
insert into public.cc_staff (user_id, display_name, role) select id, 'جهاز 53', 'prep' from auth.users where email = 'p53@cc.test';
insert into public.cc_staff (user_id, display_name, role) select id, 'x', 'call_center' from auth.users where email = 'c53@cc.test';
select public.cc_driver_setup((select id from auth.users where email = 'd53@cc.test'), 'طيار 53', '01053535353');
select set_config('cc.d53', (select id::text from auth.users where email = 'd53@cc.test'), true);
insert into public.cc_agents (name) values ('موظف 53') on conflict do nothing;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare addr jsonb := jsonb_build_object('label', 'البيت', 'area_id', (select id from public.cc_delivery_areas where active order by name limit 1), 'street', 'ش 53');
  o public.cc_orders; i int; begin
  for i in 1..2 loop
    o := public.cc_place_order((select id from public.cc_agents where name = 'موظف 53'), gen_random_uuid(),
           jsonb_build_object('name', 'عميل 53-' || i, 'phone', '0105353530' || i), addr, '[{"sku": "T-201", "qty": 1}]', null);
    perform set_config('cc.k' || i, o.id::text, true);
  end loop;
end $$;
reset role;
select set_config('cc.fee', (select delivery_fee::text || '|' || total::text from public.cc_orders where id::text = current_setting('cc.k1')), true);
-- the call center cannot do it
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'c53@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  begin perform public.cc_set_pickup(current_setting('cc.k1')::uuid); raise exception 'FAIL T53 call center';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'p53@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare o public.cc_orders; begin
  -- not before the cashier
  begin perform public.cc_set_pickup(current_setting('cc.k1')::uuid); raise exception 'FAIL T53 before the cashier';
  exception when invalid_parameter_value then null; end;
  perform public.cc_set_stage(current_setting('cc.k1')::uuid, 'preparing');
  perform public.cc_set_stage(current_setting('cc.k1')::uuid, 'at_cashier');
  perform public.cc_set_stage(current_setting('cc.k2')::uuid, 'preparing');
  perform public.cc_set_stage(current_setting('cc.k2')::uuid, 'at_cashier');
  -- «العميل استلم» only after «هيستلم من الفرع»
  begin perform public.cc_pickup_done(current_setting('cc.k1')::uuid); raise exception 'FAIL T53 done without pickup';
  exception when invalid_parameter_value then null; end;
  perform public.cc_set_pickup(current_setting('cc.k1')::uuid);
  perform public.cc_set_pickup(current_setting('cc.k2')::uuid);
  -- k2: the customer changed his mind → a driver after all
  perform public.cc_assign_driver(current_setting('cc.k2')::uuid, current_setting('cc.d53')::uuid);
  begin perform public.cc_pickup_done(current_setting('cc.k2')::uuid); raise exception 'FAIL T53 done after a driver was picked';
  exception when invalid_parameter_value then null; end;
  perform public.cc_pickup_done(current_setting('cc.k1')::uuid);
  perform public.cc_pickup_done(current_setting('cc.k1')::uuid);   -- double tap
end $$;
reset role;
do $$ declare o public.cc_orders; d public.cc_order_delivery; begin
  select * into o from public.cc_orders where id::text = current_setting('cc.k1');
  select * into d from public.cc_order_delivery where order_id = o.id;
  if o.stage <> 'out' or o.out_at is null or o.driver <> 'استلام من الفرع' or o.driver_user_id is not null or d.delivered_at is null then
    raise exception 'FAIL T53 pickup done % %', o.stage, o.driver;
  end if;
  -- 41: the branch's pickup takes the delivery fee off (total = what the customer pays at the branch)
  if o.delivery_fee <> 0 or o.total <> split_part(current_setting('cc.fee'), '|', 2)::numeric - split_part(current_setting('cc.fee'), '|', 1)::numeric then raise exception 'FAIL T53 fee off % %', o.delivery_fee, o.total; end if;
  if exists (select 1 from public.cc_chat_messages where order_id = o.id) then raise exception 'FAIL T53 chat line for a pickup'; end if;
  if (select driver_user_id from public.cc_orders where id::text = current_setting('cc.k2')) is null then raise exception 'FAIL T53 driver after pickup'; end if;
  raise notice 'PASS T53 «استلام من الفرع»: branch only, at the cashier, «العميل استلم» ends it with no driver, driver can still be picked, fee off';
end $$;
rollback;

-- T54 — the branch corrects the order (37_prep_adjust.sql): real weight, replace from the products sheet, remove;
--        only from «ابدأ التجهيز» until the driver leaves, the one preparing it; totals follow; the call center sees it
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
insert into auth.users (id, email) values (gen_random_uuid(), 'pa54@cc.test'), (gen_random_uuid(), 'pb54@cc.test'), (gen_random_uuid(), 'c54@cc.test');
insert into public.cc_staff (user_id, display_name, role)
select id, case email when 'pa54@cc.test' then 'نادية' when 'pb54@cc.test' then 'كريم' else 'x' end,
       case when email like 'c54%' then 'call_center' else 'prep' end
  from auth.users where email in ('pa54@cc.test', 'pb54@cc.test', 'c54@cc.test');
insert into public.cc_agents (name) values ('موظف 54') on conflict do nothing;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare o public.cc_orders; begin
  o := public.cc_place_order((select id from public.cc_agents where name = 'موظف 54'), gen_random_uuid(),
         jsonb_build_object('name', 'عميل 54', 'phone', '01054545401'),
         jsonb_build_object('label', 'البيت', 'area_id', (select id from public.cc_delivery_areas where active order by name limit 1), 'street', 'ش 54'),
         '[{"sku": "T-101", "weight_grams": 500}, {"sku": "T-201", "qty": 2}, {"sku": "T-203", "qty": 1}]', null);
  perform set_config('cc.o54', o.id::text, true);
  perform set_config('cc.fee54', o.delivery_fee::text, true);
  if o.total <> 210 + 84 + 9 + o.delivery_fee then raise exception 'FAIL T54 setup total %', o.total; end if;
end $$;
reset role;
-- the call center cannot use it
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'c54@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  begin perform public.cc_prep_adjust(current_setting('cc.o54')::uuid, 1, 'جبنة رومي قديمة (تجريبي)', 'weight', 540); raise exception 'FAIL T54 call center';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'pa54@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  begin perform public.cc_prep_adjust(current_setting('cc.o54')::uuid, 1, 'جبنة رومي قديمة (تجريبي)', 'weight', 540); raise exception 'FAIL T54 before «ابدأ التجهيز»';
  exception when invalid_parameter_value then null; end;
  perform public.cc_set_stage(current_setting('cc.o54')::uuid, 'preparing');
end $$;
reset role;
-- the other prep person: «خده مني» first
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'pb54@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  begin perform public.cc_prep_adjust(current_setting('cc.o54')::uuid, 1, 'جبنة رومي قديمة (تجريبي)', 'weight', 540); raise exception 'FAIL T54 other prep';
  exception when invalid_parameter_value then null; end;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'pa54@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare r jsonb; fee numeric := current_setting('cc.fee54')::numeric; begin
  -- the screen was out of date (wrong product on that line) → refresh
  begin perform public.cc_prep_adjust(current_setting('cc.o54')::uuid, 1, 'صنف تاني', 'weight', 540); raise exception 'FAIL T54 stale';
  exception when invalid_parameter_value then null; end;
  begin perform public.cc_prep_adjust(current_setting('cc.o54')::uuid, 2, 'لبن كامل الدسم (تجريبي)', 'weight', 540); raise exception 'FAIL T54 weight on a piece';
  exception when invalid_parameter_value then null; end;
  -- 500 → 540 g at 420/kg: 210 → 226.80
  r := public.cc_prep_adjust(current_setting('cc.o54')::uuid, 1, 'جبنة رومي قديمة (تجريبي)', 'weight', 540);
  if (r->>'new_total')::numeric <> 226.80 + 84 + 9 + fee then raise exception 'FAIL T54 weight total %', r; end if;
  -- لبن ×2 → زبادي ×3 (9 each)
  r := public.cc_prep_adjust(current_setting('cc.o54')::uuid, 2, 'لبن كامل الدسم (تجريبي)', 'replace', null, 'T-203', 3);
  if (r->>'new_total')::numeric <> 226.80 + 27 + 9 + fee then raise exception 'FAIL T54 replace total %', r; end if;
  -- a weighed product needs a weight
  begin perform public.cc_prep_adjust(current_setting('cc.o54')::uuid, 3, 'زبادي طبيعي (تجريبي)', 'replace', null, 'T-104', 2); raise exception 'FAIL T54 replace by weight without weight';
  exception when invalid_parameter_value then null; end;
  -- زبادي ×1 → إسطنبولي 250 g at 160/kg = 40
  perform public.cc_prep_adjust(current_setting('cc.o54')::uuid, 3, 'زبادي طبيعي (تجريبي)', 'replace', 250, 'T-104');
  -- remove line 2 → the إسطنبولي becomes line 2
  r := public.cc_prep_adjust(current_setting('cc.o54')::uuid, 2, 'زبادي طبيعي (تجريبي)', 'remove');
  if (r->>'new_total')::numeric <> 226.80 + 40 + fee then raise exception 'FAIL T54 remove total %', r; end if;
  perform public.cc_prep_adjust(current_setting('cc.o54')::uuid, 2, 'جبنة إسطنبولي (تجريبي)', 'remove');
  begin perform public.cc_prep_adjust(current_setting('cc.o54')::uuid, 1, 'جبنة رومي قديمة (تجريبي)', 'remove'); raise exception 'FAIL T54 removed the last product';
  exception when invalid_parameter_value then null; end;
end $$;
reset role;
do $$ declare o public.cc_orders; begin
  select * into o from public.cc_orders where id::text = current_setting('cc.o54');
  if o.total <> 226.80 + o.delivery_fee or o.subtotal <> 226.80
     or (select count(*) from public.cc_order_items where order_id = o.id) <> 1
     or (select line_no from public.cc_order_items where order_id = o.id) <> 1 then
    raise exception 'FAIL T54 final order % %', o.subtotal, o.total;
  end if;
  if o.edit_count <> 0 then raise exception 'FAIL T54 shows as a call-center edit on the prep screen'; end if;
end $$;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'c54@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare a jsonb := public.cc_prep_adjustments(); b jsonb := public.cc_prep_adjustments(current_setting('cc.o54')::uuid); begin
  if jsonb_array_length(a) <> 5 or jsonb_array_length(b) <> 5 or a->0->>'by' <> 'نادية' or a->0->'change'->>'kind' <> 'weight'
     or a->1->'change'->>'to_name' <> 'زبادي طبيعي (تجريبي)' then
    raise exception 'FAIL T54 call center list %', a;
  end if;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'pa54@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
-- at the cashier: no corrections; back to «قيد التجهيز» → allowed again
do $$ begin
  perform public.cc_set_stage(current_setting('cc.o54')::uuid, 'at_cashier');
  begin perform public.cc_prep_adjust(current_setting('cc.o54')::uuid, 1, 'جبنة رومي قديمة (تجريبي)', 'weight', 600); raise exception 'FAIL T54 at the cashier';
  exception when invalid_parameter_value then null; end;
  perform public.cc_set_stage(current_setting('cc.o54')::uuid, 'preparing');
  perform public.cc_prep_adjust(current_setting('cc.o54')::uuid, 1, 'جبنة رومي قديمة (تجريبي)', 'weight', 560);
end $$;
reset role;
-- after the driver left: no more corrections
update public.cc_orders set stage = 'out', out_at = now() where id::text = current_setting('cc.o54');
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'pa54@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  begin perform public.cc_prep_adjust(current_setting('cc.o54')::uuid, 1, 'جبنة رومي قديمة (تجريبي)', 'weight', 600); raise exception 'FAIL T54 after out';
  exception when invalid_parameter_value then null; end;
  begin perform public.cc_prep_adjustments(); raise exception 'FAIL T54 prep reads the list';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS T54 التجهيز بيعدّل: الوزن الفعلي، تبديل من الشيت، شيل صنف — وهو «قيد التجهيز» بس (الكاشير: يرجع الأول)، الإجمالي مظبوط، الكول سنتر شايف';
end $$;
reset role;
rollback;

-- T55 — the call center corrects a customer's name (38_customer_name.sql); prep cannot; empty refused;
--        the next order carries the new name, a sent order keeps its own
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
insert into auth.users (id, email) values (gen_random_uuid(), 'c55@cc.test'), (gen_random_uuid(), 'p55@cc.test');
insert into public.cc_staff (user_id, display_name, role)
select id, 'x', case email when 'c55@cc.test' then 'call_center' else 'prep' end from auth.users where email in ('c55@cc.test', 'p55@cc.test');
insert into public.cc_agents (name) values ('موظف 55') on conflict do nothing;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare o public.cc_orders; begin
  o := public.cc_place_order((select id from public.cc_agents where name = 'موظف 55'), gen_random_uuid(),
         jsonb_build_object('name', 'اية محمد', 'phone', '01055555501'),
         jsonb_build_object('label', 'البيت', 'area_id', (select id from public.cc_delivery_areas where active order by name limit 1), 'street', 'ش 55'),
         '[{"sku": "T-201", "qty": 1}]', null);
  perform set_config('cc.c55', o.customer_id::text, true);
  perform set_config('cc.o55', o.id::text, true);
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'p55@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  begin perform public.cc_set_customer_name(current_setting('cc.c55')::uuid, 'آية محمد'); raise exception 'FAIL T55 prep';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'c55@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  begin perform public.cc_set_customer_name(current_setting('cc.c55')::uuid, '   '); raise exception 'FAIL T55 empty';
  exception when invalid_parameter_value then null; end;
  if public.cc_set_customer_name(current_setting('cc.c55')::uuid, '  آية محمد  ') <> 'آية محمد' then raise exception 'FAIL T55 trim'; end if;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare o public.cc_orders; begin
  o := public.cc_place_order((select id from public.cc_agents where name = 'موظف 55'), gen_random_uuid(),
         jsonb_build_object('id', current_setting('cc.c55')),
         jsonb_build_object('label', 'البيت', 'area_id', (select id from public.cc_delivery_areas where active order by name limit 1), 'street', 'ش 55'),
         '[{"sku": "T-201", "qty": 1}]', null);
  if o.customer_name <> 'آية محمد' then raise exception 'FAIL T55 next order %', o.customer_name; end if;
end $$;
reset role;
do $$ begin
  if (select customer_name from public.cc_orders where id::text = current_setting('cc.o55')) <> 'اية محمد' then raise exception 'FAIL T55 old order changed'; end if;
  raise notice 'PASS T55 تعديل اسم العميل: الكول سنتر بس، مش فاضي، الطلب الجاي بالاسم الجديد، القديم زي ما هو';
end $$;
rollback;

-- T56 — «نوع الطلب» (39_order_type.sql): a pickup order needs no address and has no fee, adds nothing to the
--        address book; edit switches pickup ⇄ delivery with the right fee; at the cashier it waits for the customer
--        by itself, cannot go to a driver, «العميل استلم» ends it; delivery orders unchanged
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
insert into auth.users (id, email) values (gen_random_uuid(), 'p56@cc.test'), (gen_random_uuid(), 'd56@cc.test');
insert into public.cc_staff (user_id, display_name, role) select id, 'تجهيز 56', 'prep' from auth.users where email = 'p56@cc.test';
select public.cc_driver_setup((select id from auth.users where email = 'd56@cc.test'), 'طيار 56', '01056565656');
select set_config('cc.d56', (select id::text from auth.users where email = 'd56@cc.test'), true);
insert into public.cc_agents (name) values ('موظف 56') on conflict do nothing;
select set_config('cc.area56', (select id::text from public.cc_delivery_areas where active and fee > 0 order by name limit 1), true);
select set_config('cc.fee56', (select fee::text from public.cc_delivery_areas where id::text = current_setting('cc.area56')), true);
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare o public.cc_orders; o2 public.cc_orders; rid uuid := gen_random_uuid(); fee numeric := current_setting('cc.fee56')::numeric; begin
  -- a new customer, pickup, no address at all
  o := public.cc_place_order((select id from public.cc_agents where name = 'موظف 56'), rid,
         jsonb_build_object('name', 'عميل 56', 'phone', '01056560001'), '{"pickup": true}', '[{"sku": "T-201", "qty": 2}]', null);
  if o.order_type <> 'pickup' or o.delivery_fee <> 0 or o.total <> 84 or o.area_id is not null or o.area_name <> 'استلام من الفرع' then
    raise exception 'FAIL T56 pickup order % % %', o.order_type, o.delivery_fee, o.total;
  end if;
  if (select count(*) from public.cc_addresses where customer_id = o.customer_id) <> 0 then raise exception 'FAIL T56 address book'; end if;
  -- same draft again → same order
  o2 := public.cc_place_order((select id from public.cc_agents where name = 'موظف 56'), rid,
         jsonb_build_object('name', 'عميل 56', 'phone', '01056560001'), '{"pickup": true}', '[{"sku": "T-201", "qty": 2}]', null);
  if o2.id <> o.id then raise exception 'FAIL T56 retry'; end if;
  perform set_config('cc.k56', o.id::text, true);
  -- pickup → delivery while editing: the area's fee comes back
  o := public.cc_edit_order((select id from public.cc_agents where name = 'موظف 56'), o.id,
         jsonb_build_object('label', 'البيت', 'area_id', current_setting('cc.area56'), 'street', 'ش 56'), '[{"sku": "T-201", "qty": 2}]', null);
  if o.order_type <> 'delivery' or o.delivery_fee <> fee or o.total <> 84 + fee or o.area_id::text <> current_setting('cc.area56')
     or o.street <> 'ش 56' or o.address_label <> 'البيت' or not (o.edit_changes @> '[{"kind": "order_type"}]') then
    raise exception 'FAIL T56 to delivery % % % %', o.order_type, o.delivery_fee, o.street, o.edit_changes;
  end if;
  -- delivery → pickup: fee 0
  o := public.cc_edit_order((select id from public.cc_agents where name = 'موظف 56'), o.id, '{"pickup": true}', '[{"sku": "T-201", "qty": 3}]', null);
  if o.order_type <> 'pickup' or o.delivery_fee <> 0 or o.total <> 126 or o.area_id is not null then raise exception 'FAIL T56 to pickup'; end if;
  -- items only (no address): stays pickup
  o := public.cc_edit_order((select id from public.cc_agents where name = 'موظف 56'), o.id, null, '[{"sku": "T-201", "qty": 1}]', null);
  if o.order_type <> 'pickup' or o.total <> 42 then raise exception 'FAIL T56 stays pickup'; end if;
  -- a delivery order is exactly as before
  o2 := public.cc_place_order((select id from public.cc_agents where name = 'موظف 56'), gen_random_uuid(),
         jsonb_build_object('name', 'عميل 56ب', 'phone', '01056560002'),
         jsonb_build_object('label', 'البيت', 'area_id', current_setting('cc.area56'), 'street', 'ش 56'), '[{"sku": "T-201", "qty": 1}]', null);
  if o2.order_type <> 'delivery' or o2.delivery_fee <> fee or o2.total <> 42 + fee then raise exception 'FAIL T56 delivery unchanged'; end if;
  -- delivery still needs an address
  begin
    perform public.cc_place_order((select id from public.cc_agents where name = 'موظف 56'), gen_random_uuid(),
         jsonb_build_object('name', 'عميل 56ج', 'phone', '01056560003'), '{}', '[{"sku": "T-201", "qty": 1}]', null);
    raise exception 'FAIL T56 delivery without address';
  exception when invalid_parameter_value then null; end;
end $$;
reset role;
-- the branch: at the cashier it waits for the customer by itself; no driver; «العميل استلم»
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'p56@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare o jsonb; begin
  perform public.cc_set_stage(current_setting('cc.k56')::uuid, 'preparing');
  perform public.cc_set_stage(current_setting('cc.k56')::uuid, 'at_cashier');
  select x into o from public.cc_prep_orders() x where x->>'id' = current_setting('cc.k56');
  if o->>'driver' <> 'استلام من الفرع' then raise exception 'FAIL T56 waits for the customer %', o->>'driver'; end if;
  begin perform public.cc_assign_driver(current_setting('cc.k56')::uuid, current_setting('cc.d56')::uuid); raise exception 'FAIL T56 driver for a pickup';
  exception when invalid_parameter_value then null; end;
  perform public.cc_pickup_done(current_setting('cc.k56')::uuid);
end $$;
reset role;
do $$ declare o public.cc_orders; begin
  select * into o from public.cc_orders where id::text = current_setting('cc.k56');
  if o.stage <> 'out' or (select delivered_at from public.cc_order_delivery where order_id = o.id) is null then raise exception 'FAIL T56 pickup done'; end if;
  if (select count(*) from public.cc_orders where order_type is null) > 0 then raise exception 'FAIL T56 old orders type'; end if;
  raise notice 'PASS T56 «نوع الطلب»: استلام من غير عنوان ولا رسوم، تعديل توصيل⇄استلام بالرسوم الصح، الكاشير مستني العميل، مفيش طيار، العميل استلم، التوصيل زي ما هو';
end $$;
rollback;

-- T57 — «تبديل» by the barcode's last digits (40_prep_find_product.sql): the prep account finds the product
--        (it still cannot read the whole list); fewer than 3 digits → nothing; anon / drivers refused
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
insert into auth.users (id, email) values (gen_random_uuid(), 'p57@cc.test');
insert into public.cc_staff (user_id, display_name, role) select id, 'x', 'prep' from auth.users where email = 'p57@cc.test';
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'p57@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare r jsonb; begin
  r := public.cc_prep_find_product('0201');
  if jsonb_array_length(r) <> 1 or r->0->>'sku' <> 'T-201' or (r->0->>'price')::numeric <> 42 or r->0->>'sold_by' <> 'unit' then raise exception 'FAIL T57 4 digits %', r; end if;
  r := public.cc_prep_find_product('101');
  if jsonb_array_length(r) <> 1 or r->0->>'sold_by' <> 'weight' then raise exception 'FAIL T57 weighed %', r; end if;
  if jsonb_array_length(public.cc_prep_find_product('01')) <> 0 then raise exception 'FAIL T57 two digits'; end if;
  if jsonb_array_length(public.cc_prep_find_product('999')) <> 0 then raise exception 'FAIL T57 no match'; end if;
  begin perform public.cc_list_products(null, 10); raise exception 'FAIL T57 prep reads the whole list';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS T57 تبديل بالباركود: التجهيز يلاقي الصنف بآخر الأرقام، من غير ما يقرا القايمة كلها';
end $$;
reset role;
rollback;

-- T58 — the branch's «العميل هيستلم من الفرع» takes the delivery fee off (41_pickup_fee.sql); a driver picked
--        after all brings the same fee back; the call center sees both; a call-center pickup order is unchanged
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
insert into auth.users (id, email) values (gen_random_uuid(), 'p58@cc.test'), (gen_random_uuid(), 'd58@cc.test'), (gen_random_uuid(), 'c58@cc.test');
insert into public.cc_staff (user_id, display_name, role) select id, 'تجهيز 58', 'prep' from auth.users where email = 'p58@cc.test';
insert into public.cc_staff (user_id, display_name, role) select id, 'x', 'call_center' from auth.users where email = 'c58@cc.test';
select public.cc_driver_setup((select id from auth.users where email = 'd58@cc.test'), 'طيار 58', '01058585858');
select set_config('cc.d58', (select id::text from auth.users where email = 'd58@cc.test'), true);
insert into public.cc_agents (name) values ('موظف 58') on conflict do nothing;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare o public.cc_orders; begin
  o := public.cc_place_order((select id from public.cc_agents where name = 'موظف 58'), gen_random_uuid(),
         jsonb_build_object('name', 'عميل 58', 'phone', '01058580001'),
         jsonb_build_object('label', 'البيت', 'area_id', (select id from public.cc_delivery_areas where active and fee > 0 order by name limit 1), 'street', 'ش 58'),
         '[{"sku": "T-201", "qty": 2}]', null);
  perform set_config('cc.o58', o.id::text, true);
  perform set_config('cc.fee58', o.delivery_fee::text, true);
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'p58@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  perform public.cc_set_stage(current_setting('cc.o58')::uuid, 'preparing');
  perform public.cc_set_stage(current_setting('cc.o58')::uuid, 'at_cashier');
  perform public.cc_set_pickup(current_setting('cc.o58')::uuid);
  perform public.cc_set_pickup(current_setting('cc.o58')::uuid);   -- twice: the fee goes once
end $$;
reset role;
do $$ declare o public.cc_orders; begin
  select * into o from public.cc_orders where id::text = current_setting('cc.o58');
  if o.delivery_fee <> 0 or o.total <> 84 then raise exception 'FAIL T58 fee off % %', o.delivery_fee, o.total; end if;
end $$;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'p58@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin perform public.cc_assign_driver(current_setting('cc.o58')::uuid, current_setting('cc.d58')::uuid); end $$;
reset role;
do $$ declare o public.cc_orders; begin
  select * into o from public.cc_orders where id::text = current_setting('cc.o58');
  if o.delivery_fee <> current_setting('cc.fee58')::numeric or o.total <> 84 + current_setting('cc.fee58')::numeric then
    raise exception 'FAIL T58 fee back % %', o.delivery_fee, o.total;
  end if;
end $$;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'c58@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare a jsonb := public.cc_prep_adjustments(current_setting('cc.o58')::uuid); begin
  if jsonb_array_length(a) <> 2 or a->0->'change'->>'kind' <> 'pickup_fee' or (a->0->>'new_total')::numeric <> 84
     or (a->1->>'new_total')::numeric <> 84 + current_setting('cc.fee58')::numeric then
    raise exception 'FAIL T58 call center sees it %', a;
  end if;
  raise notice 'PASS T58 استلام من الفرع من التجهيز: رسوم التوصيل اتشالت، رجعت لما اتختار طيار، والكول سنتر شايف الاتنين';
end $$;
reset role;
rollback;

-- T59 — «العملاء» edit (42_customer_edit.sql): name and numbers, a number of another customer refused with
--        his name; add / edit / hide an address (hidden, not deleted); prep cannot; old orders unchanged
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
insert into auth.users (id, email) values (gen_random_uuid(), 'c59@cc.test'), (gen_random_uuid(), 'p59@cc.test');
insert into public.cc_staff (user_id, display_name, role)
select id, 'x', case email when 'c59@cc.test' then 'call_center' else 'prep' end from auth.users where email in ('c59@cc.test', 'p59@cc.test');
insert into public.cc_agents (name) values ('موظف 59') on conflict do nothing;
select set_config('cc.area59', (select id::text from public.cc_delivery_areas where active order by name limit 1), true);
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare o public.cc_orders; begin
  o := public.cc_place_order((select id from public.cc_agents where name = 'موظف 59'), gen_random_uuid(),
         jsonb_build_object('name', 'عميل 59', 'phone', '01059590001'),
         jsonb_build_object('label', 'البيت', 'area_id', current_setting('cc.area59'), 'street', 'ش 59'), '[{"sku": "T-201", "qty": 1}]', null);
  perform set_config('cc.c59', o.customer_id::text, true);
  perform set_config('cc.o59', o.id::text, true);
  perform set_config('cc.a59', o.address_id::text, true);
  o := public.cc_place_order((select id from public.cc_agents where name = 'موظف 59'), gen_random_uuid(),
         jsonb_build_object('name', 'عميل تاني 59', 'phone', '01059590099'),
         jsonb_build_object('label', 'البيت', 'area_id', current_setting('cc.area59'), 'street', 'ش 59ب'), '[{"sku": "T-201", "qty": 1}]', null);
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'p59@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  begin perform public.cc_customer_update(current_setting('cc.c59')::uuid, 'x', '01059590001', null); raise exception 'FAIL T59 prep';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'c59@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare r jsonb; a uuid; begin
  -- another customer's number → refused, with his name
  begin perform public.cc_customer_update(current_setting('cc.c59')::uuid, 'عميل 59', '01059590001', '01059590099'); raise exception 'FAIL T59 duplicate';
  exception when unique_violation then
    if sqlerrm not like '%عميل تاني 59%' then raise exception 'FAIL T59 duplicate message %', sqlerrm; end if;
  end;
  begin perform public.cc_customer_update(current_setting('cc.c59')::uuid, 'عميل 59', '01059590001', '01059590001'); raise exception 'FAIL T59 same number';
  exception when invalid_parameter_value then null; end;
  r := public.cc_customer_update(current_setting('cc.c59')::uuid, ' آية 59 ', '01159590001', '01059590002');
  -- a number already shared with another customer from before does not block other changes
  reset role;
  update public.cc_customers set phone2 = '01059590002' where phone = '01059590099';
  set local role authenticated;
  perform public.cc_customer_update(current_setting('cc.c59')::uuid, 'آية 59 علي', '01159590001', '01059590002');
  if r->>'name' <> 'آية 59' or r->>'phone' <> '01159590001' or r->>'phone2' <> '01059590002' then raise exception 'FAIL T59 update %', r; end if;
  -- addresses: add, edit, hide
  a := public.cc_customer_address_save(current_setting('cc.c59')::uuid, null, 'الشغل', current_setting('cc.area59')::uuid, 'ش الشغل', 'office', 'الدور 3');
  perform public.cc_customer_address_save(current_setting('cc.c59')::uuid, a, 'الشغل', current_setting('cc.area59')::uuid, 'ش الشغل الجديد', null, null);
  begin perform public.cc_customer_address_save(current_setting('cc.c59')::uuid, null, '', current_setting('cc.area59')::uuid, 'ش', null, null); raise exception 'FAIL T59 empty label';
  exception when invalid_parameter_value then null; end;
  if not public.cc_customer_address_hide(current_setting('cc.a59')::uuid) then raise exception 'FAIL T59 hide'; end if;
  if public.cc_customer_address_hide(current_setting('cc.a59')::uuid) then raise exception 'FAIL T59 hide twice'; end if;
  begin perform public.cc_customer_address_save(current_setting('cc.c59')::uuid, current_setting('cc.a59')::uuid, 'x', current_setting('cc.area59')::uuid, 'ش', null, null); raise exception 'FAIL T59 edit hidden';
  exception when no_data_found then null; end;
  perform set_config('cc.a59b', a::text, true);
  -- the screens no longer read the hidden address
  if exists (select 1 from public.cc_addresses where id::text = current_setting('cc.a59')) then raise exception 'FAIL T59 hidden still read'; end if;
  if not exists (select 1 from public.cc_addresses where id = a) then raise exception 'FAIL T59 new address not read'; end if;
end $$;
reset role;
do $$ declare o public.cc_orders; begin
  if (select street from public.cc_addresses where id::text = current_setting('cc.a59b')) <> 'ش الشغل الجديد' then raise exception 'FAIL T59 edited'; end if;
  if (select hidden_at from public.cc_addresses where id::text = current_setting('cc.a59')) is null then raise exception 'FAIL T59 hidden'; end if;
  select * into o from public.cc_orders where id::text = current_setting('cc.o59');
  if o.customer_name <> 'عميل 59' or o.customer_phone <> '01059590001' or o.street <> 'ش 59' then raise exception 'FAIL T59 old order changed'; end if;
  raise notice 'PASS T59 تعديل العميل: الاسم والأرقام (رقم عميل تاني مرفوض باسمه)، العناوين إضافة/تعديل/إخفاء، الطلبات القديمة زي ما هي';
end $$;
rollback;

-- T60 — «الطلبات المغلقة» (43_board_closed.sql): a delivered order (driver «سلّمت») and a pickup the customer took
--        are listed for the call center; an order still out is not; prep cannot read it
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
insert into auth.users (id, email) values (gen_random_uuid(), 'c60@cc.test'), (gen_random_uuid(), 'p60@cc.test');
insert into public.cc_staff (user_id, display_name, role)
select id, 'x', case email when 'c60@cc.test' then 'call_center' else 'prep' end from auth.users where email in ('c60@cc.test', 'p60@cc.test');
insert into public.cc_agents (name) values ('موظف 60') on conflict do nothing;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare o public.cc_orders; i int; begin
  for i in 1..2 loop
    o := public.cc_place_order((select id from public.cc_agents where name = 'موظف 60'), gen_random_uuid(),
           jsonb_build_object('name', 'عميل 60-' || i, 'phone', '0106060600' || i),
           jsonb_build_object('label', 'البيت', 'area_id', (select id from public.cc_delivery_areas where active order by name limit 1), 'street', 'ش 60'),
           '[{"sku": "T-201", "qty": 1}]', null);
    perform set_config('cc.x' || i, o.id::text, true);
  end loop;
end $$;
reset role;
update public.cc_orders set stage = 'out', out_at = now() where id::text in (current_setting('cc.x1'), current_setting('cc.x2'));
insert into public.cc_order_delivery (order_id, delivered_at) values (current_setting('cc.x1')::uuid, now());
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'c60@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare r jsonb := public.cc_closed_orders(); begin
  if not exists (select 1 from jsonb_array_elements(r) x where x->>'order_id' = current_setting('cc.x1'))
     or exists (select 1 from jsonb_array_elements(r) x where x->>'order_id' = current_setting('cc.x2')) then
    raise exception 'FAIL T60 closed list %', r;
  end if;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'p60@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  begin perform public.cc_closed_orders(); raise exception 'FAIL T60 prep';
  exception when insufficient_privilege then null; end;
  raise notice 'PASS T60 الطلبات المغلقة: اللي اتسلّم بيظهر للكول سنتر، اللي لسه مع الطيار لأ';
end $$;
reset role;
rollback;

-- T61 — a new customer is saved before ordering (44_customer_early_save.sql): saved with his address; the same
--        number again → the same customer; an order later uses him (no second customer); black list refused; prep cannot
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
insert into auth.users (id, email) values (gen_random_uuid(), 'c61@cc.test'), (gen_random_uuid(), 'p61@cc.test');
insert into public.cc_staff (user_id, display_name, role)
select id, 'x', case email when 'c61@cc.test' then 'call_center' else 'prep' end from auth.users where email in ('c61@cc.test', 'p61@cc.test');
insert into public.cc_agents (name) values ('موظف 61') on conflict do nothing;
insert into public.cc_blocked_phones (phone, source) values ('01061610009', 'call_center');
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'p61@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  begin perform public.cc_customer_create('x', '01061610001'); raise exception 'FAIL T61 prep';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'c61@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare c jsonb; c2 jsonb; a uuid; begin
  c := public.cc_customer_create(' عميل 61 ', '01061610001', null);
  a := public.cc_customer_address_save((c->>'id')::uuid, null, 'البيت', (select id from public.cc_delivery_areas where active order by name limit 1), 'ش 61', null, null);
  c2 := public.cc_customer_create('عميل 61', '01061610001', null);
  if c2->>'id' <> c->>'id' or c->>'name' <> 'عميل 61' then raise exception 'FAIL T61 same number %', c2; end if;
  begin perform public.cc_customer_create('محظور', '01061610009'); raise exception 'FAIL T61 black list';
  exception when invalid_parameter_value then null; end;
  perform set_config('cc.c61', c->>'id', true);
  perform set_config('cc.a61', a::text, true);
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare o public.cc_orders; begin
  o := public.cc_place_order((select id from public.cc_agents where name = 'موظف 61'), gen_random_uuid(),
         jsonb_build_object('id', current_setting('cc.c61')), jsonb_build_object('id', current_setting('cc.a61')), '[{"sku": "T-201", "qty": 1}]', null);
  if o.customer_id::text <> current_setting('cc.c61') or o.address_id::text <> current_setting('cc.a61') then raise exception 'FAIL T61 order links'; end if;
end $$;
reset role;
do $$ begin
  if (select count(*) from public.cc_customers where phone = '01061610001') <> 1 then raise exception 'FAIL T61 two customers'; end if;
  if exists (select 1 from public.cc_customers where phone = '01061610009') then raise exception 'FAIL T61 blocked saved'; end if;
  raise notice 'PASS T61 العميل الجديد بيتسجل قبل الطلب: بعنوانه، نفس الرقم = نفس العميل، الطلب بعدها مربوط بيه، القائمة السوداء مرفوضة';
end $$;
rollback;

-- T62 — «سجل الطلبات» status choices (45_order_log_status.sql): «خرج مع الطيار» = out, not delivered;
--        «الطلبات المغلقة» = delivered; «جديد» and «ملغي» unchanged; count and total follow
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
insert into public.cc_agents (name) values ('موظف 62') on conflict do nothing;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare o public.cc_orders; i int; begin
  for i in 1..3 loop
    o := public.cc_place_order((select id from public.cc_agents where name = 'موظف 62'), gen_random_uuid(),
           jsonb_build_object('name', 'عميل 62-' || i, 'phone', '0106262620' || i),
           jsonb_build_object('label', 'البيت', 'area_id', (select id from public.cc_delivery_areas where active order by name limit 1), 'street', 'ش 62'),
           '[{"sku": "T-201", "qty": 1}]', null);
    perform set_config('cc.y' || i, o.id::text, true);
  end loop;
end $$;
reset role;
update public.cc_orders set stage = 'out', out_at = now() where id::text in (current_setting('cc.y1'), current_setting('cc.y2'));
insert into public.cc_order_delivery (order_id, delivered_at) values (current_setting('cc.y2')::uuid, now());
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare r jsonb; begin
  r := public.cc_order_log(now() - interval '1 hour', null, 'out', null, 'عميل 62', 50, 0);
  if (r->>'count')::int <> 1 or r->'ids'->>0 <> current_setting('cc.y1') then raise exception 'FAIL T62 out %', r; end if;
  r := public.cc_order_log(now() - interval '1 hour', null, 'closed', null, 'عميل 62', 50, 0);
  if (r->>'count')::int <> 1 or r->'ids'->>0 <> current_setting('cc.y2') or (r->>'sum')::numeric <= 0 then raise exception 'FAIL T62 closed %', r; end if;
  r := public.cc_order_log(now() - interval '1 hour', null, 'new', null, 'عميل 62', 50, 0);
  if (r->>'count')::int <> 3 then raise exception 'FAIL T62 new %', r; end if;
  r := public.cc_order_log(now() - interval '1 hour', null, null, null, 'عميل 62', 50, 0);
  if (r->>'count')::int <> 3 then raise exception 'FAIL T62 all %', r; end if;
  raise notice 'PASS T62 سجل الطلبات: خرج مع الطيار / الطلبات المغلقة، وجديد وملغي زي ما هم';
end $$;
reset role;
rollback;

-- T63 — the admin changes the driver (46_admin_change_driver.sql): admin only; on the cashier the name changes;
--        out → it leaves the wrong driver's lists and joins the right one's open trip (also when delivered;
--        his «رجع الفرع» on it goes); trips numbered again; same work day only; every change kept
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
insert into auth.users (id, email) values (gen_random_uuid(), 'drv63a@cc.test'), (gen_random_uuid(), 'drv63b@cc.test'), (gen_random_uuid(), 'cc63@cc.test');
select set_config('cc.da', (select id::text from auth.users where email = 'drv63a@cc.test'), true);
select set_config('cc.db', (select id::text from auth.users where email = 'drv63b@cc.test'), true);
select set_config('cc.c63', (select id::text from auth.users where email = 'cc63@cc.test'), true);
select public.cc_driver_setup(current_setting('cc.da')::uuid, 'طيار 63 غلط', '01063636361');
select public.cc_driver_setup(current_setting('cc.db')::uuid, 'طيار 63 صح', '01063636362');
insert into public.cc_staff (user_id, display_name, role) select id, 'x', 'call_center' from auth.users where email = 'cc63@cc.test';
insert into public.cc_agents (name) values ('موظف 63') on conflict do nothing;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare addr jsonb := jsonb_build_object('label', 'البيت', 'area_id', (select id from public.cc_delivery_areas where active order by name limit 1), 'street', 'ش 63');
  o public.cc_orders; i int; begin
  for i in 1..5 loop
    o := public.cc_place_order((select id from public.cc_agents where name = 'موظف 63'), gen_random_uuid(),
           jsonb_build_object('name', 'عميل 63-' || i, 'phone', '0106363630' || i), addr, '[{"sku": "T-201", "qty": 1}]', null);
    perform set_config('cc.o' || i, o.id::text, true);
  end loop;
end $$;
reset role;
select set_config('cc.ta', gen_random_uuid()::text, true);
select set_config('cc.tb', gen_random_uuid()::text, true);
update public.cc_orders set stage = 'out', driver_user_id = current_setting('cc.da')::uuid, driver = 'طيار 63 غلط', out_at = now(),
       trip_id = current_setting('cc.ta')::uuid, trip_seq = case when id::text = current_setting('cc.o1') then 1 else 2 end, trip_size = 2
 where id::text in (current_setting('cc.o1'), current_setting('cc.o2'));
update public.cc_orders set stage = 'out', driver_user_id = current_setting('cc.db')::uuid, driver = 'طيار 63 صح', out_at = now(),
       trip_id = current_setting('cc.tb')::uuid, trip_seq = 1, trip_size = 1 where id::text = current_setting('cc.o3');
update public.cc_orders set stage = 'at_cashier', driver_user_id = current_setting('cc.da')::uuid, driver = 'طيار 63 غلط', assigned_at = now()
 where id::text = current_setting('cc.o4');
update public.cc_orders set stage = 'out', driver_user_id = current_setting('cc.da')::uuid, driver = 'طيار 63 غلط', out_at = now() - interval '2 days',
       trip_id = gen_random_uuid(), trip_seq = 1, trip_size = 1 where id::text = current_setting('cc.o5');
-- the wrong driver delivered o2 and came back
insert into public.cc_order_delivery (order_id, delivered_at, returned_at, returned_by_name) values (current_setting('cc.o2')::uuid, now(), now(), 'طيار 63 غلط');
-- the call center cannot
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'cc63@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  begin perform public.cc_admin_change_driver(current_setting('cc.o1')::uuid, current_setting('cc.db')::uuid); raise exception 'FAIL T63 call center';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare o public.cc_orders; begin
  -- on the cashier: only the name
  if public.cc_admin_change_driver(current_setting('cc.o4')::uuid, current_setting('cc.db')::uuid) is null then raise exception 'FAIL T63 label'; end if;
  select * into o from public.cc_orders where id = current_setting('cc.o4')::uuid;
  if o.stage <> 'at_cashier' or o.driver_user_id::text <> current_setting('cc.db') or o.trip_id is not null then raise exception 'FAIL T63 cashier %', o; end if;
  begin perform public.cc_admin_change_driver(current_setting('cc.o4')::uuid, current_setting('cc.db')::uuid); raise exception 'FAIL T63 same driver';
  exception when invalid_parameter_value then null; end;
  begin perform public.cc_admin_change_driver(current_setting('cc.o5')::uuid, current_setting('cc.db')::uuid); raise exception 'FAIL T63 old day';
  exception when invalid_parameter_value then null; end;
  begin perform public.cc_admin_change_driver(current_setting('cc.o1')::uuid, current_setting('cc.c63')::uuid); raise exception 'FAIL T63 not a driver';
  exception when invalid_parameter_value then null; end;
  -- out: joins the right driver's open trip
  perform public.cc_admin_change_driver(current_setting('cc.o1')::uuid, current_setting('cc.db')::uuid);
  select * into o from public.cc_orders where id = current_setting('cc.o1')::uuid;
  if o.driver_user_id::text <> current_setting('cc.db') or o.trip_id::text <> current_setting('cc.tb') or o.trip_seq <> 2 or o.trip_size <> 2 or o.stage <> 'out' then
    raise exception 'FAIL T63 out %', o;
  end if;
  if (select trip_size from public.cc_orders where id = current_setting('cc.o3')::uuid) <> 2
     or (select array[trip_seq, trip_size] from public.cc_orders where id = current_setting('cc.o2')::uuid) <> array[1, 1] then
    raise exception 'FAIL T63 trips numbered again';
  end if;
  -- delivered: moves too, and the wrong driver's «رجع الفرع» on it goes (the right one is still out)
  perform public.cc_admin_change_driver(current_setting('cc.o2')::uuid, current_setting('cc.db')::uuid);
  if public.cc_order_driver_changes(current_setting('cc.o2')::uuid)->0->>'stage' <> 'delivered' then raise exception 'FAIL T63 stage'; end if;
end $$;
reset role;
do $$ begin
  if (select returned_at from public.cc_order_delivery where order_id = current_setting('cc.o2')::uuid) is not null
     or (select delivered_at from public.cc_order_delivery where order_id = current_setting('cc.o2')::uuid) is null
     or (select count(*) from public.cc_orders where trip_id = current_setting('cc.tb')::uuid and trip_size = 3) <> 3 then
    raise exception 'FAIL T63 delivered';
  end if;
end $$;
set local role authenticated;
do $$ begin
  if jsonb_array_length(public.cc_order_driver_changes(current_setting('cc.o1')::uuid)) <> 1
     or public.cc_order_driver_changes(current_setting('cc.o1')::uuid)->0->>'from' <> 'طيار 63 غلط' then
    raise exception 'FAIL T63 kept %', public.cc_order_driver_changes(current_setting('cc.o1')::uuid);
  end if;
end $$;
reset role;
-- the drivers' screens
select set_config('request.jwt.claims', json_build_object('sub', current_setting('cc.da'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare r jsonb := public.cc_driver_orders(); begin
  if jsonb_array_length(r->'mine') <> 0 or jsonb_array_length(r->'today') <> 0 or jsonb_array_length(r->'ready') <> 0 then
    raise exception 'FAIL T63 wrong driver still sees %', r;
  end if;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', current_setting('cc.db'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare r jsonb := public.cc_driver_orders(); begin
  if jsonb_array_length(r->'mine') <> 3 or jsonb_array_length(r->'today') <> 3 or jsonb_array_length(r->'ready') <> 1 then
    raise exception 'FAIL T63 right driver sees %', r;
  end if;
  raise notice 'PASS T63 تغيير الطيار: الأدمن بس، على الكاشير الاسم بس، اللي خرج يروح للطيار الصح في مشواره (حتى لو اتسلّم)، نفس يوم الشغل، والتغيير متسجل';
end $$;
reset role;
rollback;

-- T64 — «الحضور» (47_attendance.sql): call center only; start twice = same shift; end; end with none refused;
--        a forgotten shift of an earlier day closes at the end of its day («مقفلش»); the admin's page:
--        orders in the shift, «برا الشيفت», «اشتغل من غير بصمة», who is working now; others refused
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
insert into auth.users (id, email) values (gen_random_uuid(), 'att1@cc.test'), (gen_random_uuid(), 'att2@cc.test'), (gen_random_uuid(), 'att3@cc.test');
insert into public.cc_staff (user_id, display_name, role) select id, 'موظف ' || email, 'call_center' from auth.users where email like 'att_@cc.test';
select set_config('cc.u1', (select id::text from auth.users where email = 'att1@cc.test'), true);
select set_config('cc.u2', (select id::text from auth.users where email = 'att2@cc.test'), true);
select set_config('cc.u3', (select id::text from auth.users where email = 'att3@cc.test'), true);
insert into public.cc_agents (name) values ('موظف 64') on conflict do nothing;
-- u2 forgot to end a shift two days ago
insert into public.cc_shifts (user_id, start_at) values (current_setting('cc.u2')::uuid, public.cc_work_day_start() - interval '2 days' + interval '8 hours');
-- u1: an order before the shift (outside), punch in, an order inside, punch out
select set_config('request.jwt.claims', json_build_object('sub', current_setting('cc.u1'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare a jsonb; b jsonb; o public.cc_orders; begin
  o := public.cc_place_order((select id from public.cc_agents where name = 'موظف 64'), gen_random_uuid(),
         jsonb_build_object('name', 'عميل 64-1', 'phone', '01064646401'),
         jsonb_build_object('label', 'البيت', 'area_id', (select id from public.cc_delivery_areas where active order by name limit 1), 'street', 'ش 64'),
         '[{"sku": "T-201", "qty": 1}]', null);
  perform set_config('cc.before', o.id::text, true);
  if public.cc_shift_mine() is not null then raise exception 'FAIL T64 nothing yet'; end if;
  a := public.cc_shift_start();
  b := public.cc_shift_start();                                   -- double tap
  if a->>'start_at' is null or a->>'start_at' <> b->>'start_at' or public.cc_shift_mine()->>'start_at' <> a->>'start_at' then raise exception 'FAIL T64 start % %', a, b; end if;
  o := public.cc_place_order((select id from public.cc_agents where name = 'موظف 64'), gen_random_uuid(),
         jsonb_build_object('name', 'عميل 64-2', 'phone', '01064646402'),
         jsonb_build_object('label', 'البيت', 'area_id', (select id from public.cc_delivery_areas where active order by name limit 1), 'street', 'ش 64'),
         '[{"sku": "T-201", "qty": 1}]', null);
  b := public.cc_shift_end();
  if b->>'end_at' is null or public.cc_shift_mine() is not null then raise exception 'FAIL T64 end %', b; end if;
  begin perform public.cc_shift_end(); raise exception 'FAIL T64 end twice';
  exception when invalid_parameter_value then null; end;
  begin perform public.cc_attendance(current_date, current_date); raise exception 'FAIL T64 call center reads the page';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
-- the order before the shift: made a little earlier (times inside one transaction are equal)
update public.cc_orders set created_at = created_at - interval '1 minute' where id::text = current_setting('cc.before');
update public.cc_shifts set start_at = start_at - interval '30 seconds' where user_id = current_setting('cc.u1')::uuid;
-- u2 starts today: the forgotten one is closed at the end of its day
select set_config('request.jwt.claims', json_build_object('sub', current_setting('cc.u2'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin perform public.cc_shift_start(); end $$;
reset role;
do $$ begin
  if (select count(*) from public.cc_shifts where user_id = current_setting('cc.u2')::uuid) <> 2
     or (select count(*) from public.cc_shifts where user_id = current_setting('cc.u2')::uuid and auto_closed
           and end_at = public.cc_work_day_from(public.cc_work_day_of(start_at) + 1)) <> 1 then
    raise exception 'FAIL T64 forgotten shift';
  end if;
end $$;
-- u3 makes an order without punching in
select set_config('request.jwt.claims', json_build_object('sub', current_setting('cc.u3'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  perform public.cc_place_order((select id from public.cc_agents where name = 'موظف 64'), gen_random_uuid(),
         jsonb_build_object('name', 'عميل 64-3', 'phone', '01064646403'),
         jsonb_build_object('label', 'البيت', 'area_id', (select id from public.cc_delivery_areas where active order by name limit 1), 'street', 'ش 64'),
         '[{"sku": "T-201", "qty": 1}]', null);
end $$;
reset role;
-- the admin cannot punch; reads the page
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare r jsonb; x jsonb; d date := public.cc_work_day_of(now()); begin
  begin perform public.cc_shift_start(); raise exception 'FAIL T64 admin punches';
  exception when insufficient_privilege then null; end;
  begin perform public.cc_attendance(d, d + 200); raise exception 'FAIL T64 range';
  exception when invalid_parameter_value then null; end;
  r := public.cc_attendance(d - 2, d);
  select e into x from jsonb_array_elements(r->'rows') e where e->>'user_id' = current_setting('cc.u1');
  if x is null or (x->>'orders')::int <> 1 or (x->>'outside')::int <> 1 or (x->>'open')::boolean or x->>'end_at' is null or (x->>'no_punch')::boolean then
    raise exception 'FAIL T64 u1 row %', x;
  end if;
  select e into x from jsonb_array_elements(r->'rows') e where e->>'user_id' = current_setting('cc.u3');
  if x is null or not (x->>'no_punch')::boolean or (x->>'outside')::int <> 1 then raise exception 'FAIL T64 no punch %', x; end if;
  if (select count(*) from jsonb_array_elements(r->'rows') e where e->>'user_id' = current_setting('cc.u2')) <> 2
     or (select count(*) from jsonb_array_elements(r->'rows') e where e->>'user_id' = current_setting('cc.u2') and (e->>'auto_closed')::boolean) <> 1
     or (select count(*) from jsonb_array_elements(r->'rows') e where e->>'user_id' = current_setting('cc.u2') and (e->>'open')::boolean) <> 1 then
    raise exception 'FAIL T64 u2 rows %', r->'rows';
  end if;
  select e into x from jsonb_array_elements(r->'now') e where e->>'user_id' = current_setting('cc.u2');
  if x->>'start_at' is null then raise exception 'FAIL T64 u2 working now %', x; end if;
  select e into x from jsonb_array_elements(r->'now') e where e->>'user_id' = current_setting('cc.u1');
  if x->>'start_at' is not null or x->>'last_end' is null then raise exception 'FAIL T64 u1 now %', x; end if;
  -- an earlier period: only the forgotten shift
  r := public.cc_attendance(d - 2, d - 2);
  if jsonb_array_length(r->'rows') <> 1 or not (r->'rows'->0->>'auto_closed')::boolean then raise exception 'FAIL T64 day before %', r->'rows'; end if;
  raise notice 'PASS T64 الحضور: الكول سنتر بس يبصم، دوستين = شيفت واحد، اللي نسي يقفل يتقفل آخر يومه، صفحة الأدمن (في الشيفت / برا الشيفت / من غير بصمة / شغال دلوقتي)';
end $$;
reset role;
rollback;

-- T65 — «خصم» و«بدون رسوم توصيل» (48_order_adjust.sql): call center / admin only, until «على الكاشير»; a percent is taken from
--        the items only; the total follows a weight correction; clearing brings the fee and the total back; same call twice = no change;
--        wrong values refused; the branch's list says what was taken off
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
insert into auth.users (id, email) values (gen_random_uuid(), 'pa65@cc.test'), (gen_random_uuid(), 'c65@cc.test');
insert into public.cc_staff (user_id, display_name, role)
select id, case when email like 'pa65%' then 'نادية' else 'x' end, case when email like 'c65%' then 'call_center' else 'prep' end
  from auth.users where email in ('pa65@cc.test', 'c65@cc.test');
insert into public.cc_agents (name) values ('موظف 65') on conflict do nothing;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare o public.cc_orders; begin
  o := public.cc_place_order((select id from public.cc_agents where name = 'موظف 65'), gen_random_uuid(),
         jsonb_build_object('name', 'عميل 65', 'phone', '01065656501'),
         jsonb_build_object('label', 'البيت', 'area_id', (select id from public.cc_delivery_areas where active order by name limit 1), 'street', 'ش 65'),
         '[{"sku": "T-101", "weight_grams": 500}, {"sku": "T-201", "qty": 2}]', null);
  perform set_config('cc.o65', o.id::text, true);
  perform set_config('cc.fee65', o.delivery_fee::text, true);
  if o.subtotal <> 294 or o.total <> 294 + o.delivery_fee then raise exception 'FAIL T65 setup %', o.total; end if;
end $$;
reset role;
-- the branch cannot
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'pa65@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  begin perform public.cc_set_order_adjust(current_setting('cc.o65')::uuid, true, 'percent', 10); raise exception 'FAIL T65 prep sets a discount';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
-- the call center: no fee + 10% of the items (not of the fee)
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'c65@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare r jsonb; r2 jsonb; fee numeric := current_setting('cc.fee65')::numeric; begin
  begin perform public.cc_set_order_adjust(current_setting('cc.o65')::uuid, false, 'percent', 120); raise exception 'FAIL T65 over 100 percent';
  exception when invalid_parameter_value then null; end;
  begin perform public.cc_set_order_adjust(current_setting('cc.o65')::uuid, false, 'amount', 500); raise exception 'FAIL T65 more than the items';
  exception when invalid_parameter_value then null; end;
  begin perform public.cc_set_order_adjust(current_setting('cc.o65')::uuid, false, 'x', 5); raise exception 'FAIL T65 unknown kind';
  exception when invalid_parameter_value then null; end;
  r := public.cc_set_order_adjust(current_setting('cc.o65')::uuid, true, 'percent', 10);
  if (r->>'total')::numeric <> 264.60 or (r->>'discount_amount')::numeric <> 29.40 or (r->>'delivery_fee')::numeric <> 0
     or (r->>'fee_removed')::numeric <> fee then raise exception 'FAIL T65 set %', r; end if;
  r2 := public.cc_set_order_adjust(current_setting('cc.o65')::uuid, true, 'percent', 10);   -- again: nothing changes
  if r2 <> r then raise exception 'FAIL T65 twice % %', r, r2; end if;
end $$;
reset role;
do $$ declare o public.cc_orders; begin
  select * into o from public.cc_orders where id = current_setting('cc.o65')::uuid;
  if o.adjust_by is null or o.adjust_at is null or o.total <> 264.60 then raise exception 'FAIL T65 who and when %', o; end if;
end $$;
-- the branch corrects the weight: 500 → 540 g (210 → 226.80); the 10% follows the items
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'pa65@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare l jsonb; begin
  perform public.cc_set_stage(current_setting('cc.o65')::uuid, 'preparing');
  perform public.cc_prep_adjust(current_setting('cc.o65')::uuid, 1, 'جبنة رومي قديمة (تجريبي)', 'weight', 540);
  select x into l from public.cc_prep_orders() x where x->>'id' = current_setting('cc.o65');
  if (l->>'fee_removed')::numeric <> current_setting('cc.fee65')::numeric or l->>'discount_kind' <> 'percent'
     or (l->>'discount_amount')::numeric <> 31.08 then raise exception 'FAIL T65 the branch list %', l; end if;
end $$;
reset role;
do $$ begin
  if (select total from public.cc_orders where id = current_setting('cc.o65')::uuid) <> 279.72 then raise exception 'FAIL T65 total after the weight'; end if;
end $$;
-- clearing: the fee and the total come back
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'c65@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare r jsonb; fee numeric := current_setting('cc.fee65')::numeric; begin
  r := public.cc_set_order_adjust(current_setting('cc.o65')::uuid, false, null, null);
  if (r->>'total')::numeric <> 310.80 + fee or (r->>'delivery_fee')::numeric <> fee or (r->>'fee_removed')::numeric <> 0
     or r->>'discount_kind' is not null then raise exception 'FAIL T65 clear %', r; end if;
  r := public.cc_set_order_adjust(current_setting('cc.o65')::uuid, true, 'amount', 50);
  if (r->>'total')::numeric <> 260.80 then raise exception 'FAIL T65 amount %', r; end if;
end $$;
reset role;
do $$ begin
  if (select adjust_by from public.cc_orders where id = current_setting('cc.o65')::uuid) is null then raise exception 'FAIL T65 who again'; end if;
end $$;
-- at the cashier: no more
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'pa65@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin perform public.cc_set_stage(current_setting('cc.o65')::uuid, 'at_cashier'); end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'c65@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  begin perform public.cc_set_order_adjust(current_setting('cc.o65')::uuid, false, null, null); raise exception 'FAIL T65 at the cashier';
  exception when invalid_parameter_value then null; end;
  raise notice 'PASS T65 خصم وبدون رسوم: الكول سنتر بس، النسبة من الأصناف، الإجمالي بيتبع الوزن، المسح بيرجّع الرسوم، قائمة التجهيز، لحد الكاشير';
end $$;
reset role;
rollback;

-- T66 — «إعادة فتح الطلب» (49_reopen_order.sql): call center / admin only; a cancelled order comes back «جديد» with its number, items and
--        price; the branch starts again (no taker, no driver, no times); only before the driver left, only the same working day;
--        a not-cancelled order refused; the branch's list says «اتفتح تاني»; the history keeps it
begin;
do $$ begin
  if coalesce(obj_description(to_regclass('public.products_master'), 'pg_class'), '') not like 'CC_TEST_STUB%' then raise exception 'STOP: ده مش المشروع التجريبي (مفيش علامة CC_TEST_STUB). مفيش أي تغيير اتعمل.'; end if;
end $$;
insert into auth.users (id, email) values (gen_random_uuid(), 'pa66@cc.test'), (gen_random_uuid(), 'c66@cc.test'), (gen_random_uuid(), 'dr66@cc.test');
insert into public.cc_staff (user_id, display_name, role)
select id, case when email like 'pa66%' then 'نادية' else 'x' end, case when email like 'c66%' then 'call_center' else 'prep' end
  from auth.users where email in ('pa66@cc.test', 'c66@cc.test');
select public.cc_driver_setup((select id from auth.users where email = 'dr66@cc.test'), 'طيار 66', '01066666666');
select set_config('cc.dr66', (select id::text from auth.users where email = 'dr66@cc.test'), true);
insert into public.cc_agents (name) values ('موظف 66') on conflict do nothing;
select set_config('cc.agent66', (select id::text from public.cc_agents where name = 'موظف 66'), true);
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'staff@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare o public.cc_orders; i int; begin
  for i in 1..3 loop
    o := public.cc_place_order(current_setting('cc.agent66')::uuid, gen_random_uuid(),
           jsonb_build_object('name', 'عميل 66-' || i, 'phone', '0106666660' || i),
           jsonb_build_object('label', 'البيت', 'area_id', (select id from public.cc_delivery_areas where active order by name limit 1), 'street', 'ش 66'),
           '[{"sku": "T-201", "qty": 2}]', null);
    perform set_config('cc.o' || i, o.id::text, true);
    perform set_config('cc.t' || i, o.total::text, true);
  end loop;
end $$;
reset role;
-- o1: the branch took it and put it at the cashier with a driver, then the call center cancelled it
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'pa66@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  perform public.cc_set_stage(current_setting('cc.o1')::uuid, 'preparing');
  perform public.cc_set_stage(current_setting('cc.o1')::uuid, 'at_cashier');
  perform public.cc_assign_driver(current_setting('cc.o1')::uuid, current_setting('cc.dr66')::uuid);
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'c66@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  perform public.cc_cancel_order_as(current_setting('cc.agent66')::uuid, current_setting('cc.o1')::uuid, 'العميل لغى');
  perform public.cc_cancel_order_as(current_setting('cc.agent66')::uuid, current_setting('cc.o2')::uuid, 'العميل لغى');
  perform public.cc_cancel_order_as(current_setting('cc.agent66')::uuid, current_setting('cc.o3')::uuid, 'العميل لغى');
  -- not cancelled order: refused (o3 is cancelled; use a fresh check on a live one below)
end $$;
reset role;
-- o2: cancelled yesterday (the working day is over); o3: the driver had left before the cancellation
update public.cc_orders set cancelled_at = cancelled_at - interval '30 hours' where id::text = current_setting('cc.o2');
update public.cc_orders set stage = 'out', out_at = now() where id::text = current_setting('cc.o3');
-- the branch cannot
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'pa66@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ begin
  begin perform public.cc_reopen_order(current_setting('cc.o1')::uuid, current_setting('cc.agent66')::uuid); raise exception 'FAIL T66 prep reopens';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'c66@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare r jsonb; l jsonb; o public.cc_orders; begin
  begin perform public.cc_reopen_order(current_setting('cc.o2')::uuid, current_setting('cc.agent66')::uuid); raise exception 'FAIL T66 another day';
  exception when invalid_parameter_value then null; end;
  begin perform public.cc_reopen_order(current_setting('cc.o3')::uuid, current_setting('cc.agent66')::uuid); raise exception 'FAIL T66 the driver left';
  exception when invalid_parameter_value then null; end;
  begin perform public.cc_reopen_order(current_setting('cc.o1')::uuid, gen_random_uuid()); raise exception 'FAIL T66 no name';
  exception when invalid_parameter_value then null; end;
  r := public.cc_reopen_order(current_setting('cc.o1')::uuid, current_setting('cc.agent66')::uuid);
  if r->>'status' <> 'new' or r->>'stage' <> 'new' then raise exception 'FAIL T66 reopen %', r; end if;
  begin perform public.cc_reopen_order(current_setting('cc.o1')::uuid, current_setting('cc.agent66')::uuid); raise exception 'FAIL T66 not cancelled';
  exception when invalid_parameter_value then null; end;
end $$;
reset role;
do $$ declare o public.cc_orders; begin
  select * into o from public.cc_orders where id = current_setting('cc.o1')::uuid;
  if o.status <> 'new' or o.stage <> 'new' or o.cancelled_at is not null or o.cancel_reason is not null
     or o.prep_user_id is not null or o.driver_user_id is not null or o.driver is not null or o.at_cashier_at is not null or o.preparing_at is not null
     or o.reopened_at is null or o.reopened_by_name <> 'موظف 66' or o.reopen_count <> 1
     or o.total <> current_setting('cc.t1')::numeric then raise exception 'FAIL T66 the order %', o; end if;
  if (select count(*) from public.cc_order_events where order_id = o.id and status = 'new' and reason = 'reopened') <> 1
     or (select count(*) from public.cc_order_events where order_id = o.id and status = 'cancelled') <> 1 then raise exception 'FAIL T66 history'; end if;
end $$;
-- the branch sees it again, as reopened
select set_config('request.jwt.claims', json_build_object('sub', (select id from auth.users where email = 'pa66@cc.test'), 'role', 'authenticated')::text, true);
set local role authenticated;
do $$ declare l jsonb; begin
  select x into l from public.cc_prep_orders() x where x->>'id' = current_setting('cc.o1');
  if l is null or l->>'status' <> 'new' or l->>'stage' <> 'new' or l->>'reopened_by' <> 'موظف 66' or l->>'reopened_at' is null then
    raise exception 'FAIL T66 the branch list %', l;
  end if;
  perform public.cc_set_stage(current_setting('cc.o1')::uuid, 'preparing');   -- starts again
  raise notice 'PASS T66 إعادة فتح الطلب: الكول سنتر والأدمن بس، يرجع جديد بنفس السعر، التجهيز يبدأ من الأول، قبل خروج الطيار ونفس اليوم بس، وبيظهر للتجهيز كمفتوح تاني';
end $$;
reset role;
rollback;
