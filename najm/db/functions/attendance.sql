-- نجم أبو الفضل — البصمة من شيت الحضور الشهري (التحديث اليومي من الـ Drive)
-- الداخل: من كل موظف 4 حاجات بس لكل يوم {code, day, shift, in, leave} — مفيش أي فلوس أو جزاءات بتدخل هنا

-- وقت زي «8:00 AM» أو «8:00 ص» أو «17:30» ← دقايق من نص الليل
create or replace function public.najm_tmin(t text)
returns int language sql immutable set search_path = public as $$
  select case when m is null then null
              else (case when t ~* '(pm|م)' and m[1]::int < 12 then m[1]::int + 12
                         when t ~* '(am|ص)' and m[1]::int = 12 then 0 else m[1]::int end) * 60 + m[2]::int end
  from (select regexp_match(coalesce(t, ''), '(\d{1,2}):(\d{2})') m) x;
$$;

-- الشهر النهائي: اتعتمد من مدير التشغيل (settings.monthsFinal) أو عدّى يوم monthFinalDay (2: بحد أقصى يوم 1) من الشهر اللي بعده
create or replace function public.najm_month_final(p_m text)
returns boolean language sql stable set search_path = public as $$
  select exists (select 1 from najm_settings s where s.id = 1 and s.data->'monthsFinal' ? p_m)
      or (now() at time zone 'Africa/Cairo')::date >= ((p_m || '-01')::date + interval '1 month'
            + (coalesce((select (data->>'monthFinalDay')::int from najm_settings where id = 1), 2) - 1) * interval '1 day')::date;
$$;

-- الحكم لكل يوم (نفس قواعد التطبيق): إجازة مكتوبة ← إجازة · بصمة ← في ميعاده / تأخير بسيط / كبير من ميعاد ورديته الحقيقي
-- (السماح والتأخير البسيط من الإعدادات) · من غير بصمة ولا إجازة ← راحة لو مخططة في جدول الراحات (najm_leave_plan) وغياب لو لأ، ولو الموظف مالوش جدول في الشهر: أول يوم في الأسبوع (من السبت) راحة والباقي غياب
-- الأيام اللي بعد آخر بصمة في الملف بتتشال · التعديل اليدوي (att_src = manual) مبيتكتبش فوقه
create or replace function public.najm_att_sync_rows(p_rows jsonb, p_file text, p_keep_time boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare cfg jsonb; grace int; latemax int; vlatemax int; woff int; moff int; mfrom date; lastd date; n int; skipped int; unk text[]; d1 date; done_today boolean; chg int; chs jsonb; avgn numeric; lastn int; partial boolean; frz int;
  today date := (now() at time zone 'Africa/Cairo')::date;
begin
  select data into cfg from najm_settings where id = 1;
  grace := coalesce((cfg->>'graceMin')::int, 10);
  latemax := coalesce((cfg->>'lateMax')::int, 30);
  vlatemax := coalesce(nullif(cfg->>'vlateMax', '')::int, 60);   -- بعده: «فوق الحد» (حاضر من غير نجوم بصمة)
  woff := coalesce((cfg->'ruleVersions'->-1->'rules'->>'weeklyOff')::int, (cfg->>'weeklyOff')::int, 1);
  mfrom := coalesce(nullif(cfg->>'monthlyOffFrom', '')::date, date '2026-12-01');   -- من أنهي يوم قاعدة «4 أيام راحة في الشهر» للي من غير جدول
  moff := coalesce((cfg->'ruleVersions'->-1->'rules'->>'monthlyOff')::int, (cfg->>'monthlyOff')::int, 4);   -- موظف من غير جدول راحات: أول 4 أيام فاضية في الشهر راحة والزيادة غياب (من ديسمبر 2026)
  create temp table _r on commit drop as
    select x->>'code' as code, (x->>'day')::date as day, nullif(trim(x->>'shift'), '') as shift, nullif(trim(x->>'in'), '') as tin, nullif(trim(x->>'leave'), '') as leave,
           coalesce(x->>'raw', concat_ws('|', trim(x->>'shift'), trim(x->>'in'), trim(x->>'leave'))) as raw,
           nullif(x->>'tr', '')::int as tr, nullif(x->>'to', '')::int as tout
    from jsonb_array_elements(p_rows) x where (x->>'day') ~ '^\d{4}-\d{2}-\d{2}$';
  select least(max(day), today) into lastd from _r where public.najm_tmin(tin) is not null;
  if lastd is null then return jsonb_build_object('saved', 0, 'note', 'مفيش بصمات في الملف'); end if;
  -- آخر يوم في الشيت لو عدد اللي بصموا فيه أقل من 60% من متوسط الأسبوع اللي قبله (والنهارده عدّى) ← الشيت لسه ما اتكملش:
  -- اللي مابصمش فيه مبيتحسبش غياب ولا راحة لحد ما الشيت يتحدّث (التحديث الجاي بيكمّل من هنا)
  select coalesce(avg(c), 0) into avgn from (select count(distinct code) c from _r where day < lastd and day >= lastd - 7 and public.najm_tmin(tin) is not null group by day) z;
  select count(distinct code) into lastn from _r where day = lastd and public.najm_tmin(tin) is not null;
  partial := lastd < today and avgn > 0 and lastn < 0.6 * avgn;
  select array_agg(distinct code) into unk from _r r where not exists (select 1 from najm_employees e where e.code = r.code and e.active)
    and (public.najm_tmin(r.tin) is not null or r.leave is not null);
  -- النهارده بيتحسب كامل (الغياب والراحة كمان) بس لو: الساعة عدّت بداية شيفت الليل بساعتين، والشيت فيه بصمات شيفت الليل النهارده
  -- (يعني الشيت متحدّث بعد ما كل الشيفتات بدأت) — غير كده اللي مابصمش النهارده بيفضل فاضي لحد التحديث الجاي
  done_today := (now() at time zone 'Africa/Cairo')::time >= (coalesce(public.najm_tmin(cfg->'shiftStart'->>'Night'), 1020) + 120) * interval '1 minute'
    and exists (select 1 from _r r join najm_employees e on e.code = r.code
                where r.day = today and e.shift = 'Night' and public.najm_tmin(r.tin) is not null);
  create temp table _s on commit drop as
    with r as (select * from _r where day <= lastd
                 and code in (select code from _r where day <= lastd and (public.najm_tmin(tin) is not null or tin = 'x' or leave is not null))
                 and code in (select code from najm_employees where active)
               union all
               -- موظف ليه جدول راحات الشهر ده: أي يوم ماليهوش صف في الشيت بيتحسب (راحة مخططة / غياب) مش بيتساب فاضي
               select e.code, g::date, null::text, null::text, null::text, '-'::text, null::int, null::int
               from najm_employees e
               cross join generate_series(date_trunc('month', lastd)::date, lastd, interval '1 day') g
               where e.active
                 and exists (select 1 from najm_leave_plan lp where lp.code = e.code and to_char(lp.day, 'YYYY-MM') = to_char(lastd, 'YYYY-MM'))
                 and not exists (select 1 from _r x where x.code = e.code and x.day = g::date)),   -- أي يوم ماليهوش صف في الشيت (مفيش بصمة ولا علامة) لموظف ليه جدول: راحة مخططة أو غياب
    c as (select r.*, case when public.najm_tmin(tin) is not null and public.najm_tmin(shift) is not null then   -- بصمة ← حاضر حتى لو مكتوب له إجازة
                             (select case when dd <= grace then 'on' when dd <= latemax then 'late' when dd <= vlatemax then 'vlate' else 'xlate' end
                              from (select (public.najm_tmin(tin) - public.najm_tmin(shift) + 2160) % 1440 - 720 dd) z)
                           when leave is not null then 'leave'
                           -- ميعاد الوردية في الشيت مش مظبوط (فرق أكتر من 4 ساعات عن الدخول الفعلي) وعندنا ساعة الدخول: بتتحسب من شيفت الموظف عندنا (إعدادات بداية الشيفت)
                           when tin = 'x' and tr is not null then
                             (select case when z.dd <= grace then 'on' when z.dd <= latemax then 'late' when z.dd <= vlatemax then 'vlate' else 'xlate' end
                              from (select ((r.tr - coalesce(public.najm_tmin(case e.shift when 'Between' then coalesce(nullif(cfg->>'betweenTo', ''), cfg->'shiftStart'->>'Between') else cfg->'shiftStart'->>e.shift end),
                                                             case e.shift when 'Morning' then 540 when 'Between' then 780 when 'Night' then 1020 end) + 2160) % 1440) - 720 dd
                                    from najm_employees e where e.code = r.code) z where z.dd is not null)
                           when tin is not null then null              -- وقت مش مقروء: بيتساب (مش غياب)
                           when (day >= today and not done_today) or (partial and day = lastd) then null   -- النهارده لسه شغال (أو آخر يوم في الشيت ناقص): اللي مابصمش لسه مبيتحسبش غياب ولا راحة
                           else 'noshow' end s,
                      row_number() over (partition by code, day - ((extract(dow from day)::int + 1) % 7),
                                         (leave is null and tin is null) order by day) rn,
                      row_number() over (partition by code, to_char(day, 'YYYY-MM'), (leave is null and tin is null) order by day) rm
          from r)
    select code, day, case when s = 'noshow' then
             case when exists (select 1 from najm_leave_plan lp where lp.code = c.code and lp.day = c.day) then 'off'      -- راحة مخططة في شيت الإجازات
                  when exists (select 1 from najm_leave_plan lp where lp.code = c.code and to_char(lp.day, 'YYYY-MM') = to_char(c.day, 'YYYY-MM')) then 'abs'   -- ليه جدول والنهارده مش فيه ← غياب
                  when day >= mfrom then case when rm <= moff and c.code <> all (array(select jsonb_array_elements_text(coalesce(cfg->'noAutoOff', '[]'::jsonb)))) then 'off' else 'abs' end   -- من غير جدول: أول 4 أيام فاضية راحة، والزيادة غياب يراجعه الـ HR (settings.noAutoOff: اللي مبياخدش إجازات — أي يوم فاضي غياب للمراجعة)
                  when rn <= woff then 'off' else 'abs' end
           else s end st,
           case when p_keep_time and public.najm_tmin(tin) is not null then tin end tin, raw
    from c where s is not null;
  select count(*) into skipped from _s s join najm_ratings x on x.day = s.day and x.code = s.code where x.att_src = 'manual';
  -- أيام فاتت نتيجتها اتغيّرت عن آخر تحديث من الشيت ← تنبيه لمدير التشغيل (الشيت اتعدّل بعد ما اتسجل)
  select count(*), coalesce(jsonb_agg(jsonb_build_object('code', s.code, 'day', s.day, 'old', x.att, 'new', s.st) order by s.day, s.code) filter (where true), '[]')
    into chg, chs
  from _s s join najm_ratings x on x.day = s.day and x.code = s.code
  where s.day < today and x.att_src = 'sheet' and x.att_raw is not null and x.att_raw is distinct from s.raw;
  if chg > 0 then
    insert into najm_alerts(kind, code, day, data)
      values ('sheet_changed', null, today, jsonb_build_object('count', chg, 'file', p_file, 'rows', (select jsonb_agg(v) from (select v from jsonb_array_elements(chs) v limit 30) z)))
    on conflict (kind, coalesce(code, ''), day) do update
      set data = jsonb_build_object('count', (najm_alerts.data->>'count')::int + chg, 'file', p_file,
                                    'rows', (select jsonb_agg(v) from (select v from jsonb_array_elements(coalesce(najm_alerts.data->'rows', '[]') || chs) v limit 30) z)),
          seen_by = null, seen_at = null;
  end if;
  -- شهر نهائي (اتعتمد أو عدّى يوم النهائي): مبنحدّثوش — التغيير اتنبّه عليه فوق بس، والبصمات تفضل زي ما اتعتمدت
  select count(*) into frz from _s s where public.najm_month_final(to_char(s.day, 'YYYY-MM'));
  delete from _s s where public.najm_month_final(to_char(s.day, 'YYYY-MM'));
  -- يوم اتمسح من الشيت (كان متسجّل من الشيت وبقى فاضي) ← بيتشال، من غير اللي اتعدّل بإيد ومن غير الشهور النهائية
  update najm_ratings x set att = null, att_time = null, att_raw = null, att_src = null, updated_at = now()
    where x.att_src = 'sheet' and x.day < today and x.day <= lastd
      and x.code in (select code from _r) and x.day >= (select min(day) from _r)
      and not public.najm_month_final(to_char(x.day, 'YYYY-MM'))
      and not exists (select 1 from _s s where s.code = x.code and s.day = x.day);
  -- الشيت واقف: آخر يوم فيه من يومين أو أكتر ← تنبيه لمدير التشغيل (النجوم محفوظة زي ما هي، والتحديث بعد ما الشيت يتحدّث بيكمّل من آخر يوم)
  if today - lastd >= 2 then
    insert into najm_alerts(kind, code, day, data)
      values ('sheet_stale', null, today, jsonb_build_object('last', lastd, 'days', today - lastd, 'file', p_file))
    on conflict (kind, coalesce(code, ''), day) do nothing;
  end if;
  -- الساعات الفعلية (للـ HR والتشغيل بس): بتتكتب مع كل تحديث للأيام اللي اتحسبت (مش الشهور النهائية ولا اللي اتعدّل بإيد)
  insert into najm_att_times(code, day, t_in, t_out)
    select r.code, r.day, to_char(make_time(r.tr / 60, r.tr % 60, 0), 'HH24:MI'), case when r.tout is not null then to_char(make_time(r.tout / 60 % 24, r.tout % 60, 0), 'HH24:MI') end
    from _r r
    where r.tr is not null and r.day <= lastd and not public.najm_month_final(to_char(r.day, 'YYYY-MM'))
      and r.code in (select code from najm_employees where active)
      and not exists (select 1 from najm_ratings m where m.code = r.code and m.day = r.day and m.att_src = 'manual')
  on conflict (code, day) do update set t_in = excluded.t_in, t_out = excluded.t_out;
  insert into najm_ratings(day, code, att, att_time, att_src, att_raw)
    select day, code, st, tin, 'sheet', raw from _s
  on conflict (day, code) do update set att = excluded.att, att_time = excluded.att_time, att_src = 'sheet', att_raw = excluded.att_raw, updated_at = now()
    where najm_ratings.att_src is distinct from 'manual';
  get diagnostics n = row_count;
  select min(day) into d1 from _s;
  insert into najm_imports(kind, file_name, file_hash, by_user, day, rows_ok, rows_bad, note)
    values ('attendance', left(p_file, 200), 'drive-sync:' || md5(p_file || lastd || clock_timestamp()::text), 'system', lastd, n,
            coalesce(array_length(unk, 1), 0), 'تحديث يومي من الـ Drive ' || d1 || ' → ' || lastd || case when skipped > 0 then ' · ' || skipped || ' يوم متعدّل بإيد اتساب' else '' end);
  insert into najm_history(actor, kind, data)
    values ('system', 'att_sync', jsonb_build_object('file', p_file, 'from', d1, 'to', lastd, 'saved', n, 'manual_kept', skipped, 'unknown', to_jsonb(unk)));
  return jsonb_build_object('saved', n, 'manual_kept', skipped, 'changed_past_days', chg, 'from', d1, 'to', lastd, 'last_day_partial', partial, 'frozen_days', frz, 'stale_days', today - lastd, 'unknown', to_jsonb(coalesce(unk, '{}')),
    'on', (select count(*) from _s where st = 'on'), 'late', (select count(*) from _s where st in ('late', 'vlate', 'xlate')),
    'abs', (select count(*) from _s where st = 'abs'), 'off', (select count(*) from _s where st = 'off'), 'leave', (select count(*) from _s where st = 'leave'));
end $$;
-- بتتنادى من التحديث اليومي بس (مش من المتصفح)
revoke all on function public.najm_att_sync_rows(jsonb, text, boolean) from public, anon, authenticated;

-- نفس الحساب، بأوقات الدخول (من tools/attendance-sync.js)
create or replace function public.najm_att_sync(p_rows jsonb, p_file text)
returns jsonb language sql security definer set search_path = public as $$
  select public.najm_att_sync_rows(p_rows, p_file, true);
$$;
revoke all on function public.najm_att_sync(jsonb, text) from public, anon, authenticated;
grant execute on function public.najm_att_sync(jsonb, text) to service_role;

-- الصيغة الصغيرة للتحديث اليومي (من tools/attendance-sheet.js --compact): «YYYY-MM|كود:يوم1,يوم2,...;...»
-- كل يوم: دقايق التأخير عن ميعاد الوردية · L إجازة · - من غير بصمة ولا إجازة · x مش مقروء · . مفيش
-- p_md5 لازم يطابق الـ payload — لو حصل أي غلط في النقل، مفيش حاجة بتتحفظ
create or replace function public.najm_att_sync_compact(p_payload text, p_md5 text, p_file text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare m text := split_part(p_payload, '|', 1); rows jsonb;
begin
  if md5(p_payload) is distinct from p_md5 then raise exception 'najm: payload checksum mismatch'; end if;
  if m !~ '^\d{4}-\d{2}$' then raise exception 'najm: bad month'; end if;
  select coalesce(jsonb_agg(jsonb_build_object('code', split_part(seg, ':', 1), 'day', ((m || '-01')::date + (t.i - 1)::int)::text,
           'shift', '0:00',
           'in', case when z.tok ~ '^\d+$' then (z.tok::int / 60)::text || ':' || lpad((z.tok::int % 60)::text, 2, '0') when z.tok = 'x' then 'x' else '' end,
           'leave', case when z.tok = 'L' then 'L' else '' end, 'raw', z.tok, 'tr', z.tr, 'to', z.tout)), '[]'::jsonb)
    into rows
  from unnest(string_to_array(split_part(p_payload, '|', 2), ';')) seg,
       unnest(string_to_array(split_part(seg, ':', 2), ',')) with ordinality t(tok0, i),
       lateral (select split_part(t.tok0, '@', 1) tok, nullif(split_part(split_part(t.tok0, '@', 2), '-', 1), '') tr, nullif(split_part(split_part(t.tok0, '@', 2), '-', 2), '') tout) z
  where seg <> '' and z.tok <> '.';
  return public.najm_att_sync_rows(rows, p_file, false);
end $$;
revoke all on function public.najm_att_sync_compact(text, text, text) from public, anon, authenticated;
grant execute on function public.najm_att_sync_compact(text, text, text) to service_role;

-- الموظفين من نفس شيت البصمة (راس كل بلوك): الكود · الاسم · القسم · الوظيفة · الفرع — مفيش فلوس
-- موظف جديد بيتضاف (الشيفت من أكتر ميعاد وردية متكرر)، واللي اتغيّر اسمه أو قسمه أو وظيفته أو فرعه بيتعدّل (والنقل بيتسجل).
-- قيم زي «#N/A» أو «لا يوجد» أو فرع مش عندنا بتتساب وبترجع في التقرير. الموظف الموقوف مبيرجعش لوحده.
-- موظف مالوش جدول راحات في الشهر وماسجّلش بصمة آخر 7 أيام (بالنسبة لآخر يوم في الشيت) ← بيتشال من التقييمات (active=false) — مدير التشغيل يقدر يرجّعه
-- اللي ليه حساب مدير مبيتشالش. اللي له جدول راحات بيفضل (أيامه الفاضية بتتراجع).
-- حماية: لو أقل من p_min موظف بصّموا في آخر 7 أيام (شيت ناقص أو واقف) مبيتشالش حد
create or replace function public.najm_prune_inactive(p_min int default 20)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare ref date; gone jsonb;
begin
  select max(r.day) into ref from najm_ratings r where r.att in ('on', 'late', 'vlate', 'xlate');
  if ref is null then return '[]'::jsonb; end if;
  if (select count(distinct r.code) from najm_ratings r where r.att in ('on', 'late', 'vlate', 'xlate') and r.day > ref - 7) < p_min then return '[]'::jsonb; end if;
  with g as (
    update najm_employees e set active = false, updated_at = now()
    where e.active
      and not exists (select 1 from najm_leave_plan lp where lp.code = e.code and lp.day >= date_trunc('month', ref)::date)
      and not exists (select 1 from najm_ratings r where r.code = e.code and r.att in ('on', 'late', 'vlate', 'xlate') and r.day > ref - 7)
      and not exists (select 1 from najm_users u where u.emp_code = e.code)
    returning e.code, e.name, e.branch)
  select coalesce(jsonb_agg(jsonb_build_object('code', code, 'name', name, 'branch', branch)), '[]') into gone from g;
  if jsonb_array_length(gone) > 0 then
    insert into najm_history(actor, kind, data) values ('system', 'emp_auto_off', jsonb_build_object('ref', ref, 'employees', gone));
  end if;
  return gone;
end $$;
revoke all on function public.najm_prune_inactive(int) from public, anon, authenticated;
grant execute on function public.najm_prune_inactive(int) to service_role;

create or replace function public.najm_emp_sync(p_rows jsonb, p_file text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare cfg jsonb; x jsonb; e najm_employees; c text; nm text; dp text; jb text; br text; sh text; t int;
  mo int; bf int; bt int; ni int; ref date; added jsonb := '[]'; upd jsonb := '[]'; skip jsonb := '[]'; ch jsonb;
  bad text[] := array['', '#N/A', '#REF!', '#VALUE!', 'لا يوجد', '-'];
begin
  select data into cfg from najm_settings where id = 1;
  mo := coalesce(public.najm_tmin(cfg->'shiftStart'->>'Morning'), 420);
  bf := coalesce(public.najm_tmin(cfg->'shiftStart'->>'Between'), 780);
  bt := coalesce(public.najm_tmin(cfg->>'betweenTo'), 960);
  ni := coalesce(public.najm_tmin(cfg->'shiftStart'->>'Night'), 1020);
  perform set_config('najm.actor', 'sheet', true);
  for x in select * from jsonb_array_elements(coalesce(p_rows, '[]')) loop
    c := trim(x->>'code'); nm := trim(coalesce(x->>'name', '')); dp := trim(coalesce(x->>'dept', ''));
    jb := trim(coalesce(x->>'job', '')); br := trim(coalesce(x->>'branch', ''));
    if br = 'محل الايس كريم' then br := 'البيطاش الرئيسي'; end if;   -- محل الايس كريم جزء من البيطاش (رجل اليوم والترتيب مع بعض)
    if c !~ '^\d+$' or nm = any(bad) then continue; end if;
    -- رجع يبصم بعد 7 أيام أو أكتر من غير بصمة (في آخر يومين) ← تنبيه لمدير التشغيل مرة واحدة
    if coalesce((x->>'backGap')::int, 0) >= 7 and nullif(x->>'backDay', '')::date >= (now() at time zone 'Africa/Cairo')::date - 2
       and nullif(x->>'backDay', '')::date <= (now() at time zone 'Africa/Cairo')::date then   -- تاريخ المستقبل مستحيل (غلط في قراءة الشيت) ← مفيش تنبيه
      insert into najm_alerts(kind, code, day, data)
        values ('comeback', c, (x->>'backDay')::date, jsonb_build_object('name', nm, 'gap', (x->>'backGap')::int, 'branch', br,
                'active', coalesce((select active from najm_employees where code = c), false)))
      on conflict (kind, coalesce(code, ''), day) do nothing;
    end if;
    select * into e from najm_employees where code = c;
    if br <> all(bad) and br not in (select distinct branch from najm_employees where branch is not null) then
      skip := skip || jsonb_build_object('code', c, 'name', nm, 'why', 'فرع مش عندنا: ' || br); br := '';
      if e.code is null then continue; end if;
    end if;
    if e.code is null then
      if br = any(bad) then skip := skip || jsonb_build_object('code', c, 'name', nm, 'why', 'من غير فرع'); continue; end if;
      -- الموظف الجديد بيتضاف فوراً لو شغال (بصم في آخر 7 أيام) — اللي وقف من بدري ومش عندنا بيتسكّب
      if coalesce(nullif(x->>'lastIn', ''), '1900-01-01')::date < (now() at time zone 'Africa/Cairo')::date - 7 then
        skip := skip || jsonb_build_object('code', c, 'name', nm, 'why', 'مابصمش آخر أسبوع');
        continue; end if;
      t := public.najm_tmin(x->>'shiftTime');
      sh := case when t is null then 'Morning' when t between bf and bt then 'Between'
                 when t >= ni or t < mo - 120 then 'Night' else 'Morning' end;
      insert into najm_employees(code, name, branch, dept, job, shift, active)
        values (c, nm, br, nullif(case when dp = any(bad) then '' else dp end, ''), nullif(case when jb = any(bad) then '' else jb end, ''), sh, true);
      added := added || jsonb_build_object('code', c, 'name', nm, 'branch', br, 'dept', dp, 'shift', sh);
      -- إشعار لمدير التشغيل إن موظف جديد اتضاف من الشيت
      insert into najm_alerts(kind, code, day, data)
        values ('emp_added', c, (now() at time zone 'Africa/Cairo')::date,
                jsonb_build_object('name', nm, 'branch', br, 'dept', case when dp = any(bad) then '' else dp end, 'job', case when jb = any(bad) then '' else jb end, 'shift', sh))
      on conflict (kind, coalesce(code, ''), day) do nothing;
    else
      ch := '{}';
      if nm <> coalesce(e.name, '') then ch := ch || jsonb_build_object('name', nm); end if;
      if dp <> all(bad) and dp <> coalesce(e.dept, '') then ch := ch || jsonb_build_object('dept', dp); end if;
      if jb <> all(bad) and jb <> coalesce(e.job, '') then ch := ch || jsonb_build_object('job', jb); end if;
      -- نقل فرع بإيد التشغيل/الـ HR (مش من الشيت) بيكسب على الشيت لمدة 60 يوم، عشان الشيت مايرجّعش الموظف لفرعه القديم
      if br <> all(bad) and br <> coalesce(e.branch, '') and not exists (select 1 from najm_emp_moves m where m.code = c and coalesce(m.by_user, '') <> 'sheet' and m.at > now() - interval '60 days') then ch := ch || jsonb_build_object('branch', br); end if;
      -- اللي مش في جدول الراحات (استثناء) وبيبصم: شيفته بتتبع ميعاد الوردية في شيت البصمة كل يوم (بره المصنع، وبره اللي شيفتهم مقفول يدويًا: settings.shiftLocked)
      if e.active and not (coalesce(e.branch, '') = any (array(select jsonb_array_elements_text(coalesce(cfg->'leaderBranches', '["المصنع"]'::jsonb)))))
         and not exists (select 1 from najm_leave_plan lp where lp.code = c and to_char(lp.day, 'YYYY-MM') = to_char(now() at time zone 'Africa/Cairo', 'YYYY-MM'))
         and c <> all (array(select jsonb_array_elements_text(coalesce(cfg->'shiftLocked', '[]'::jsonb)))) then
        t := public.najm_tmin(x->>'shiftTime');
        if t is not null then
          sh := case when t between bf and bt then 'Between' when t >= ni or t < mo - 120 then 'Night' else 'Morning' end;
          if sh is distinct from e.shift then ch := ch || jsonb_build_object('shift', sh); end if;
        end if;
      end if;
      if ch <> '{}' then
        update najm_employees set name = coalesce(ch->>'name', name), dept = coalesce(ch->>'dept', dept), job = coalesce(ch->>'job', job),
          shift = coalesce(ch->>'shift', shift), branch = coalesce(ch->>'branch', branch), updated_at = now() where code = c;
        upd := upd || jsonb_build_object('code', c, 'changes', ch, 'active', e.active);
      end if;
    end if;
  end loop;
  -- موظف نشط مابصمش 5 أيام (بالنسبة لآخر يوم في الشيت) ← تنبيه لمدير التشغيل (وقف بعد ما كان بيبصم، أو كوده موجود ومابصمش) — مرة كل 30 يوم لكل موظف
  select max(r.day) into ref from najm_ratings r where r.att in ('on', 'late', 'vlate', 'xlate');
  insert into najm_alerts(kind, code, day, data)
    select 'stale', m.code, (now() at time zone 'Africa/Cairo')::date,
           jsonb_build_object('name', m.name, 'branch', m.branch,
             'last', (select max(r.day) from najm_ratings r where r.code = m.code and r.att in ('on', 'late', 'vlate', 'xlate')),
             'days', ref - (select max(r.day) from najm_ratings r where r.code = m.code and r.att in ('on', 'late', 'vlate', 'xlate')))
    from najm_employees m
    where m.active and ref is not null
      and not exists (select 1 from najm_ratings r where r.code = m.code and r.att in ('on', 'late', 'vlate', 'xlate') and r.day > ref - 5)
      and not exists (select 1 from najm_alerts a where a.kind = 'stale' and a.code = m.code and a.created_at > now() - interval '30 days')
  on conflict (kind, coalesce(code, ''), day) do nothing;
  -- تنبيه عدّى عليه 30 يوم من غير ما حد يشوفه بيتقفل تلقائي (مش بيتمسح)
  update najm_alerts set seen_by = 'system', seen_at = now() where seen_at is null and created_at < now() - interval '30 days';
  insert into najm_history(actor, kind, data)
    values ('system', 'emp_sync', jsonb_build_object('file', p_file, 'added', added, 'updated', upd, 'skipped', skip));
  return jsonb_build_object('added', added, 'updated', upd, 'skipped', skip);
end $$;
revoke all on function public.najm_emp_sync(jsonb, text) from public, anon, authenticated;
grant execute on function public.najm_emp_sync(jsonb, text) to service_role;

-- شيت الشهر للـ HR والتشغيل بس: الموظفين اللي ليهم بصمة في الشهر + كل يوم (حالة · ساعة الدخول والخروج الفعلية · دقايق التأخير)
-- دقايق التأخير: من الشيت زي ما هي، أو محسوبة من ساعة الدخول اللي الـ HR دخلتها في «نسي يبصم»
create or replace function public.najm_hr_month(p_user text, p_pin text, p_month text)
returns jsonb language plpgsql volatile security definer set search_path = public as $$
declare u najm_users; cfg jsonb; a date; b date;
begin
  select * into u from public.najm_auth(p_user, p_pin);
  if u.username is null then return jsonb_build_object('error', 'najm: wrong username or PIN'); end if;
  if u.role not in ('ops', 'hr') then return jsonb_build_object('error', 'najm: HR or operations only'); end if;
  if coalesce(p_month, '') !~ '^\d{4}-\d{2}$' then return jsonb_build_object('error', 'najm: bad month'); end if;
  select data into cfg from najm_settings where id = 1;
  a := (p_month || '-01')::date; b := (a + interval '1 month')::date;
  return jsonb_build_object(
    'emps', coalesce((select jsonb_agg(jsonb_build_object('code', e.code, 'name', e.name, 'branch', e.branch, 'dept', e.dept, 'job', e.job, 'shift', e.shift, 'active', e.active) order by e.branch, e.name)
        from najm_employees e where exists (select 1 from najm_ratings r where r.code = e.code and r.day >= a and r.day < b and r.att is not null)), '[]'),
    'days', coalesce((select jsonb_agg(jsonb_build_object('code', r.code, 'day', r.day, 'att', r.att, 'src', r.att_src,
        'late', case when r.att in ('on', 'late', 'vlate', 'xlate') then
                  case when r.att_src = 'sheet' and r.att_raw ~ '^\d+$' then r.att_raw::int
                       when r.att_time is not null then greatest(0, ((public.najm_tmin(r.att_time) - coalesce(public.najm_tmin(case when e.shift = 'Between' then coalesce(nullif(cfg->>'betweenTo', ''), cfg->'shiftStart'->>'Between') else cfg->'shiftStart'->>e.shift end),
                                  case e.shift when 'Morning' then 540 when 'Between' then 780 else 1020 end) + 2160) % 1440) - 720)
                       else 0 end end,
        'in', coalesce(t.t_in, case when r.att_src = 'manual' then r.att_time end), 'out', t.t_out) order by r.code, r.day)
        from najm_ratings r join najm_employees e on e.code = r.code left join najm_att_times t on t.code = r.code and t.day = r.day
        where r.day >= a and r.day < b and r.att is not null), '[]'),
    -- ساعات الدخول/الخروج لكل يوم فيه بصمة (حتى اللي الحالة بتاعته متساب: ميعاد وردية مختلف) — لتقرير الالتزام بالشيفت
    'times', coalesce((select jsonb_agg(jsonb_build_object('code', t.code, 'day', t.day, 'in', t.t_in, 'out', t.t_out) order by t.code, t.day)
        from najm_att_times t where t.day >= a and t.day < b), '[]'));
end $$;
grant execute on function public.najm_hr_month(text, text, text) to anon, authenticated;

-- مين من المقيّمين (مدير فرع / شيفت / فريش-ليدر / هايجين / كاميرات) لسه ماقيّمش موظفين بصّموا في اليوم ده — للتنبيه (التقرير بتاع المزامنة بيبعته على الموبايل)
-- الشرط: الموظف بصم اليوم ده. مدير الفرع / الشيفت / الفريش: لسه ماقيّمش الموظف ده في الدورة الحالية (التقييم المكمّل من دورة قبلها مبيتحسبش). الهايجين والكاميرات كل يوم. الموظف اللي ليه حساب مدير مبيتحسبش إلا للهايجين.
create or replace function public.najm_unrated(p_day date)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare res jsonb; cs date := p_day - ((extract(day from p_day)::int - 1) % 4);   -- أول يوم في دورة التقييم (كل 4 أيام)
begin
  with fac as (select jsonb_array_elements_text(coalesce(data->'leaderBranches', '["المصنع"]'::jsonb)) b from najm_settings
               where id = 1 and coalesce(data->>'hideFactory', 'true') <> 'false'),
  pun as (
    select r.code, e.name, r.br, r.sh, r.fr, r.hy, r.pray, r.brk
    from najm_ratings r join najm_employees e on e.code = r.code and e.active
    where r.day = p_day and r.att in ('on', 'late', 'vlate', 'xlate')
      and not (coalesce(e.branch, '') = any (select b from fac))),   -- المصنع مخفي مؤقتًا (settings.hideFactory)
  raters as (select u.* from najm_users u where u.active and u.role in ('branch', 'shift', 'fresh', 'hygiene', 'cameras')
      and not (coalesce(u.branch, '') = any (select b from fac))),
  m as (
    select u.username, p.code, p.name ename
    from raters u join pun p on public.najm_in_scope(u, p.code)
    where case u.role
      when 'hygiene' then p.hy is null
      else not exists (select 1 from najm_users x where x.active and x.emp_code = p.code) and
        case u.role when 'branch' then not public.najm_manual_in_cycle(p.code, cs, p_day, 'br')
                    when 'shift' then not public.najm_manual_in_cycle(p.code, cs, p_day, 'sh')
                    when 'fresh' then not public.najm_manual_in_cycle(p.code, cs, p_day, 'fr')
                    when 'cameras' then (p.pray is null or p.brk is null) end
    end),
  c as (select username, count(*) n, jsonb_agg(jsonb_build_object('code', code, 'name', ename) order by code) list from m group by username)
  select jsonb_build_object('day', p_day, 'punched', (select count(*) from pun),
    'raters', coalesce((select jsonb_agg(jsonb_build_object('username', u.username, 'name', u.name, 'role', u.role, 'branch', u.branch, 'n', coalesce(c.n, 0), 'missing', coalesce(c.list, '[]'::jsonb)) order by u.role, u.username)
                        from raters u left join c using (username)), '[]'::jsonb))
  into res;
  return res;
end $$;
revoke all on function public.najm_unrated(date) from public, anon, authenticated;
grant execute on function public.najm_unrated(date) to service_role;
