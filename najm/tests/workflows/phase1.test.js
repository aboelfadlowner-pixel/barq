// المرحلة الأولى على نسخة التجربة: رجل اليوم بالشيفتات الجديدة، إغلاق اليوم، دخول الموظف بالرقم السري، الاعتراض، السجل، الأرقام السرية
const { test, run, eq, ok, browser, openApp } = require('../helpers');

(async () => {
  const b = await browser();
  const p = await openApp(b);
  const as = who => p.evaluate(w => { USER = w; RANK_CACHE = null; render(); }, who);
  const OPS = { username: 'ops', name: 'مدير التشغيل', role: 'ops', branch: '', shift: '', depts: [] };
  const MAHMOUD = { username: 'mahmoud', name: 'محمود', role: 'shift', branch: 'البيطاش الرئيسي', shift: 'Morning', depts: [] };
  const ISLAM = { username: 'islam', name: 'إسلام', role: 'shift', branch: 'البيطاش الرئيسي', shift: 'Night', depts: [] };
  const answer = async text => { await p.waitForSelector('#askBg.open', { timeout: 5000 }); if (text != null) await p.fill('#askIn', text); await p.click('#askOk'); await p.waitForTimeout(150); };
  const main = () => p.evaluate(() => document.querySelector('#main').innerText);

  test('رجل اليوم: البيطاش «الصبح» و«الليل + Between» بـ 2 لكل شيفت، وعين شمس 1', async () => {
    const r = await p.evaluate(() => { const y = new Date(); y.setDate(y.getDate() - 1); const W = peekDay(ymd(y)).winners; return [W['البيطاش الرئيسي|Morning']?.length, W['البيطاش الرئيسي|Night']?.length, W['عين شمس|Morning']?.length, Object.keys(W).some(k => k.endsWith('|Between'))]; });
    eq(r, [2, 2, 1, false]);
    await as(OPS); await p.evaluate(() => { const y = new Date(); y.setDate(y.getDate() - 1); DATE = ymd(y); go('day'); });
    const t = await main(); ok(t.includes('الليل + Between') && t.includes('اعتماد اللي معلّم عليهم'), t.slice(0, 200));
  });
  test('مفيش فايز عنده كارت أصفر أو أحمر يومها أو أقل من 4 نجوم', async () => {
    eq(await p.evaluate(() => { const bad = []; for (const [d, D] of Object.entries(S.days)) for (const codes of Object.values(D.winners || {})) for (const c of codes) if (badCardOn(d, c) || score(d, c).total < 4) bad.push(d + ':' + c); return bad; }), []);
  });
  test('قفل اليوم لمدير التشغيل بس: المديرين مبيشوفوش زرار القفل، والتشغيل بيقفل ← التقييم يتقفل على المديرين', async () => {
    await p.evaluate(() => { DATE = todayC(); });
    await as(MAHMOUD); await p.evaluate(() => go('rate'));
    eq(await p.evaluate(() => myCloseGroups()), []);
    ok(!(await main()).includes('قفل اليوم'), 'manager sees close button');
    await as(OPS); await p.evaluate(() => go('rate'));
    ok((await p.evaluate(() => myCloseGroups())).includes('البيطاش الرئيسي|Morning'), 'ops close groups');
    await p.evaluate(() => { closeDay('البيطاش الرئيسي|Morning'); }); await answer();
    await p.waitForTimeout(200);
    await as(MAHMOUD);
    const r = await p.evaluate(() => { const c = closeOf(DATE, 'البيطاش الرئيسي|Morning'); const e = activeEmps().find(x => x.branch === 'البيطاش الرئيسي' && x.shift === 'Morning' && x.dept !== 'قسم البقاله'); return [c?.closed_by, dayLocked(e)]; });
    eq(r, ['ops', true]);
  });
  test('مدير الليل بيقيّم Between (Between مع الليل)', async () => {
    eq(await p.evaluate(w => { USER = w; const e = activeEmps().find(x => x.branch === 'البيطاش الرئيسي' && x.shift === 'Between' && x.dept !== 'قسم البقاله'); return inScope(e); }, ISLAM), true);
  });
  test('الموظف يدخل بكوده + الرقم السري (الغلط مبيدخلش)', async () => {
    card = await p.evaluate(() => S.cards.find(c => c.status === 'approved' && c.color === 'yellow' && !(S.appeals || []).some(a => a.cardId === c.id)));
    await as(null); await p.evaluate(() => { meLogout(); go('me'); });
    await p.fill('#l_id', card.code); await p.fill('#l_pin', '9999'); await p.evaluate(() => doLogin());
    eq(await p.evaluate(() => ME), null);
    await p.fill('#l_id', card.code); await p.fill('#l_pin', '1234'); await p.evaluate(() => doLogin()); await p.waitForTimeout(200);
    eq(await p.evaluate(() => ME), card.code);
    await p.evaluate(() => meLogout()); await p.evaluate(() => openLogin());
    await p.fill('#l_id', card.code + ' — ' + await p.evaluate(c => emp(c).name, card.code)); await p.fill('#l_pin', '1234'); await p.evaluate(() => doLogin()); await p.waitForTimeout(200);
    eq(await p.evaluate(() => ME), card.code);   // لو المتصفح كتب «الكود — الاسم» بناخد الكود بس
    ok((await main()).includes('كروتي'));
  });
  test('الموظف يشوف كروته بالسبب واسم المدير ويعترض', async () => {
    const t = await main(); ok(t.includes(card.reason), 'reason missing');
    await p.evaluate(id => { empAppeal(id); }, card.id); await answer('مكنتش موجود الساعة دي');
    ok((await main()).includes('اعتراضك مستني قرار'));
  });
  test('الموظف يعترض على يوم غياب ← التشغيل يقبل ← اليوم بيبقى إجازة', async () => {
    const day = await p.evaluate(() => { const d = DATE; day(d).att[ME] = 'abs'; RANK_CACHE = null; render(); return d; });
    ok((await main()).includes('أيام الغياب'), 'absence card missing');
    await p.evaluate(d => { empAttAppeal(d); }, day); await answer('كان يوم راحتي');
    ok((await main()).includes('مستني قرار'));
    await as(OPS); await p.evaluate(() => go('cards'));
    const t = await main(); ok(t.includes('اعتراضات على الغياب') && t.includes('كان يوم راحتي'), 'ops does not see the absence appeal');
    await p.evaluate(() => { const a = S.attAppeals.find(x => x.status === 'pending'); decideAttAppeal(a.id, true); }); await answer('تمام');
    eq(await p.evaluate(d => [peekDay(d).att[S.attAppeals[0].code], S.attAppeals[0].status], day), ['leave', 'accepted']);
  });
  test('القوايم الطويلة: 30 موظف بس وزرار «عرض المزيد» بيزوّد 30', async () => {
    await as(OPS);
    const r = await p.evaluate(() => { const total = activeEmps().length; S.settings.showEmpsOps = true; go('emps'); const a = document.querySelectorAll('#main tbody tr[onclick]').length; const had = /عرض المزيد/.test(document.querySelector('#main').innerText);
      [...document.querySelectorAll('#main button')].find(x => /عرض المزيد/.test(x.innerText)).click(); S.settings.showEmpsOps = false; const b = document.querySelectorAll('#main tbody tr[onclick]').length; return { total, a, had, b }; });
    ok(r.total > 30, 'demo has ' + r.total);
    eq([r.a, r.had, r.b], [30, true, Math.min(60, r.total)]);
  });
  test('أيام للمراجعة: الـ HR بتشوف التاب ده بس وتقرر (ومدير الفرع مبيشوفوش)، والتشغيل بيشوف القرار بإسمها', async () => {
    const e = await p.evaluate(() => { const e = activeEmps().find(x => x.branch === 'البيطاش الرئيسي' && x.shift === 'Morning'); return { code: e.code, name: e.name }; });
    await as({ username: 'haitham', name: 'هيثم', role: 'branch', branch: 'البيطاش الرئيسي', shift: '', depts: [] });
    ok(!(await p.evaluate(() => TABS.some(t => t[0] === 'review' && t[2]()))), 'branch manager still sees the review tab');
    await as({ username: 'hr1', name: 'الـ HR', role: 'hr', branch: '', shift: '', depts: [] });
    eq(await p.evaluate(() => TABS.filter(tabOn).map(t => t[0])), ['review', 'hr']);   // الـ HR تابين بس: المراجعة والبحث/التصدير
    await p.evaluate(code => { S.dayReview = { pending: [{ code, day: '2026-11-04' }], done: [], plan: { [code]: ['2026-11-03', '2026-11-10'] } }; day('2026-11-04').att[code] = 'abs'; go('review'); }, e.code);
    const t = await main(); ok(t.includes('أيام محتاجة مراجعة') && t.includes(e.name) && t.includes('متحسب غياب'), 'branch review screen');
    await p.evaluate(code => { document.getElementById('rv-' + code + '-2026-11-04').value = 'بدّل راحته'; reviewDo(code, '2026-11-04', 'off'); }, e.code);
    await p.waitForTimeout(150);
    eq(await p.evaluate(code => [peekDay('2026-11-04').att[code], dayRev().pending.length, dayRev().done[0].by], e.code), ['off', 0, 'hr1']);
    await as(OPS); await p.evaluate(() => go('review'));
    const o = await main(); ok(!o.includes('القرارات اللي اتاخدت'), 'november decisions (trial month) are hidden from the log');
    await p.evaluate(code => reviewUndo(code, '2026-11-04'), e.code); await p.waitForTimeout(150);
    eq(await p.evaluate(code => [peekDay('2026-11-04').att[code], dayRev().pending.length], e.code), ['abs', 1]);
  });
  test('ملفات الحضور (HR / تشغيل): بحث بالكود أو الاسم بيعرض أيام الموظف وحالته، والتصدير شغال', async () => {
    await as({ username: 'hr1', name: 'الـ HR', role: 'hr', branch: '', shift: '', depts: [] });
    const e = await p.evaluate(() => { const e = activeEmps().find(x => x.branch === 'البيطاش الرئيسي'); return { code: e.code, name: e.name }; });
    await p.evaluate(() => { HRV = { month: '', data: null, q: '', code: '', busy: false }; go('hr'); });
    await p.waitForTimeout(400);
    ok((await main()).includes('ملفات الحضور'), 'hr file view');
    await p.evaluate(code => { HRV.q = code; HRV.code = code; render(); }, e.code);
    const t = await main(); ok(t.includes(e.name) && t.includes('تصدير الموظف') && t.includes('تأخير (دقيقة)'), 'employee detail missing: ' + t.slice(0, 200));
    // مدير الفرع مبيشوفش التاب
    await as({ username: 'haitham', name: 'هيثم', role: 'branch', branch: 'البيطاش الرئيسي', shift: '', depts: [] });
    ok(!(await p.evaluate(() => TABS.some(t => t[0] === 'hr' && t[2]()))), 'branch sees hr file');
    // تصدير الشهر: بيعمل ملف Excel (شيت «ملخص» و«تفصيل الأيام»)
    const sheets = await p.evaluate(() => { let names = null; const w = XLSX.writeFile; XLSX.writeFile = (wb, n) => { names = [wb.SheetNames, n]; }; hrExportAll(); XLSX.writeFile = w; return names; });
    eq(sheets[0], ['ملخص', 'تفصيل الأيام']);
  });
  test('مجموعة تارجت مخصصة: مدير التشغيل يعمل مجموعة باسم وأعضاء، العضو في مجموعة واحدة بس، والتارجت بتاعها بيتحفظ', async () => {
    await as(OPS);
    const L = await p.evaluate(() => { go('target'); TG.branch = 'البيطاش الرئيسي'; TG.dept = ''; render(); return activeEmps().filter(e => e.branch === TG.branch).slice(0, 3).map(e => e.code); });
    await p.evaluate(L => { newGroup(); document.querySelector('#g_name').value = 'فريق خاص'; document.querySelectorAll('.g_pick').forEach(c => { c.checked = L.slice(0, 2).includes(c.value); }); createGroup(TG.branch); }, L);
    await p.waitForTimeout(200);
    // مجموعة تانية بتاخد عضو من الأولى ← بيسأل وبيتشال من الأولى (مجموعة واحدة لكل موظف)
    await p.evaluate(L => { newGroup(); document.querySelector('#g_name').value = 'فريق تاني'; document.querySelectorAll('.g_pick').forEach(c => { c.checked = c.value === L[1]; }); createGroup(TG.branch); }, L);
    await answer(); await p.waitForTimeout(300);
    const r = await p.evaluate(L => { const m = monthOf(DATE);
      const out = { members1: S.targets[m][deptKey(TG.branch, 'فريق خاص')].members, members2: S.targets[m][deptKey(TG.branch, 'فريق تاني')].members, groupOfSecond: groupOfEmp(emp(L[1]), m)?.name, groupOfFirst: groupOfEmp(emp(L[0]), m)?.name, units: tgtUnits(TG.branch, m).filter(u => u.startsWith('فريق')) };
      TG.dept = 'فريق خاص'; TG.mode = 'view'; render(); out.shown = document.querySelector('#main').innerText.includes('مجموعة');
      delete S.targets[m][deptKey(TG.branch, 'فريق خاص')]; delete S.targets[m][deptKey(TG.branch, 'فريق تاني')]; TG.dept = ''; return out; }, L);
    eq([r.members1, r.members2, r.groupOfSecond, r.groupOfFirst, r.shown], [[L[0]], [L[1]], 'فريق تاني', 'فريق خاص', true]);
    eq(r.units, ['فريق خاص', 'فريق تاني']);
  });
  test('إيقاف موظف من الإعدادات: بيختفي من التقييمات، وبيرجع لما يتفعّل، وإيقاف قسم كامل بيسأل', async () => {
    await as(OPS);
    const e = await p.evaluate(() => { go('settings'); const e = activeEmps().find(x => x.branch === 'البيطاش الرئيسي'); return { code: e.code, name: e.name, n: activeEmps().length }; });
    ok((await main()).includes('إيقاف موظفين'), 'stop card missing');
    const r = await p.evaluate(async e => { STOPQ = e.code; stopRender(); const found = document.querySelector('#stoplist').innerText.includes(e.name);
      await setEmpActive(e.code, false); const after = activeEmps().length; const listed = filtered(true).some(x => x.code === e.code);
      await setEmpActive(e.code, true); return { found, after, listed, back: activeEmps().length }; }, e);
    eq([r.found, r.after, r.listed, r.back], [true, e.n - 1, false, e.n]);
  });
  test('الـ HR: بحث باليوم بيعرض مفروض يبصم / بصم / مبصمش، والقرارات الأربعة جنب اللي مبصمش', async () => {
    await as({ username: 'hr1', name: 'الـ HR', role: 'hr', branch: '', shift: '', depts: [] });
    const r = await p.evaluate(() => { const keep = [DATE, S.dayReview]; const es = activeEmps().slice(0, 2); const [a, b] = es; const d = '2026-11-12';
      S.dayReview = { pending: [{ code: b.code, day: d }], done: [], plan: { [a.code]: ['2026-11-03'], [b.code]: ['2026-11-04'] } };
      day(d).att[a.code] = 'on'; day(d).att[b.code] = 'abs'; DATE = d; RANK_CACHE = null; go('dayq'); const t = document.querySelector('#main').innerText;
      const out = { t, name: b.name }; [DATE, S.dayReview] = keep; delete S.days[d].att[a.code]; delete S.days[d].att[b.code]; RANK_CACHE = null; return out; });
    ok(r.t.includes('بحث باليوم') && r.t.includes('مفروض يبصم') && r.t.includes('بصم') && r.t.includes('مبصمش') && r.t.includes(r.name) && r.t.includes('نسي يبصم'), 'day view: ' + r.t.slice(0, 300));
  });
  test('تقرير الالتزام: كارت عند مدير التشغيل في العامل المثالي (ومدير الفرع مبيشوفوش)', async () => {
    await as(OPS); await p.evaluate(() => { CMP = { month: '', data: null, busy: false }; go('month'); });
    const t = await main(); ok(t.includes('تقرير الالتزام') && t.includes('عرض تقرير الالتزام'), 'ops card missing');
    await p.evaluate(async () => { await cmpLoad(); });
    const t2 = await main(); ok(t2.includes('ملتزمين') && t2.includes('غيّروا') && t2.includes('تصدير Excel'), 'report missing: ' + t2.slice(0, 200));
    await as({ username: 'haitham', name: 'هيثم', role: 'branch', branch: 'البيطاش الرئيسي', shift: '', depts: [] }); await p.evaluate(() => go('month'));
    ok(!(await main()).includes('تقرير الالتزام'), 'branch manager sees compliance');
  });
  test('الاعتراض بيوصل لمدير التشغيل بس (المدير اللي ادى الكارت مبيشوفوش)', async () => {
    const issuer = card.by;
    await as({ username: issuer, name: issuer, role: issuer === 'haitham' ? 'branch' : 'shift', branch: 'البيطاش الرئيسي', shift: issuer === 'islam' ? 'Night' : 'Morning', depts: [] });
    await p.evaluate(() => go('cards'));
    ok(!(await main()).includes('مكنتش موجود'), 'issuer sees the appeal');
    await as(OPS); await p.evaluate(() => go('cards'));
    const t = await main(); ok(t.includes('اعتراضات مستنية قرار') && t.includes('مكنتش موجود'), 'ops does not see the appeal');
  });
  test('قبول الاعتراض ← الكارت «اتلغى بعد اعتراض» ونقطه بتتشال، ويفضل في السجل', async () => {
    const before = await p.evaluate(c => cardPts(cardCount(c, monthOf(DATE), DATE)), card.code);
    const id = await p.evaluate(c => S.appeals.find(a => a.cardId === c && a.status === 'pending').id, card.id);
    await p.evaluate(i => { decideAppeal(i, true); }, id); await answer('اتأكدت'); await p.waitForTimeout(200);
    const r = await p.evaluate(c => [S.cards.find(x => x.id === c.id).status, cardPts(cardCount(c.code, monthOf(DATE), DATE))], card);
    eq(r[0], 'overturned'); eq(r[1], before + 5);
  });
  test('مدير التشغيل يطلّع أرقام سرية (ملف Excel)', async () => {
    await as(OPS);
    await p.evaluate(() => { window.__rows = 0; XLSX.writeFile = wb => { window.__rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]]).length; }; genEmpPins(true); });
    await answer(); await p.waitForTimeout(400);
    const n = await p.evaluate(() => window.__rows);
    ok(n === 0 || n > 100, 'rows ' + n);
  });
  test('سجل الموظف: الكارت والاعتراض والقرار باللي عملهم', async () => {
    const t = await p.evaluate(async c => { await openHistory(c); return document.querySelector('#modal').innerText; }, card.code); await p.evaluate(() => closeModal());
    ok(t.includes('اعتراض') && t.includes('قرار اعتراض'), t.slice(0, 200));
  });
  test('مراحل اليوم: مفتوح ← مراجعة (بعد التسليم) ← مغلق (بعد اعتماد رجل اليوم)', async () => {
    const r = await p.evaluate(() => { const gk = 'البيطاش الرئيسي|Night'; const y = new Date(); y.setDate(y.getDate() - 3); const old = ymd(y);
      return [dayStage(todayC(), 'عين شمس|Night'), dayStage(todayC(), 'البيطاش الرئيسي|Morning'), dayStage(old, gk)]; });
    eq(r[1] >= 2, true); eq(r[2], 4);
  });
  test('شاشة رجل اليوم: أعلى 15 مؤهل (الباقي في «مش مرشحين» وليه)', async () => {
    await as(OPS); await p.evaluate(() => { F.branch = 'البيطاش الرئيسي'; go('day'); });
    const t = await main(); ok(t.includes('أعلى ١٥ مرشحين') && t.includes('مش مرشحين') && t.includes('مفتوح'), t.slice(0, 300));
  });
  test('تعديل التشغيل في يوم مغلق بيطلب سبب، وبيتسجل مع القيمة القديمة', async () => {
    await p.evaluate(() => { const y = new Date(); y.setDate(y.getDate() - 3); DATE = ymd(y); USER = { username: 'ops', name: 'مدير التشغيل', role: 'ops', branch: '', shift: '', depts: [] }; });
    const code = await p.evaluate(() => activeEmps().find(e => peekDay(DATE).pray?.[e.code] != null).code);
    await p.evaluate(c => { setCam('pray', c, peekDay(DATE).pray[c] ? 0 : 1); }, code); await answer('اتسجل غلط');
    await p.waitForTimeout(200);
    const h = await p.evaluate(c => S.history.find(x => x.kind === 'pray' && x.code === c), code);
    eq([h.data.key.reason, typeof h.data.old], ['اتسجل غلط', 'number']);
    await p.evaluate(() => { DATE = todayC(); });
  });
  test('تقييم المديرين كل 4 أيام: الدورات 1/5/9…، التقييم بيكمّل، و«تأكيد» بيثبّته للدورة الجديدة', async () => {
    await as(MAHMOUD); await p.evaluate(() => go('rate'));
    const r = await p.evaluate(async () => {
      const cyc = [cycleStart('2026-11-01'), cycleStart('2026-11-08'), cycleEnd('2026-11-29'), isRateDay('2026-11-13'), isRateDay('2026-11-14')];
      const e = filtered(true).filter(ratable)[0]; const c = e.code;
      for (let i = 0; i <= 12; i++) { const D = day(shiftDay(DATE, -i)); delete D.sh[c]; delete D.carry[c]; }
      const old = shiftDay(cycleStart(DATE), -1); day(old).sh[c] = [2, 1, 2, 1, 2]; day(DATE).att[c] = 'on';
      const before = [rateOf(DATE, 'sh', c, true).carried, rateStale(DATE, 'sh', c), rateDone(DATE, 'sh', c), score(DATE, c).parts.sh];
      render(); const btn = !!document.querySelector(`#rc-${c} button[onclick^="confirmRate"]`);
      await confirmRate(c);
      const after = [rateStale(DATE, 'sh', c), JSON.stringify(peekDay(DATE).sh[c])];
      await setCrit(c, 1, 2);   // التعديل بيبدأ من التقييم المكمّل
      return [cyc, before, btn, after, JSON.stringify(peekDay(DATE).sh[c])];
    });
    eq(r, [['2026-11-01', '2026-11-05', '2026-11-30', true, false], [true, true, true, 0.75], true, [false, '[2,1,2,1,2]'], '[2,2,2,1,2]']);
  });
  test('فترات التأخير: «من / لحد» لكل حالة مربوطة ببعض، والترتيب الغلط مبيتحفظش', async () => {
    await as(OPS); await p.evaluate(() => go('settings'));
    eq(await p.evaluate(() => { const k = { ...S.settings }; setBand('lateMax', 20); const a = [S.settings.graceMin, S.settings.lateMax, S.settings.vlateMax]; setBand('vlateMax', 15);
      const r = [a, S.settings.vlateMax, attFromTime({ shift: 'Morning' }, '09:21'), attFromTime({ shift: 'Morning' }, '09:20')]; Object.assign(S.settings, k); render(); return r; }),
      [[10, 20, 60], 60, 'vlate', 'late']);
  });
  test('ضبط الصورة: مدير التشغيل بيدوس على الصورة ويحرّكها ويكبّرها ويحفظ، ومدير الفرع مبيقدرش', async () => {
    await as(OPS);
    const r = await p.evaluate(async () => { const e = activeEmps()[0]; e.photo = 'data:image/gif;base64,R0lGODlhAQABAAAAACw='; e.photoPos = '';
      const h = futCard(e, 'lg'); const clickable = h.includes('photoEditor(');
      photoEditor(e.code); PE.x = 12; PE.y = -8; PE.z = 1.6; await photoEditorSave();
      const saved = e.photoPos; const html = futCard(e, 'lg');
      return [clickable, saved, html.includes('translate(12%,-8%) scale(1.6)'), photoPosOf({ photoPos: 'x' }).z]; });
    eq(r, [true, '12.0,-8.0,1.60', true, 1]);
    await as(MAHMOUD);
    eq(await p.evaluate(() => futCard(Object.assign({}, activeEmps()[0], { photo: 'x' }), 'lg').includes('photoEditor(')), false);
  });
  test('اللي ليه حساب مدير مبيظهرش في قوايم التقييم (بيفضل في رجل اليوم والعامل المثالي)، ومدير الفريش من غير أقسام بيشوف البقاله', async () => {
    const r = await p.evaluate(() => { const m = S.users.find(u => u.role === 'branch' && u.emp_code); const e = emp(m.emp_code);
      USER = { username: 'haitham', role: 'branch', branch: e.branch, name: 'x', shift: '', depts: [] }; go('rate');
      const inList = filtered(true).filter(ratable).some(x => x.code === e.code), inAll = filtered(true).some(x => x.code === e.code);
      USER = { username: 'f', role: 'fresh', branch: 'البيطاش الرئيسي', name: 'x', shift: '', depts: [] };
      const fresh = filtered(true).filter(ratable); const onlyGrocery = fresh.length > 0 && fresh.every(x => x.dept === 'قسم البقاله');
      return [inList, inAll, isMgrEmp(e.code), onlyGrocery]; });
    eq(r, [false, true, true, true]);
    await as(MAHMOUD);
  });
  test('هيد الكاشير: بيشوف كاشيرات فرعه بس، وبيسجّل باند فبتزيد النقط على التارجت من 85%', async () => {
    const r = await p.evaluate(async () => { USER = { username: 'hcash', role: 'headcashier', branch: 'البيطاش الرئيسي', name: 'x', shift: '', depts: [] }; go('rate');
      const L = filtered(true).filter(ratable); const only = L.length > 0 && L.every(e => e.dept === 'قسم الكاشير' && e.branch === 'البيطاش الرئيسي');
      const e = L[0]; const m = monthOf(DATE); S.cashierEvents = []; await addCashierEvent(e.code, 'smile'); await addCashierEvent(e.code, 'no_receipt'); await addCashierEvent(e.code, 'smile');
      const net = cashierPts(e.code, m); const html = document.querySelector('#main').innerText;
      return [only, net, html.includes('الكاشيرات'), cashierBands().length]; });
    eq(r, [true, 20, true, 8]);
    await as(MAHMOUD);
  });
  test('مدير التشغيل بيشوف أحداث هيد الكاشير على الكاشير في «الموظفين»', async () => {
    const r = await p.evaluate(async () => { USER = { username: 'ops', role: 'ops', name: 'x', branch: null, shift: '', depts: [] };
      const e = activeEmps().find(x => isCashierEmp(x) && ratable(x)); S.cashierEvents = [{ id: 'z1', day: DATE, code: e.code, band: 'smile', pts: 20, note: '', by: 'hcash' }, { id: 'z2', day: DATE, code: e.code, band: 'no_receipt', pts: -20, note: '', by: 'hcash' }];
      const h = cashSummaryHTML(e); return [h.includes('هيد الكاشير'), h.includes('ابتسم'), h.includes('عدم إعطاء الريسيت')]; });
    eq(r, [true, true, true]);
    await as(MAHMOUD);
  });
  test('الملف الكامل: ملخص الأشهر والكروت من الواجهة', async () => {
    const r = await p.evaluate(async () => { const e = activeEmps().find(x => ratable(x)); await openCareer(e.code);
      const t = document.querySelector('.modal, #modal, [class*=modal]')?.innerText || document.body.innerText; closeModal();
      return [t.includes('الملف الكامل'), t.includes('كل شهر'), t.includes('الكروت')]; });
    eq(r, [true, true, true]);
    await as(MAHMOUD);
  });
  test('الهايجين: تقييم ناقص بند بيظهر عليه تحذير، والمكتمل لأ', async () => {
    const r = await p.evaluate(() => [hyWarnHTML([2, 1, 1, null, 2]).includes('ناقص'), hyWarnHTML([2, 1, 1, 1, 2]), hyWarnHTML([]), userBranches({ branch: 'a', branches: ['a', 'b'] }).join(','), inUserBranch({ branch: 'a', branches: ['a', 'b'] }, 'b'), inUserBranch({ branch: 'a', branches: [] }, 'b'), inUserBranch({ branch: '' }, 'z')]);
    eq(r, [true, '', '', 'a,b', true, false, true]);
  });
  test('مين بيقيّم مين (الواجهة): هيد الكاشير ظاهر لمديره مش لهيد كاشير، وبره قايمة المديرين عند التشغيل', async () => {
    const r = await p.evaluate(() => { const e = activeEmps().find(x => isCashierEmp(x) && ratable(x)); const base = S.users.length;
      S.users.push({ username: 'hcz', name: 'هيد', role: 'headcashier', branch: e.branch, shift: '', depts: [], active: true, emp_code: e.code });
      USER = { username: 'mahmoud', role: 'shift', branch: e.branch, shift: 'Morning', depts: [], name: 'x' }; const asMgr = ratable(e);
      USER = { username: 'hcz', role: 'headcashier', branch: e.branch, shift: '', depts: [], name: 'x' }; const asHC = ratable(e);
      const inMgrs = managers().some(u => u.username === 'hcz'); S.users.pop(); return [asMgr, asHC, inMgrs, S.users.length === base]; });
    eq(r, [true, false, false, true]);
    await as(MAHMOUD);
  });
  test('وسام برق: أي عدد في الشهر لموظف أو مدير، وبيتحسب +100 لكل وسام', async () => {
    const r = await p.evaluate(() => { const e = activeEmps().find(x => ratable(x)); const m = monthOf(DATE); S.medals = []; const base = monthSummary(e, m).medal;
      S.medals.push({ code: e.code, month: m, day: DATE }, { code: e.code, month: m, day: DATE }, { code: 'm:x', month: m, day: DATE });
      const u = managers()[0]; S.medals.push({ code: 'm:' + u.username, month: m, day: DATE }); const a = mgrMonth(u, m, DATE).total; S.medals.pop(); const b = mgrMonth(u, m, DATE).total;
      return [base, monthSummary(e, m).medal, medalOf(e.code, m), a - b]; });
    eq(r, [0, 200, 2, 100]);
    await as(MAHMOUD);
  });
  test('دوري المديرين: الكاميرات والهايجين وهيد الكاشير بره الدوري (الكاميرات ليها قايمة خاصة عند التشغيل)', async () => {
    const r = await p.evaluate(() => { const roles = ['cameras', 'hygiene', 'headcashier']; const base = S.users.length;
      roles.forEach((role, i) => S.users.push({ username: 'rx' + i, name: 'x', role, branch: '', shift: '', depts: [], active: true }));
      const inL = roles.map((_, i) => managers().some(u => u.username === 'rx' + i)); S.users.length = base; return inL; });
    eq(r, [false, false, false]);
  });
  test('مدير التشغيل يقدر يشيل صورة الموظف', async () => {
    await p.evaluate(() => { USER = { username: 'ops', role: 'ops', name: 'x', branch: '', shift: '', depts: [] }; window.__e = activeEmps()[3]; __e.photo = 'data:image/png;base64,AAAA'; __e.photoPos = '1,2,1.2'; removeMedia(__e.code, 'photo'); });
    await answer();
    const r = await p.evaluate(() => [__e.photo, __e.photoPos, futCard(__e, 'sm').includes('fc-ph has')]);
    eq(r, ['', '', false]);
    await as(MAHMOUD);
  });
  test('الملف الكامل: الضغط على شهر بيعرض نجوم كل يوم', async () => {
    const r = await p.evaluate(async () => { const e = activeEmps().find(x => ratable(x)); await openCareer(e.code); const m = monthOf(DATE); await careerMonth(e.code, m);
      const t = document.querySelector('#cd')?.innerText || ''; closeModal(); return [t.includes('يوم بيوم'), t.includes('البصمة'), t.includes('الإجمالي')]; });
    eq(r, [true, true, true]);
  });
  test('تقييم المديرين كل 4 أيام: التقييم بيكمّل لحد ما يتغيّر، والنقط والنسبة بيتحسبوا على كل الأيام', async () => {
    const r = await p.evaluate(() => { const u = managers()[0].username; const saveC = S.mgrCrit, saveD = S.mgrDaily; S.mgrDaily = {}; S.mgrCrit = { '2031-03-01': { [u]: [2, 2, 2, 2, 2] }, '2031-03-09': { [u]: [1, 1, 1, 1, 1] } };
      const out = [mgrDayPts('2031-03-05', u), mgrDayPts('2031-03-09', u), mgrDayPts('2031-03-20', u), mgrCritAt('2031-03-20', u).from, mgrRated('2031-02-20', u), cycleStart('2031-03-07'), cycleStart('2031-03-09')];
      S.mgrCrit = saveC; S.mgrDaily = saveD; return out; });
    eq(r, [8, 4, 4, '2031-03-09', false, '2031-03-05', '2031-03-09']);   // فني بس: 4 بنود × 2
  });
  test('الكارت: المثالية مفيهاش رقم افتراضي، والتقييم الإجمالي بعد 3 مؤشرات على الأقل', async () => {
    await as(OPS);
    const r = await p.evaluate(() => { const e = activeEmps()[0]; const f = futStats(e); const have = ['sales', 'disc', 'beh', 'skill', 'ideal'].filter(k => f[k] != null).length;
      return { ideal: f.ideal, ovr: f.ovr, have, g: (msOf(e).cards || {}).g || 0, wins: msOf(e).wins || 0 }; });
    if (!r.g && !r.wins) ok(r.ideal == null || r.ideal !== 55, 'ideal baseline shown');
    ok(r.have >= 3 || r.ovr == null, 'ovr shown with <3 stats: ' + JSON.stringify(r));
  });
  test('ترتيب الأقسام والكباتن: مرتّب بالإنجاز، من غير الأقسام اللي مالهاش تارجت، والموظف يشوف قسمه بس', async () => {
    await as(OPS);
    const r = await p.evaluate(() => { const m = monthOf(DATE); const b = TG.branch || branches()[0]; TG.branch = b; const U = rankData(m, b);
      const sorted = U.every((x, i) => i === 0 || U[i - 1].p.pct >= x.p.pct); const noPct = U.some(x => x.p.pct == null);
      go('target'); const t = document.querySelector('#main').innerText; return { n: U.length, sorted, noPct, t, b }; });
    ok(r.sorted && !r.noPct, 'rank order/null: ' + JSON.stringify({ s: r.sorted, n: r.noPct }));
    if (r.n) ok(r.t.includes('ترتيب الأقسام والكباتن'), 'ranking card missing');
    const e = await p.evaluate(() => { const m = monthOf(DATE); for (const b of branches()) for (const x of rankData(m, b)) { const em = unitMembers(m, b, x.d)[0]; if (em) return { code: em.code, unit: x.d, n: rankData(m, b).length }; } return null; });
    if (e) { await p.evaluate(c => { ME = c; USER = null; go('target'); }, e.code); const t = await p.evaluate(() => document.querySelector('#main').innerText); ok(t.includes('ترتيب قسمك'), 'employee rank missing'); }
  });
  test('بحث باليوم: لو الشيت لسه ماتحدّثش باليوم، بيقول «لسه مستني الشيت» بدل «اتحسم»', async () => {
    await as({ username: 'hr1', name: 'الـ HR', role: 'hr', branch: '', shift: '', depts: [] });
    const t = await p.evaluate(() => { const keep = [DATE, S.dayReview]; const a = activeEmps()[0]; const d = '2026-11-13';
      S.dayReview = { pending: [], done: [], plan: { [a.code]: ['2026-11-03'] } }; delete day(d).att[a.code]; DATE = d; RANK_CACHE = null; go('dayq'); const out = document.querySelector('#main').innerText; [DATE, S.dayReview] = keep; RANK_CACHE = null; return out; });
    ok(t.includes('لسه مستني الشيت') && !t.includes('اتحسم أو بصم') && t.includes('7:43') && t.includes('كل دقيقة'), 'no-data day: ' + t.slice(0, 300));
  });
  test('تقييم اليوم: مفيش زرار «+ ½ مثالي» (الكارت الأخضر هو التقدير)', async () => {
    await as({ username: 'haitham', name: 'هيثم', role: 'branch', branch: 'البيطاش الرئيسي', shift: '', depts: [] });
    const t = await p.evaluate(() => { go('rate'); return document.querySelector('#main').innerText; });
    ok(!t.includes('½ مثالي') && !t.includes('سلوك مثالي ½') && t.includes('أخضر'), 'bonus button still shown: ' + t.slice(0, 200));
  });
  test('تارجت بالكيلو والوحدات: نسبة القسم = متوسط النسبتين، والكميات مخفية عن الترتيب', async () => {
    await as(OPS);
    const r = await p.evaluate(() => { const m = monthOf(DATE); const b = branches()[0]; const d = 'قسم اختبار الوحدات'; const key = deptKey(b, d);
      const keepT = S.targets[m]?.[key]; const keepS = S.sales; const agg = salesAgg(m, b, DATE);
      S.targets[m] = S.targets[m] || {}; S.targets[m][key] = { type: 'sales', items: [{ key: 'ka', name: 'ك' }, { key: 'ub', name: 'و', u: 'unit' }], total: 100, totalUnits: 50 };
      const sold = { ka: 50, ub: 50 }; const orig = salesAgg; window.salesAgg = () => ({ ka: { qty: sold.ka }, ub: { qty: sold.ub } });
      const p1 = deptProgress(m, b, d, DATE); window.salesAgg = orig;
      if (keepT) S.targets[m][key] = keepT; else delete S.targets[m][key];
      return { pk: p1.kg.pct, pu: p1.unit.pct, pct: p1.pct }; });
    eq([r.pk, r.pu, r.pct], [50, 100, 75]);
    const t = await p.evaluate(() => { TG.branch = branches()[0]; go('target'); return document.querySelector('#main').innerText; });
    ok(!/من\s[\d٠-٩,٫.]+\sكجم|\sكجم/.test(t), 'quantities shown in ranking');
  });
  test('بحث إضافة الأصناف: بيتحدّث وانت بتكتب، ونجمي (جبنه*رومي)، ومن غير إعادة رسم الصفحة', async () => {
    await as(OPS);
    const r = await p.evaluate(() => { const m = monthOf(DATE); TG.branch = branches()[0]; const U = rankData(m, TG.branch); TG.dept = (U.find(x => x.p.type === 'sales') || U[0]).d; TG.mode = 'edit'; DRAFT = null; go('target');
      const base = baseFor(m), names = Object.values(base).map(v => v.name); const target = names.find(n => n.split(' ').length >= 2) || names[0]; const words = target.split(' ');
      const inp = document.querySelector('input[oninput^="itemSearch"]'); inp.value = words[0] + '*' + words[words.length - 1]; inp.dispatchEvent(new Event('input'));
      const html = document.getElementById('itemList').innerText; const same = document.querySelector('input[oninput^="itemSearch"]') === inp;
      inp.value = 'zzzzنادر'; inp.dispatchEvent(new Event('input')); const empty = document.getElementById('itemList').innerText.includes('مفيش صنف');
      return { hit: html.includes(words[0]), same, empty }; });
    ok(r.hit && r.same && r.empty, JSON.stringify(r));
  });
  test('رفع الملفات: شيت الإجازات إكسيل بس، والباقي إكسيل أو CSV — مش PDF', async () => {
    const r = await p.evaluate(() => { const toasts = []; const keep = window.toast; window.toast = m => toasts.push(m);
      const out = [sheetFileOk({ name: 'x.pdf' }, { csv: false }), sheetFileOk({ name: 'x.csv' }, { csv: false }), sheetFileOk({ name: 'جدول.XLSX' }, { csv: false }), sheetFileOk({ name: 'a.xls' }, { csv: false }),
        sheetFileOk({ name: 'a.csv' }), sheetFileOk({ name: 'a.pdf' }), sheetFileOk({ name: 'a.docx' })]; window.toast = keep; return { out, n: toasts.length, pdfMsg: toasts[0] }; });
    eq(r.out, [false, false, true, true, true, false, false]); ok(r.n === 4 && /إكسيل/.test(r.pdfMsg), JSON.stringify(r));
  });
  test('موظف الكاميرات موظف عادي: مدير الفرع بيقيّمه، ومفيش كاميرا بتقيّم كاميرا، والمديرين مبيتقيّموش', async () => {
    const r = await p.evaluate(() => { const keep = [S.mgrs, S.users, USER]; S.users = []; S.mgrs = [{ role: 'cameras', emp_code: '9001', active: true }, { role: 'headcashier', emp_code: '9002', active: true }, { role: 'branch', emp_code: '9003', active: true }];
      USER = { username: 'haitham', role: 'branch', branch: 'البيطاش الرئيسي' }; const a = [isMgrEmp('9001'), isMgrEmp('9002'), isMgrEmp('9003')];
      USER = { username: 'c1', role: 'cameras', branch: 'البيطاش الرئيسي' }; const b = isMgrEmp('9001');
      [S.mgrs, S.users, USER] = keep; return { a, b }; });
    eq([r.a, r.b], [[false, false, true], true]);
  });
  test('بروفايل الموظف (للمديرين): تفاصيل البنود من مدير الفرع والشيفت بس، من غير عمود التشغيل', async () => {
    await as(OPS);
    const t = await p.evaluate(() => { const e = activeEmps().find(x => x.dept !== 'قسم البقاله'); openEmp(e.code); const m = document.querySelector('#modal, .modal, #modalBody') || document.body; return m.innerText; });
    ok(t.includes('تفاصيل البنود') && t.includes('مدير الفرع') && t.includes('مدير الشيفت') && !/\sالتشغيل\s/.test(t.split('تفاصيل البنود')[1]?.slice(0, 200) || ''), 'ops column still shown');
  });
  test('تفاصيل البنود: البقاله (فريش) مدير الفرع + الفريش بس، وباقي الأقسام مدير الفرع + الشيفت', async () => {
    await as(OPS);
    const r = await p.evaluate(() => { const get = e => { openEmp(e.code); const t = document.body.innerText; return (t.split('تفاصيل البنود')[1] || '').slice(0, 320); };
      const g = get(activeEmps().find(x => x.dept === 'قسم البقاله')), o = get(activeEmps().find(x => x.dept !== 'قسم البقاله' && !isFresh(x)));
      return { g: [g.includes('الفريش فود'), g.includes('مدير الشيفت')], o: [o.includes('مدير الشيفت'), o.includes('الفريش فود')] }; });
    eq([r.g, r.o], [[true, false], [true, false]]);
  });
  test('لوحة الفروع: مشاهد التلفزيون بتتقلب لوحدها (نتايج الفرعين + الكروت الخضرا)، من غير شبكة كروت الموظفين، وعامة من غير دخول', async () => {
    for (const who of [OPS, null]) {
      await as(who);
      const r = await p.evaluate(async () => { go('dash'); const ids = () => !!document.getElementById('tvStage') && !!document.getElementById('tvScene');
        const sc = tvScenes().map(e => e.f.name); const t0 = document.getElementById('tvScene').innerText; tvShow(TV_I + 1); const t1 = document.getElementById('tvScene').innerText;
        const i1 = TV_I; render(); const kept = TV_I === i1;   // إعادة الرسم ماترجّعش لأول مشهد
        const txt = document.querySelector('#main').innerText;
        const cards = (() => { TV_I = tvScenes().findIndex(e => e.f === sceneCards); tvShow(TV_I, true); return document.getElementById('tvScene').innerText; })();
        go('me'); const stopped = TV_TIMER === null; go('dash');
        return { ids: ids(), first: sc[0], hasCards: sc.includes('sceneCards'), both: sc.filter(n => n === 'sceneDay').length >= 2, changed: t0 !== t1, kept, grid: !!document.querySelector('.g-emp') || /لم يُقيَّم/.test(txt), greens: cards.includes('الكروت الخضرا') && !/السبب|أصفر|أحمر/.test(cards), stopped }; });
      ok(r.ids && r.first === 'sceneBranches' && r.hasCards && r.both && r.changed && r.kept && !r.grid && r.greens && r.stopped, JSON.stringify(r));
    }
  });
  test('مستني قرارك (مدير التشغيل): من غير أيام المراجعة وقرارات الـ HR (بتتشاف من تابها)', async () => {
    await as(OPS); const t = await p.evaluate(() => { S.dayReview = { pending: [{ code: activeEmps()[0].code, day: '2026-11-04' }], done: [{ code: activeEmps()[0].code, day: '2026-11-04', kind: 'off', at: new Date().toISOString() }], plan: {} }; return opsPendingHTML(); });
    ok(!t.includes('يوم فاضي محتاج مراجعة') && !t.includes('قرار من الـ HR'), t.slice(0, 200));
  });
  test('عين شمس مفيهاش فريش: البقاله هناك مدير فرع + مدير شيفت، وفي البيطاش فريش', async () => {
    const r = await p.evaluate(() => ({ ain: isFresh({ dept: 'قسم البقاله', branch: 'عين شمس' }), bit: isFresh({ dept: 'قسم البقاله', branch: 'البيطاش الرئيسي' }) }));
    eq(r, { ain: false, bit: true });
  });
  test('مجموعات المصنع: التشغيل يعملها من الإعدادات، والليدر بيشوف مجموعته بس مع فلتر المجموعات', async () => {
    await as(OPS);
    const f = await p.evaluate(() => { S.settings.hideFactory = false; const es = activeEmps().filter(e => e.branch === 'المصنع').slice(0, 3); return es.map(e => e.code); });
    ok(f.length === 3, 'factory employees in demo');
    await p.evaluate(codes => { S.settings.ratingGroups = [{ id: 'g1', name: 'التعبئة', leader: 'ldr', members: [codes[0], codes[1]] }, { id: 'g2', name: 'التغليف', leader: '', members: [codes[2]] }]; go('settings'); }, f);
    ok((await main()).includes('التعبئة') && (await main()).includes('مجموعات المصنع'), 'settings card lists groups');
    eq(await p.evaluate(codes => [isFresh({ branch: 'المصنع', dept: 'x' }), groupOf(codes[2]).name], f), [true, 'التغليف']);
    await as({ username: 'ldr', name: 'ليدر', role: 'fresh', branch: 'المصنع', shift: '', depts: [] });
    eq(await p.evaluate(codes => codes.map(c => inScope(emp(c))), f), [true, true, false]);
    await p.evaluate(() => { S.settings.ratingGroups = []; });
  });
  test('المصنع مخفي مؤقتًا: موظفينه مش في أي قايمة ولا فروع ولا لوحة، ويرجع بإعداد hideFactory=false', async () => {
    await as(OPS);
    const r = await p.evaluate(() => { const keep = S.settings.hideFactory; delete S.settings.hideFactory; const hid = [activeEmps().some(e => e.branch === 'المصنع'), branches().includes('المصنع'), S.employees.some(e => e.branch === 'المصنع')];
      S.settings.hideFactory = false; const shown = [activeEmps().some(e => e.branch === 'المصنع'), branches().includes('المصنع')]; delete S.settings.hideFactory; if (keep !== undefined) S.settings.hideFactory = keep; return { hid, shown }; });
    eq(r, { hid: [false, false, true], shown: [true, true] });
  });
  test('صفحتي للمديرين: كارت المدير + «كارتك وصل فين» لكل اللي بيقيّم (شيفت · فرع · فريش · كاميرات · هيد كاشير · هايجين)', async () => {
    await as(OPS);
    const r = await p.evaluate(() => ['shift', 'branch', 'fresh', 'cameras', 'headcashier', 'hygiene'].map(role => {
      const u = (S.users || []).find(x => x.role === role) || { username: 't_' + role, name: 'مدير', role, branch: 'البيطاش الرئيسي', shift: 'Morning' };
      const h = mgrProfileHTML(u, true); return h.includes('class="fc ') && h.includes('كارتك وصل فين') && h.includes('fc-stats');
    }));
    eq(r, [true, true, true, true, true, true]);
    // نجوم النهارده للمدير (بند بند) وللموظف عند مدير التشغيل
    {const t = await p.evaluate(() => { const u = S.users.find(x => x.role === 'shift'); const ops = S.users.find(x => x.role === 'ops'); const h = mgrProfileHTML(u, false);
      const e = activeEmps()[0]; const prev = USER; USER = ops; let h2 = ''; try { openEmp(e.code); h2 = document.body.innerHTML; closeModal(); } finally { USER = prev; }
      return [h.includes('نجوم النهارده') && h.includes('مدير التشغيل'), h2.includes('نجومه النهارده')]; });
     eq(t, [true, true]);}
    eq(await p.evaluate(() => mgrProfileHTML(S.users.find(x => x.role === 'ops'), true).includes('كارتك وصل فين')), false);   // مدير التشغيل مالوش كارت
  });
  test('يوم الشغل: بعد 12 بالليل وقبل 6 الصبح لسه يوم امبارح (تقييم شيفت الليل)، ومن 6 اليوم الجديد', async () => {
    const at = iso => p.evaluate(iso => { const n = Date.now; Date.now = () => new Date(iso).getTime(); const r = bizToday(); Date.now = n; return r; }, iso);
    eq([await at('2026-11-19T00:40:00+02:00'), await at('2026-11-19T05:59:00+02:00'), await at('2026-11-19T06:05:00+02:00'), await at('2026-11-18T22:00:00+02:00')], ['2026-11-18', '2026-11-18', '2026-11-19', '2026-11-18']);
  });
  test('الكاميرات بره دوري المديرين: ليها قايمة تقييم خاصة عند التشغيل، وباقي تقييمها زي أي موظف', async () => {
    await as(OPS); await p.evaluate(() => go('me'));
    const h = await main();
    ok(h.includes('تقييم فريق الكاميرات'), 'cameras box for ops');
    eq(await p.evaluate(() => [managers().some(u => u.role === 'cameras'), mgrRanks().some(x => x.u.role === 'cameras')]), [false, false]);
    eq(await p.evaluate(() => { const u = S.users.find(x => x.role === 'cameras'); const e = emp(u.emp_code); USER = { username: 'brx', role: 'branch', branch: e.branch, shift: '', depts: [] }; return !!e && ratableBy(USER, e); }), true);   // مدير الفرع بيقيّم موظف الكاميرات عادي
  });
  test('مدير التشغيل: كروت اللاعبين مخفية (مفتاح في الإعدادات)، والضغط على موظف في «الموظفين» بيفتح كارته الكامل', async () => {
    await as(OPS);
    const r = await p.evaluate(() => { const t0 = document.querySelector('#nav').innerText.includes('كروت اللاعبين'); S.settings.showPlayersOps = true; renderNav(); const t1 = document.querySelector('#nav').innerText.includes('كروت اللاعبين'); S.settings.showPlayersOps = false; renderNav();
      go('rate'); const el = document.querySelector('#main .emp-top'); const hasClick = !!el && (el.getAttribute('onclick') || '').startsWith('openEmp(');
      el.click(); const m = document.querySelector('#modal').innerText; closeModal(); return [t0, t1, hasClick, m.includes('نجومه النهارده')]; });
    eq(r, [false, true, true, true]);
  });
  test('مدير التشغيل: تاب «ملفات الموظفين» مخفي (مفتاح في الإعدادات)', async () => {
    await as(OPS);
    const r = await p.evaluate(() => { const n = () => document.querySelector('#nav').innerText.includes('ملفات الموظفين'); const a = n(); S.settings.showEmpsOps = true; renderNav(); const b = n(); S.settings.showEmpsOps = false; renderNav(); return [a, b]; });
    eq(r, [false, true]);
  });
  test('بحث باليوم: اللي بصم في يوم راحته المكتوبة بيظهر «بصم في يوم راحته» بأزراره، مش «متحسب غياب»', async () => {
    await as(OPS);
    const r = await p.evaluate(() => { const e = activeEmps().find(x => x.branch === 'البيطاش الرئيسي'); const d = DATE; day(d).att[e.code] = 'on';
      S.dayReview = { pending: [{ code: e.code, day: d, type: 'worked' }], done: [], plan: { [e.code]: [d] } }; const h = dayViewHTML(S.dayReview); return [h.includes('بصم في يوم راحته'), h.includes('اشتغل عادي'), h.includes('متحسب غياب')]; });
    eq(r, [true, true, false]);
  });
  test('بدّل راحته من غير يوم: بيتسجل، وبطاقة الموظف بتبيّن «راحة مستحقة» لحد ما يتقرر له راحة بعده', async () => {
    await as(OPS);
    const r = await p.evaluate(() => { const e = activeEmps()[0]; const R = { pending: [], done: [{ code: e.code, day: '2026-12-03', kind: 'swap', swap: null }], plan: {} };
      const a = owedOf(e.code, R).length; R.done.push({ code: e.code, day: '2026-12-08', kind: 'off' }); const b = owedOf(e.code, R).length; return [a, b]; });
    eq(r, [1, 0]);
  });
  test('تنبيه تأخير دورة المديرين: دورة خلصت من غير ما التشغيل يقيّم مدير بيظهر في «مستني قرارك»، وبيختفي بعد التقييم', async () => {
    await as(OPS);
    const r = await p.evaluate(() => { const keep = [DATE, S.mgrCrit, S.settings.autoFullFrom]; DATE = '2026-12-06'; S.settings.autoFullFrom = '2026-12-01'; S.mgrCrit = {};
      const u = managers()[0]; const a = mgrLateCycles().some(x => x.u.username === u.username && x.cs === '2026-12-01' && x.ce === '2026-12-04');
      S.mgrCrit = { '2026-12-01': { [u.username]: [2, 2, 2, 2] } }; const b = mgrLateCycles().some(x => x.u.username === u.username);
      const t = (S.mgrCrit = {}, opsPendingHTML()).includes('لسه ماتقيّمش في دورة'); DATE = keep[0]; S.mgrCrit = keep[1]; S.settings.autoFullFrom = keep[2]; return [a, b, t]; });
    eq(r, [true, false, true]);
  });
  test('كارت هيد الكاشير بنفس شكل كارت الموظف العادي (سيلز/انضباط/سلوك...)، وباقي المديرين زي ما هم', async () => {
    await as(OPS);
    const r = await p.evaluate(() => { const e = S.employees.find(x => x.active !== false); const hc = { username: 'hc_t', name: 'هيد كاشير', role: 'headcashier', branch: e.branch, emp_code: e.code }, sh = S.users.find(x => x.role === 'shift');
      return [mgrFutCard(hc) === futCard(e), mgrFutCard(hc).includes('<span>سيلز</span>'), mgrFutCard(sh).includes('<span>أصوات</span>')]; });
    eq(r, [true, true, true]);
  });
  test('ياسمين (HR) مش في تقييم المديرين ولا ترتيبهم، وتاب السوق من غير تقييم', async () => {
    await as(OPS);
    const r = await p.evaluate(() => { const hr = { username: 'hr_t', role: 'hr', name: 'HR تجربة', active: true }; S.users.push(hr); (S.mgrs || (S.mgrs = S.users)); go('league'); const l = document.querySelector('#main').innerText; go('me'); const m = document.querySelector('#main').innerText; S.users.pop();
      return [m.includes('HR تجربة'), l.includes('تقييم المديرين'), m.includes('ترتيب المديرين')]; });
    eq(r, [false, false, true]);
  });
  test('المدير المثالي: 50% تقييم التشغيل (فني) + 50% أداؤه كموظف — الفريق والتصويت مؤشرات للألقاب بس', async () => {
    const r = await p.evaluate(() => { const m = monthOf(DATE); const u = managers().find(x => mgrEmp(x)) || managers()[0]; const s = mgrScore(u, m, DATE); const W = MGR_W();
      const exp = s.ownPct == null ? Math.round(s.opsPct) : Math.round((s.opsPct * W.ops + s.ownPct * W.own) / (W.ops + W.own));
      const t = JSON.stringify(Object.keys(mgrCardStats(u)).filter(k => ['ops', 'own', 'team', 'votes', 'wins', 'titles'].includes(k)));
      const all = managers().flatMap(x => mgrTitles(x)); return [W, s.score === exp, t, managers().every(x => mgrTitles(x).length >= 1) && all.every(x => ['المدرب الأفضل', 'القائد', 'المطوّر', 'الملتزم', 'مدرب الفريق', 'صاحب الانضباط', 'مدير الفريق', 'محبوب الفريق'].includes(x)), MGR_CRITERIA.length]; });
    eq(r, [{ ops: 50, own: 50 }, true, '["ops","own","team","votes","wins","titles"]', true, 4]);
  });
  test('شارك كارتي: زرار في صفحة الموظف والمدير، وبيطلّع صورة PNG (مشاركة أو تنزيل)', async () => {
    await as(OPS);
    const has = await p.evaluate(() => [empProfileHTML(activeEmps()[0]).includes('شارك كارتي'), mgrProfileHTML(S.users.find(u => u.role === 'shift'), true).includes('شارك كارتي'), mgrProfileHTML(S.users.find(u => u.role === 'ops'), true).includes('شارك كارتي')]);
    eq(has, [true, true, false]);
    await p.evaluate(() => { document.body.insertAdjacentHTML('beforeend', '<div id="main"><div class="fc">x</div></div>'); window.html2canvas = async () => { const c = document.createElement('canvas'); c.width = 20; c.height = 20; return c; }; });
    const dl = p.waitForEvent('download', { timeout: 5000 });
    await p.evaluate(() => { shareCard('علاء', 92); });
    const d = await dl; ok(/\.png$/.test(d.suggestedFilename()), 'png download: ' + d.suggestedFilename());
  });
  test('تنبيه التقييم عند التشغيل: الموظف اللي بصم ومتقيّمش بيظهر، واللي مابصمش لأ، ولما الكل يخلص بيقول خلّصوا', async () => {
    await as(OPS);
    const r = await p.evaluate(() => { const D = day(DATE); const save = { att: { ...D.att }, br: { ...D.br }, sh: { ...D.sh }, fr: { ...D.fr }, hy: { ...D.hy }, carry: { ...D.carry }, pray: { ...D.pray }, brk: { ...D.brk } };
      const br = S.users.find(u => u.role === 'branch'); const e = activeEmps().find(x => x.branch === br.branch && inScopeOf(br, x) && !(S.users || []).some(u => u.emp_code === x.code));
      for (const f of ['att', 'br', 'sh', 'fr', 'hy', 'carry', 'pray', 'brk']) D[f] = {};
      const get = () => (unratedReport(DATE).rows.find(x => x.u.username === br.username) || { miss: [] }).miss.map(x => x.code);
      const ro = window.rateOf, mi = window.manualIn; window.rateOf = () => ({ arr: null }); window.manualIn = () => false;   // موظف جديد من غير أي تقييم قديم يكمّل منه
      D.att[e.code] = 'on'; const a = get().includes(e.code);   // بصم ومتقيّمش
      window.rateOf = ro; window.manualIn = mi; D.br[e.code] = [2, 2, 2, 2]; const b = get().includes(e.code);   // اتقيّم
      D.br = {}; D.att[e.code] = 'abs'; const c = get().includes(e.code);   // غايب
      const html = (D.att = {}, unratedHTML()); for (const f of Object.keys(save)) D[f] = save[f];
      return [a, b, c, html.includes('خلّص')]; });
    eq(r, [true, false, false, true]);
  });
  test('لوحة الشرف: زرار «شارك لوحة الشرف» بيظهر لما يتعلن رجل يوم، وبيطلّع صورة واحدة فيها كل الفايزين', async () => {
    await as(OPS);
    const r = await p.evaluate(async () => { const D = day(DATE); const save = D.winners; D.winners = {}; go('day'); const before = document.body.innerText.includes('شارك لوحة الشرف');
      const b = branches()[0]; D.winners[`${b}|Morning`] = activeEmps().filter(e => e.branch === b && e.shift === 'Morning').slice(0, 2).map(e => e.code); go('day');
      const after = document.body.innerText.includes('شارك لوحة الشرف'); let html = '';
      window.html2canvas = async el => { html = el.outerHTML; const c = document.createElement('canvas'); c.width = 10; c.height = 10; return c; };
      const dl = new Promise(res => setTimeout(res, 50)); await shareHonorBoard(); await dl; D.winners = save; return [before, after, (html.match(/class="fc /g) || []).length, html.includes('لوحة الشرف')]; });
    eq(r, [false, true, 2, true]);
  });
  test('لوحة الشرف: صورة منفصلة لكل شيفت في كل فرع', async () => {
    await as(OPS);
    const r = await p.evaluate(async () => { const D = day(DATE); const save = D.winners; D.winners = {}; const b = branches()[0];
      for (const g of ['Morning', 'Night']) D.winners[`${b}|${g}`] = activeEmps().filter(e => e.branch === b && shiftGroup(e.shift) === g).slice(0, 1).map(e => e.code);
      let calls = 0, htmls = []; window.html2canvas = async el => { calls++; htmls.push(el.outerHTML); const c = document.createElement('canvas'); c.width = 10; c.height = 10; return c; };
      await shareHonorBoard(); D.winners = save; return [calls, htmls[0].includes('صباحي') || htmls[0].includes('Morning') || htmls[0].includes('شيفت'), htmls[0] !== htmls[1]]; });
    eq(r, [2, true, true]);
  });
  test('رجل اليوم: غير مدير التشغيل مبيشوفش الترتيب والمرشحين — «لسه ماتعتمدش» وبعد الاعتماد رجل اليوم بس', async () => {
    await as(MAHMOUD);
    const r = await p.evaluate(() => { const D = day(DATE); const save = D.winners; D.winners = {}; F.branch = ''; go('day'); const a = document.querySelector('#main').innerText;
      const b = branches()[0]; const g = SHIFT_GROUPS.find(x => winnersFor(b, x) && activeEmps().some(e => e.branch === b && shiftGroup(e.shift) === x));
      D.winners[`${b}|${g}`] = [activeEmps().find(e => e.branch === b && shiftGroup(e.shift) === g).code]; go('day'); const c = document.querySelector('#main').innerText; D.winners = save;
      return [a.includes('لسه ماتعتمدش'), a.includes('المرشحين'), c.includes('رجل اليوم'), c.includes('المرشحين (')]; });
    eq(r, [true, false, true, false]);
  });
  test('مدير التشغيل: دوس على صف «لسه ماتقيّمش» بيفتح الموظفين الناقصين بس، و«عرض الكل» بيرجّع الباقي', async () => {
    await as(OPS);
    const r = await p.evaluate(() => { const D = day(DATE); const sv = { att: { ...D.att }, br: { ...D.br }, sh: { ...D.sh }, fr: { ...D.fr }, carry: { ...D.carry } };
      const es = activeEmps().filter(x => !(S.users || []).some(u => u.emp_code === x.code)).slice(0, 3); for (const f of Object.keys(sv)) D[f] = {}; es.forEach(e => D.att[e.code] = 'on');
      const ro = window.rateOf, mi = window.manualIn; window.rateOf = () => ({ arr: null }); window.manualIn = () => false;
      const row = unratedReport(DATE).rows.find(x => x.miss.length); const clickable = unratedHTML().includes("rateOnly('");
      rateOnly(row.u.username); const cards = document.querySelectorAll('#main [id^="rc-"]').length; const banner = document.querySelector('#main').innerText.includes('الناقصين عند');
      rateOnly(null); const all = document.querySelectorAll('#main [id^="rc-"]').length;
      window.rateOf = ro; window.manualIn = mi; for (const f of Object.keys(sv)) D[f] = sv[f]; RATE_ONLY = null; go('me');
      return [clickable, cards === row.miss.length || cards <= 30, banner, all >= cards]; });
    eq(r, [true, true, true, true]);
  });
  test('ميعاد قفل واحد للكل: closeAt = 03:00 يعني يوم 4 بيتقفل 3 الفجر يوم 5 لكل الشيفتات، وفاضي = حساب الشيفت القديم', async () => {
    await as(OPS);
    const r = await p.evaluate(() => { const sv = S.settings.closeAt; const old = ['B|Morning', 'B|Night'].map(g => closeDeadline('2026-12-04', g).getHours());
      S.settings.closeAt = '03:00'; const a = ['B|Morning', 'B|Night', 'B|Between'].map(g => { const d = closeDeadline('2026-12-04', g); return d.getDate() + ':' + d.getHours(); }); S.settings.closeAt = sv; return [old, a]; });
    eq(r[1], ['5:3', '5:3', '5:3']); ok(r[0][0] !== r[0][1]);
  });
  test('التشكيلة المثالية: ملعب بكروت (10 موظفين + 2 مديرين بحد أقصى)، لمدير التشغيل بس لحد ما تتنشر للكل، والتاريخ بيرجع زي ما كان', async () => {
    await as(OPS);
    const r = await p.evaluate(() => { const d0 = DATE; const sv = S.settings.totwAll; S.settings.totwAll = false;
      renderNav(); const opsTab = [...document.querySelectorAll('#nav button')].some(b => b.textContent.includes('التشكيلة المثالية'));
      go('totw'); const pitch = !!document.querySelector('.tp-pitch'); const n = document.querySelectorAll('.tp-c .fc').length;
      const emps = document.querySelectorAll('.tp-c .fc.tp').length, ids = n;
      const keep = USER; USER = (S.mgrs || S.users).find(u => u.role === 'shift' || u.role === 'branch'); renderNav(); const mgrHidden = ![...document.querySelectorAll('#nav button')].some(b => b.textContent.includes('التشكيلة المثالية'));
      S.settings.totwAll = true; renderNav(); const mgrShown = [...document.querySelectorAll('#nav button')].some(b => b.textContent.includes('التشكيلة المثالية'));
      USER = keep; S.settings.totwAll = sv; go('me'); return [opsTab, pitch, n <= 12, ids === n, mgrHidden, mgrShown, DATE === d0]; });
    eq(r, [true, true, true, true, true, true, true]);
  });
  test('تنبيه المقيّم: الموظف اللي بصم ومتقيّمش بيظهر عند مدير فرعه (بانر + عداد على التاب)، واللي مابصمش لأ', async () => {
    await as(MAHMOUD);
    const r = await p.evaluate(() => { const D = day(DATE); const sv = { att: { ...D.att }, br: { ...D.br }, sh: { ...D.sh }, fr: { ...D.fr }, carry: { ...D.carry } };
      const e = activeEmps().find(x => inScopeOf(USER, x) && !(S.users || []).some(u => u.emp_code === x.code)); for (const f of Object.keys(sv)) D[f] = {};
      const ro = window.rateOf, mi = window.manualIn; window.rateOf = () => ({ arr: null }); window.manualIn = () => false;
      const none = myUnrated().length; D.att[e.code] = 'on'; const one = myUnrated().map(x => x.code).includes(e.code);
      const banner = unratedBannerHTML().includes('بصّموا ولسه ماقيّمتهمش'); renderNav(); const tab = document.querySelector('#nav .cnt') != null;
      D.att[e.code] = 'abs'; const abs = myUnrated().map(x => x.code).includes(e.code);
      window.rateOf = ro; window.manualIn = mi; for (const f of Object.keys(sv)) D[f] = sv[f]; return [none, one, banner, tab, abs]; });
    eq(r, [0, true, true, true, false]);
  });
  test('أيام للمراجعة: اللي بصم في يوم راحته بيظهر («بدّل راحته» / «اشتغل عادي») والراحة بتتنقل', async () => {
    await as({ username: 'hr1', name: 'الـ HR', role: 'hr', branch: '', shift: '', depts: [] });
    const e = await p.evaluate(() => { const e = activeEmps().find(x => x.branch === 'البيطاش الرئيسي'); return { code: e.code, name: e.name }; });
    await p.evaluate(code => { S.dayReview = { pending: [{ code, day: '2026-12-10', type: 'worked' }], done: [], plan: { [code]: ['2026-12-10', '2026-12-17'] } }; day('2026-12-10').att[code] = 'on'; day('2026-12-12').att[code] = 'abs'; go('review'); }, e.code);
    const t = await main(); ok(t.includes('بصم في يوم راحته') && t.includes('اشتغل عادي') && t.includes(e.name), 'worked-day card');
    await p.evaluate(code => { document.getElementById('rs-' + code + '-2026-12-10').value = '2026-12-12'; reviewSwap(code, '2026-12-10'); }, e.code);
    await p.waitForTimeout(150);
    const r = await p.evaluate(code => [dayRev().pending.length, dayRev().done[0].kind, dayRev().done[0].swap, dayRev().plan[code], peekDay('2026-12-12').att[code], peekDay('2026-12-10').att[code]], e.code);
    eq(r, [0, 'swap', '2026-12-12', ['2026-12-12', '2026-12-17'], 'off', 'on']);
    await p.evaluate(code => reviewUndo(code, '2026-12-10'), e.code); await p.waitForTimeout(150);
    eq(await p.evaluate(code => [dayRev().pending[0]?.type, dayRev().plan[code], peekDay('2026-12-12').att[code], peekDay('2026-12-10').att[code]], e.code), ['worked', ['2026-12-10', '2026-12-17'], 'abs', 'on']);
  });
  test('مفيش أخطاء في الصفحة', async () => eq(p.errors, []));
  await run('المرحلة الأولى — الشاشات (نسخة التجربة)');
  await b.close();
})();
