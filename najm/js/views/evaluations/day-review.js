// نجم أبو الفضل — أيام محتاجة مراجعة: الأيام اللي الموظف كان فاضي فيها (من غير بصمة) وخارج جدول راحته
// مدير الفرع (وتشغيل) يقرر: راحة (بدّل راحته) · إجازة · غياب. القرار بيتثبّت، والسبب اختياري، ومدير التشغيل بيشوف مين قرر وإمتى
let REV={shift:'all'};
const REV_KIND={off:'راحة',leave:'إجازة',abs:'غياب',forgot:'نسي يبصم',worked:'اشتغل في راحته',swap:'بدّل راحته',quit:'ساب الشغل'};
const dayRev=()=>S.dayReview||(S.dayReview={pending:[],done:[],plan:{}});
const canReview=()=>!!USER&&(isOps()||isHR());
const reviewPending=()=>canReview()?dayRev().pending.filter(p=>emp(p.code)).length:0;
const revDay=d=>String(d).slice(0,10);
const revDow=d=>['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'][new Date(revDay(d)+'T00:00:00').getDay()];
const revDM=d=>{const s=revDay(d);return `${+s.slice(8,10)}/${+s.slice(5,7)}`;};
// أيام الشهر الفاضية (راحة أو غياب من غير بصمة) لموظف — للي مالوش جدول راحات
const blankDays=(code,m)=>monthDays(m,DATE).filter(d=>{const s=peekDay(d).att?.[code];return s==='off'||s==='abs';}).length;
// راحة مستحقة: «بدّل راحته» من غير يوم بديل ولسه ماتقررش له راحة بعده (كل قرار «راحة» بعد اليوم ده بيسدّد واحدة)
function owedOf(code,R){const sw=(R.done||[]).filter(d=>d.code===code&&d.kind==='swap'&&!d.swap).map(d=>revDay(d.day)).sort();
  const offs=(R.done||[]).filter(d=>d.code===code&&d.kind==='off').map(d=>revDay(d.day)).sort();
  const used=new Set();return sw.filter(w=>{const i=offs.findIndex((o,k)=>o>w&&!used.has(k));if(i>=0){used.add(i);return false;}return true;});}
function revCardHTML(g,R){
  const planOf=g=>((R.plan||{})?.[g.e.code]||[]).filter(d=>revDay(d).slice(0,7)===g.days[0].slice(0,7)).map(d=>+revDay(d).slice(8,10));
  return `<div class="card" style="margin-bottom:12px"><div class="row" style="justify-content:space-between;gap:10px"><div class="row" style="flex-wrap:nowrap;gap:10px">${ava(g.e,'sm')}<div><b>${esc(g.e.name)}</b><div class="small muted">كود ${esc(g.e.code)} · ${esc(g.e.job||'')} · ${esc(g.e.dept||'')} · ${esc(g.e.shift)}</div></div></div>
      <div class="small muted">${owedOf(g.e.code,R).map(d=>`<span class="badge b-gold" title="اشتغل يوم راحته وماخدش البديل لسه">⏳ عنده راحة مستحقة من ${revDM(d)}</span> `).join('')}${planOf(g).length?`راحته المكتوبة: ${planOf(g).map(d=>`<span class="badge b-gray">${d}</span>`).join(' ')}`:`مفيش جدول راحات له — أيام فاضية في الشهر: <b>${fmt(blankDays(g.e.code,g.days[0].slice(0,7)))}</b> (المسموح ${fmt(allowedOff(g.days[0].slice(0,7)))})`}</div></div>
    ${g.days.map(d=>`<div style="border-top:1px dashed var(--line);margin-top:10px;padding-top:10px"><div class="row" style="justify-content:space-between;gap:8px"><div><b>${revDow(d)} ${revDM(d)}</b> ${g.tp?.[d]==='worked'?'<span class="badge b-green">بصم في يوم راحته</span>':'<span class="badge b-red">متحسب غياب</span>'}</div>
      ${g.tp?.[d]==='worked'?`<div class="row" style="gap:6px;flex-wrap:wrap"><input class="inp" id="rv-${esc(g.e.code)}-${d}" placeholder="السبب (اختياري)" style="width:150px"><label class="small">بدّل راحته ليوم <span class="muted">(اختياري)</span> <input class="inp" type="date" id="rs-${esc(g.e.code)}-${d}" min="${d.slice(0,7)}-01" max="${d.slice(0,7)}-31" style="width:140px"></label>
        <button class="btn sm pri" onclick="reviewSwap('${esc(g.e.code)}','${d}')">🔁 بدّل راحته</button><button class="btn sm" onclick="reviewDo('${esc(g.e.code)}','${d}','worked')">✔ اشتغل عادي</button></div></div>`:
      `<div class="row" style="gap:6px"><input class="inp" id="rv-${esc(g.e.code)}-${d}" placeholder="السبب (اختياري)" style="width:150px">
        <button class="btn sm" onclick="reviewDo('${esc(g.e.code)}','${d}','off')">راحة (بدّل راحته)</button><button class="btn sm" onclick="reviewDo('${esc(g.e.code)}','${d}','leave')">إجازة</button><button class="btn sm" onclick="reviewForgotToggle('${esc(g.e.code)}','${d}')">نسي يبصم</button><button class="btn sm red" onclick="reviewDo('${esc(g.e.code)}','${d}','abs')">غياب</button><button class="btn sm" style="border-color:var(--red);color:var(--red)" onclick="reviewQuit('${esc(g.e.code)}','${d}')" title="ساب الشغل — بيتوقّف وبينتقل للموقوفين في الإعدادات">🚪 صفّى</button></div></div>`}
      <div class="row" id="rvf-${esc(g.e.code)}-${d}" style="display:none;gap:8px;margin-top:8px;padding:8px;background:var(--bg);border-radius:8px"><span class="small muted">بعد مراجعة الكاميرات:</span><label class="small">س الدخول <input class="inp" type="time" id="rvi-${esc(g.e.code)}-${d}" style="width:110px"></label><label class="small">س الخروج (اختياري) <input class="inp" type="time" id="rvo-${esc(g.e.code)}-${d}" style="width:110px"></label><button class="btn sm pri" onclick="reviewForgot('${esc(g.e.code)}','${d}')">تسجيل</button></div></div>`).join('')}</div>`;
}
function vReview(){
  const R=dayRev();const ops=isOps();
  const groups={};for(const p of R.pending){const e=emp(p.code);if(!e)continue;{const g=groups[p.code]||(groups[p.code]={e,days:[],tp:{}});g.days.push(revDay(p.day));g.tp[revDay(p.day)]=p.type||'blank';}}
  const all=Object.values(groups).sort((a,b)=>b.days.length-a.days.length||a.e.name.localeCompare(b.e.name));
  const list=all.filter(g=>REV.shift==='all'||g.e.shift===REV.shift);
  const doneL=R.done.filter(d=>emp(d.code)&&revDay(d.day)>='2026-12-01');const nDone=doneL.length;
  const pg=pageList('review'+REV.shift,list);
  const card=g=>revCardHTML(g,R);
  const doneRow=d=>{const e=emp(d.code);if(!e)return '';return `<tr><td>${revDM(d.day)}</td><td><b>${esc(e.name)}</b></td><td><span class="badge ${d.kind==='abs'||d.kind==='quit'?'b-red':d.kind==='leave'?'b-gold':'b-green'}">${REV_KIND[d.kind]}</span>${d.swap?` <span class="small muted">← ${revDM(d.swap)}</span>`:''}${d.in?`<div class="small muted">دخول ${esc(d.in)}${d.out?' · خروج '+esc(d.out):''}</div>`:''}</td><td class="small">${esc(mgrName(d.by))}</td><td class="small muted">${new Date(d.at).toLocaleString('ar-EG',{dateStyle:'short',timeStyle:'short'})}</td><td class="small">${esc(d.reason||'')}</td><td><button class="btn sm" onclick="reviewUndo('${esc(d.code)}','${revDay(d.day)}')">تراجع</button></td></tr>`;};
  return `<div class="sec-title"><h2>📅 أيام للمراجعة</h2><span class="small muted">بحث باليوم فوق، والأيام المحتاجة قرار تحته</span></div>${dayViewHTML(R)}
    <div class="sec-title" style="margin-top:18px"><h2>🗓️ أيام محتاجة مراجعة</h2><span class="badge b-gold">⏳ فاضل ${fmt(all.reduce((a,g)=>a+g.days.length,0))} يوم</span></div>
    <div class="lock" style="margin-bottom:10px">الأيام دي الموظف كان فاضي فيها (من غير بصمة) ومش من أيام راحته المكتوبة في الجدول، فاتحسبت <b>غياب</b> لحد ما تراجعها. لو مش غياب اختار <b>راحة</b> (بدّل راحته) أو <b>إجازة</b>، والقرار بيتثبّت ومش بيتغيّر بتحديث الشيت. السبب اختياري. بتتقفل لما الشهر يبقى نهائي.${ops?' <b>انت بتشوف كل الفروع، وقرارات الـ HR بتظهر تحت.</b>':''}</div>
    <div class="chips" style="margin-bottom:12px">${[['all','الكل'],['Night','ليل'],['Morning','صبح'],['Between','Between']].map(([k,t])=>`<button class="chip ${REV.shift===k?'on':''}" onclick="REV.shift='${k}';render()">${t}</button>`).join('')}</div>
    <h3 style="margin:14px 0 8px">كل الأيام المحتاجة مراجعة (الأكتر أيام فوق)</h3>
    ${list.length?pg.items.map(card).join('')+moreBtn(pg):'<div class="empty">مفيش أيام محتاجة مراجعة 👏</div>'}
    ${nDone?`<div class="card"><h3>📜 القرارات اللي اتاخدت ${ops?'(كل الفروع)':''}</h3><div class="tbl-wrap" style="max-height:50vh"><table><thead><tr><th>اليوم</th><th>الموظف</th><th>القرار</th><th>مين</th><th>إمتى</th><th>السبب</th><th></th></tr></thead><tbody>${doneL.slice(0,60).map(doneRow).join('')}</tbody></table></div></div>`:''}`;
}
const reviewForgotToggle=(code,day)=>{const el=document.getElementById(`rvf-${code}-${day}`);if(el)el.style.display=el.style.display==='none'?'flex':'none';};
async function reviewForgot(code,day){
  const tin=(document.getElementById(`rvi-${code}-${day}`)?.value||'').trim(),tout=(document.getElementById(`rvo-${code}-${day}`)?.value||'').trim();
  if(!/^\d{1,2}:\d{2}$/.test(tin)){toast('اكتب س الدخول (من الكاميرات)');return;}
  const reason=(document.getElementById(`rv-${code}-${day}`)?.value||'').trim();const e=emp(code),R=dayRev();
  const st=attFromTime(e,tin)||'on';
  R.pending=R.pending.filter(p=>!(p.code===code&&revDay(p.day)===day));
  R.done=[{code,day,kind:'forgot',reason,by:USER.username,at:new Date().toISOString(),in:tin,out:tout||null},...R.done.filter(d=>!(d.code===code&&revDay(d.day)===day))];
  const D=day_local(day);D.att[code]=st;D.attTime[code]=tin;RANK_CACHE=null;save();render();
  if(await push('day_review',{day,code},{kind:'forgot',in:tin,out:tout||null,reason})!==false){toast('✔ اتسجل «نسي يبصم» — الحالة اتحسبت من ساعة الدخول');if(LIVE)refresh(true);}
}
const day_local=d=>day(d);
async function reviewDo(code,day,kind){
  const reason=(document.getElementById(`rv-${code}-${day}`)?.value||'').trim();const R=dayRev();
  R.pending=R.pending.filter(p=>!(p.code===code&&revDay(p.day)===day));
  R.done=[{code,day,kind,reason,by:USER.username,at:new Date().toISOString()},...R.done.filter(d=>!(d.code===code&&revDay(d.day)===day))];
  applyReviewLocal(day,code,kind);save();render();
  if(await push('day_review',{day,code},{kind,reason})!==false){toast(`✔ اتسجل ${REV_KIND[kind]}`);if(LIVE)refresh(true);}
}
// صفّى = ساب الشغل: الموظف يتوقّف (قايمة الموقوفين في الإعدادات) وكل أيامه الفاضية بتتقفل — والتراجع بيرجّعه
async function reviewQuit(code,day){
  const e=emp(code);if(!e)return;
  if(!await askConfirm(`«${e.name}» ساب الشغل؟ هيتوقّف وهينتقل لقايمة الموقوفين في الإعدادات، وكل أيامه الفاضية هتتقفل. تقدر ترجّعه بالتراجع.`))return;
  const reason=(document.getElementById(`rv-${code}-${day}`)?.value||'').trim();const R=dayRev();const at=new Date().toISOString();
  const days=[...new Set([...R.pending.filter(p=>p.code===code).map(p=>revDay(p.day)),day])];
  R.pending=R.pending.filter(p=>p.code!==code);
  R.done=[...days.map(d=>({code,day:d,kind:'quit',reason,by:USER.username,at})),...R.done.filter(x=>!(x.code===code&&days.includes(revDay(x.day))))];
  e.active=false;for(const d of days)applyReviewLocal(d,code,'abs');RANK_CACHE=null;save();render();
  if(await push('day_review',{day,code},{kind:'quit',reason})!==false){toast(`🚪 ${e.name} اتوقّف (ساب الشغل)`);if(LIVE)refresh(true);}
}
// بصم في يوم راحته المكتوبة: «بدّل راحته» ← الراحة بتتنقل لليوم اللي بتختاره (واليوم اللي بصم فيه بيفضل حاضر)
async function reviewSwap(code,day){
  const v=(document.getElementById(`rs-${code}-${day}`)?.value||'').trim();   // اليوم البديل اختياري
  if(v&&(v===day||v.slice(0,7)!==day.slice(0,7))){toast('اليوم البديل لازم يكون في نفس الشهر ومختلف عن يوم البصمة');return;}
  const reason=(document.getElementById(`rv-${code}-${day}`)?.value||'').trim();const R=dayRev();
  R.pending=R.pending.filter(p=>!(p.code===code&&revDay(p.day)===day));
  R.done=[{code,day,kind:'swap',reason,by:USER.username,at:new Date().toISOString(),swap:v||null},...R.done.filter(d=>!(d.code===code&&revDay(d.day)===day))];
  const pl=R.plan||(R.plan={});pl[code]=(pl[code]||[]).filter(x=>revDay(x)!==day).concat(v?[v]:[]).sort();
  if(v){const D=day_local(v);if(D&&D.att&&D.att[code]!=null&&!WORK_ST.includes(D.att[code]))D.att[code]='off';}RANK_CACHE=null;save();render();
  if(await push('day_review',{day,code},{kind:'swap',swap:v||null,reason})!==false){toast(v?`✔ راحته اتنقلت لـ ${revDM(v)}`:'✔ اتسجل — عنده راحة مستحقة من غير تاريخ لحد ما يغيب ويتقرر له راحة');if(LIVE)refresh(true);}
}
// نسخة التجربة: نفس أثر القرار على اليوم نفسه
function applyReviewLocal(d,code,kind){if(kind==='worked'||kind==='swap')return;const D=(typeof day==='function')?day(d):null;if(D&&D.att)D.att[code]=kind==='abs'?'abs':kind==='leave'?'leave':'off';RANK_CACHE=null;}
async function reviewUndo(code,dayS){
  const R0=dayRev();const wasQ=R0.done.find(d=>d.code===code&&revDay(d.day)===dayS&&d.kind==='quit');
  if(wasQ){const e=emp(code);if(e)e.active=true;const qd=R0.done.filter(d=>d.code===code&&d.kind==='quit').map(d=>revDay(d.day));R0.done=R0.done.filter(d=>!(d.code===code&&d.kind==='quit'));for(const d of qd)R0.pending.push({code,day:d});RANK_CACHE=null;save();render();
    if(await push('day_review',{day:dayS,code},null)!==false){toast('↩️ اتفعّل تاني — وأيامه رجعت للمراجعة');if(LIVE)refresh(true);}return;}
  const R=dayRev();const was=R.done.find(d=>d.code===code&&revDay(d.day)===dayS);const worked=was&&(was.kind==='worked'||was.kind==='swap');
  R.done=R.done.filter(d=>!(d.code===code&&revDay(d.day)===dayS));R.pending.push(worked?{code,day:dayS,type:'worked'}:{code,day:dayS});
  if(worked){if(was.kind==='swap'){const pl=R.plan||(R.plan={});pl[code]=(pl[code]||[]).filter(x=>!was.swap||revDay(x)!==revDay(was.swap)).concat([dayS]).sort();if(was.swap){const Ds=day(revDay(was.swap));if(Ds&&Ds.att&&Ds.att[code]==='off')Ds.att[code]='abs';}}}
  else{const D=day(dayS);if(D&&D.att)D.att[code]='abs';}
  RANK_CACHE=null;save();render();
  if(await push('day_review',{day:dayS,code},null)!==false){toast('↩️ رجع غياب (مستني قرار)');if(LIVE)refresh(true);}
}

// ---------- بحث باليوم: مين مفروض يبصم في اليوم ده ومين بصم ومين لأ (والقرارات الأربعة جنب اللي مبصمش) ----------
function setReviewDay(v){if(!v)return;DATE=v;RANK_CACHE=null;LIVE?refresh():render();}
function vDayq(){return vReview();}   // التابين اتدمجوا في «أيام للمراجعة»
function dayViewHTML(R){
  const d=DATE,ym=d.slice(0,7);const today=ymd(new Date());
  const hasPlan=c=>(R.plan?.[c]||[]).some(x=>revDay(x).slice(0,7)===ym);
  const rest=c=>(R.plan?.[c]||[]).some(x=>revDay(x)===d);
  const att=e=>peekDay(d).att?.[e.code];
  const exp=activeEmps().filter(e=>hasPlan(e.code)?!rest(e.code):!isOffSt(att(e)));   // اللي مالوش جدول: أول 4 أيام فاضية راحة تلقائي، والزيادة بتظهر للمراجعة
  const works=e=>WORK_ST.includes(att(e));
  const punched=exp.filter(works);
  const dec=new Map((R.done||[]).filter(x=>revDay(x.day)===d).map(x=>[x.code,x]));
  const pend=(R.pending||[]).filter(p=>revDay(p.day)===d&&emp(p.code));
  const miss=exp.filter(e=>!works(e));
  const groups=pend.map(p=>({e:emp(p.code),days:[d],tp:{[d]:p.type||'blank'}}));   // النوع بيتبعت عشان اللي بصم في راحته يظهر بأزراره (بدّل راحته / اشتغل عادي) مش «متحسب غياب»
  const decided=miss.filter(e=>dec.has(e.code)||isOffSt(att(e)));
  const finished=d<today;
  const noData=miss.filter(e=>att(e)==null);   // لسه مفيش حالة ليهم: الشيت مابقاش فيه اليوم ده كامل
  return `<div class="card" style="margin-bottom:12px;border-color:#cfc4ff;background:#faf8ff"><div class="sec-title" style="margin:0 0 8px"><h3>اختاري اليوم</h3><label class="small">اليوم <input class="inp" type="date" value="${esc(d)}" max="${esc(today)}" onchange="setReviewDay(this.value)" style="width:160px"></label></div>
    <div class="row" style="gap:8px;margin-bottom:8px"><span class="badge b-blue">مفروض يبصم ${fmt(exp.length)}</span><span class="badge b-green">بصم ${fmt(punched.length)}</span><span class="badge b-red">مبصمش ${fmt(miss.length)}</span>${decided.length?`<span class="badge b-gray">منهم اتحسم ${fmt(decided.length)}</span>`:''}${noData.length?`<span class="badge b-gold">⏳ لسه مستني الشيت ${fmt(noData.length)}</span>`:''}</div>
    ${noData.length?`<div class="lock" style="margin-bottom:8px">⏳ <b>${fmt(noData.length)} موظف</b> مفيش لهم بصمة لحد آخر تحديث للشيت (${finished?'اليوم ده الشيت لسه ماكمّلوش':'اليوم لسه ماخلصش'}) — مش متحسبين غياب لحد دلوقتي. الشيت بيتحدّث 7:43 م و9:43 م و11:43 م و1:43 ص، والصفحة بتتحدّث لوحدها كل دقيقة، فلما يتحدّث هيظهروا هنا بقراراتهم لو ما بصموش.
      <div class="row" style="gap:6px;margin-top:8px">${noData.slice().sort((x,y)=>x.name.localeCompare(y.name)).map(e=>`<span class="badge b-gray" title="${esc(e.dept||'')}">${esc(e.name.split(' ').slice(0,3).join(' '))} <span class="muted">${esc(e.code)} · ${esc(e.shift||'')}</span></span>`).join('')}</div></div>`:''}
    ${!finished&&!groups.length?'<div class="small muted">اليوم ده لسه شغال — اللي مبصمش بيظهر هنا بقراراته بعد تحديث 7:43 م (بعد ما وردية الليل تبدأ بساعتين)، ولو لسه مبصمش.</div>':''}
    ${groups.length?groups.map(g=>revCardHTML(g,R)).join(''):(finished?'<div class="small muted">'+(exp.length?(noData.length?'':'كل اللي مفروض يبصم في اليوم ده اتحسم أو بصم 👏'):'مفيش موظفين ليهم جدول راحات في الشهر ده')+'</div>':'')}</div>`;
}
