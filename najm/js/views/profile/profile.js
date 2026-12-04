// نجم أبو الفضل — تاب «صفحتي»: بروفايل الموظف (بكوده ورقمه السري)، بروفايل المدير، ومدير التشغيل (مستني قرارك + كل المديرين)
function vMe(){
  if(USER)return mgrProfileHTML(USER,true);
  if(!isEmp())return empLoginForm('دخول','ادخل بكود البصمة ورقمك السري.');
  return empProfileHTML(emp(ME));
}

// ---------- بروفايل الموظف ----------
// تفصيل بنود المدير المباشر: درجتك (من 2) عند كل مدير في كل بند
function mgrItemsHTML(code){
  const e=emp(code);if(!e)return '';const d=DATE;const st=peekDay(d).att[code];if(st==='abs'||isOffSt(st))return '';
  const a1=rateArr(d,'br',code),fresh=freshOn(e,d),a2=rateArr(d,fresh?'fr':'sh',code);
  if(!(a1||[]).some(v=>v!=null)&&!(a2||[]).some(v=>v!=null))return '';
  const c=v=>v==null?'<span class="muted">—</span>':fmt(v,1);
  const h1=isLeaderBr(e)?'مدير المصنع':'مدير الفرع',h2=isLeaderBr(e)?'ليدر القسم':fresh?'مدير الفريش':'مدير الشيفت';
  return `<div class="tbl-wrap" style="margin:4px 0 8px"><table style="font-size:12px"><thead><tr><th>البند (من 2)</th><th>${h1}</th><th>${h2}</th></tr></thead><tbody>${CRITERIA.map((t,i)=>`<tr><td>${esc(t)}</td><td>${c(a1?.[i])}</td><td>${c(a2?.[i])}</td></tr>`).join('')}</tbody></table></div>`;
}
function todayStarsHTML(code){
  const s=score(DATE,code);
  if(s.total==null)return '<div class="small muted">لسه متقيّمتش النهارده.</div>';
  if(s.pub)return `<div class="kv"><span>المجموع</span><span>${starsHTML(s.total)} <b>${fmt(s.total,2)}</b></span></div>`;
  const row=(t,v,max)=>`<div class="kv"><span>${t}</span><b>${v==null?'<span class="muted">لسه</span>':fmt(v,2)+' / '+max}</b></div>`;
  return `${row('🖐️ البصمة',s.att,fmt(S.settings.att?.on??2))}${row('🧑‍💼 مديرك المباشر',s.mgr,fmt(mgrK(DATE)))}${mgrItemsHTML(code)}${row('🧼 الهايجين',s.hy,1)}${v2(DATE)?'':row('🕌 الصلاة (المدير)',s.pray,'½')}${row('📹 الكاميرات (صلاة + بريك)',s.cam,v2(DATE)?'1':'½')}
    ${s.auto?.length?`<div class="small" style="color:var(--gold-dark,#b07c14);font-weight:700;margin:4px 0">✨ محسوب كامل لعدم التقييم: ${esc(s.auto.map(k=>AUTO_LBL[k]).join('، '))}</div>`:''}
    ${s.bonus?`<div class="kv"><span>⭐ تصرف مثالي (Bonus)</span><b style="color:var(--green)">+${fmt(s.bonus)}</b></div>`:''}
    <div class="kv" style="border-top:1px solid var(--line);padding-top:6px"><span><b>المجموع</b></span><span>${starsHTML(s.total)} <b>${fmt(s.total,2)}</b></span></div>`;
}
// كروت «نجومك النهارده» + الشهر — بتتعرض للموظف في صفحته، ولهيد الكاشير في صفحته (هو موظف كمان)
// نجوم المدير النهارده: تقييم مدير التشغيل بند بند (من 2) + أداؤه كموظف (بصمة · هايجين · كاميرات) — نفس شكل كارت الموظف
function mgrTodayHTML(u){
  const c=mgrCritAt(DATE,u.username),a=(c?.arr||[]).slice(0,MGR_N),me=mgrEmp(u),sc=me?score(DATE,me.code):null;
  const row=(t,v,max)=>`<div class="kv"><span>${t}</span><b>${v==null?'<span class="muted">لسه</span>':fmt(v,2)+' / '+max}</b></div>`;
  const tbl=c?`<div class="tbl-wrap" style="margin:4px 0 8px"><table style="font-size:12px"><thead><tr><th>البند (من 2)</th><th>مدير التشغيل</th></tr></thead><tbody>${MGR_CRITERIA.slice(0,MGR_N).map((t,i)=>`<tr><td>${esc(t)}</td><td>${a[i]==null?'<span class="muted">—</span>':fmt(a[i],1)}</td></tr>`).join('')}</tbody></table></div><div class="kv"><span>🎯 تقييم التشغيل</span><b>${fmt(a.reduce((x,y)=>x+(y||0),0))} / ${MGR_MAX}</b></div>${c.from<cycleStart(DATE)?`<div class="small muted">تقييم من ${esc(c.from)} — بيكمّل لحد ما يتعدّل</div>`:''}`
    :`<div class="kv"><span>🎯 تقييم التشغيل</span><b><span class="muted">لسه</span></b></div>`;
  const own=sc&&sc.st&&sc.st!=='abs'&&!isOffSt(sc.st)?`${row('🖐️ البصمة',sc.att,fmt(S.settings.att?.on??2))}${row('🧼 الهايجين',sc.hy,1)}${row('📹 الكاميرات',sc.cam,v2(DATE)?'1':'½')}`:`<div class="small muted">مفيش بصمة النهارده.</div>`;
  return `<div class="card" style="margin-bottom:12px"><h3>⭐ نجوم النهارده (${esc(DATE)})</h3>${tbl}${own}</div>`;
}
function empCardsHTML(e){
  const m=monthOf(DATE);const ms=msOf(e);const t=ms.target;
  return `    <div class="grid g-2" style="margin-bottom:12px">
      <div class="card"><h3>⭐ نجومك النهارده (${esc(DATE)})</h3>${todayStarsHTML(e.code)}</div>
      <div class="card"><h3>📅 ${monthName(m)}</h3>
        <div class="kv"><span>متوسط النجوم</span><span>${ms.avg!=null?`${starsHTML(ms.avg)} <b>${fmt(ms.avg,2)}</b>`:'—'}</span></div>
        <div class="kv"><span>🧑‍💼 الـ KPI</span><b>${kpiTxt(ms)} من ${fmt(ms.kpiMax||500)}</b></div>${isCashierEmp(e)&&cashierPts(e.code,m)?`<div class="kv"><span>🧾 باندات الكاشير</span><b style="color:${cashierPts(e.code,m)>0?'var(--green)':'var(--red)'}">${cashierPts(e.code,m)>0?'+':''}${fmt(cashierPts(e.code,m))} نقطة</b></div>`:''}${ms.medal?`<div class="kv"><span>🏅 وسام برق</span><b style="color:var(--green)">+${fmt(ms.medal)} نقطة</b></div>`:''}
        <div class="kv"><span>🎯 نقط التارجت</span><b>${t?.empPoints!=null?fmt(t.empPoints)+' نقطة':'—'}</b></div>
        <div class="kv"><span>الكروت</span><span>${cardsHTML(cardCount(e.code,m,DATE))||'<span class="muted">مفيش</span>'}</span></div>
        <div class="kv"><span>غياب / تأخير</span><b>${fmt(ms.abs||0)} / ${fmt(ms.late||0)}</b></div></div>
    </div>`;
}
function empProfileHTML(e){
  const m=monthOf(DATE);const R=ranks();const ms=msOf(e);const t=ms.target;const cp=checkpointOf(DATE);
  const report=cp.day?reportHTML(progressOf(e,cp,goalAt(cp.date)),true):`<div class="card" style="text-align:center"><div style="font-size:40px">📅</div><div class="muted">أول تقرير للشهر ده هيطلع يوم ${fmt(cp.next)}.</div></div>`;
  return `<div style="max-width:880px;margin:0 auto">
    <div class="card" style="margin-bottom:12px"><div class="row" style="gap:16px;align-items:flex-start">${futCard(e,'sm')}
      <div style="flex:1;min-width:220px"><h2 style="margin:0">👋 أهلاً ${esc(e.name.split(' ')[0])}</h2>
        <div class="muted">${esc(e.name)} · كود ${esc(e.code)}</div>
        <div class="muted small">${esc(e.job||'')} · ${esc(e.dept)} · ${esc(e.branch)} · شيفت ${esc(e.shift)}</div>
        <div class="row" style="margin-top:8px;gap:6px">${R.branch[e.code]?`<span class="badge b-blue">#${fmt(R.branch[e.code])} في الفرع</span>`:''}${R.company[e.code]?`<span class="badge b-blue">#${fmt(R.company[e.code])} في المؤسسة</span>`:''}<span class="badge b-gold">🏆 ${fmt(ms.wins||0)} مرة رجل اليوم</span></div>
        <div class="row" style="margin-top:10px;gap:6px"><button class="btn sm gold" onclick="shareCard('${esc(e.name.split(' ').slice(0,2).join(' '))}',${futStats(e).ovr??'null'})">📤 شارك كارتي</button><button class="btn sm pri" onclick="go('vote')">🗳️ صوّت لمديرك</button><button class="btn sm" onclick="go('target')">🎯 تارجت قسمي</button><button class="btn sm" onclick="openCareer('${e.code}')">📜 ملفي الكامل</button>${ME_HASPIN?`<button class="btn sm" onclick="meChangePin()">🔑 تغيير الرقم السري</button>`:''}<button class="btn sm" onclick="meLogout()">خروج</button></div>
      </div></div></div>
    ${empCardsHTML(e)}
    ${report}${myCardsHTML()}${myAbsHTML()}${myComplaintsHTML()}</div>`;
}

// ---------- بروفايل المدير ----------
function rateLeft(u){
  const f=u.role==='ops'?null:RATE_FIELD[u.role];if(!f)return null;const D=peekDay(DATE);
  const L=(u.role==='ops'?activeEmps():activeEmps().filter(e=>inScopeOf(u,e))).filter(e=>ratableBy(u,e));
  const need=L.filter(e=>D.att[e.code]!=='abs'&&!isOffSt(D.att[e.code]));
  const left=need.filter(e=>!rateDone(DATE,f,e.code)).length;
  return {left,total:need.length};
}
function mgrProfileHTML(u,self){
  const m=monthOf(DATE);const me=mgrEmp(u);const ops=u.role==='ops';
  const rk=ops?[]:mgrRanks(),ri=ops?-1:rk.findIndex(x=>x.u.username===u.username);
  const hdr=`<h2 style="margin:0">${self?'👋 أهلاً '+esc((u.name||'').split(' ')[0]):esc(u.name)}</h2><div class="muted">${esc(u.name)}${me?' · كود '+esc(me.code):''}</div>
    <div class="muted small">${ROLES[u.role]||''}${userBranches(u).length?' · '+esc(userBranches(u).join('، ')):''}${userShifts(u).length?' · شيفت '+esc([...new Set(userShifts(u).map(s=>GROUP_NAME[shiftGroup(s)]||s))].join(' + ')):''}</div>`;
  const head=ops?`<div class="card" style="margin-bottom:12px"><div class="row" style="gap:14px;align-items:flex-start">${me?ava(me,'xl'):`<div class="ava xl">${esc((u.name||'?')[0])}</div>`}<div style="flex:1;min-width:200px">${hdr}</div></div></div>`
   :`<div class="card" style="margin-bottom:12px"><div class="row" style="gap:16px;align-items:flex-start">${mgrFutCard(u,'sm')}
      <div style="flex:1;min-width:220px">${hdr}
        <div class="row" style="margin-top:8px;gap:6px">${ri>=0?`<span class="badge b-blue">#${fmt(ri+1)} في دوري المديرين</span>`:''}${mgrMonth(u,m,DATE).wins?`<span class="badge b-gold">🏆 ${fmt(mgrMonth(u,m,DATE).wins)} رجل يوم من فريقك</span>`:''}</div>
        ${self?`<div class="row" style="margin-top:10px;gap:6px"><button class="btn sm pri" onclick="go('rate')">📝 تقييم اليوم</button><button class="btn sm gold" onclick="shareCard('${esc((u.name||'').split(' ').slice(0,2).join(' '))}',${mgrCardStats(u).ovr??'null'})">📤 شارك كارتي</button><button class="btn sm" onclick="mgrChangePin()">🔑 تغيير الرقم السري</button><button class="btn sm" onclick="openLogin()">خروج</button></div>`:''}
      </div></div></div>`;
  let tasks='',closeBar='';
  if(self){const r=rateLeft(u);
    tasks=`<div class="card" style="margin-bottom:12px"><h3>✅ مهام النهارده (${esc(DATE)})</h3>
      ${r?`<div class="kv"><span>📝 التقييم</span><b>${r.left?`فاضل <span style="color:var(--red)">${fmt(r.left)}</span> من ${fmt(r.total)} موظف`:`<span style="color:var(--green)">✔ خلّصت (${fmt(r.total)})</span>`}</b></div>${r.left?'<button class="btn sm pri" onclick="go(\'rate\')">كمّل التقييم ←</button>':''}`:''}
    </div>`;closeBar=closeBarHTML();}
  const pend=ops&&self?opsPendingHTML():'';
  const where=ops?'':mgrTodayHTML(u)+missedHTML(u)+mgrCardProgressHTML(u);
  let league='',hist='',team='',given='',mgrs='';
  if(!ops&&u.role!=='hygiene'&&u.role!=='cameras'){
    const sc=mgrScore(u,m,DATE),mm=mgrMonth(u,m,DATE);
    league=`<div class="card"><h3>🏟️ ${monthName(m)} — دوري المديرين</h3>
      <div class="kv"><span>التقييم المجمّع</span><b>${fmt(sc.score)}/100</b></div>
      <div class="kv"><span>تقييم التشغيل (فني)</span><b>${fmt(sc.opsPct)}%</b></div>
      <div class="kv"><span>أداؤك كموظف (بصمة · هايجين · كاميرات)</span><b>${sc.ownPct==null?'—':fmt(sc.ownPct)+'%'}</b></div>
      <div class="kv"><span>📊 مستوى فريقك <span class="small muted">(مؤشر — مش في التقييم)</span></span><b>${fmt(sc.teamPct)}%</b></div>
      <div class="kv"><span>🗳️ أصوات الموظفين <span class="small muted">(للألقاب)</span></span><b>${fmt(sc.votes)}</b></div>
      <div class="kv"><span>🏆 رجال يوم من فريقك</span><b>${fmt(mm.wins)}</b></div>
      <div class="kv"><span>💰 رصيدك</span><b>${fmt(balanceOf(u.username))} نقطة</b></div></div>`;
    hist=`<div class="card"><h3>📜 الحركات (المكافآت وخصومات التأخير)</h3>${mgrHistoryHTML(u.username)}</div>`;
  }
  if(!ops){
    const L=activeEmps().filter(e=>inScopeOf(u,e)).map(e=>({e,s:score(DATE,e.code),ms:msOf(e)})).sort((a,b)=>(b.ms.kpiPts??-1)-(a.ms.kpiPts??-1));
    team=`<div class="card"><h3>👥 فريقك (${fmt(L.length)})</h3><div class="tbl-wrap" style="max-height:420px;overflow:auto"><table><thead><tr><th></th><th>الموظف</th><th>النهارده</th><th>الشهر</th></tr></thead><tbody>
      ${L.map(x=>`<tr style="cursor:pointer" onclick="openEmp('${x.e.code}')"><td>${ava(x.e,'sm')}</td><td><b>${esc(x.e.name)}</b><div class="small muted">${esc(x.e.dept)} · ${esc(x.e.shift)}</div></td><td>${x.s.total!=null?fmt(x.s.total,2):'<span class="muted">—</span>'}</td><td>${kpiTxt(x.ms)}</td></tr>`).join('')||'<tr><td colspan="4" class="empty">مفيش موظفين</td></tr>'}
      </tbody></table></div></div>`;
    const C=S.cards.filter(c=>c.by===u.username).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,20);
    if(u.role!=='hygiene')given=`<div class="card"><h3>🟨🟥🟩 الكروت اللي اديتها</h3>${C.map(c=>{const st=CARD_STATUS[cardStatus(c)]||['',''];return `<div class="small" style="margin:4px 0"><i class="fcard ${c.color}"></i> <b>${esc(c.date)}</b> — ${esc(emp(c.code)?.name||c.code)}: ${esc(c.reason)} ${cardStatus(c)==='approved'?'':`<span class="badge ${st[1]}">${st[0]}</span>`}</div>`;}).join('')||'<div class="small muted">مفيش</div>'}</div>`;
  }
  if(ops&&self)mgrs=mgrRateBoxHTML()+mgrRankHTML();
  const hc=(u.role==='headcashier'&&self&&me)?empCardsHTML(me):'';   // هيد الكاشير موظف كمان: نجومه وشهره زي باقي الموظفين
  return `<div style="max-width:980px;margin:0 auto">${head}${hc?`<div style="margin-bottom:12px">${hc}</div>`:''}${ops?`${tasks}${closeBar}${pend}`:`<div class="grid g-2" style="margin-bottom:12px">${tasks||''}${league}</div>${closeBar}${where}`}<div class="grid g-2">${team}${given}${hist}</div>${mgrs}
    ${self&&ops?`<div class="row" style="margin-top:10px"><button class="btn sm" onclick="mgrChangePin()">🔑 تغيير الرقم السري</button><button class="btn sm" onclick="openLogin()">خروج</button></div>`:''}</div>`;
}
function openMgrProfile(un){const u=(S.mgrs||S.users||[]).find(x=>x.username===un);if(!u)return;openModal(`<button class="x" onclick="closeModal()">✕</button>${mgrProfileHTML(u,false)}`);}

// ---------- مدير التشغيل: مستني قرارك ----------
function opsPendingHTML(){
  const items=[];
  // أيام المراجعة وقرارات الـ HR بتتشاف من تاب «أيام للمراجعة» (والعداد على التاب)، مش هنا
  const red=S.cards.filter(c=>cardStatus(c)==='pending').length;if(red)items.push([`🟥 ${fmt(red)} كارت أحمر مستني موافقتك`,"go('cards')"]);
  const ap=(S.appeals||[]).filter(a=>a.status==='pending').length+(S.attAppeals||[]).filter(a=>a.status==='pending').length;if(ap)items.push([`✋ ${fmt(ap)} اعتراض مستني قرارك`,"go('cards')"]);
  const cq=(S.complaints||[]).filter(c=>(c.status||'proven')==='pending'||c.appealStatus==='pending').length;if(cq)items.push([`⚠️ ${fmt(cq)} شكوى عميل مستنية مراجعتك`,"go('cards')"]);
  for(const a of (S.alerts||[]).filter(a=>!a.seen_at))items.push([alertTxt(a),`openAlert(${+a.id})`,+a.id]);
  // التحديث الدوري نفسه واقف (مفيش تحديث من أكتر من 30 ساعة) — النجوم محفوظة زي ما هي وبتكمّل من آخر يوم لما يرجع يشتغل
  {const li=(S.imports||[]).filter(i=>i.kind==='attendance'&&String(i.file_hash||'').startsWith('drive-sync')).map(i=>i.at).sort().pop();
   if(LIVE&&li&&Date.now()-new Date(li)>30*36e5)items.push([`⏳ تحديث البصمة من الشيت واقف من ${fmt(Math.floor((Date.now()-new Date(li))/864e5))} يوم — النجوم محفوظة زي ما هي، وبتكمّل من آخر يوم أول ما يرجع`,"openImports('attendance')"]);}
  for(const u of managers()){const m=missedCycles(u,1)[0];if(m&&shiftDay(m.ce,10)>=DATE)items.push([`⚠️ ${esc(u.name)} (${ROLES[u.role]}) ماقيّمش ${fmt(m.list.length)} موظف في دورة ${esc(m.cs.slice(8))} ← ${esc(m.ce.slice(8))} — اتحسبلهم الكامل`,`openMgrProfile('${esc(u.username)}')`]);}
  for(const l of mgrLateCycles())items.push([`⏰ ${esc(l.u.name)} (${ROLES[l.u.role]}) لسه ماتقيّمش في دورة ${esc(l.cs.slice(8))} ← ${esc(l.ce.slice(8))} — قيّمه من «تقييم المديرين» تحت`,`document.getElementById('mr-${esc(l.u.username)}')?.scrollIntoView({behavior:'smooth',block:'center'})`]);
  const pc=prayConflicts();if(pc.length)items.push([`🕌 ${fmt(pc.length)} تعارض في الصلاة بين الكاميرات والمدير — اعتمد رأي مين`,"openPrayConflicts()"]);
  const W=peekDay(DATE).winners||{};
  for(const b of branches())for(const g of SHIFT_GROUPS){if(!winnersFor(b,g))continue;if(!activeEmps().some(e=>e.branch===b&&shiftGroup(e.shift)===g))continue;
    if(!W[b+'|'+g])items.push([`🏆 رجل اليوم ${esc(b)} · ${GROUP_NAME[g]} مستني اعتمادك`,`F.branch='${esc(b)}';go('day')`]);}
  const late=[];for(const[d,G]of Object.entries(S.closes||{}))for(const[gk,c]of Object.entries(G))if(c&&!c.closed_by&&c.penalty>0&&d>=ymd(new Date(Date.now()-7*864e5)))late.push(`${d} — ${gk.replace('|',' · ')}`);
  if(late.length)items.push([`⏰ ${fmt(late.length)} يوم ماتسلّمش في الميعاد (اتخصم تلقائي): ${esc(late.slice(0,3).join('، '))}`,"go('rate')"]);
  return unratedHTML()+`<div class="card" style="margin-bottom:12px;border-color:var(--gold)"><h3>📥 مستني قرارك</h3>${items.length?items.map(([t,a,id])=>`<div class="kv"><span>${id!=null?`<input type="checkbox" class="pd-ck" value="${id}" onchange="pendSelUpd()" style="margin-inline-end:8px;transform:scale(1.25)">`:''}${t}</span><button class="btn sm" onclick="${a}">افتح</button></div>`).join('')+(items.some(i=>i[2]!=null)?`<div class="row" style="margin-top:10px"><button class="btn sm" onclick="pendSelAll()">☑️ تحديد كل التنبيهات</button><button class="btn sm red" id="pd_del" onclick="pendDelSel()" disabled>🗑️ امسح المحدد</button></div>`:''):'<div class="small muted">مفيش حاجة مستنياك 👏</div>'}</div>`;
}

// ---------- شكاوى العملاء على الموظف + الاعتراض ----------
function myComplaints(){if(LIVE)return S.myComplaints||[];
  return (S.complaints||[]).filter(c=>c.code===ME&&((c.status||'proven')==='proven'||c.appealStatus)).map(c=>({id:c.id,day:c.date,note:c.note,status:c.status||'proven',appeal_status:c.appealStatus,appeal_body:c.appealBody,appeal_note:c.appealNote}));}
function myComplaintsHTML(){const L=myComplaints();if(!L.length)return '';
  return `<div class="card" style="margin-top:12px"><h3>⚠️ شكاوى العملاء</h3><div class="small muted" style="margin-bottom:6px">الشكوى المثبتة بتخصم ${fmt(S.settings.complaintPenalty)}% من نقط التارجت. لو شايف إنها مش في محلها، اعترض واكتب السبب.</div>
    ${L.map(c=>`<div class="small" style="margin:6px 0"><b>${esc(c.day)}</b> — ${esc(c.note)} ${c.status==='proven'?'<span class="badge b-red">مثبتة</span>':'<span class="badge b-gray">اتلغت</span>'}
      ${c.appeal_status?` <span class="badge ${c.appeal_status==='pending'?'b-gold':c.appeal_status==='accepted'?'b-green':'b-red'}">${c.appeal_status==='pending'?'✋ اعتراضك مستني قرار':c.appeal_status==='accepted'?'✔ اعتراضك اتقبل':'اعتراضك اترفض'}</span>${c.appeal_note?` <span class="muted">${esc(c.appeal_note)}</span>`:''}`:c.status==='proven'?` <button class="btn sm" onclick="empComplaintAppeal('${esc(c.id)}')">✋ اعتراض</button>`:''}</div>`).join('')}</div>`;}
async function empComplaintAppeal(id){
  if(!needPin())return;
  const t=await askText('اكتب اعتراضك على الشكوى دي (هيوصل لمدير التشغيل):');if(t===null)return;const body=t.trim();if(body.length<3){toast('اكتب سبب الاعتراض');return;}
  if(LIVE){try{await sbRpc('najm_emp_complaint_appeal',{p_code:ME,p_pin:MEPIN,p_id:id,p_body:body});}catch(x){toast('⚠️ '+x.message);return;}await refresh(true);}
  else{const c=S.complaints.find(x=>x.id===id);if(!c)return;Object.assign(c,{appealBody:body,appealStatus:'pending'});save();}
  render();toast('✋ اعتراضك اتبعت');
}

// المدير بيغيّر رقمه السري بنفسه (اختياري)
async function mgrChangePin(){
  const np=await askText('الرقم السري الجديد (من 4 لـ 6 أرقام):');if(np===null)return;const v=np.trim();
  if(!/^\d{4,6}$/.test(v)){toast('الرقم السري لازم يكون من 4 لـ 6 أرقام');return;}
  if(v===PIN||(!LIVE&&S.users.find(u=>u.username===USER.username)?.pin===v)){toast('اختار رقم مختلف عن القديم');return;}
  if(LIVE){try{await sbRpc('najm_my_pin',{p_user:USER.username,p_pin:PIN,p_new:v});}catch(x){toast('⚠️ '+(/4-6/.test(x.message)?'الرقم السري لازم يكون من 4 لـ 6 أرقام':'ماتغيّرش — جرّب تاني'));return;}
    PIN=v;try{sessionStorage.setItem('najm-user',JSON.stringify({...USER,pin:PIN}))}catch(e){}}
  else{const u=S.users.find(x=>x.username===USER.username);if(u){u.pin=v;save();}}
  toast('✔ اتغيّر الرقم السري');}

// التصويت والاعتراض للموظف اللي مدير التشغيل اداله رقم سري بس (كود البصمة لوحده معروف لزمايله)
function needPin(){return true;}   // الاعتراض والتصويت بكود البصمة بس

// ---------- تعارض الصلاة: المدير (كل 4 أيام) × الكاميرات (كل يوم) ← مدير التشغيل بيعتمد ----------
// رأي الكاميرات في الدورة: صلّى كل الأيام = ملتزم · مصلاش خالص = مبيصليش · مرة ومرة = بيقطع (من يومين على الأقل)
// «بيقطع» عند المدير مش تعارض (المدير شايف أكتر من الكاميرات)
function prayConflicts(){const out=[];const m=monthOf(DATE);const T=DATE;
  for(const e of activeEmps()){for(let st=m+'-01';st<=T&&st.startsWith(m);st=shiftDay(cycleStart(st),RATE_EVERY)){
      const cs=cycleStart(st),ce=cycleEnd(st);if(v2(ce))continue;const days=[];for(let d=cs;d<=ce&&d<=T;d=shiftDay(d,1))days.push(d);
      const P=days.map(d=>peekDay(d).pray?.[e.code]).filter(v=>v!=null);if(P.length<2)continue;
      const lv=prayLevelRaw(days[days.length-1],e.code);if(lv==null)continue;
      const ones=P.filter(v=>v===1).length;const cam=ones===P.length?2:ones===0?0:1;
      // تعارض: المدير قال «ملتزم» والكاميرات سجّلت يوم ماصلّاش · أو قال «مبيصليش» والكاميرات شافته بيصلي نص الأيام أو أكتر
      const zeros=P.length-ones;const clash=(lv===2&&zeros>0)||(lv===0&&ones>=Math.ceil(P.length/2));
      if(clash&&!(S.prayReviews||{})[e.code+'|'+cs])out.push({e,cycle:cs,end:ce,lv,cam,ones,n:P.length});}}
  return out;}
const prayLevelRaw=(d,code)=>{const sh=rateArr(d,'sh',code),br=rateArr(d,'br',code);return sh?.[4]??br?.[4]??null;};
function openPrayConflicts(){const L=prayConflicts();
  openModal(`<button class="x" onclick="closeModal()">✕</button><h2>🕌 تعارض الصلاة</h2><div class="small muted" style="margin-bottom:8px">المدير بيقيّم الصلاة كل ${RATE_EVERY} أيام، والكاميرات كل يوم. لما يختلفوا انت اللي بتعتمد — ورأي الكاميرات بيتحسب على الدورة كلها.</div>
  ${L.map(x=>`<div class="card" style="margin-bottom:8px"><b>${esc(x.e.name)}</b> <span class="small muted">· ${esc(x.e.branch)} · من ${esc(x.cycle.slice(8))} لـ ${esc(x.end.slice(8))}</span>
    <div class="small" style="margin:4px 0">المدير: <b>${PRAY_LVL[x.lv]}</b> · الكاميرات: <b>${PRAY_LVL[x.cam]}</b> (صلّى ${fmt(x.ones)} من ${fmt(x.n)} يوم)</div>
    <div class="row" style="gap:6px"><button class="btn sm pri" onclick="decidePray('${x.e.code}','${x.cycle}','cams',${x.cam})">📹 اعتمد رأي الكاميرات</button><button class="btn sm" onclick="decidePray('${x.e.code}','${x.cycle}','mgr',null)">🧑‍💼 اعتمد رأي المدير</button></div></div>`).join('')||'<div class="empty">مفيش تعارض 👏</div>'}`);}
async function decidePray(code,cycle,decision,level){(S.prayReviews||(S.prayReviews={}))[code+'|'+cycle]={decision,level};save();
  if(await push('pray_review',{code,cycle},{decision,level})!==false){toast('✔ اتعتمد');openPrayConflicts();render();}}

// ---------- تنبيهات شيت البصمة (من التحديث الدوري 7 و9 و11 بالليل و1 الفجر) ----------
function alertTxt(a){const d=a.data||{};
  if(a.kind==='sheet_changed')return `🚨 شيت البصمة اتغيّر في أيام فاتت (${fmt(d.count||0)} يوم) — في حاجة غلط، اتواصل مع الـ HR`;
  if(a.kind==='comeback')return `🔁 ${esc(d.name||a.code)} (${esc(a.code)}) رجع يبصم ${esc(a.day)} بعد ${fmt(d.gap)} يوم من غير بصمة${d.active===false?' — وهو موقوف في السيستم':''}`;
  if(a.kind==='emp_added')return `🆕 ${esc(d.name||a.code)} (${esc(a.code)}) اتضاف من الشيت — ${esc(d.dept||'')} · ${esc(d.branch||'')}`;
  if(a.kind==='sheet_stale')return `⏳ شيت البصمة واقف — آخر يوم فيه ${esc(d.last||'')} (من ${fmt(d.days||0)} يوم). النجوم محفوظة وبتكمّل أول ما يتحدّث`;
  if(a.kind==='stale')return `⏸️ ${esc(d.name||a.code)} (${esc(a.code)}) ${d.last?`وقف عن البصمة من ${fmt(d.days||5)} أيام (آخر بصمة ${esc(d.last)})`:'كوده موجود ومابصمش خالص'} وهو لسه نشط`;
  return esc(a.kind);}
function openAlert(id){const a=(S.alerts||[]).find(x=>+x.id===id);if(!a)return;const d=a.data||{};
  if(a.kind==='emp_added'){openModal(`<button class="x" onclick="closeModal()">✕</button><h2>🆕 موظف جديد اتضاف من الشيت</h2>
    <div class="kv"><span>الاسم</span><b>${esc(d.name||'')}</b></div><div class="kv"><span>الكود</span><b>${esc(a.code)}</b></div><div class="kv"><span>القسم</span><b>${esc(d.dept||'—')}</b></div><div class="kv"><span>الوظيفة</span><b>${esc(d.job||'—')}</b></div><div class="kv"><span>الفرع</span><b>${esc(d.branch||'')}</b></div><div class="kv"><span>الشيفت</span><b>${esc(d.shift||'')}</b></div>
    <div class="small muted" style="margin:8px 0">اتضاف لوحده لأنه ظهر في شيت البصمة وبصم في آخر أسبوع. تقدر تعدّل بياناته من «ملفات الموظفين».</div>
    <div class="row"><button class="btn pri" onclick="alertSeen(${id})">✔ تمام</button></div>`);return;}
  if(a.kind==='sheet_stale'){openModal(`<button class="x" onclick="closeModal()">✕</button><h2>⏳ شيت البصمة واقف</h2><div class="small">آخر يوم في الشيت <b>${esc(d.last||'')}</b> (من ${fmt(d.days||0)} يوم). مفيش حاجة بتتمسح ولا بيتحسب غياب: النجوم بتفضل زي آخر تحديث، وأول ما الـ HR يحدّث الشيت التحديث الجاي بيحسب الأيام الفاضلة كلها من آخر يوم. اتواصل مع الـ HR لو الشيت متأخر.</div>
    <div class="row" style="margin-top:10px"><button class="btn pri" onclick="alertSeen(${id})">✔ تمام — اتشاف</button></div>`);return;}
  if(a.kind==='stale'){openModal(`<button class="x" onclick="closeModal()">✕</button><h2>⏸️ موظف نشط من غير بصمة</h2><div class="small">${esc(d.name||a.code)} (${esc(a.code)}) ${d.last?`وقف عن البصمة من ${fmt(d.days||5)} أيام — آخر بصمة ${esc(d.last)}`:'كوده موجود ومابصمش خالص'}. اسأل الـ HR: ساب الشغل؟ إجازة طويلة؟ لو ساب ← وقّفه من «ملفات الموظفين» وهيختفي من التقييمات والترتيب.</div>
    <div class="row" style="margin-top:10px"><button class="btn pri" onclick="alertSeen(${id})">✔ تمام — اتشاف</button></div>`);return;}
  const rows=a.kind==='sheet_changed'?`<div class="tbl-wrap" style="max-height:300px;overflow:auto"><table><thead><tr><th>الكود</th><th>الموظف</th><th>اليوم</th><th>كان</th><th>بقى</th></tr></thead><tbody>${(d.rows||[]).map(r=>`<tr><td>${esc(r.code)}</td><td class="small">${esc(emp(r.code)?.name||'')}</td><td class="small">${esc(r.day)}</td><td>${ATT[r.old]||esc(r.old||'—')}</td><td>${ATT[r.new]||esc(r.new||'—')}</td></tr>`).join('')}</tbody></table></div>
    <div class="small muted" style="margin-top:6px">النتيجة دي اتغيّرت لأن الشيت نفسه اتعدّل بعد ما اتسجل. لو التعديل مش مظبوط، اتواصل مع الـ HR يرجّعوه — والتحديث الجاي هيسجل اللي في الشيت.</div>`
    :`<div class="small">مابصمش ${fmt(d.gap)} يوم، ورجع يبصم يوم ${esc(a.day)}.${d.active===false?' <b>وهو موقوف في السيستم</b> — لو رجع الشغل فعلاً شغّله من «ملفات الموظفين».':''} اتأكد من الـ HR إيه اللي حصل (إجازة طويلة؟ ساب ورجع؟).</div>`;
  openModal(`<button class="x" onclick="closeModal()">✕</button><h2>${a.kind==='sheet_changed'?'🚨 شيت البصمة اتغيّر':'🔁 موظف رجع يبصم'}</h2><div class="small muted" style="margin-bottom:8px">${esc(new Date(a.created_at||Date.now()).toLocaleString('ar-EG'))}</div>${rows}
    <div class="row" style="margin-top:10px"><button class="btn pri" onclick="alertSeen(${id})">✔ تمام — اتواصلت / اتشاف</button></div>`);}
function pendSelUpd(){const n=document.querySelectorAll('.pd-ck:checked').length,b=document.getElementById('pd_del');if(b){b.disabled=!n;b.textContent=n?`🗑️ امسح المحدد (${n})`:'🗑️ امسح المحدد';}}
function pendSelAll(){const c=[...document.querySelectorAll('.pd-ck')],all=c.every(x=>x.checked);c.forEach(x=>x.checked=!all);pendSelUpd();}
function pendDelSel(){const ids=[...document.querySelectorAll('.pd-ck:checked')].map(x=>+x.value);if(!ids.length||!confirm(`تمسح ${ids.length} تنبيه من «مستني قرارك»؟`))return;
  for(const id of ids){const a=(S.alerts||[]).find(x=>+x.id===id);if(a){a.seen_at=new Date().toISOString();a.seen_by=USER.username;}push('alert_seen',{id},{});}save();render();}
async function alertSeen(id){const a=(S.alerts||[]).find(x=>+x.id===id);if(a){a.seen_at=new Date().toISOString();a.seen_by=USER.username;}save();closeModal();render();push('alert_seen',{id},{});}

// ---------- الملف الكامل: تاريخ الموظف طول فترة شغله (نجوم · KPI · كروت · إنجازات) — من غير أي فلوس ----------
// الموظف بيشوف ملفه هو بس (بكوده)، ومدير التشغيل بيشوف أي موظف. النقط بتبدأ من جديد كل شهر والملف بيحتفظ بكل شهر.
async function loadCareer(code){
  if(LIVE){const r=USER?await sbRpc('najm_emp_history',{p_user:USER.username,p_pin:PIN,p_code:code}):await sbRpc('najm_my_history',{p_code:ME,p_pin:MEPIN});if(r?.error)throw new Error(r.error);return r;}
  const e=emp(code);const ms=[...new Set(Object.keys(S.days).map(d=>d.slice(0,7)))].sort().reverse();
  return {emp:{code,name:e.name,branch:e.branch,dept:e.dept,job:e.job,shift:e.shift,active:e.active!==false},
    months:ms.map(m=>{const s=monthSummary(e,m);return {month:m,n:s.n,avg:s.avg!=null?+s.avg.toFixed(2):null,worked:s.worked,off:s.off,abs:s.abs,late:s.late,yellow:s.cards.y||0,red:s.cards.r||0,green:s.cards.g||0,card_pts:s.cardPts,medal:medalOf(code,m)>0,medals_n:medalOf(code,m),wins:s.wins,cashier:isCashierEmp(e)?cashierPts(code,m):null,complaints:0,kpi_pts:s.kpiPts,month_score:s.monthScore};}),
    cards:(S.cards||[]).filter(c=>c.code===code&&c.approved!==false).map(c=>({id:c.id,day:c.date,color:c.color,reason:c.reason,by:emp(c.by)?.name||c.by})),
    wins:Object.keys(S.days).filter(d=>isWinner(d,code)).sort().reverse(),medals:(S.medals||[]).filter(x=>x.code===code).map(x=>x.month||monthOf(x.day)),moves:[]};
}
async function openCareer(code){
  let h;try{h=await loadCareer(code);}catch(x){toast('⚠️ '+errMsg(x.message));return;}
  if(!h){toast('الموظف مش موجود');return;}
  const M=h.months||[];const tot=k=>M.reduce((a,x)=>a+(+x[k]||0),0);const col={yellow:'🟨',red:'🟥',green:'🟩'};
  const sc=v=>v==null?'—':v;
  openModal(`<button class="x" onclick="closeModal()">✕</button><h2>📜 الملف الكامل — ${esc(h.emp.name)}</h2>
    <div class="muted small">كود ${esc(h.emp.code)} · ${esc(h.emp.job||'')} · ${esc(h.emp.dept||'')} · ${esc(h.emp.branch||'')}${h.emp.active===false?' · <b>موقوف</b>':''}</div>
    <div class="row" style="gap:6px;margin:8px 0;flex-wrap:wrap"><span class="badge b-gold">🏆 ${fmt((h.wins||[]).length)} مرة رجل اليوم</span><span class="badge b-gold">🏅 ${fmt((h.medals||[]).length)} وسام برق</span>
      <span class="badge b-gold">🟩 ${fmt(tot('green'))}</span><span class="badge b-gold">🟨 ${fmt(tot('yellow'))}</span><span class="badge b-red">🟥 ${fmt(tot('red'))}</span></div>
    <h3 style="margin:10px 0 4px">📅 كل شهر</h3>
    <div class="tbl-wrap" style="max-height:300px;overflow:auto"><table><thead><tr><th>الشهر</th><th>متوسط النجوم</th><th>KPI (نقطة)</th><th>%</th><th>شغل</th><th>غياب</th><th>تأخير</th><th>كروت</th><th>🏆</th><th>🏅</th>${M.some(x=>x.cashier!=null)?'<th>باندات</th>':''}</tr></thead><tbody>
      ${M.map(x=>`<tr style="cursor:pointer" title="اضغط لتفاصيل الأيام" onclick="careerMonth('${esc(h.emp.code)}','${esc(x.month)}')"><td>${esc(monthName(x.month))} 🔍</td><td>${x.avg!=null?`${starsHTML(x.avg)} <b>${fmt(x.avg,2)}</b>`:'—'}</td><td><b>${x.kpi_pts!=null?fmt(x.kpi_pts):'—'}</b></td><td>${x.month_score!=null?fmt(x.month_score)+'%':'—'}</td><td>${fmt(x.worked)}</td><td>${fmt(x.abs)}</td><td>${fmt(x.late)}</td><td>${x.green?`🟩${x.green} `:''}${x.yellow?`🟨${x.yellow} `:''}${x.red?`🟥${x.red}`:''}${x.green||x.yellow||x.red?'':'—'}</td><td>${x.wins||'—'}</td><td>${x.medals_n?'🏅'+(x.medals_n>1?'×'+x.medals_n:''):x.medal?'🏅':'—'}</td>${M.some(y=>y.cashier!=null)?`<td>${x.cashier!=null?(x.cashier>0?'+':'')+fmt(x.cashier):'—'}</td>`:''}</tr>`).join('')||'<tr><td colspan="11" class="muted">مفيش أشهر لسه</td></tr>'}</tbody></table></div>
    <div id="cd" style="margin-top:8px"></div>
    <div class="small muted" style="margin-top:4px">اضغط على أي شهر عشان تشوف نجوم كل يوم فيه. النقط بتبدأ من جديد كل شهر — ده سجل كل شهر على حدة. نقط التارجت للأشهر القديمة مش محفوظة (بتتحسب من تارجت القسم وقتها).</div>
    <h3 style="margin:10px 0 4px">🃏 الكروت (${fmt((h.cards||[]).length)})</h3>
    ${(h.cards||[]).slice(0,60).map(c=>`<div class="small" style="margin:2px 0">${col[c.color]||''} ${esc(String(c.day).slice(0,10))} — ${esc(c.reason||'')} <span class="muted">(${esc(c.by||'')})</span></div>`).join('')||'<div class="muted small">مفيش كروت</div>'}
    ${(h.wins||[]).length?`<h3 style="margin:10px 0 4px">🏆 أيام رجل اليوم</h3><div class="small">${h.wins.slice(0,40).map(d=>esc(String(d).slice(5,10))).join(' · ')}</div>`:''}
    ${(h.moves||[]).length?`<h3 style="margin:10px 0 4px">🔀 النقل</h3>${h.moves.map(m=>`<div class="small">${esc(String(m.day))}: ${esc(m.from_branch||'')} / ${esc(m.from_dept||'')} ← ${esc(m.to_branch||'')} / ${esc(m.to_dept||'')}</div>`).join('')}`:''}`);
}

// نجوم كل يوم في شهر (بأجزاء النجمة): بصمة · مدير · هايجين · صلاة · كاميرات · تصرف مثالي · إجمالي (من ٥ + المثالي) — من غير بنود التقييم ولا أسماء المديرين
async function careerMonth(code,m){const box=$('#cd');if(!box)return;box.innerHTML='<div class="muted small">⏳ بنجيب أيام الشهر…</div>';
  let L=[];try{
    if(LIVE){L=USER?await sbRpc('najm_emp_history_days',{p_user:USER.username,p_pin:PIN,p_code:code,p_month:m}):await sbRpc('najm_my_history_days',{p_code:ME,p_pin:MEPIN,p_month:m});if(L?.error)throw new Error(L.error);}
    else L=monthDays(m).filter(d=>S.days[d]).map(d=>{const s=score(d,code);const c=cardCount(code,d,d)||{};return {day:d,att:s.st,att_star:s.att,mgr:s.mgr,hy:s.hy,pray:s.pray,cam:s.cam,bonus:s.bonus,total:s.total,green:c.g||0,yellow:c.y||0,red:c.r||0,win:isWinner(d,code)};}).filter(x=>x.att||x.total!=null);
  }catch(x){box.innerHTML='<div class="lock">⚠️ '+esc(errMsg(x.message))+'</div>';return;}
  const f=v=>v==null?'—':fmt(+v,2);
  box.innerHTML=`<h3 style="margin:6px 0 4px">⭐ نجوم ${esc(monthName(m))} يوم بيوم</h3><div class="tbl-wrap" style="max-height:340px;overflow:auto"><table><thead><tr><th>اليوم</th><th>البصمة</th><th>المدير</th><th>هايجين</th><th>صلاة</th><th>كاميرات</th><th>مثالي</th><th>الإجمالي</th><th></th></tr></thead><tbody>
    ${L.map(x=>`<tr><td>${esc(String(x.day).slice(8,10))}</td><td class="small">${esc(ATT[x.att]||'—')}${x.att_star!=null?' <b>'+f(x.att_star)+'</b>':''}</td><td>${f(x.mgr)}</td><td>${f(x.hy)}</td><td>${f(x.pray)}</td><td>${f(x.cam)}</td><td>${+x.bonus?'+'+f(x.bonus):'—'}</td><td><b>${f(x.total)}</b></td><td class="small">${x.win?'🏆 ':''}${x.green?'🟩'+x.green+' ':''}${x.yellow?'🟨'+x.yellow+' ':''}${x.red?'🟥'+x.red:''}</td></tr>`).join('')||'<tr><td colspan="9" class="muted">مفيش أيام متسجلة في الشهر ده</td></tr>'}</tbody></table></div>`;
  box.scrollIntoView?.({block:'nearest'});}

// «كارتك وصل فين»: كل رقم من أرقام الكارت بنسبته، وترتيبك في دوري المديرين، والباقي للدرجة الجاية
function mgrCardProgressHTML(u){
  const f=mgrCardStats(u),R=mgrRanks(),i=R.findIndex(x=>x.u.username===u.username);
  const next=f.ovr==null?null:f.ovr>=85?null:f.ovr>=70?85-f.ovr:70-f.ovr,nextName=f.ovr!=null&&f.ovr<70?'فضي':'ذهبي';
  const what={ops:'تقييم مدير التشغيل (فني)',own:'أداؤك كموظف: بصمة وهايجين وكاميرات',team:'مستوى فريقك (مؤشر للألقاب)',votes:'أصوات الموظفين (للألقاب)',wins:'رجال اليوم من فريقك'};
  return `<div class="card" style="margin-bottom:12px"><h3>🃏 كارتك وصل فين — ${monthName(monthOf(DATE))}</h3>
    <div class="kv"><span>التقييم الإجمالي</span><b>${f.ovr==null?'<span class="muted">لسه (محتاج رقمين على الأقل)</span>':f.ovr}</b></div>
    ${i>=0&&f.ovr!=null?`<div class="kv"><span>ترتيبك في دوري المديرين</span><b>#${fmt(i+1)} من ${fmt(R.length)}</b></div>`:''}
    ${next!=null?`<div class="kv"><span>باقي للكارت ال${nextName}</span><b>${fmt(next)} نقطة</b></div>`:f.ovr!=null?'<div class="kv"><span>الكارت</span><b>🥇 ذهبي</b></div>':''}
    ${MC_LBL.map(([k,l])=>`<div class="kv"><span>${what[k]}</span><span style="min-width:55%;display:flex;align-items:center;gap:6px"><span style="flex:1;height:8px;border-radius:6px;background:var(--line);overflow:hidden"><i style="display:block;height:100%;width:${f[k]??0}%;background:var(--green)"></i></span><b>${f[k]??'—'}</b></span></div>`).join('')}
    <div class="kv"><span>🏷️ ألقابك</span><b>${f.titles?.length?f.titles.map(t=>`<span class="badge b-gold">${esc(t)}</span>`).join(' '):'<span class="muted">لسه — بتتحدد من المؤشرات</span>'}</b></div>
    <div class="small muted" style="margin-top:6px">التقييم الإجمالي = تقييم التشغيل + أداؤك كموظف. الفريق والتصويت والرجال بيدّوك ألقاب وأوسمة ونقاط سوق من غير ما يأثروا على التقييم. الأرقام من 30 لـ 99. اللي مفيهوش رقم (—) لسه مفيش بيانات عنه الشهر ده.</div></div>`;
}

// ---------- تقييم النهارده: مين من المقيّمين لسه ماقيّمش موظف بصم (الشرط: الموظف بصم اليوم ده) ----------
function unratedReport(d=DATE,only=null){
  const D=peekDay(d);const pun=activeEmps().filter(e=>WORK_ST.includes(D.att[e.code]));
  const hasAcct=code=>(S.mgrs||S.users||[]).some(x=>x.active!==false&&String(x.emp_code)===String(code));
  const raters=(S.mgrs||S.users||[]).filter(u=>['branch','shift','fresh','hygiene','cameras'].includes(u.role)&&u.active!==false&&(!only||u.username===only.username));
  const rows=raters.map(u=>{const f=RATE_FIELD[u.role];
    const miss=pun.filter(e=>{if(!inScopeOf(u,e))return false;
      if(u.role==='hygiene')return !(D.hy?.[e.code]||[]).some(v=>v!=null);
      if(hasAcct(e.code))return false;
      if(u.role==='cameras')return D.pray?.[e.code]==null||D.brk?.[e.code]==null;
      if(u.role==='shift'&&isFresh(e))return false;
      return !manualIn(e.code,f,cycleStart(d),d);});   // مدير الفرع / الشيفت / الفريش: لسه ماقيّمش الموظف ده في دورة التقييم الحالية (المكمّل من دورة قبلها مش بيتحسب)
    return {u,miss};});
  // فرع من غير مدير فرع (عين شمس): مدير التشغيل هو مدير الفرع ← بيتنبّه زي أي مقيّم
  if(!only||only.role==='ops')for(const b of branches().filter(x=>branchless(x)&&!(S.settings.leaderBranches||['المصنع']).includes(x))){
    const cs=cycleStart(d);rows.push({u:{username:'ops',name:'مدير التشغيل',role:'branch',branch:b},miss:pun.filter(e=>e.branch===b&&!hasAcct(e.code)&&!manualIn(e.code,'br',cs,d))});}
  return {punched:pun.length,rows};
}
function unratedHTML(){
  const R=unratedReport(DATE);const late=R.rows.filter(x=>x.miss.length);
  const body=late.length?late.map(x=>`<div class="kv" style="align-items:flex-start${isOps()?';cursor:pointer':''}"${isOps()?` onclick="rateOnly('${esc(x.u.username)}')" title="افتح الموظفين الناقصين دول"`:''}><span><b>${esc(x.u.name)}</b> <span class="small muted">${ROLES[x.u.role]}${x.u.branch?' · '+esc(x.u.branch):''}</span><div class="small muted">${x.miss.slice(0,6).map(e=>esc(e.name.split(' ').slice(0,2).join(' '))).join('، ')}${x.miss.length>6?' …':''}</div></span><b style="color:var(--red)">${fmt(x.miss.length)} موظف${isOps()?' ←':''}</b></div>`).join('')+`<div class="small muted" style="margin-top:6px">${isOps()?'دوس على أي صف يفتحلك الموظفين الناقصين بس. ':''}لو مقيّم اتأخر: افتح «الموظفين» وقيّم بدله (النصف الناقص من مدير الفرع / الشيفت / الفريش بتقيّمه انت، وللهايجين والكاميرات بتسجّل بدلهم). بعد وقت إغلاق اليوم أي بند ناقص بيتحسب كامل للموظف.</div>`
    :`<div class="kv"><span style="color:var(--green)">✅ كل المقيّمين خلّصوا — مفيش موظف بصم ومتقيّمش</span><b>${fmt(R.punched)} حاضر</b></div>`;
  return `<div class="card" style="margin-bottom:12px;border-color:${late.length?'#f3c3be':'var(--green)'}"><h3>📝 تقييم ${esc(DATE)} — ${late.length?'⏳ لسه ماتقيّمش':'✅ خلّص'}</h3><div class="small muted" style="margin-bottom:6px">الموظفين اللي بصّموا اليوم ده بس (${fmt(R.punched)}). التقييم المكمّل بيتحسب متقيّم.</div>${body}</div>`;
}

// ---------- مدير ماقيّمش موظفينه في دورة خلصت: الموظفين اخدوا الكامل، والمدير بيتسجّل عليه ----------
// دورة تقييم المديرين (كل 4 أيام) خلصت ومدير التشغيل ماقيّمش مدير فيها — تنبيه بس، مفيش خصم
function mgrLateCycles(){
  const pe=shiftDay(cycleStart(DATE),-1);if(pe.slice(0,7)!==DATE.slice(0,7))return [];const cs=cycleStart(pe);if(cs<AUTOFULL_FROM())return [];
  const rated=un=>Object.entries(S.mgrCrit||{}).some(([d,o])=>d>=cs&&d<=pe&&o&&o[un]);
  const L=[...managers(),...(S.mgrs||S.users||[]).filter(u=>u.role==='cameras'&&u.active!==false)];
  return L.filter(u=>!rated(u.username)).map(u=>({u,cs,ce:pe}));
}
function missedCycles(u,n=3){
  const f=RATE_FIELD[u?.role];if(!USER||!['br','sh','fr'].includes(f))return [];const from=AUTOFULL_FROM();const out=[];
  let cs=cycleStart(DATE);
  for(let i=0;i<10&&out.length<n&&cs>=from;i++){const ce=cycleEnd(cs);
    const list=activeEmps().filter(e=>inScopeOf(u,e)&&ratableBy(u,e)&&!isAcctEmp(e.code)&&(f==='fr'?freshOn(e,cs):f==='sh'?!freshOn(e,cs):true)&&closePassed(e,ce)
      &&[...Array(+ce.slice(8)-+cs.slice(8)+1)].some((_,k)=>WORK_ST.includes(peekDay(shiftDay(cs,k)).att[e.code]))&&!manualIn(e.code,f,cs,ce)&&!manualIn(e.code,'ops',cs,ce));
    if(list.length)out.push({cs,ce,list});
    cs=cycleStart(shiftDay(cs,-1));}
  return out;}
function missedHTML(u){const M=missedCycles(u,3);if(!M.length)return '';
  return `<div class="card" style="margin-bottom:12px;border-color:#f3c3be;background:var(--red-soft)"><h3>⚠️ دورات ماقيّمش فيها</h3>
    ${M.map(m=>`<div class="small" style="margin:4px 0"><b>دورة ${esc(m.cs.slice(8))} ← ${esc(m.ce.slice(8))}</b> — ماقيّمش ${fmt(m.list.length)} موظف (اتحسبلهم الكامل): ${m.list.slice(0,8).map(e=>esc(e.name.split(' ').slice(0,2).join(' '))).join('، ')}${m.list.length>8?' …':''}</div>`).join('')}
    <div class="small muted">تقييم الموظفين كل ${RATE_EVERY} أيام جزء من شغل المدير — لو الدورة خلصت من غير تقييم بإيده، الموظف بياخد الكامل والملاحظة دي بتظهر لمدير التشغيل.</div></div>`;}

// ---------- تنبيه المقيّم: موظف بصم وانت لسه ماقيّمتوش ----------
function myUnrated(){if(!USER||isHR())return [];const R=unratedReport(DATE,USER).rows;return USER.role==='ops'?R.flatMap(r=>r.miss):(R[0]?.miss||[]);}
function unratedBannerHTML(){
  const L=myUnrated();if(!L.length)return '';
  const canAsk=typeof Notification!=='undefined'&&Notification.permission==='default';
  return `<div class="card" style="margin-bottom:10px;border:2px solid var(--gold);background:#fffaf0"><b>🔔 ${fmt(L.length)} موظف بصّموا ولسه ماقيّمتهمش:</b> <span class="small">${L.slice(0,10).map(e=>esc(e.name.split(' ').slice(0,2).join(' '))).join('، ')}${L.length>10?' …':''}</span>${canAsk?' <button class="btn sm" onclick="enableNotif()">🔔 فعّل الإشعارات على الجهاز</button>':''}</div>`;
}
function enableNotif(){try{Notification.requestPermission().then(p=>{toast(p==='granted'?'✔ الإشعارات اتفعّلت':'الإشعارات اترفضت من المتصفح');render();});}catch(e){toast('المتصفح مبيدعمش الإشعارات');}}
// بيبعت إشعار (توست + إشعار المتصفح لو متفعّل) لما عدد اللي بصّموا ومتقيّموش يزيد
function notifyUnrated(){
  if(!USER||isHR())return;const n=myUnrated().length;const key=`najm-unr:${USER.username}:${DATE}`;let last=null;
  try{last=localStorage.getItem(key);}catch(e){}
  if(n>0&&(last==null||n>+last)){toast(`🔔 ${fmt(n)} موظف بصّموا ولسه ماقيّمتهمش`);
    try{if(typeof Notification!=='undefined'&&Notification.permission==='granted')new Notification('نجم أبو الفضل',{body:`${n} موظف بصّموا ولسه ماقيّمتهمش`,tag:'najm-unr'});}catch(e){}}
  try{localStorage.setItem(key,String(n));}catch(e){}
}
