// نجم أبو الفضل — تاب الإعدادات (مدير التشغيل)
// ---------- Settings (ops) ----------
function vSettings(){
  const s=S.settings;
  const num=(path,label,step=1)=>`<label class="small">${label}<br><input class="inp" type="number" step="${step}" style="width:110px" value="${path.split('.').reduce((o,k)=>o[k],s)}" onchange="setS('${path}',+this.value)"></label>`;
  const txt=(path,label,type='text')=>`<label class="small">${label}<br><input class="inp" type="${type}" value="${esc(path.split('.').reduce((o,k)=>o[k],s))}" onchange="setS('${path}',this.value)"></label>`;
  return `<div class="sec-title"><h2>⚙️ الإعدادات</h2><div class="row"><button class="btn" onclick="openImports()">📂 الملفات المرفوعة</button><button class="btn" onclick="openSettingsLog()">📜 سجل التغييرات</button></div></div>
  <div class="card" style="margin-bottom:12px"><div class="sec-title"><h3>🔐 حسابات المديرين</h3><button class="btn pri sm" onclick="editUser()">+ حساب</button></div>
    <div class="tbl-wrap"><table><thead><tr><th>اسم الدخول</th><th>الاسم</th><th>الدور</th><th>الفرع</th><th>الشيفت</th><th>الأقسام</th><th></th></tr></thead><tbody>
    ${S.users.map(u=>`<tr style="${u.active===false?'opacity:.5':''}"><td><b>${esc(u.username)}</b></td><td><div class="row" style="flex-wrap:nowrap;gap:6px">${u.emp_code&&emp(u.emp_code)?ava(emp(u.emp_code),'sm'):''}${esc(u.name)}</div></td><td>${ROLES[u.role]}</td><td class="small">${esc(userBranches(u).join('، ')||'الكل')}</td><td class="small">${esc(userShifts(u).join('، ')||'—')}</td><td class="small">${esc((u.depts||[]).join('، ')||'—')}</td><td><button class="btn sm" onclick="editUser('${esc(u.username)}')">✏️</button></td></tr>`).join('')}
    </tbody></table></div><div class="small muted" style="margin-top:6px">الموظفين بيدخلوا من غير حساب ويشوفوا النجوم والترتيب والتارجت بس.</div></div>
  <div class="grid g-2">
   <div class="card"><h3>⏰ نجوم البصمة</h3><div class="row">${num('att.on','في ميعاده',.25)}${num('att.late','تأخير بسيط',.25)}${num('att.vlate','تأخير كبير',.25)}${num('att.xlate','تأخير فوق الحد',.25)}${num('att.abs','غياب',.25)}</div>
     <div class="row" style="margin-top:8px">${txt('shiftStart.Morning','بداية Morning','time')}${txt('shiftStart.Between','Between من','time')}${txt('betweenTo','Between لحد','time')}${txt('shiftStart.Night','بداية Night','time')}</div>
     ${attBandsHTML()}</div>
   <div class="card"><h3>🟨🟥🟩 الكروت</h3><div class="row">${num('cards.yellow','أصفر')}${num('cards.red','أحمر')}${num('cards.green','أخضر')}${num('cards.yellowsToRed','كام أصفر في الشهر = أحمر')}</div><div class="small muted" style="margin-top:6px">الحساب الرسمي في الداتابيز بنفس القيم دي. الكروت بتأثر على الـ KPI بس.</div></div>
   <div class="card"><h3>🏆 رجل اليوم</h3><div class="row">${num('finalists','عدد المرشحين اللي بيظهروا (المؤهلين بس)')}${num('minStarsWinner','أقل نجوم للترشيح',.25)}</div>
     <div class="small" style="margin:8px 0 4px"><b>عدد رجال اليوم لكل فرع</b> (Between بيتحسب مع الليل):</div>
     ${branches().map(b=>`<div class="row" style="gap:6px;margin-bottom:4px"><span class="small" style="min-width:110px">${esc(b)}</span>${SHIFT_GROUPS.map(g=>`<label class="small">${GROUP_NAME[g]} <input class="inp" type="number" min="0" style="width:60px" value="${winnersFor(b,g)}" onchange="setWinnersBy('${esc(b)}','${g}',+this.value)"></label>`).join('')}</div>`).join('')}
     <label class="small" style="display:block;margin-top:8px">أقسام الفريش فود (مفصولة بفاصلة)<br><input class="inp" style="width:100%" value="${esc(s.freshDepts.join('، '))}" onchange="setS('freshDepts',this.value.split(/[،,]/).map(x=>x.trim()).filter(Boolean))"></label></div>
   <div class="card"><div class="row" style="justify-content:space-between"><span><b>🗂️ تاب «ملفات الموظفين»</b> عند مدير التشغيل<div class="small muted">${S.settings.showEmpsOps===true?'ظاهر':'مخفي — بروفايل أي موظف بيتفتح بالضغط عليه من «الموظفين»'}</div></span><button class="btn sm" onclick="setS('showEmpsOps',${S.settings.showEmpsOps===true?'false':'true'});render()">${S.settings.showEmpsOps===true?'إخفاء':'إظهار'}</button></div></div>
   <div class="card"><div class="row" style="justify-content:space-between"><span><b>🏟️ تاب «التشكيلة المثالية»</b><div class="small muted">${S.settings.totwAll===true?'ظاهر للكل (الموظفين والمديرين)':'ظاهر لمدير التشغيل بس'}</div></span><button class="btn sm" onclick="setS('totwAll',${S.settings.totwAll===true?'false':'true'});render()">${S.settings.totwAll===true?'إخفاء عن الكل':'نشر للكل'}</button></div></div>
   <div class="card"><div class="row" style="justify-content:space-between"><span><b>🃏 تاب «كروت اللاعبين»</b> عند مدير التشغيل<div class="small muted">${S.settings.showPlayersOps===true?'ظاهر':'مخفي — كارت أي موظف بيتفتح بالضغط عليه من «الموظفين» أو «ملفات الموظفين»'}</div></span><button class="btn sm" onclick="setS('showPlayersOps',${S.settings.showPlayersOps===true?'false':'true'});render()">${S.settings.showPlayersOps===true?'إخفاء':'إظهار'}</button></div></div>
   ${factoryOff()?`<div class="card"><h3>🏭 المصنع</h3><div class="small muted" style="margin-bottom:8px">المصنع مخفي مؤقتًا (موظفينه ومديرينه ومجموعاته مبيظهروش في أي حتة، ومفيش حاجة اتمسحت).</div><button class="btn sm" onclick="setS('hideFactory',false);render()">إظهار المصنع</button></div>`:`<div class="card"><div class="row" style="justify-content:space-between"><span class="small muted">المصنع ظاهر</span><button class="btn sm" onclick="setS('hideFactory',true);render()">إخفاء المصنع مؤقتًا</button></div></div>${ratingGroupsCardHTML()}`}
   <div class="card"><h3>👑 اعتماد الشهر</h3><div class="row">${num('monthFinalDay','الشهر بيبقى نهائي تلقائي يوم (من الشهر اللي بعده)')}</div><div class="small muted">قبله الترتيب مؤقت والجوايز مقفولة، وتقدر تعتمد قبله من صفحة العامل المثالي.</div></div>
   <div class="card"><h3>🔒 إغلاق اليوم</h3><div class="row">${num('dayStartHour','اليوم الجديد بيبدأ الساعة (قبلها بيفضل يوم امبارح)')}<label class="small">الخصم بيبدأ من يوم<br><input class="inp" type="date" value="${esc(s.closeStart||'')}" onchange="setS('closeStart',this.value)"></label><label class="small">ميعاد قفل اليوم (واحد للكل — تاني يوم الساعة)<br><input class="inp" type="time" value="${esc(s.closeAt||'')}" onchange="setS('closeAt',this.value)"></label>${num('closeAfterHours','(لو الميعاد فوق فاضي) بداية الشيفت + ساعات')}${num('lateClosePenalty','خصم التأخير (نقطة)')}</div>
     <div class="small muted" style="margin-top:6px">كل مدير شيفت بيقفل شيفته (Between مع الليل). لو اتأخر عن الميعاد، الخصم بيتسجل في رصيده تلقائي من غير موافقتك. لو التاريخ فاضي، الخصم مش شغال.</div></div>
   <div class="card"><h3>🔑 الرقم السري للموظفين</h3><div class="small muted" style="margin-bottom:6px">الموظف بيدخل صفحته بكود البصمة بس. لو عايز تحط رقم سري لموظف معين: افتح ملفه ودوس «🔑 حط رقم سري» — وبعدها هيدخل بيه، وهو بس اللي يقدر يصوّت للمديرين ويعترض على كارت أو شكوى (عشان محدش يصوّت أو يعترض بكود زميله).</div>
     <div class="small">عندهم رقم سري: <b>${fmt(Object.keys(S.empPins||{}).length)}</b> من ${fmt(activeEmps().length)} موظف</div></div>
   ${stopCardHTML()}
   ${rulesCardHTML()}
   <div class="card"><h3>📈 تقرير الـ10 أيام</h3><div class="row"><label class="small">أيام التقرير<br><input class="inp" style="width:110px" value="${esc((s.checkpoints||[10,20]).join('، '))}" onchange="setS('checkpoints',this.value.split(/[،,\s]+/).map(Number).filter(x=>x>0&&x<31))"></label></div><div class="small muted" style="margin-top:6px">آخر يوم في الشهر بيطلع فيه تقرير دايماً.</div></div>
   <div class="card"><h3>🧾 باندات هيد الكاشير</h3><div class="small muted" style="margin-bottom:6px">نقط كل حدث بيسجله هيد الكاشير على الكاشير (+ بتزوّد، − بتنقّص من نقط التارجت من أول 85%). نقط الكاشير للشهر (مثلاً 2600) بتتحدد من «التارجت والكابتن» ← نقط قسم الكاشير.</div>
     <div class="grid g-2">${cashierBands().map(b=>`<label class="small">${esc(b.t)}<br><input class="inp" type="number" style="width:100px" value="${b.pts}" onchange="setCashierBand('${b.id}',+this.value)"></label>`).join('')}</div></div>
   <div class="card"><h3>🏅 وسام برق والكاميرات</h3><div class="row">${num('medalPts','نقط وسام برق')}${num('camMissPct','خصم الكاميرات لكل موظف ماتقيّمش (% من التارجت)',.5)}</div><div class="small muted" style="margin-top:6px">وسام برق من مدير التشغيل لأي موظف أو مدير، أي عدد في الشهر. موظف الكاميرات بيتخصم من تارجته عن كل موظف حاضر ماتقيّمش (صلاة أو بريك) — والتلاعب 50% من ملف الموظف «✂️ خصم من التارجت».</div></div>
   <div class="card"><h3>🎯 التارجت والكابتن</h3><div class="row">${num('defaultMultiplier','المُضاعِف',.1)}${num('capPct','أقصى نسبة %')}${num('complaintPenalty','خصم الشكوى %')}</div></div>
   <div class="card"><h3>🏆 الجوايز (بتظهر للكل)</h3><div class="row">${num('prizes.gold','الكأس الدهبي (ج)')}${num('prizes.silver','الكأس الفضي (ج)')}${num('prizes.bronze','الكأس البرونزي (ج)')}${num('prizes.top10','من 4 لـ 10 (ج)')}${num('prizes.daily','رجل اليوم (ج)')}</div></div>
   <div class="card"><h3>🎖️ نقاط المديرين</h3><div class="row">${num('mgrPoints.rating','لكل نقطة تقييم يومي',.5)}${num('mgrPoints.winner','رجل يوم من فريقه')}${num('mgrPoints.gold','كاس دهبي في فريقه')}${num('mgrPoints.silver','كاس فضي')}${num('mgrPoints.bronze','كاس برونزي')}${num('mgrPoints.top10','من 4 لـ 10')}${num('mgrPoints.red','كارت أحمر في فريقه')}${num('mgrPoints.bonus','مكافأة المدير المثالي (نقاط)')}${num('prizes.manager','المدير المثالي (جنيه)')}${num('marketDays','أيام فتح السوق للعروض')}${num('mgrWeights.ops','وزن تقييم التشغيل %')}${num('mgrWeights.team','وزن أداء الفريق %')}${num('mgrWeights.votes','وزن تصويت الموظفين %')}</div></div>
   <div class="card"><h3>📺 شاشات الفروع</h3><div class="small muted" style="margin-bottom:6px">افتح الرابط على تلفزيون الفرع وسيبه — بيتقلب ويتحدث لوحده.</div>${tvLinks()}</div>
   <div class="card"><h3>💰 مكافأة التارجت (مخفية)</h3>${num('bonusAt100','المكافأة عند 100 نقطة (ج)')}</div>
   <div class="card"><h3>💾 البيانات</h3><div class="row"><button class="btn pri" onclick="exportJSON()">⬇️ نسخة احتياطية</button>${LIVE?'':'<button class="btn" onclick="importJSON()">⬆️ استرجاع</button>'}<button class="btn" onclick="exportXLSX()">📊 Excel للشهر</button>${LIVE?'':'<button class="btn gold" onclick="loadDemo()">🧪 بيانات تجريبية</button>'}</div><div class="small muted" style="margin-top:6px;${LIVE?'display:none':''}">البيانات التجريبية بتملا الشهر بأرقام وهمية وحسابات مديرين تجريبية (haitham/1111 · mahmoud/2222 · islam/3333 · firas/5555).</div></div>
  </div>`;
}
// ---------- قواعد الشهر (rules.js): مدير التشغيل بيحددها، والتغيير بيبدأ من الشهر الجاي ----------
let RD=null;   // مسودة القواعد اللي بتتعدّل
const nextMonthOf=m=>{const [y,mo]=m.split('-').map(Number);return mo===12?`${y+1}-01`:`${y}-${String(mo+1).padStart(2,'0')}`;};
function rulesCardHTML(){
  const cm=monthOf(ymd(new Date())),nm=nextMonthOf(cm);const cur=rulesFor(cm),nxt=rulesFor(nm);
  if(!RD)RD=JSON.parse(JSON.stringify(nxt));
  const tiers=(R)=>R.ptsTiers.map(t=>`<span style="white-space:nowrap">${fmt(t[0])}٪ = ${fmt(t[1])} نقطة</span>`).join(' · ');
  const diff=JSON.stringify(cur)!==JSON.stringify(nxt);
  return `<div class="card" style="grid-column:1/-1;border-color:var(--gold)"><h3>📐 قواعد الشهر (التأهل ونقط التارجت)</h3>
    <div class="small" style="margin-bottom:8px">شغالة في ${monthName(cm)}: الـ KPI <b>${fmt(cur.kpiPts)}</b> نقطة على <b>${fmt(cur.kpiDays)}</b> يوم (اليوم ${fmt(cur.kpiPts/cur.kpiDays,1)}) · حد الـ KPI <b>${fmt(cur.goal)}%</b> · القسم يحقق <b>${fmt(cur.targetGoal)}%</b> من التارجت · الإجازة الأسبوعية <b>${fmt(cur.weeklyOff)}</b> يوم (من غير غياب) <br>الشرايح (${cur.ptsMode==='step'?'سلّم':'بالتناسب'}): ${tiers(cur)}</div>
    ${diff?`<div class="small" style="margin-bottom:8px;color:var(--purple)">من ${monthName(nm)}: حد الـ KPI <b>${fmt(nxt.goal)}</b> · التارجت <b>${fmt(nxt.targetGoal)}%</b> · الإجازة الأسبوعية <b>${fmt(nxt.weeklyOff)}</b> · ${tiers(nxt)} (${nxt.ptsMode==='step'?'سلّم':'بالتناسب'})</div>`:''}
    <div class="row" style="gap:10px;align-items:flex-end">
      <label class="small">حد الـ KPI<br><input class="inp" type="number" style="width:90px" value="${RD.goal}" onchange="RD.goal=+this.value"></label>
      <label class="small">التارجت المطلوب % (للعرض والمتابعة، مبيدخلش في التأهل)<br><input class="inp" type="number" style="width:90px" value="${RD.targetGoal}" onchange="RD.targetGoal=+this.value"></label>
      <label class="small">نقط الـ KPI في الشهر (= جنيه)<br><input class="inp" type="number" style="width:90px" value="${RD.kpiPts}" onchange="RD.kpiPts=+this.value"></label>
      <label class="small">أيام الشغل في الشهر<br><input class="inp" type="number" style="width:90px" value="${RD.kpiDays}" onchange="RD.kpiDays=+this.value"></label>
      <label class="small">الإجازة الأسبوعية (أيام)<br><input class="inp" type="number" style="width:90px" value="${RD.weeklyOff}" onchange="RD.weeklyOff=+this.value"></label>
      <label class="small">بين الشرايح<br><select class="inp" onchange="RD.ptsMode=this.value"><option value="linear" ${RD.ptsMode!=='step'?'selected':''}>بالتناسب (93% ← 93)</option><option value="step" ${RD.ptsMode==='step'?'selected':''}>سلّم (93% ← نقط 85%)</option></select></label>
    </div>
    <div class="small" style="margin:10px 0 4px"><b>شرايح نقط التارجت</b> — أقل من أول شريحة = صفر، وأكتر من آخر شريحة = نقط آخر شريحة:</div>
    <div class="row" style="gap:6px">${RD.ptsTiers.map((t,i)=>`<span class="row" style="gap:2px;border:1px solid var(--line);border-radius:8px;padding:3px 6px;flex-wrap:nowrap"><input class="inp" type="number" style="width:62px" value="${t[0]}" onchange="RD.ptsTiers[${i}][0]=+this.value">%←<input class="inp" type="number" style="width:62px" value="${t[1]}" onchange="RD.ptsTiers[${i}][1]=+this.value"><button class="btn sm" onclick="RD.ptsTiers.splice(${i},1);render()">✕</button></span>`).join('')}<button class="btn sm" onclick="RD.ptsTiers.push([0,0]);render()">+ شريحة</button></div>
    <div class="row" style="margin-top:10px;gap:6px"><button class="btn pri sm" onclick="saveRules(false)">💾 حفظ — يبدأ من ${monthName(nm)}</button><button class="btn sm red" onclick="saveRules(true)">طبّق على ${monthName(cm)} (بسبب)</button><button class="btn sm" onclick="RD=null;render()">رجّع</button></div>
    <div class="small muted" style="margin-top:6px">كل شهر بيتحسب بالقواعد اللي كانت شغالة فيه — التغيير مبيغيّرش نتايج الشهور اللي فاتت ولا الجوايز اللي اتصرفت.</div></div>`;
}
async function saveRules(now){
  const cm=monthOf(ymd(new Date())),from=now?cm:nextMonthOf(cm);
  const T=RD.ptsTiers.map(t=>[+t[0],+t[1]]).filter(t=>t[0]>0).sort((a,b)=>a[0]-b[0]);
  if(!T.length||!(RD.weeklyOff>=0)||!(RD.goal>0)||!(RD.targetGoal>0)||!(RD.kpiPts>0)||!(RD.kpiDays>0)){toast('راجع الأرقام');return;}
  let reason='';
  if(now){reason=await askText(`تطبيق القواعد الجديدة على ${monthName(cm)} هيغيّر ترتيب ونقط الشهر ده. اكتب السبب:`);if(reason===null)return;reason=reason.trim();if(!reason){toast('لازم تكتب السبب');return;}}
  else if(!await askConfirm(`حفظ القواعد الجديدة؟ هتبدأ من ${monthName(from)}، و${monthName(cm)} هيفضل بالقواعد الحالية.`))return;
  const V=[...(S.settings.ruleVersions||[])];
  if(!V.length)V.push({from:'0000-00',rules:rulesFor(cm)});   // القواعد القديمة للشهور اللي فاتت
  const {minWorkDays,...rd}=RD;const rules={...rd,ptsTiers:T};
  const i=V.findIndex(v=>v.from===from);const ver={from,rules,by:USER.username,at:new Date().toISOString(),...(reason?{reason}:{})};
  if(i>=0)V[i]=ver;else V.push(ver);V.sort((a,b)=>a.from.localeCompare(b.from));
  RD=null;setS('ruleVersions',V,reason||`قواعد جديدة من ${from}`);render();
}
// فترات التأخير (بالدقايق من بداية الوردية) — كل فترة «من / لحد»، وحدود الفترات مربوطة ببعض فمفيش فجوة
// التأخير الكبير فترة «من / لحد» (بالدقايق من بداية الوردية) — «من» مربوطة بـ «تأخير بسيط لحد» فمفيش فجوة، وبعد «لحد» = فوق الحد (من غير نجوم بصمة)
function attBandsHTML(){const st=S.settings;const l=+st.lateMax,v=+(st.vlateMax??60);
  const inp=(label,val,on)=>`<label class="small">${label}<br><input class="inp" type="number" min="0" step="1" style="width:110px" value="${val}" onchange="${on}"></label>`;
  return `<div class="row" style="margin-top:8px">${inp('سماح (دقيقة)',st.graceMin,"setBand('graceMin',+this.value)")}${inp('تأخير بسيط لحد',l,"setBand('lateMax',+this.value)")}</div>
  <div class="row" style="margin-top:8px;align-items:flex-end"><b class="small" style="padding-bottom:10px">تأخير كبير:</b>${inp('من (دقيقة)',l+1,"setBand('lateMax',+this.value-1)")}${inp('لحد (دقيقة)',v,"setBand('vlateMax',+this.value)")}</div>
  <div class="small muted" style="margin-top:6px">أي تأخير أكتر من ${fmt(v)} دقيقة = «فوق الحد»: حاضر (مش غياب) ونجوم بصمته ${fmt(st.att.xlate??0,2)}. وكل موظف بيتحسب على ميعاد ورديته هو في شيت البصمة.</div>`;}
function setBand(key,val){const st=S.settings;const b={graceMin:+st.graceMin,lateMax:+st.lateMax,vlateMax:+(st.vlateMax??60)};b[key]=val;
  if(!(Number.isFinite(val)&&val>=0&&b.graceMin<b.lateMax&&b.lateMax<b.vlateMax)){toast('الفترات لازم تكون ورا بعض: في ميعاده < بسيط < كبير');render();return;}
  setS(key,val);render();}
function setS(path,v,reason){OLD_VAL=JSON.parse(JSON.stringify(path==='bonusAt100'?{bonusAt100:S.settings.bonusAt100}:S.settings));const ks=path.split('.');let o=S.settings;while(ks.length>1)o=o[ks.shift()];o[ks[0]]=v;save();RANK_CACHE=null;const p=path==='bonusAt100'?push('private',{},{bonusAt100:v}):(({bonusAt100,...pub})=>push('settings',reason?{reason,path}:{path},pub))(S.settings);p.then(r=>{if(r!==false)toast('اتحفظ');});}
function editUser(name){
  const u=name?S.users.find(x=>x.username===name):{username:'',name:'',role:'shift',branch:branches()[0],shift:'Morning',depts:[],active:true};
  openModal(`<button class="x" onclick="closeModal()">✕</button><h2>${name?'تعديل حساب':'حساب جديد'}</h2>
   <div class="grid g-2">
    <label style="grid-column:1/-1">المدير نفسه (من الموظفين)<br><input class="inp" id="u_emp" autocomplete="off" list="dl_emps" style="width:100%" placeholder="اكتب الاسم أو الكود" value="${u.emp_code&&emp(u.emp_code)?esc(u.emp_code+' — '+emp(u.emp_code).name):''}" onchange="userFromEmp()"><datalist id="dl_emps">${activeEmps().map(e=>`<option value="${esc(e.code+' — '+e.name)}">${esc(e.job+' · '+e.branch)}</option>`).join('')}</datalist></label>
    <label>اسم الدخول (اختياري — المدير بيدخل بكود البصمة بتاعه)<br><input class="inp" id="u_user" autocomplete="off" value="${esc(u.username)}" ${name?'disabled':''} placeholder="لو فاضي = كود البصمة"></label>
    <label>الاسم<br><input class="inp" id="u_name" autocomplete="off" value="${esc(u.name)}"></label>
    <label>الدور<br><select class="inp" id="u_role">${Object.entries(ROLES).map(([k,v])=>`<option value="${k}" ${u.role===k?'selected':''}>${v}</option>`).join('')}</select></label>
    <div>الفروع <span class="small muted">(اختار فرع أو أكتر — ولو مفيش = كل الفروع)</span><div class="row" id="u_branches" style="gap:10px;margin-top:4px;flex-wrap:wrap">${branches().map(b=>`<label style="font-weight:600"><input type="checkbox" class="u_br" value="${esc(b)}" ${userBranches(u).includes(b)?'checked':''}> ${esc(b)}</label>`).join('')}</div></div>
    <div>الشيفتات <span class="small muted">(لمدير الشيفت — اختار شيفت أو أكتر)</span><div class="row" style="gap:10px;margin-top:4px;flex-wrap:wrap">${Object.values(SH).map(s=>`<label style="font-weight:600"><input type="checkbox" class="u_sh" value="${s}" ${userShifts(u).includes(s)?'checked':''}> ${s}</label>`).join('')}</div></div>
    <label>الأقسام (لمدير الفريش)<br><input class="inp" id="u_depts" autocomplete="off" value="${esc((u.depts||[]).join('، '))}" placeholder="قسم البقاله"></label>
    <label>الرقم السري ${name?'(سيبه فاضي لو مش هتغيّره)':'(اختياري — لو فاضي السيستم بيطلّع رقم مؤقت تديه للمدير)'}<br><input class="inp" id="u_pin" type="text" inputmode="numeric" autocomplete="off" name="najm-tmp-pin" data-lpignore="true" style="-webkit-text-security:disc" maxlength="6"></label>
    <label><input type="checkbox" id="u_active" ${u.active!==false?'checked':''}> الحساب شغّال</label>
   </div><div class="row" style="margin-top:12px"><button class="btn pri" onclick="saveUser('${esc(name||'')}')">💾 حفظ</button>${name&&name!==USER.username?`<button class="btn" onclick="resetUserPin('${esc(name)}')">🔑 رقم مؤقت جديد</button><button class="btn red" onclick="delUser('${esc(name)}')">حذف</button>`:''}</div>`);
}
function userFromEmp(){const c=($('#u_emp').value.split('—')[0]||'').trim();const e=emp(c);if(!e)return;
  if(!$('#u_name').value)$('#u_name').value=e.name;$('#u_name').value=e.name;document.querySelectorAll('.u_br').forEach(x=>{x.checked=x.value===e.branch;});if(Object.values(SH).includes(e.shift))document.querySelectorAll('.u_sh').forEach(x=>{x.checked=x.value===e.shift;});}
async function saveUser(name){
  const g=id=>$('#'+id).value.trim();const ec0=(g('u_emp').split('—')[0]||'').trim();const un=(name||g('u_user')||(emp(ec0)?ec0:'')).toLowerCase();
  if(!un||!g('u_name')){toast('اختار المدير من الموظفين (كود البصمة) واكتب الاسم');return;}
  if(emp(ec0)&&S.users.some(x=>x.emp_code===ec0&&x.username!==un)){toast('الكود ده مربوط بحساب مدير تاني');return;}
  let u=S.users.find(x=>x.username===un);
  if(!name&&u){toast('اسم الدخول موجود');return;}
  if(g('u_pin')&&!/^\d{4,6}$/.test(g('u_pin'))){toast('الرقم السري من 4 لـ 6 أرقام');return;}
  if(!u){u={username:un};S.users.push(u);}
  const ec=(g('u_emp').split('—')[0]||'').trim();
  Object.assign(u,{name:g('u_name'),role:g('u_role'),...(bl=>({branch:bl[0]||'',branches:bl.length>1?bl:[]}))([...document.querySelectorAll('.u_br:checked')].map(x=>x.value)),...(sl=>({shift:sl[0]||'',shifts:sl.length>1?sl:[]}))([...document.querySelectorAll('.u_sh:checked')].map(x=>x.value)),depts:g('u_depts').split(/[،,]/).map(x=>x.trim()).filter(Boolean),active:$('#u_active').checked,emp_code:emp(ec)?ec:''});
  const isNew=!u.pin&&!name;if(g('u_pin'))u.pin=g('u_pin');
  const tmp=!LIVE&&isNew&&!g('u_pin')?newTmpPin():null;if(tmp)u.pin=tmp;
  save();closeModal();render();
  const r=await push('user',{username:un},{name:u.name,role:u.role,branch:u.branch,branches:u.branches||[],shift:u.shift,shifts:u.shifts||[],depts:u.depts,active:u.active,pin:g('u_pin')||''});
  if(r!==false){await pushM('user_emp',{username:un},{emp_code:u.emp_code||''});const pin=r?.pin||tmp;if(pin)showTmpPin(u,pin);else toast('💾 اتحفظ الحساب');refresh(true);}
}
// الرقم المؤقت: بيظهر للتشغيل مرة واحدة بس يديه للمدير — والمدير يقدر يغيّره من «صفحتي» (مش إجباري)
const newTmpPin=()=>String(Math.floor(Math.random()*10000)).padStart(4,'0');
function showTmpPin(u,pin){openModal(`<button class="x" onclick="closeModal()">✕</button><h2>🔑 الرقم السري لـ ${esc(u.name)}</h2>
  <div style="font-size:40px;font-weight:900;letter-spacing:8px;text-align:center;margin:14px 0">${esc(pin)}</div>
  <div class="small">الدخول بـ <b>كود البصمة ${esc(u.emp_code||u.username)}</b> + الرقم ده. ادّيه للمدير بإيدك — الرقم ده مش هيظهر تاني، ولو نسيه اعمله «رقم مؤقت جديد».</div>
  <div class="small muted" style="margin-top:6px">المدير يقدر يغيّره لرقم بتاعه من «صفحتي» ← «تغيير الرقم السري» (اختياري).</div>`);}
async function resetUserPin(n){if(!await askConfirm('رقم سري مؤقت جديد للحساب ده؟ الرقم القديم هيبطل.'))return;const u=S.users.find(x=>x.username===n);if(!u)return;
  const tmp=LIVE?null:newTmpPin();if(tmp){u.pin=tmp;save();}
  const r=await push('user',{username:n},{name:u.name,role:u.role,branch:u.branch,branches:u.branches||[],shift:u.shift,shifts:u.shifts||[],depts:u.depts,active:u.active!==false,resetPin:true});
  if(r!==false){closeModal();showTmpPin(u,r?.pin||tmp);}}
async function delUser(n){if(!await askConfirm('حذف الحساب؟'))return;S.users=S.users.filter(u=>u.username!==n);save();closeModal();render();push('user',{username:n},null);}
async function loadDemo(){
  if(!await askConfirm('هيتملى الشهر الحالي ببيانات تجريبية على الجهاز ده بس. تكمل؟'))return;
  const u=USER;demoSeed();USER=u;save();render();toast('🧪 اتحمّلت البيانات التجريبية');
}
function exportJSON(){const b=new Blob([JSON.stringify(S)],{type:'application/json'});const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=`najm-backup-${DATE}.json`;a.click();}
function importJSON(){pickFile('.json',f=>{const r=new FileReader();r.onload=async()=>{try{const d=JSON.parse(r.result);if(!d.employees)throw 0;if(!await askConfirm('هيستبدل كل البيانات. متأكد؟'))return;S=d;normalize();save();render();}catch(e){toast('ملف غير صالح')}};r.readAsText(f);});}
function exportXLSX(){
  const m=monthOf(DATE);
  const sum=activeEmps().map(e=>{const ms=monthSummary(e,m,DATE);return {'الكود':e.code,'الاسم':e.name,'الفرع':e.branch,'القسم':e.dept,'الوظيفة':e.job,'الشيفت':e.shift,'أيام':ms.n,'متوسط النجوم':ms.avg!=null?+ms.avg.toFixed(2):'','تقييم الشهر':ms.monthScore??'','نقط الـ KPI':ms.kpiPts??'','فلوس الـ KPI':ms.kpiMoney??'','رجل اليوم':ms.wins,'أصفر':ms.cards.y,'أحمر':ms.cards.r,'أخضر':ms.cards.g,'غياب':ms.abs,'تأخير':ms.late,'تارجت %':ms.target?.pct!=null?Math.round(ms.target.pct):'','نقاط الكابتن':ms.target?.capPts||0,'إجمالي النقاط':ms.target?.empPoints??'','مكافأة':ms.target?.empPoints!=null?money(ms.target.empPoints):''};});
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(sum),'ملخص الشهر');XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(S.cards.filter(c=>c.date.startsWith(m)).map(c=>({'اليوم':c.date,'الكود':c.code,'الاسم':emp(c.code)?.name,'الكارت':CARD[c.color].t,'السبب':c.reason,'من':c.by,'محسوب':c.approved?'✔':'⏳'}))),'الكروت');
  XLSX.writeFile(wb,`najm-${m}.xlsx`);
}

function setWinnersBy(b,g,v){const w=S.settings.winnersBy||(S.settings.winnersBy={});w[b]={...(w[b]||{}),[g]:Math.max(0,v|0)};setS('winnersBy',w);}
// أرقام سرية للموظفين: بتظهر مرة واحدة بس (في ملف Excel للطباعة والتوزيع) — الداتابيز بتحفظها مشفّرة
async function genEmpPins(all){
  if(all&&!await askConfirm('أرقام سرية جديدة لكل الموظفين؟ الأرقام القديمة هتبطل، وكل موظف هيحتاج رقمه الجديد.'))return;
  let map;
  if(LIVE){try{map=await sbRpc('najm_save',{p_user:USER.username,p_pin:PIN,p_kind:'emp_pins_generate',p_key:{},p_data:{all}});}catch(e){toast(errMsg(e.message));return;}}
  else{map={};for(const e of activeEmps())if(all||!S.empPins[e.code]){const p=String(Math.floor(Math.random()*10000)).padStart(4,'0');S.empPins[e.code]={pin:p,must:true};map[e.code]=p;}save();logLocal('emp_pins_generate',{},null);}
  const rows=Object.entries(map||{}).map(([c,p])=>{const e=emp(c);return {'الكود':c,'الاسم':e?.name||'','الفرع':e?.branch||'','القسم':e?.dept||'','الرقم السري':p};});
  if(!rows.length){toast('كل الموظفين عندهم أرقام');return;}
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.json_to_sheet(rows),'أرقام الموظفين');XLSX.writeFile(wb,`najm-pins-${ymd(new Date())}.xlsx`);
  if(LIVE)await refresh(true);render();toast(`🔑 ${rows.length} رقم سري — اتنزّلوا في ملف Excel. وزّعهم واحفظ الملف في مكان آمن.`);
}

// ---------- سجل تغيير الإعدادات: القديم والجديد ومين غيّر وإمتى والسبب ----------
const SET_NAME={att:'نجوم البصمة',cards:'نقط الكروت',ruleVersions:'قواعد الشهر',winnersBy:'عدد رجال اليوم',minStarsWinner:'أقل نجوم للترشيح',finalists:'عدد المرشحين',
  closeStart:'بداية خصم التأخير',monthFinalDay:'يوم النهائي للشهر',monthsFinal:'اعتماد الشهر',lateClosePenalty:'خصم التأخير',closeAfterHours:'ميعاد التسليم (ساعات)',closeAt:'ميعاد قفل اليوم',betweenTo:'نهاية فترة Between',vlateMax:'تأخير كبير لحد',shiftStart:'بداية الشيفتات',graceMin:'سماح البصمة',lateMax:'التأخير البسيط',
  prizes:'الجوايز',mgrPoints:'نقاط المديرين',mgrWeights:'أوزان المدير المثالي',captainMult:'مضاعف الكابتن',capPct:'أقصى نسبة',defaultMultiplier:'المُضاعِف',complaintPenalty:'خصم الشكوى',
  checkpoints:'أيام التقرير',freshDepts:'أقسام الفريش',ratingGroups:'مجموعات المصنع',bonusAt100:'مكافأة التارجت',goal:'حد الـ KPI',targetGoal:'المطلوب من التارجت',marketDays:'مدة السوق'};
const short=v=>{const t=v===undefined?'—':typeof v==='object'?JSON.stringify(v):String(v);return t.length>140?t.slice(0,140)+'…':t;};
function settingsDiff(o,n){o=o||{};n=n||{};return [...new Set([...Object.keys(o),...Object.keys(n)])].filter(k=>JSON.stringify(o[k])!==JSON.stringify(n[k])).map(k=>({k,name:SET_NAME[k]||k,o:o[k],n:n[k]}));}
async function openSettingsLog(){
  let L;
  if(LIVE){try{L=await sbRpc('najm_settings_log',{p_user:USER.username,p_pin:PIN});}catch(e){toast('⚠️ '+errMsg(e.message));return;}}
  else L=(S.history||[]).filter(h=>h.kind==='settings'||h.kind==='private');
  const rows=(L||[]).map(h=>({h,d:settingsDiff(h.data?.old,h.data?.data)})).filter(x=>x.d.length);
  openModal(`<button class="x" onclick="closeModal()">✕</button><h2>📜 سجل تغيير الإعدادات</h2><div class="small muted" style="margin-bottom:8px">كل تغيير بالقيمة القديمة والجديدة، ومين غيّره، وإمتى، والسبب.</div>
    ${rows.length?`<div class="tbl-wrap"><table><thead><tr><th>إمتى</th><th>مين</th><th>إيه اللي اتغيّر</th><th>كان</th><th>بقى</th><th>السبب</th></tr></thead><tbody>
    ${rows.map(({h,d})=>d.map((x,i)=>`<tr>${i?'<td></td><td></td>':`<td class="small" rowspan="1">${new Date(h.at).toLocaleString('ar-EG',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</td><td class="small">${esc(h.actor_name||h.actor)}</td>`}<td class="small"><b>${esc(x.name)}</b></td><td class="small" style="color:var(--red);max-width:220px;word-break:break-all">${esc(short(x.o))}</td><td class="small" style="color:var(--green);max-width:220px;word-break:break-all">${esc(short(x.n))}</td><td class="small">${i?'':esc(h.data?.key?.reason||'')}</td></tr>`).join('')).join('')}
    </tbody></table></div>`:'<div class="empty">مفيش تغييرات متسجلة لسه</div>'}`);
}

function setCashierBand(id,v){const arr=(S.settings.cashierBands||CASHIER_BANDS_DEF.map(b=>({id:b.id,pts:b.pts}))).map(x=>({...x}));const b=arr.find(x=>x.id===id);if(b)b.pts=v;else arr.push({id,pts:v});setS('cashierBands',arr,'نقط باند هيد الكاشير');}

// ---------- إيقاف موظفين: الموقوف مبيظهرش في التقييمات ولا الترتيب (وبيفضل موقوف حتى لو لسه في الشيت) ----------
let STOPQ='';
function stopCardHTML(){
  const all=S.employees,stopped=all.filter(e=>e.active===false);
  const q=norm(STOPQ);const L=(q?all.filter(e=>norm(e.name).includes(q)||String(e.code)===STOPQ.trim()):stopped).slice(0,40);
  const depts=[...new Set(activeEmps().map(e=>e.dept).filter(Boolean))].sort();
  return `<div class="card"><h3>⏸️ إيقاف موظفين</h3><div class="small muted" style="margin-bottom:8px">الموظف الموقوف <b>مبيظهرش في التقييمات والترتيب</b> وبيفضل موقوف حتى لو لسه في شيت البصمة. تقدر ترجّعه في أي وقت. موقوفين دلوقتي: <b>${fmt(stopped.length)}</b>.</div>
    <div class="row" style="margin-bottom:8px"><input class="inp" id="stopq" placeholder="ابحث بالاسم أو الكود" value="${esc(STOPQ)}" style="max-width:260px" oninput="STOPQ=this.value;stopRender()">
      <select class="inp" id="stopdept"><option value="">إيقاف قسم كامل…</option>${depts.map(d=>`<option>${esc(d)}</option>`).join('')}</select><button class="btn sm red" onclick="stopDept()">إيقاف القسم</button></div>
    <div id="stoplist">${stopListHTML(L,!!q)}</div></div>`;
}
const stopListHTML=(L,searching)=>L.length?`<div class="tbl-wrap" style="max-height:40vh"><table><tbody>${L.map(e=>`<tr style="${e.active===false?'opacity:.6':''}"><td><b>${esc(e.name)}</b> <span class="small muted">كود ${esc(e.code)} · ${esc(e.branch)} · ${esc(e.dept||'')}</span></td><td>${e.active===false?'<span class="badge b-gray">موقوف</span>':''}</td><td>${e.active===false?`<button class="btn sm" onclick="setEmpActive('${esc(e.code)}',true)">▶️ تفعيل</button>`:`<button class="btn sm red" onclick="setEmpActive('${esc(e.code)}',false)">⏸️ إيقاف</button>`}</td></tr>`).join('')}</tbody></table></div>`:`<div class="small muted">${searching?'مفيش موظف بالاسم أو الكود ده':'مفيش موظفين موقوفين'}</div>`;
function stopRender(){const q=norm(STOPQ);const L=(q?S.employees.filter(e=>norm(e.name).includes(q)||String(e.code)===STOPQ.trim()):S.employees.filter(e=>e.active===false)).slice(0,40);const el=$('#stoplist');if(el)el.innerHTML=stopListHTML(L,!!q);}
async function setEmpActive(code,on){
  const e=emp(code);if(!e)return;e.active=on;RANK_CACHE=null;save();stopRender();
  if(await push('employee',{code:e.code},{name:e.name,branch:e.branch,dept:e.dept,job:e.job,shift:e.shift,active:on})!==false)toast(on?'▶️ اتفعّل '+e.name:'⏸️ اتوقف '+e.name+' — مبقاش بيظهر في التقييمات');
}
async function stopDept(){
  const d=$('#stopdept').value;if(!d){toast('اختار القسم');return;}
  const L=activeEmps().filter(e=>e.dept===d);if(!L.length)return;
  if(!await askConfirm(`إيقاف قسم «${d}» كله (${L.length} موظف)؟ مش هيظهروا في التقييمات، وتقدر ترجّعهم واحد واحد.`))return;
  for(const e of L){e.active=false;}RANK_CACHE=null;save();render();
  for(let i=0;i<L.length;i+=10)await Promise.all(L.slice(i,i+10).map(e=>push('employee',{code:e.code},{name:e.name,branch:e.branch,dept:e.dept,job:e.job,shift:e.shift,active:false})));
  toast(`⏸️ اتوقف ${L.length} موظف من «${d}»`);
}

// ---------- مجموعات التقييم (المصنع): مدير التشغيل يقسّم الناس لمجموعات، وليدر كل مجموعة يقيّم ناسه (نص النجمة) ومدير المصنع النص التاني ----------
const rgBranch=()=>(S.settings.leaderBranches||['المصنع'])[0];
const rgEmps=()=>activeEmps().filter(e=>(S.settings.leaderBranches||['المصنع']).includes(e.branch));
function ratingGroupsCardHTML(){
  const G=ratingGroups(),all=rgEmps(),inG=new Set(G.flatMap(g=>(g.members||[]).map(String)));
  return `<div class="card"><div class="sec-title"><h3>🏭 مجموعات ${esc(rgBranch())} (التقييم)</h3><button class="btn pri sm" onclick="rgEdit()">+ مجموعة</button></div>
   <div class="small muted" style="margin-bottom:6px">${esc(rgBranch())} شيفت واحد من غير مديري شيفتات: التقييم المباشر نص من مدير المصنع ونص من ليدر القسم. الليدر بيشوف ناس مجموعته بس. الليدر بتختاره من موظفي المصنع وبيتعمله حساب تلقائي (رقم مؤقت يظهر لك مرة واحدة).</div>
   ${G.length?G.map(g=>`<div class="row" style="justify-content:space-between;border-top:1px dashed var(--line);padding:6px 0"><div><b>${esc(g.name)}</b> <span class="small muted">${fmt((g.members||[]).length)} موظف · الليدر: ${esc(g.leader?mgrName(g.leader):'— مفيش —')}</span></div><button class="btn sm" onclick="rgEdit('${esc(g.id)}')">تعديل</button></div>`).join(''):'<div class="small muted">لسه مفيش مجموعات.</div>'}
   <div class="small" style="margin-top:6px">من غير مجموعة: <b>${fmt(all.filter(e=>!inG.has(String(e.code))).length)}</b> من ${fmt(all.length)} موظف</div></div>`;
}
function rgEdit(id){
  const G=ratingGroups();const g=id?G.find(x=>x.id===id):{id:'',name:'',leader:'',members:[]};if(!g)return;
  const mem=new Set((g.members||[]).map(String));const other=new Map();G.filter(x=>x.id!==g.id).forEach(x=>(x.members||[]).forEach(c=>other.set(String(c),x.name)));
  const lu=(S.users||[]).find(u=>u.username===g.leader),lcode=lu?.emp_code||(emp(g.leader)?g.leader:'');
  openModal(`<button class="x" onclick="closeModal()">✕</button><h2>${id?'تعديل المجموعة':'مجموعة جديدة'}</h2>
   <label>اسم المجموعة<br><input class="inp" id="rg_name" style="width:100%" value="${esc(g.name)}" placeholder="مثلاً: خط التعبئة"></label>
   <label style="display:block;margin-top:8px">الليدر <span class="small muted">(من موظفي المصنع — لو معندوش حساب بيتعمله حساب تلقائي)</span><br><select class="inp" id="rg_leader"><option value="">— من غير ليدر —</option>${rgEmps().map(e=>`<option value="${esc(e.code)}" ${String(lcode)===String(e.code)?'selected':''}>${esc(e.name)} — ${esc(e.code)}</option>`).join('')}</select></label>
   <div style="margin-top:8px"><b>الأعضاء</b> <span class="small muted">(الموظف في مجموعة واحدة بس — لو اخترته هنا بيتشال من التانية)</span>
    <input class="inp" id="rg_q" style="width:100%;margin:6px 0" placeholder="بحث بالاسم أو الكود" oninput="rgFilter(this.value)">
    <div style="max-height:40vh;overflow:auto" id="rg_list">${rgEmps().map(e=>`<label class="row rg-row" data-q="${esc(e.name+' '+e.code)}" style="gap:8px;padding:3px 0"><input type="checkbox" value="${esc(e.code)}" ${mem.has(String(e.code))?'checked':''}> ${esc(e.name)} <span class="small muted">${esc(e.code)}${other.has(String(e.code))?' · حاليًا في «'+esc(other.get(String(e.code)))+'»':''}</span></label>`).join('')}</div></div>
   <div class="row" style="margin-top:10px"><button class="btn pri" onclick="rgSave('${esc(g.id)}')">حفظ</button>${id?`<button class="btn red" onclick="rgDel('${esc(g.id)}')">مسح المجموعة</button>`:''}<button class="btn" onclick="closeModal()">إلغاء</button></div>`);
}
function rgFilter(q){q=(q||'').trim();document.querySelectorAll('#rg_list .rg-row').forEach(r=>{r.style.display=!q||starMatch(q,r.dataset.q)?'':'none';});}
async function rgSave(id){
  const name=document.getElementById('rg_name').value.trim();if(!name){toast('اكتب اسم المجموعة');return;}
  const lcode=document.getElementById('rg_leader').value;let leader='',tmpU=null;
  if(lcode){const e=emp(lcode);let u=(S.users||[]).find(x=>String(x.emp_code)===String(lcode));
    if(u&&u.role!=='fresh'){toast('الموظف ده عنده حساب بدور تاني ('+(ROLES[u.role]||u.role)+') — اختار ليدر تاني');return;}
    if(!u){const un=String(lcode).toLowerCase();if((S.users||[]).some(x=>x.username===un)){toast('اسم الدخول '+un+' مستخدم');return;}
      u={username:un,name:e.name,role:'fresh',branch:e.branch,branches:[],shift:'',shifts:[],depts:[],active:true,emp_code:String(lcode)};tmpU=u;}
    leader=u.username;}
  const members=[...document.querySelectorAll('#rg_list input:checked')].map(x=>x.value);
  let G=ratingGroups().map(g=>({...g,members:(g.members||[]).filter(c=>!members.includes(String(c)))}));   // الموظف في مجموعة واحدة
  const gid=id||('g'+Date.now().toString(36));
  const rec={id:gid,name,leader,members};
  G=id?G.map(g=>g.id===id?rec:g):[...G,rec];
  closeModal();
  if(tmpU){S.users.push(tmpU);const r=await push('user',{username:tmpU.username},{name:tmpU.name,role:'fresh',branch:tmpU.branch,branches:[],shift:'',shifts:[],depts:[],active:true,pin:''});
    if(r===false){S.users=S.users.filter(x=>x!==tmpU);return;}
    await pushM('user_emp',{username:tmpU.username},{emp_code:tmpU.emp_code});const pin=r?.pin||(!LIVE?newTmpPin():null);if(pin){tmpU.pin=pin;}
    setS('ratingGroups',G);render();if(pin)showTmpPin(tmpU,pin);return;}
  setS('ratingGroups',G);render();
}
async function rgDel(id){if(!await askConfirm('مسح المجموعة؟ ناسها بيرجعوا من غير مجموعة.'))return;closeModal();setS('ratingGroups',ratingGroups().filter(g=>g.id!==id));render();}
