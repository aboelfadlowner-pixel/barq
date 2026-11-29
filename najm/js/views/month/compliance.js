// نجم أبو الفضل — تقرير الالتزام (مدير التشغيل، آخر كل شهر): مين ملتزم بشيفته (صباحي / مسائي / Between) وبأيام راحته المكتوبة، ومين غيّر وكام مرة
// معلومة بس: مبتأثرش في النقط ولا الجوايز. الشيفت من ساعة الدخول الفعلية (بتتخزن من الشيت)، والراحة من جدول الراحات
let CMP={month:'',data:null,busy:false};
// الدخول في شيفت الموظف؟ صبح/ليل: لحد 4 ساعات قبل أو بعد بداية شيفته · Between: من ساعتين قبل بدايته لحد نهاية فترة Between
function inOwnShift(e,t){
  const m=toMin(t);if(m==null)return true;const ss=S.settings.shiftStart||{};
  if(e.shift==='Between'){const bf=toMin(ss.Between||'13:00'),bt=toMin(S.settings.betweenTo||'16:00');return m>=bf-120&&m<=bt;}
  const st=toMin(ss[e.shift]||(e.shift==='Night'?'17:00':'09:00'));const dd=((m-st+2160)%1440)-720;return Math.abs(dd)<=240;
}
function complianceOf(data,month){
  const plan=S.dayReview?.plan||{};const out=[];
  const byC={};for(const d of data.days)(byC[d.code]||(byC[d.code]=[])).push(d);
  const tC={};for(const t of data.times||[])(tC[t.code]||(tC[t.code]=[])).push(t);
  for(const e of data.emps){
    const P=(plan[e.code]||[]).map(x=>String(x).slice(0,10)).filter(x=>x.slice(0,7)===month),hasPlan=P.length>0;
    const D=byC[e.code]||[];const w=d=>WORK_ST.includes(d.att);
    const workedOnRest=D.filter(d=>w(d)&&P.includes(String(d.day).slice(0,10))).length;
    const unplannedOff=hasPlan?D.filter(d=>d.att==='off'&&!P.includes(String(d.day).slice(0,10))).length:0;
    const leave=D.filter(d=>d.att==='leave').length,abs=D.filter(d=>d.att==='abs').length,lateDays=D.filter(d=>['late','vlate','xlate'].includes(d.att)).length;
    const T=tC[e.code]||[];const shiftChanged=T.filter(t=>t.in&&!inOwnShift(e,t.in)).length;
    const restChanges=workedOnRest+unplannedOff;
    out.push({e,hasPlan,workedOnRest,unplannedOff,restChanges,shiftChanged,hasTimes:T.length>0,leave,abs,lateDays,
      shiftOK:T.length?shiftChanged===0:null,restOK:hasPlan?restChanges===0:null});
  }
  return out;
}
async function cmpLoad(){
  const m=monthOf(DATE);CMP.month=m;CMP.busy=true;cmpRender();
  try{CMP.data=LIVE?await sbRpc('najm_hr_month',{p_user:USER.username,p_pin:PIN,p_month:m}):hrLocal(m);if(CMP.data?.error){toast('⚠️ '+errMsg(CMP.data.error));CMP.data=null;}}
  catch(e){toast('⚠️ '+errMsg(e.message));CMP.data=null;}
  CMP.busy=false;cmpRender();
}
function cmpRender(){const el=document.getElementById('cmpres');if(el)el.innerHTML=cmpHTML();}
const cmpRow=x=>`<tr><td><b>${esc(x.e.name)}</b> <span class="small muted">${esc(x.e.code)} · ${esc(x.e.branch)} · ${esc(x.e.shift)}</span></td><td>${x.shiftOK==null?'<span class="small muted">—</span>':x.shiftOK?'✔':`<span class="badge b-red">غيّر ${fmt(x.shiftChanged)} يوم</span>`}</td><td>${x.restOK==null?'<span class="small muted">مفيش جدول</span>':x.restOK?'✔':`<span class="badge b-gold">${fmt(x.restChanges)} (اشتغل راحته ${fmt(x.workedOnRest)} · خد غير المكتوبة ${fmt(x.unplannedOff)})</span>`}</td><td>${fmt(x.leave)}</td><td>${fmt(x.abs)}</td><td>${fmt(x.lateDays)}</td></tr>`;
function cmpHTML(){
  if(CMP.busy)return '<div class="small muted">جاري التحميل…</div>';
  if(!CMP.data)return '<button class="btn pri" onclick="cmpLoad()">📋 عرض تقرير الالتزام</button>';
  const R=complianceOf(CMP.data,CMP.month);
  const ok=R.filter(x=>x.shiftOK!==false&&x.restOK!==false&&(x.shiftOK!=null||x.restOK!=null));
  const ch=R.filter(x=>x.shiftOK===false||x.restOK===false).sort((a,b)=>(b.restChanges+b.shiftChanged)-(a.restChanges+a.shiftChanged));
  const head='<thead><tr><th>الموظف</th><th>الشيفت</th><th>الراحة (تغييرات)</th><th>إجازات</th><th>غياب</th><th>أيام تأخير</th></tr></thead>';
  return `<div class="row" style="gap:8px;margin-bottom:8px"><span class="badge b-green">ملتزمين ${fmt(ok.length)}</span><span class="badge b-gold">غيّروا ${fmt(ch.length)}</span><button class="btn sm" onclick="cmpExport()">📤 تصدير Excel</button><button class="btn sm" onclick="CMP.data=null;cmpLoad()">🔄 تحديث</button></div>
    <div class="small muted" style="margin-bottom:8px">«الشيفت» من ساعة الدخول الفعلية (✔ = بيشتغل شيفته الأساسي)، و«الراحة» من جدول الراحات (✔ = مغيّرش أيام راحته الأربعة). اللي مالوش جدول راحات أو ساعات بيظهر بـ «—».</div>
    <h4 style="margin:10px 0 6px">⚠️ غيّروا (الأكتر تغيير فوق)</h4><div class="tbl-wrap" style="max-height:45vh"><table>${head}<tbody>${ch.map(cmpRow).join('')||'<tr><td colspan="6" class="empty small">مفيش حد غيّر 👏</td></tr>'}</tbody></table></div>
    <h4 style="margin:14px 0 6px">✔ ملتزمين بشيفتهم وراحتهم</h4><div class="tbl-wrap" style="max-height:35vh"><table>${head}<tbody>${ok.map(cmpRow).join('')||'<tr><td colspan="6" class="empty small">مفيش</td></tr>'}</tbody></table></div>`;
}
function cmpExport(){
  const R=complianceOf(CMP.data,CMP.month);const row=x=>[x.e.code,x.e.name,x.e.branch,x.e.dept||'',x.e.shift,x.shiftOK==null?'':x.shiftOK?'ملتزم':'غيّر',x.shiftChanged,x.restOK==null?'مفيش جدول':x.restOK?'ملتزم':'غيّر',x.restChanges,x.workedOnRest,x.unplannedOff,x.leave,x.abs,x.lateDays];
  const H=['الكود','الاسم','الفرع','القسم','الشيفت','الالتزام بالشيفت','أيام غيّر فيها الشيفت','الالتزام بالراحة','تغييرات الراحة','اشتغل يوم راحته','خد راحة غير المكتوبة','أيام الإجازة','أيام الغياب','أيام التأخير'];
  const ch=R.filter(x=>x.shiftOK===false||x.restOK===false).sort((a,b)=>(b.restChanges+b.shiftChanged)-(a.restChanges+a.shiftChanged));
  const ok=R.filter(x=>x.shiftOK!==false&&x.restOK!==false);
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([H,...ch.map(row)]),'غيّروا');XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet([H,...ok.map(row)]),'ملتزمين');
  try{XLSX.writeFile(wb,`التزام-${CMP.month}.xlsx`);toast('📤 اتصدّر الملف');}catch(e){toast('⚠️ التصدير فشل');}
}
function complianceCardHTML(){
  if(!isOps())return '';
  const m=monthOf(DATE);if(CMP.month!==m){CMP.data=null;CMP.month=m;}
  return `<div class="card" style="margin-bottom:12px"><h3>📋 تقرير الالتزام — ${monthName(m)}</h3><div class="small muted" style="margin-bottom:8px">مين ملتزم بشيفته (صباحي / مسائي / Between) وبأيام راحته، ومين غيّر وكام مرة. معلومة بس، مبتأثرش في النقط. راجعه قبل «اعتماد الشهر».</div><div id="cmpres">${cmpHTML()}</div></div>`;
}
