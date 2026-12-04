// الداتابيز: ملفات db/ بتبني قاعدة كاملة من الصفر، وكل الجداول والدوال والصلاحيات موجودة
const { test, run, eq, ok, freshDb } = require('../helpers');

const TABLES = ['najm_employees', 'najm_users', 'najm_ratings', 'najm_winners', 'najm_targets', 'najm_sales', 'najm_base_sales', 'najm_kpi_vals',
  'najm_complaints', 'najm_notes', 'najm_settings', 'najm_private', 'najm_cards', 'najm_captains', 'najm_mgr_ratings', 'najm_mgr_ledger',
  'najm_market', 'najm_offers', 'najm_upload_tokens', 'najm_login_fails', 'najm_payouts', 'najm_votes',
  'najm_card_appeals', 'najm_history', 'najm_day_closes', 'najm_emp_pins'];
const PUBLIC_FN = ['najm_login', 'najm_public_scores', 'najm_full_scores', 'najm_files', 'najm_save', 'najm_public_cards', 'najm_sales_sum',
  'najm_public_users', 'najm_mgr_points', 'najm_market_list', 'najm_balance', 'najm_market_player', 'najm_market_save', 'najm_mgr_ratings_full',
  'najm_card_stats', 'najm_upload_token', 'najm_payouts_list', 'najm_payout_save', 'najm_vote', 'najm_vote_counts', 'najm_my_ratings', 'najm_upload_ok',
  'najm_emp_login', 'najm_emp_set_pin', 'najm_my_cards', 'najm_emp_appeal', 'najm_history_of', 'najm_card_points', 'najm_public_day_cards', 'najm_closes_list', 'najm_shift_group'];
const PRIVATE_FN = ['najm_auth', 'najm_in_scope', 'najm_score', 'najm_emp_auth', 'najm_apply_late_closes', 'najm_close_penalty', 'najm_close_owners', 'najm_close_deadline'];

(async () => {
  const db = await freshDb('najm_test_db', { employees: true });
  const q = (s, p) => db.query(s, p).then(r => r.rows);

  test('تقييم المديرين بيكمّل جوه الشهر بس: أول يوم في الشهر الجديد من غير تقييم قديم', async () => {
    const code = (await db.query('select code from najm_employees limit 1')).rows[0].code;
    await db.query("delete from najm_ratings where code=$1 and day between '2026-11-25' and '2026-12-03'", [code]);
    await db.query("insert into najm_ratings(day, code, att, br) values ('2026-11-28',$1,'on','{2,2,2,2,2}')", [code]);
    for (const d of ['2026-11-30', '2026-12-01', '2026-12-02']) await db.query("insert into najm_ratings(day, code, att) values ($1,$2,'on')", [d, code]);
    const br = async d => (await db.query("select br from najm_ratings where code=$1 and day=$2", [code, d])).rows[0].br;
    eq([(await br('2026-11-30')) != null, await br('2026-12-01'), await br('2026-12-02')], [true, null, null]);
    await db.query("delete from najm_ratings where code=$1 and day between '2026-11-25' and '2026-12-03'", [code]);
  });
  test('قسم فريش من تاريخ معيّن: najm_score بيحسبه فريش من التاريخ ده بس', async () => {
    const code = (await db.query('select code from najm_employees limit 1')).rows[0].code;
    for (const d of ['2026-11-30', '2026-12-01']) await db.query("insert into najm_ratings(day, code, att) values ($1,$2,'on') on conflict (day, code) do update set att='on'", [d, code]);
    const cfg = { freshDepts: ['قسم البقاله', 'قسم الفاكهه'], freshFrom: { 'قسم الفاكهه': '2026-12-01' } };
    const f = async d => (await db.query("select (najm_score(r, 'قسم الفاكهه', $2::jsonb)->>'fresh')::boolean f from najm_ratings r where r.code=$1 and r.day=$3", [code, JSON.stringify(cfg), d])).rows[0].f;
    eq([await f('2026-11-30'), await f('2026-12-01')], [false, true]);
    await db.query("delete from najm_ratings where code=$1 and day in ('2026-11-30','2026-12-01')", [code]);
  });
  test('عين شمس مفيهاش فريش: najm_fresh_dept بيرجّع null للفرع المستثنى (الافتراضي عين شمس) ويرجّع القسم للباقي', async () => {
    const f = async (b, cfg) => (await db.query("select najm_fresh_dept('قسم البقاله', $1, $2::jsonb) d", [b, JSON.stringify(cfg)])).rows[0].d;
    eq([await f('عين شمس', {}), await f('البيطاش الرئيسي', {}), await f('عين شمس', { freshExceptBranches: [] })], [null, 'قسم البقاله', 'قسم البقاله']);
  });
  test('الفاكهه فريش في كل الفروع (حتى عين شمس): مدير الفريش + مدير الفرع بس', async () => {
    const f = async (d, b, cfg) => (await db.query("select najm_fresh_dept($1, $2, $3::jsonb) d", [d, b, JSON.stringify(cfg)])).rows[0].d;
    eq([await f('قسم الفاكهه', 'عين شمس', {}), await f('قسم البقاله', 'عين شمس', {}), await f('قسم الفاكهه', 'عين شمس', { freshStrictDepts: [] })], ['قسم الفاكهه', null, null]);
  });
  test('الدرجة الكاملة لعدم التقييم: بعد وقت الإغلاق الهايجين والكاميرات ومدير الفرع والشيفت الناقصين بياخدوا الكامل (وبتتعلّم auto)، واللي قيّم بإيده بيتحسب', async () => {
    const code = (await db.query("select code from najm_employees where code not in (select emp_code from najm_users where emp_code is not null) limit 1")).rows[0].code;
    const cfg = JSON.stringify({ autoFullFrom: '2026-01-01', scoreV2From: '2026-01-01', freshDepts: [] });
    const sc = async d => (await db.query("select najm_score(r, 'قسم الكاشير', $2::jsonb) s from najm_ratings r where r.code=$1 and r.day=$3", [code, cfg, d])).rows[0].s;
    await db.query("delete from najm_ratings where code=$1 and day between '2026-01-01' and '2026-01-31'", [code]);
    await db.query("insert into najm_ratings(day, code, att) values ('2026-01-05',$1,'on'),('2026-01-09',$1,'on')", [code]);
    const a = await sc('2026-01-05');
    eq([a.total, a.base, [...a.auto].sort(), a.complete], [5, 5, ['br', 'cam', 'hy', 'sh'], true]);
    // مدير الشيفت قيّم في الدورة (5 لـ 8) بإيده ← نصه بيتحسب من تقييمه مش الكامل
    await db.query("update najm_ratings set sh='{1,1,1,1}', carry='{}' where code=$1 and day='2026-01-05'", [code]);
    const b = await sc('2026-01-05');
    eq([b.mgr_star, [...b.auto].sort()], [0.75, ['br', 'cam', 'hy']]);
    // الهايجين «مش مطلوب» لكل البنود = اتقيّم (مش ناقص) ← مفيش درجة كاملة
    await db.query("update najm_ratings set hy='{-1,-1,-1,-1,-1}' where code=$1 and day='2026-01-09'", [code]);
    eq(!(await sc('2026-01-09')).auto.includes('hy'), true);
    // قبل autoFullFrom مفيش حاجة بتتغيّر
    const old = (await db.query("select najm_score(r, 'قسم الكاشير', $2::jsonb) s from najm_ratings r where r.code=$1 and r.day='2026-01-05'", [code, JSON.stringify({ autoFullFrom: '2026-02-01', scoreV2From: '2026-01-01', freshDepts: [] })])).rows[0].s;
    eq([old.auto.length, old.total], [0, 2.25]);
    await db.query("delete from najm_ratings where code=$1 and day between '2026-01-01' and '2026-01-31'", [code]);
  });
  test('كل الجداول موجودة', async () => {
    const have = (await q("select tablename from pg_tables where schemaname='public'")).map(r => r.tablename);
    eq(TABLES.filter(t => !have.includes(t)), []);
  });
  test('كل الجداول مقفولة بـ RLS', async () => {
    eq((await q("select relname from pg_class where relnamespace='public'::regnamespace and relkind='r' and not relrowsecurity")).map(r => r.relname), []);
  });
  test('الجداول الحساسة مالهاش قراءة عامة', async () => {
    const pol = (await q('select tablename from pg_policies')).map(r => r.tablename);
    for (const t of ['najm_ratings', 'najm_users', 'najm_complaints', 'najm_notes', 'najm_private', 'najm_votes', 'najm_payouts', 'najm_login_fails', 'najm_card_appeals', 'najm_history', 'najm_day_closes', 'najm_emp_pins']) ok(!pol.includes(t), t + ' has a public policy');
  });
  test('الدوال اللي المتصفح بيكلمها متاحة', async () => {
    for (const f of PUBLIC_FN) ok((await q("select has_function_privilege('anon', oid, 'execute') x from pg_proc where proname=$1", [f]))[0]?.x, f);
  });
  test('الدوال الداخلية (الرقم السري والصلاحيات والحساب) مقفولة', async () => {
    for (const f of PRIVATE_FN) ok(!(await q("select has_function_privilege('anon', oid, 'execute') x from pg_proc where proname=$1", [f]))[0].x, f);
  });
  test('البيانات الأولية: حساب ops و175 موظف', async () => {
    eq((await q('select username from najm_users'))[0].username, 'ops');
    eq((await q('select count(*)::int n from najm_employees'))[0].n, 175);
  });
  test('الأدوار المسموحة تشمل الهايجين', async () => {
    ok(/hygiene/.test((await q("select pg_get_constraintdef(oid) d from pg_constraint where conname='najm_users_role_check'"))[0].d));
  });
  await run('الداتابيز');
  await db.end();
})();
