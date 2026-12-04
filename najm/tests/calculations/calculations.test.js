// الحسابات: نجوم اليوم، البصمة، المدير المباشر، الهايجين، الكروت، نقط التارجت، شرط العشرة الأوائل
const { test, run, eq, ok, browser, openApp } = require('../helpers');

(async () => {
  const b = await browser();
  const p = await openApp(b);
  const ev = (fn, arg) => p.evaluate(fn, arg);

  test('البصمة: في ميعاده 2 · تأخير بسيط 1.2 · كبير 0.4 · غياب 0 · إجازة مش بتتحسب', async () => {
    eq(await ev(() => ['on', 'late', 'vlate', 'abs', 'off', null].map(attStar)), [2, 1.2, 0.4, 0, null, null]);
  });
  test('وقت البصمة ← حالة (سماح 10 دقايق، تأخير بسيط لحد 30)', async () => {
    eq(await ev(() => { const e = { shift: 'Morning' }; return ['09:05', '09:25', '09:50', '08:40'].map(t => attFromTime(e, t)); }), ['on', 'late', 'vlate', 'on']);
    // «تأخير كبير لحد» (60 دقيقة افتراضي): بعده «فوق الحد» = حاضر من غير نجوم بصمة
    eq(await ev(() => { const e = { shift: 'Morning' }, k = S.settings.vlateMax; const a = ['10:00', '10:01'].map(t => attFromTime(e, t)); S.settings.vlateMax = 90; const b = attFromTime(e, '10:01'); S.settings.vlateMax = k; return [...a, b, attStar('xlate'), WORK_ST.includes('xlate')]; }), ['vlate', 'xlate', 'vlate', 0, true]);
  });
  test('بنود التقييم: 5 بنود من 0 لـ 2 = نجمة، والناقص مايتحسبش', async () => {
    eq(await ev(() => [crit([2, 2, 2, 2, 2]), crit([1, 1, 1, 1, 1]), crit([2, 2, 1, 2, 2]), crit([2, 2, null, 2, 2]), crit(null)]), [1, 0.5, 1, null, null]);
  });
  test('الدرجة الكاملة لعدم التقييم: بعد الإغلاق الناقص (هايجين / كاميرات / مدير فرع / شيفت) بياخد الكامل، واللي قيّم بإيده بيتحسب، ومدير التشغيل بيقيّم بدله', async () => {
    eq(await ev(() => {
      const keepD = S.days, keepS = S.settings.autoFullFrom, keepV = S.settings.scoreV2From, keepU = S.mgrs; const e = activeEmps().find(x => !isFresh(x) && !isAcctEmp(x.code));
      S.settings.autoFullFrom = '2026-01-01'; S.settings.scoreV2From = '2026-01-01';
      const c = e.code, d1 = '2026-01-05', d2 = '2026-01-09';
      S.days = { [d1]: { att: { [c]: 'on' }, br: {}, sh: {}, fr: {}, ops: {}, hy: {}, pray: {}, brk: {}, bonus: {}, carry: {} }, [d2]: { att: { [c]: 'on' }, br: {}, sh: {}, fr: {}, ops: {}, hy: { [c]: [-1, -1, -1, -1, -1] }, pray: {}, brk: {}, bonus: {}, carry: {} } };
      const a = score(d1, c); const r1 = [a.total, [...a.auto].sort(), a.complete];
      S.days[d1].sh[c] = [1, 1, 1, 1]; const b = score(d1, c); const r2 = [b.mgr, [...b.auto].sort()];
      const r3 = score(d2, c).auto.includes('hy');   // «مش مطلوب» = اتقيّم
      S.days[d1].ops[c] = [2, 2, 2, 2]; const o = score(d1, c); const r4 = [o.mgr, o.auto.includes('br')];   // مدير التشغيل قيّم بدل مدير الفرع
      S.settings.autoFullFrom = '2026-02-01'; const old = score(d1, c); const r5 = [old.auto.length, old.total];
      S.days = keepD; S.settings.autoFullFrom = keepS; S.settings.scoreV2From = keepV; return [r1, r2, r3, r4, r5];
    }), [[5, ['br', 'cam', 'hy', 'sh'], true], [0.75, ['br', 'cam', 'hy']], false, [0.75, false], [0, 2.75]]);
  });
  test('مدير ماقيّمش موظفينه في دورة خلصت: بيظهر في missedCycles (والموظفين الكامل)، ولو قيّم بإيده أو مدير التشغيل قيّم مبيظهرش', async () => {
    eq(await ev(() => {
      const keepD = S.days, keepS = S.settings.autoFullFrom, keepU = USER; const u = (S.mgrs || S.users).find(x => x.role === 'shift' && x.active !== false);
      const e = activeEmps().find(x => inScopeOf(u, x) && ratableBy(u, x) && !isAcctEmp(x.code)); const c = e.code;
      S.settings.autoFullFrom = '2026-01-01'; USER = { role: 'ops', username: 'ops' };
      const keepDATE = DATE; DATE = '2026-01-12';
      const mk = () => ({ att: {}, br: {}, sh: {}, fr: {}, ops: {}, hy: {}, pray: {}, brk: {}, bonus: {}, carry: {} });
      S.days = { '2026-01-06': mk() }; S.days['2026-01-06'].att[c] = 'on';
      const n1 = missedCycles(u, 3).filter(m => m.cs === '2026-01-05').map(m => m.list.some(x => x.code === c));
      S.days['2026-01-07'] = mk(); S.days['2026-01-07'].sh[c] = [2, 2, 2, 2]; const n2 = missedCycles(u, 3).filter(m => m.cs === '2026-01-05').length;
      delete S.days['2026-01-07'].sh[c]; S.days['2026-01-08'] = mk(); S.days['2026-01-08'].ops[c] = [2, 2, 2, 2]; const n3 = missedCycles(u, 3).filter(m => m.cs === '2026-01-05').length;
      S.days = keepD; S.settings.autoFullFrom = keepS; USER = keepU; DATE = keepDATE; return [n1, n2, n3];
    }), [[true], 0, 0]);
  });
  test('فرع من غير مدير فرع (عين شمس): مدير التشغيل هو مدير الفرع — تقييمه في خانة br، وبيتنبّه للي بصم ومتقيّمش', async () => {
    eq(await ev(() => {
      const keepM = S.mgrs, keepU = S.users, keepUser = USER, keepD = S.days, keepS = S.settings.leaderBranches;
      const e = activeEmps().find(x => !isAcctEmp(x.code)); const b = e.branch;
      const strip = L => (L || []).filter(u => !(u.role === 'branch' && (u.branch === b || (u.branches || []).includes(b))));
      S.mgrs = strip(S.mgrs); S.users = strip(S.users); S.settings.leaderBranches = []; USER = { role: 'ops', username: 'ops' };
      const D = day(DATE), keepAtt = { ...D.att }; D.att = { [e.code]: 'on' };
      const r = [branchless(b), opsFieldOf(e.code), ratingFieldOf(e.code)];
      const mi = window.manualIn; window.manualIn = () => false;   // موظف من غير أي تقييم في الدورة
      const miss1 = myUnrated().map(x => x.code).includes(e.code); window.manualIn = mi;
      D.br[e.code] = [2, 2, 2, 2]; const miss2 = myUnrated().map(x => x.code).includes(e.code);
      delete D.br[e.code]; D.att = keepAtt; S.mgrs = keepM; S.users = keepU; USER = keepUser; S.settings.leaderBranches = keepS;
      return [...r, miss1, miss2];
    }), [true, 'br', 'br', true, false]);
  });
  test('المدير المباشر: نص الفرع ونص الشيفت · والبقاله نص الفرع ونص الفريش (الشيفت مالوش دعوة)', async () => {
    eq(await ev(() => {
      const keep = S.days; S.days = { '2026-05-02': { att: {}, br: { a: [2, 2, 2, 2, 2] }, sh: { a: [0, 0, 0, 0, 0] }, fr: { a: [2, 2, 2, 2, 2] }, ops: {}, hy: {}, bonus: {} } };
      const r = [mgrStar('2026-05-02', 'a', { dept: 'قسم الكاشير' }).mgr, mgrStar('2026-05-02', 'a', { dept: 'قسم البقاله' }).mgr]; S.days = keep; return r;
    }), [0.5, 1]);
  });
  test('نقط التارجت بالشرايح: أقل من 50% صفر · بالتناسب · سلّم · الحد الأقصى 120', async () => {
    eq(await p.evaluate(() => { const T = [[50, 50], [60, 60], [70, 70], [85, 85], [100, 100], [110, 110], [120, 120]]; const r = { ...RULE_DEF, ptsTiers: T, ptsMode: 'linear' }, st = { ...RULE_DEF, ptsTiers: T, ptsMode: 'step' }, c = { ...RULE_DEF, ptsTiers: [[50, 30], [100, 100]], ptsMode: 'linear' };
      return [tierPts(49, r), tierPts(50, r), tierPts(93, r), tierPts(130, r), tierPts(93, st), tierPts(75, c), tierPts(null, r)]; }), [0, 50, 93, 120, 85, 65, null]);
  });
  test('تارجت القسم الكلي: إجمالي المتباع ÷ الرقم الكلي، والكابتن من الزيادة فوق الشهر الماضي بنقطه من غير ضرب', async () => {
    eq(await p.evaluate(() => {
      const keep = [S.targets, S.baseSales, S.sales, S.captains, LIVE]; const r = { ...RULE_DEF, ptsTiers: [[85, 50], [100, 100]], ptsMode: 'step' };
      S.settings.ruleVersions = [{ from: '0000-00', rules: r }];
      const m = '2026-05', br = 'فرع', dp = 'قسم', k = deptKey(br, dp);
      S.baseSales = { '2026-04': { [br]: { a: { name: 'أ', qty: 6 }, b: { name: 'ب', qty: 94 } } } };
      S.targets = { [m]: { [k]: { type: 'sales', items: [{ key: 'a', name: 'أ' }, { key: 'b', name: 'ب' }], total: 200 } } };
      S.captains = { [m]: { x: [{ sku: 'a', name: 'أ', target: 12, active: true }] } };
      const out = [];
      for (const sold of [[3, 97], [9, 161], [12, 188], [12, 250]]) /* كابتن: 3 ← 0% · 9 ← 50% (من الزيادة) · 12 ← 100% */ {
        S.sales = { '2026-05-10': { [br]: { a: { name: 'أ', qty: sold[0] }, b: { name: 'ب', qty: sold[1] } } } }; SALES_CACHE = {};
        const d = deptProgress(m, br, dp, '2026-05-20'), c = captainsOfEmp({ code: 'x', branch: br, dept: dp }, m, '2026-05-20')[0];
        out.push([Math.round(d.pct), d.points, Math.round(c.pct), c.points]);
      }
      [S.targets, S.baseSales, S.sales, S.captains] = keep; SALES_CACHE = {}; return out;
    }), [[50, 0, 0, 0], [85, 50, 50, 0], [100, 100, 100, 100], [120, 100, 100, 100]]);
  });
  test('شيت الإجازات: الأرقام 1-9 = أيام راحة، والمطابقة بالاسم (كامل أو جزئي)، واللي مش متطابق بيتفصل', async () => {
    eq(await p.evaluate(() => {
      const pool = [{ code: '1', name: 'يوسف اشرف محمد محمد' }, { code: '2', name: 'نبيل محمد داوود' }, { code: '3', name: 'محمد احمد علي' }, { code: '4', name: 'محمد احمد حسن' }];
      const rows = [['الاسم', 'القسم', 'الشيفت', 'الوظيفة', '7=5', '7=5'],
        ['يوسف اشرف محمد محمد', 'الآجبان', 'بتوين', 'شيف', '2=12', '1', '2', '7=5', '3'],   // راحات: اليوم 2 و3 و5
        ['نبيل داوود', '', 'صباحي', 'شيف', '7=5', '7=5', '1'],                           // اسم جزئي
        ['محمد احمد', '', '', '', '1', '2'],                                                // ملتبس (اتنين)
        ['مجهول تماما', '', '', '', '1']];
      const r = parseLeaveRows(rows, pool);
      return [r.matched.map(m => [m.code, m.days]), r.unmatched.map(u => [u.name, u.cands.length])];
    }), [[['1', [2, 3, 5]], ['2', [3]]], [['محمد احمد', 2], ['مجهول تماما', 0]]]);
    // الملف الحقيقي: فيه عمود «كود الموظف» ← المطابقة بالكود حتى لو الاسم مكتوب مختلف، والكود الغلط بيتفصل
    eq(await p.evaluate(() => {
      const pool = [{ code: '223', name: 'ابراهيم محمود محمد' }, { code: '65', name: 'اسلام عبدالمنعم خميس' }];
      const rows = [['جدول موظفى فرع السماليهى', '', '', '', '', ''], ['اسم الموظف', 'كود الموظف', 'القسم', 'الشيفت', 'الوظيفه', 'الاحد', 'الاثنين', 'الثلاثاء', 'الاربعاء'], ['', '', '', '', '', '1', '2', '3', '4'],
        ['ابراهيم قنديل', '223', 'المدراء', 'صباحي', 'مدير فرع', '7=5', '1', '7=5', '2'],
        ['اسم تاني خالص', '65', '', 'ليلي', 'نائب', '5=3', '5=3', '1', '5=3'],
        ['ابراهيم مختار', '7', '', '', '', '1', '5=3', '5=3', '5=3']];
      const r = parseLeaveRows(rows, pool);
      return [r.matched.map(m => [m.code, m.days]), r.unmatched.map(u => [u.badCode, u.days])];
    }), [[['223', [2, 4]], ['65', [3]]], [['7', [1]]]]);
  });
  test('نهائي الشهر: مؤقت قبل يوم المهلة من الشهر اللي بعده، ونهائي بعده أو بالاعتماد', async () => {
    eq(await p.evaluate(() => { const k = S.settings.monthsFinal, d = S.settings.monthFinalDay; S.settings.monthsFinal = {}; S.settings.monthFinalDay = 8;
      const r = [monthFinal('2999-01'), monthFinal('2020-01'), (S.settings.monthsFinal['2999-01'] = { by: 'x' }, monthFinal('2999-01'))];
      S.settings.monthsFinal = k; S.settings.monthFinalDay = d; return r; }), [false, true, true]);
  });
  test('مجموعة تارجت مخصصة: العضو بياخد تارجت المجموعة بدل قسمه، وغير الأعضاء بيفضلوا على قسمهم', async () => {
    eq(await p.evaluate(() => {
      const keep = [S.targets, S.baseSales, S.sales, S.captains, S.settings.ruleVersions]; const m = '2026-05', br = 'فرع';
      S.settings.ruleVersions = [{ from: '0000-00', rules: { ...RULE_DEF, ptsTiers: [[85, 50], [100, 100]], ptsMode: 'step' } }];
      const emps = [{ code: 'a', name: 'أ', branch: br, dept: 'قسم', active: true }, { code: 'b', name: 'ب', branch: br, dept: 'قسم', active: true }, { code: 'c', name: 'ج', branch: br, dept: 'قسم تاني', active: true }];
      const old = S.employees; S.employees = emps;
      S.baseSales = {}; S.captains = {};
      // تارجت القسم: 100 كيلو · المجموعة «فريق خاص» فيها a و c: 50 كيلو بنقط 40
      S.targets = { [m]: { [deptKey(br, 'قسم')]: { type: 'sales', pts: 100, items: [{ key: 'x', name: 'س' }], total: 100 },
                          [deptKey(br, 'فريق خاص')]: { type: 'sales', pts: 40, items: [{ key: 'y', name: 'ص' }], total: 50, members: ['a', 'c'] } } };
      S.sales = { '2026-05-10': { [br]: { x: { name: 'س', qty: 100 }, y: { name: 'ص', qty: 50 } } } }; SALES_CACHE = {};
      const t = e => empTarget(emps.find(x => x.code === e), m, '2026-05-20');
      const r = [t('a').empPoints, t('b').empPoints, t('c').empPoints, groupOfEmp(emps[0], m)?.name, groupOfEmp(emps[1], m), tgtUnits(br, m).includes('فريق خاص'), unitMembers(m, br, 'قسم').map(e => e.code), unitMembers(m, br, 'فريق خاص').map(e => e.code)];
      [S.targets, S.baseSales, S.sales, S.captains, S.settings.ruleVersions] = keep; S.employees = old; SALES_CACHE = {}; return r;
    }), [40, 100, 40, 'فريق خاص', null, true, ['b'], ['a', 'c']]);
  });
  test('تقرير الالتزام: الشيفت من ساعة الدخول (صبح/ليل/Between) والراحة من الجدول، والتغييرات بتتعد', async () => {
    eq(await p.evaluate(() => {
      const keep = S.dayReview; S.dayReview = { pending: [], done: [], plan: { A: ['2026-05-03', '2026-05-10'], B: ['2026-05-04'] } };
      const emps = [{ code: 'A', name: 'أ', branch: 'ب', shift: 'Morning' }, { code: 'B', name: 'ب', branch: 'ب', shift: 'Night' }, { code: 'C', name: 'ج', branch: 'ب', shift: 'Between' }, { code: 'D', name: 'د', branch: 'ب', shift: 'Morning' }];
      const days = [{ code: 'A', day: '2026-05-03', att: 'on' }, { code: 'A', day: '2026-05-05', att: 'off' }, { code: 'A', day: '2026-05-06', att: 'leave' }, { code: 'A', day: '2026-05-07', att: 'on' },
                    { code: 'B', day: '2026-05-04', att: 'off' }, { code: 'B', day: '2026-05-06', att: 'on' }, { code: 'D', day: '2026-05-06', att: 'late' }];
      const times = [{ code: 'A', day: '2026-05-03', in: '09:05' }, { code: 'A', day: '2026-05-07', in: '09:00' }, { code: 'B', day: '2026-05-06', in: '07:30' }, { code: 'B', day: '2026-05-07', in: '17:10' }, { code: 'C', day: '2026-05-06', in: '14:00' }, { code: 'C', day: '2026-05-07', in: '09:00' }];
      const r = complianceOf({ emps, days, times }, '2026-05'); S.dayReview = keep;
      const g = c => r.find(x => x.e.code === c);
      return [[g('A').workedOnRest, g('A').unplannedOff, g('A').restChanges, g('A').leave, g('A').shiftOK, g('A').restOK], [g('B').restOK, g('B').shiftChanged, g('B').shiftOK], [g('C').shiftChanged, g('C').restOK], [g('D').shiftOK, g('D').restOK, g('D').lateDays]];
    }), [[1, 1, 2, 1, true, false], [true, 1, false], [1, null], [null, null, 1]]);
  });
  test('قواعد الشهر: التغيير بيبدأ من الشهر الجاي والشهور اللي فاتت بتفضل بقواعدها', async () => {
    eq(await p.evaluate(() => { const keep = S.settings.ruleVersions;
      S.settings.ruleVersions = [{ from: '0000-00', rules: { ...RULE_DEF } }, { from: '2026-12', rules: { ...RULE_DEF, weeklyOff: 2, goal: 90 } }];
      const r = [rulesFor('2026-11').weeklyOff, rulesFor('2026-12').weeklyOff, rulesFor('2027-03').goal, rulesFor('2025-01').goal];
      S.settings.ruleVersions = keep; return r; }), [1, 2, 90, 85]);
  });
  test('التأهل: مغابش خالص ومخدش غير إجازاته الأسبوعية (المرضي بيطلّعه)، والتارجت مبيدخلش في التأهل', async () => {
    eq(await p.evaluate(() => { const tg = { v: 100, need: 100, dept: 100 }, m = s => ({ monthScore: 90, offMax: 5, ...s });
      return [qualify(m({ abs: 0, off: 4 }), tg).ok, qualify(m({ abs: 1, off: 0 }), tg).ok, qualify(m({ abs: 0, off: 6 }), tg).ok,
        qualify(m({ abs: 0, off: 4 }), { ...tg, dept: 92 }).ok, allowedOff('2026-02'), allowedOff('2026-11')]; }), [true, false, false, true, 4, 4]);
  });
  test('الموظف اللي اتنقل في نص الشهر: التارجت متقسم على القسمين بالأيام', async () => {
    eq(await p.evaluate(() => {
      const e = activeEmps().find(x => x.dept === 'قسم البقاله' && x.branch === 'البيطاش الرئيسي'); const m = monthOf(DATE); const keep = S.moves;
      const days = monthDays(m, DATE); const mid = days[Math.floor(days.length / 2)];
      const a = empTarget(e, m, DATE), b = empTarget({ ...e, dept: 'قسم الكاشير' }, m, DATE);
      S.moves = [{ code: e.code, day: mid, fromBranch: e.branch, fromDept: e.dept, toBranch: e.branch, toDept: 'قسم الكاشير' }];
      const seg = deptSegments({ ...e, dept: 'قسم الكاشير' }, m, DATE); const t = empTarget({ ...e, dept: 'قسم الكاشير' }, m, DATE); S.moves = keep;
      const w = seg.find(x => x.dept === e.dept).w; const exp = Math.round((a.basePoints || 0) * w + (b.basePoints || 0) * (1 - w));
      return [seg.length, Math.abs(seg.reduce((x, y) => x + y.w, 0) - 1) < 1e-9, Math.abs(t.basePoints - exp) <= 1, !!t.split];
    }), [2, true, true, true]);
  });
  test('الـ KPI بالنقط: اليوم الكامل ≈ 19.2 نقطة (500 ÷ 26)، الغياب صفر، الكروت بتتضاف، والفلوس أقصاها 500', async () => {
    eq(await p.evaluate(() => {
      const e = activeEmps()[0]; const m = '2026-05', keepD = S.days, keepC = S.cards, keepL = LIVE; S.days = {}; S.cards = []; LIVE = false;
      const days = monthDays(m, m + '-31'); const D = d => day(d);
      // 26 يوم 5 نجوم + ½ مثالي في يومين + كارت أخضر ← فوق الـ 500 (الفلوس 500 والنقط أكتر)
      days.slice(0, 26).forEach((d, i) => { const x = D(d); x.att[e.code] = 'on'; x.br[e.code] = x.sh[e.code] = x.ops[e.code] = x.hy[e.code] = [2, 2, 2, 2, 2]; x.pray[e.code] = 1; x.brk[e.code] = 1; if (isFresh(e)) x.fr[e.code] = [2, 2, 2, 2, 2]; if (i < 2) x.bonus[e.code] = { v: .5, note: 'x' }; });
      S.cards = [{ id: 'g', date: days[3], code: e.code, color: 'green', reason: 'x', by: 'ops', approved: true, status: 'approved' }];
      const a = monthSummary(e, m, m + '-31');
      // غياب يومين
      days.slice(0, 2).forEach(d => { D(d).att[e.code] = 'abs'; });
      const b = monthSummary(e, m, m + '-31');
      S.days = keepD; S.cards = keepC; LIVE = keepL;
      return [Math.round(dayPts(m) * 10) / 10, a.kpiPts, a.kpiMoney, b.kpiPts < a.kpiPts - 38, b.kpiMoney, b.monthScore < 100];
    }), [19.2, 514, 500, true, 472, true]);
  });
  test('شيت الحضور الشهري: بياخد الكود والوردية والدخول والإجازة بس، والراحة أول يوم غياب في الأسبوع', async () => {
    eq(await p.evaluate(() => {
      const keep = DATE; DATE = '2026-11-30';
      const code = activeEmps()[0].code;
      const H = ['اليوم', 'التاريخ', 'ايام الحضور', 'اجازة مدفوعة', 'نوع الاجازه', 'بدل الأجازه', 'جزاء غياب بدون اذن', 'معاد الورديه', 'س الدخول', 'س الخروج'];
      const row = (dd, leave, shift, inT) => ['Day', dd + '/11/2026', '', '', leave, '4545454', '6363636', shift, inT, ''];
      const rows = [['الكود', code, 'الاسم'], ['الراتب الاساسي', '7171717', 'بدل متغير kpi', '5252525'], H,
        row(7, '', '8:00 AM', '8:05 AM'),      // سبت: في ميعاده (سماح)
        row(8, '', '7:00 AM', '7:25 AM'),      // تأخير بسيط
        row(9, '', '5:00 PM', '6:10 PM'),      // تأخير كبير
        row(10, '', '11:00 PM', '12:05 AM'),   // وردية بعد نص الليل: ساعة و5 دقايق = تأخير كبير
        row(11, 'مرضي', '8:00 AM', ''),        // إجازة
        row(12, '', '8:00 AM', ''),            // من غير بصمة: راحة الأسبوع
        row(13, '', '8:00 AM', ''),            // من غير بصمة تاني نفس الأسبوع: غياب
        row(14, '', '8:00 AM', '8:00 AM'),     // أسبوع جديد
        row(20, '', '8:00 AM', ''),            // آخر يوم في الملف فيه بصمة = 14 ← ده بيتشال
        ['الاجمالى'], ['الكود', '99999999', 'الاسم'], ['اليوم'], H, row(7, '', '8:00 AM', '8:00 AM')];
      const P = parseMonthSheet(rows); DATE = keep;
      const st = Object.fromEntries(P.recs.filter(r => r.code === code).map(r => [r.day.slice(8), r.st]));
      return [st, P.unknown, P.rest, P.to, isMonthSheet(rows), ['7171717', '5252525', '4545454', '6363636'].some(x => JSON.stringify(P).includes(x))];
    }), [{ '07': 'on', '08': 'late', '09': 'xlate', '10': 'xlate', '11': 'leave', '12': 'off', '13': 'abs', '14': 'on' }, ['99999999'], 1, '2026-11-14', true, false]);
  });
  test('نجمة الهايجين (اللبس) من البنود المطلوبة بس', async () => {
    eq(await p.evaluate(() => [hyScore([2, -1, -1, -1, -1]), hyScore([2, 2, 2, 2, 0]), hyScore([1, -1, 2, -1, -1]), hyScore([2, -1, null, -1, -1]), hyScore([-1, -1, -1, -1, -1])]), [1, 0.75, 0.75, null, null]);
  });
  test('نجوم اليوم: الأساسي من 5 (البصمة + المدير + الهايجين + صلاة المدير + الكاميرات) + ½ مثالي Bonus فوقه', async () => {
    eq(await ev(() => {
      S.settings.scoreV2From = '2100-01-01'; const code = activeEmps().find(e => !isFresh(e)).code, d = '2099-01-01', D = day(d), full = [2, 2, 2, 2, 2];
      D.full[code] = 1; D.att[code] = 'on'; D.br[code] = full; D.sh[code] = full; D.hy[code] = full; D.pray[code] = 1; D.brk[code] = 1; D.bonus[code] = { v: .5 };
      const s = score(d, code); D.pray[code] = 0; const s0 = score(d, code); D.sh[code] = [2, 2, 2, 2, 1]; D.br[code] = [2, 2, 2, 2, 1]; const s1 = score(d, code); delete S.days[d]; delete S.settings.scoreV2From;
      return [s.att, s.mgr, s.ops, s.hy, s.pray, s.cam, s.base, s.total, s.complete, s0.base, s1.pray];
    }), [2, 1, null, 1, 0.5, 0.5, 5, 5.5, true, 4.75, 0.25]);   // صلاة المدير ½ (ملتزم) · الكاميرات ¼ + ¼ · التشغيل مبيقيّمش · بيقطع = ¼
  });
  test('النظام الجديد: الكاميرات من 1 (صلاة ½ + بريك ½)، المدير المباشر 1، مفيش صلاة مدير، والمجموع يفضل 5، والموظف يشوف بنوده', async () => {
    eq(await ev(() => {
      const code = activeEmps().find(e => !isFresh(e)).code, d = '2099-01-01', D = day(d), full = [2, 2, 2, 2];
      D.full[code] = 1; D.att[code] = 'on'; D.br[code] = full; D.sh[code] = full; D.hy[code] = [2, 2, 2, 2, 2]; D.pray[code] = 1; D.brk[code] = 1;
      const s = score(d, code); D.sh[code] = [2, 2, 2, 0]; const s1 = score(d, code);
      const old = S.settings.scoreV2From; S.settings.scoreV2From = '2100-01-01'; const s2 = score(d, code); S.settings.scoreV2From = old; delete S.days[d];
      return [s.att, s.mgr, s.hy, s.pray, s.cam, s.base, s.complete, s1.mgr, s2.mgr, mgrK(d), v2('2026-12-02'), v2('2026-12-03'), s2.cam];
    }), [2, 1, 1, null, 1, 5, true, 1, 1, 1, false, true, 0.5]);
  });
  test('صفحة الموظف: بنود المدير المباشر بدرجات مدير الفرع ومدير الشيفت، من غير سطر صلاة المدير (النظام الجديد)', async () => {
    const r = await ev(() => {
      const code = activeEmps().find(e => !isFresh(e)).code, d = DATE, D = day(d), keep = [D.full[code], D.att[code], D.br[code], D.sh[code]];
      D.full[code] = 1; D.att[code] = 'on'; D.br[code] = [2, 2, 2, 2]; D.sh[code] = [2, 1, 2, 1];
      const old = S.settings.scoreV2From; S.settings.scoreV2From = '2000-01-01'; const a = todayStarsHTML(code);
      S.settings.scoreV2From = '2100-01-01'; const b = todayStarsHTML(code); S.settings.scoreV2From = old;
      [D.full[code], D.att[code], D.br[code], D.sh[code]] = keep;
      return [a.includes('مدير الفرع') && a.includes('مدير الشيفت') && !a.includes('الصلاة (المدير)'), a.includes(CRITERIA[1]), b.includes('الصلاة (المدير)') && b.includes('مدير الشيفت')];
    });
    eq(r, [true, true, true]);
  });
  test('صفحة هيد الكاشير: كارت «نجومك النهارده» والشهر زي باقي الموظفين', async () => {
    const r = await ev(() => {
      const u = (S.mgrs || S.users || []).find(x => x.role === 'headcashier'); if (!u) return 'no-hc';
      const html = mgrProfileHTML(u, true);
      return [html.includes('نجومك النهارده'), mgrProfileHTML(u, false).includes('نجومك النهارده')];
    });
    eq(r, [true, false]);
  });
  test('الكروت: الأخضر +10 · الأصفر −5 · الأحمر −20 · كل 3 صفر = أحمر (والصفر التلاتة بتتلغي)', async () => {
    eq(await ev(() => [cardPts({ y: 1, r: 0, g: 0 }), cardPts({ y: 2, r: 0, g: 0 }), cardPts({ y: 3, r: 0, g: 0 }), cardPts({ y: 4, r: 0, g: 0 }), cardPts({ y: 0, r: 0, g: 1 }), cardPts({ y: 3, r: 1, g: 2 })]), [-5, -10, -20, -25, 10, -20]);
  });
  test('الكروت الملغية والمرفوضة والمستنية مش بتتحسب', async () => {
    eq(await ev(() => ['approved', 'pending', 'rejected', 'cancelled', 'overturned'].map(status => counted({ status }))), [true, false, false, false, false]);
  });
  test('رجل اليوم: 4 نجوم وطالع ومفيش أصفر أو أحمر يومها، والأخضر بيرفّع', async () => {
    eq(await ev(() => {
      const d = '2099-02-02', D = day(d), L = activeEmps().filter(e => !isFresh(e)).slice(0, 4), full = [2, 2, 2, 2, 2], low = [1, 1, 1, 1, 1];
      L.forEach((e, i) => { D.full[e.code] = 1; D.att[e.code] = 'on'; D.br[e.code] = D.sh[e.code] = D.ops[e.code] = D.hy[e.code] = i === 3 ? low : full; });
      S.cards.push({ id: 'tY', code: L[0].code, date: d, color: 'yellow', status: 'approved' }, { id: 'tG', code: L[2].code, date: d, color: 'green', status: 'approved' });
      const R = rankGroup(d, L).map(x => x.e.code); S.cards = S.cards.filter(c => !['tY', 'tG'].includes(c.id)); delete S.days[d];
      return [R.length, R[0] === L[2].code, R.includes(L[0].code), R.includes(L[3].code)];
    }), [2, true, false, false]);
  });
  test('رجال اليوم: البيطاش 2 + 2 · عين شمس 1 + 1 · المصنع صفر · Between مع الليل', async () => {
    eq(await ev(() => [winnersFor('البيطاش الرئيسي', 'Morning'), winnersFor('البيطاش الرئيسي', 'Night'), winnersFor('عين شمس', 'Morning'), winnersFor('عين شمس', 'Night'), winnersFor('المصنع', 'Morning'), shiftGroup('Between'), shiftGroup('Night'), shiftGroup('Morning')]), [2, 2, 1, 1, 0, 'Night', 'Night', 'Morning']);
  });
  test('إغلاق اليوم: آخر ميعاد = بداية الشيفت + 10 ساعات', async () => {
    eq(await ev(() => [closeDeadline('2026-11-10', 'x|Morning').getHours(), closeDeadline('2026-11-10', 'x|Night').getDate()]), [19, 11]);
  });
  test('نسبة نقط التارجت (الشرايح المعتمدة): أقل من 85% صفر · من 85% نص · 100% فأكتر كامل', async () => {
    eq(await ev(() => [40, 60, 84, 85, 99, 100, 120].map(tgtRatio)), [0, 0, 0, 0.5, 0.5, 1, 1]);
  });
  test('العشرة الأوائل: بالـ KPI بس (التارجت منفصل)', async () => {
    eq(await ev(() => [
      qualify({ abs: 0, off: 0, monthScore: 90 }, { dept: 104 }).ok,
      qualify({ abs: 0, off: 0, monthScore: 90 }, { dept: 90 }).ok,
      qualify({ abs: 0, off: 0, monthScore: 70 }, { dept: 104 }).ok,
      qualify({ abs: 0, off: 0, monthScore: 90 }, null).ok,
    ]), [true, true, false, true]);
  });
  test('مكافأة التارجت: بند صرف منفصل = النقط ÷ 100 × المكافأة، ومبتأثرش على التأهل', async () => {
    const r = await ev(() => { const keep = S.settings.bonusAt100; S.settings.bonusAt100 = 1000; RANK_CACHE = null;
      const R = ranks(), L = duePrizes(); const tg = L.filter(x => x.kind === 'tgt'); const bad = tg.filter(x => { const e = R.rows.find(y => y.e.code === x.code); return x.amount !== Math.round(e.ms.target.empPoints / 100 * 1000); });
      const same = R.rows.filter(x => x.q.ok).length; S.settings.bonusAt100 = 0; RANK_CACHE = null; const none = duePrizes().filter(x => x.kind === 'tgt').length; const same0 = ranks().rows.filter(x => x.q.ok).length; S.settings.bonusAt100 = keep; RANK_CACHE = null;
      return { n: tg.length, bad: bad.length, none, sameQ: same === same0 }; });
    ok(r.bad === 0 && r.none === 0 && r.sameQ, JSON.stringify(r));
  });
  test('قسم يتضاف للفريش من تاريخ معيّن: قبله بيتحسب زي الأول وبعده مدير الفريش', async () => {
    eq(await ev(() => { const keep = [S.settings.freshDepts, S.settings.freshFrom]; const e = { dept: 'قسم الفاكهه' };
      S.settings.freshDepts = ['قسم البقاله', 'قسم الفاكهه']; S.settings.freshFrom = { 'قسم الفاكهه': '2026-12-01' };
      const r = [freshOn(e, '2026-11-30'), freshOn(e, '2026-12-01'), freshOn({ dept: 'قسم البقاله' }, '2026-11-30'), freshOn({ dept: 'قسم تاني' }, '2026-12-05')];
      [S.settings.freshDepts, S.settings.freshFrom] = keep; return r; }), [false, true, true, false]);
  });
  test('الفاكهه فريش حتى في عين شمس (مدير الشيفت مبيقيّمهاش)، والبقاله في عين شمس زي الأول', async () => {
    eq(await ev(() => { const k = S.settings.freshDepts; S.settings.freshDepts = ['قسم البقاله', 'قسم الفاكهه'];
      const r = [isFresh({ dept: 'قسم الفاكهه', branch: 'عين شمس' }), isFresh({ dept: 'قسم البقاله', branch: 'عين شمس' }), isFresh({ dept: 'قسم الفاكهه', branch: 'البيطاش الرئيسي' })]; S.settings.freshDepts = k; return r; }), [true, false, true]);
  });
  test('تقييم المدير بيكمّل جوه الشهر بس (يوم 1 من غير تقييم قديم)', async () => {
    eq(await ev(() => { const e = activeEmps()[0], c = e.code; const keep = [S.days['2026-11-28'], S.days['2026-11-30'], S.days['2026-12-01']];
      S.days['2026-11-28'] = { ...EMPTY_DAY, br: { [c]: [2, 2, 2, 2, 2] }, att: { [c]: 'on' }, carry: {} };
      S.days['2026-11-30'] = { ...EMPTY_DAY, att: { [c]: 'on' }, carry: {} }; S.days['2026-12-01'] = { ...EMPTY_DAY, att: { [c]: 'on' }, carry: {} };
      const r = [rateOf('2026-11-30', 'br', c, true).arr != null, rateOf('2026-12-01', 'br', c, true).arr];
      [S.days['2026-11-28'], S.days['2026-11-30'], S.days['2026-12-01']] = keep; for (const d of ['2026-11-28', '2026-11-30', '2026-12-01']) if (!S.days[d]) delete S.days[d]; return r; }), [true, null]);
  });
  test('البحث النجمي المتقدم: كلمات بأي ترتيب، * بالترتيب، والعربي متطبّع', async () => {
    eq(await ev(() => [starMatch('جبنه رومي', 'جبنة رومي قديمة'), starMatch('رومي جبنه', 'جبنة رومي قديمة'), starMatch('جبنه*قديمه', 'جبنة رومي قديمة'), starMatch('قديمه*جبنه', 'جبنة رومي قديمة'),
      starMatch('جبن*', 'جبنة'), starMatch('', 'أي حاجة'), starMatch('عسل نحل', 'عسل  أبيض'), starMatch('اوفكادو', 'أفوكادو')]), [true, true, true, false, true, true, false, false]);
  });
  test('فرع الباريستا والايس كريم: مبيعات وتارجت لوحده، وناسه مع البيطاش في الشاشات', async () => {
    eq(await ev(() => { const B = 'البيطاش الرئيسي', SH = 'الباريستا والايس كريم', D = 'قسم الايس كريم', m = monthOf(DATE);
      const mem = unitMembers(m, SH, D), memB = unitMembers(m, B, D);
      return [branches().includes(SH), salesBranches().includes(SH), deptsOf(B).includes(D), deptsOf(SH).includes(D), deptsOf(B, true).includes(D),
        tgtBranchOf(B, D) === SH, tgtBranchOf(B, 'قسم الجبن') === B, mem.length > 0 && mem.every(e => e.branch === B && e.dept === D), mem.length === memB.length,
        emp(mem[0].code).branch === B]; }), [false, true, false, true, true, true, true, true, true, true]);
  });
  test('تارجت المحل بياخد مبيعات المحل (وبيتحسب لقسمه من فرع البيطاش)', async () => {
    eq(await ev(() => { const B = 'البيطاش الرئيسي', SH = 'الباريستا والايس كريم', D = 'قسم الايس كريم', m = monthOf(DATE), key = deptKey(SH, D); const keep = S.targets[m]?.[key];
      S.targets[m] = S.targets[m] || {}; S.targets[m][key] = { type: 'sales', items: [{ key: 'zz1', name: 'ص' }], total: 100 };
      const orig = salesAgg; window.salesAgg = (mm, br) => br === SH ? { zz1: { qty: 40 } } : {};
      const a = deptProgress(m, SH, D, DATE)?.pct, b = deptProgress(m, B, D, DATE)?.pct, c = deptProgress(m, B, 'قسم الجبن', DATE);
      window.salesAgg = orig; if (keep) S.targets[m][key] = keep; else delete S.targets[m][key]; return [a, b, c === null || c?.items?.every?.(i => i.key !== 'zz1')]; }), [40, 40, true]);
  });
  test('مدير التشغيل بيقيّم بدل المدير الناقص (الواجهة): النص الناقص من تقييمه، والفريش من الفرع + الفريش', async () => {
    eq(await ev(() => { const d = '2026-11-10', c = 'tst1', keep = S.days[d]; const e = { code: c, dept: 'قسم عادي' }, g = { code: c, dept: 'قسم البقاله' };
      const mk = o => { S.days[d] = { ...EMPTY_DAY, att: { [c]: 'on' }, carry: {}, br: {}, sh: {}, fr: {}, ops: {}, ...o }; RANK_CACHE = null; };
      const A = [2, 2, 2, 2];
      mk({ br: { [c]: A } }); const a = mgrStar(d, c, e).mgr;                          // فرع بس
      mk({ br: { [c]: A }, ops: { [c]: A } }); const b = mgrStar(d, c, e).mgr;         // + تشغيل عوّض الشيفت
      mk({ br: { [c]: A }, sh: { [c]: [0, 0, 0, 0] }, ops: { [c]: A } }); const k = mgrStar(d, c, e).mgr;   // الاتنين قيّموا: التشغيل مبيتحسبش
      mk({ br: { [c]: A }, sh: { [c]: [0, 0, 0, 0] }, ops: { [c]: A } }); const f = mgrStar(d, c, g).mgr;   // فريش: الشيفت مالوش دعوة، فالتشغيل عوّض الفريش
      if (keep) S.days[d] = keep; else delete S.days[d]; RANK_CACHE = null; return [a, b, k, f]; }), [0.5, 1, 0.5, 1]);
  });
  test('الترتيب: المؤهلين الأول، والجوايز للمؤهلين بس', async () => {
    const r = await ev(() => { const R = ranks(); const firstNot = R.rows.findIndex(x => !x.q.ok); return { okBefore: R.rows.slice(0, firstNot < 0 ? R.rows.length : firstNot).every(x => x.q.ok), prizeOnlyQualified: R.rows.every(x => !cupOf(prizeRank(x.e.code)) || x.q.ok) }; });
    ok(r.okBefore, 'non-qualified ranked before qualified'); ok(r.prizeOnlyQualified, 'prize for non-qualified');
  });
  test('مفيش أخطاء في الصفحة', async () => eq(p.errors, []));
  await run('الحسابات');
  await b.close();
})();
