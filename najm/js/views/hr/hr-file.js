// نجم أبو الفضل — ملفات الحضور (للـ HR ومدير التشغيل): بحث عن موظف بكوده أو اسمه ← بصماته وإجازاته يوم بيوم بالساعة الفعلية،
// وتصدير شيت الشهر (كل الموظفين: الحضور والتأخير بالدقايق والغياب والراحة والإجازة) أو شيت موظف واحد
let HRV={month:'',data:null,q:'',code:'',busy:false};
const HR_LBL={on:'في ميعاده',late:'تأخير بسيط',vlate:'تأخير كبير',xlate:'تأخير فوق الحد',abs:'غياب',off:'راحة',leave:'إجازة'};
const HR_BADGE={on:'b-green',late:'b-gold',vlate:'b-gold',xlate:'b-red',abs:'b-red',off:'b-gray',leave:'b-blue'};
const canHrFile=()=>!!USER&&(isOps()||isHR());
const hrMonth=()=>HRV.month||monthOf(DATE);
function hrShiftMonth(n){const m=hrMonth(),y=+m.slice(0,4),mo=+m.slice(5,7)-1+n;const d=new Date(y,mo,1);HRV.month=`${d.getFullYear()}-${pad(d.getMonth()+1)}`;HRV.data=null;HRV.code='';render();}
// نسخة التجربة: من الأيام المحملة (من غير ساعات خروج)
function hrLocal(m){
  const emps=[],days=[];for(const e of S.employees){let any=false;
    for(const d of monthDays(m)){const st=S.days[d]?.att?.[e.code];if(!st)continue;any=true;
      const tm=S.days[d]?.attTime?.[e.code]||null;days.push({code:e.code,day:d,att:st,src:'sheet',late:['on','late','vlate','xlate'].includes(st)?(tm&&toMin(tm)!=null?Math.max(0,toMin(tm)-toMin(S.settings.shiftStart[e.shift]||'09:00')):0):null,in:tm,out:null});}
    if(any)emps.push({code:e.code,name:e.name,branch:e.branch,dept:e.dept,job:e.job,shift:e.shift,active:e.active});}
  return {emps,days};
}
async function hrLoad(){
  const m=hrMonth();HRV.busy=true;
  try{HRV.data=LIVE?await sbRpc('najm_hr_month',{p_user:USER.username,p_pin:PIN,p_month:m}):hrLocal(m);if(HRV.data?.error){toast('⚠️ '+errMsg(HRV.data.error));HRV.data=null;}}
  catch(e){toast('⚠️ '+errMsg(e.message));HRV.data=null;}
  HRV.busy=false;render();
}
function hrStats(code){
  const R=HRV.data?.days.filter(d=>d.code===code)||[];const c=k=>R.filter(d=>d.att===k).length;
  const late=R.reduce((a,d)=>a+(+d.late||0),0);
  return {present:c('on')+c('late')+c('vlate')+c('xlate'),lateDays:c('late')+c('vlate')+c('xlate'),late,abs:c('abs'),off:c('off'),leave:c('leave'),n:R.length};
}
function hrMatches(){
  const q=norm(HRV.q);if(!q||!HRV.data)return [];
  return HRV.data.emps.filter(e=>String(e.code)===HRV.q.trim()||norm(e.name).includes(q)).slice(0,10);
}
function vHr(){
  const m=hrMonth();if(!HRV.data&&!HRV.busy)setTimeout(hrLoad,0);
  const D=HRV.data;const ms=D?hrMatches():[];const sel=D&&HRV.code?D.emps.find(e=>e.code===HRV.code):null;
  const tot=D?D.emps.length:0;
  const detail=()=>{const R=D.days.filter(d=>d.code===sel.code),s=hrStats(sel.code);
    return `<div class="card" style="margin-top:12px"><div class="sec-title" style="margin:0 0 8px"><h3>${esc(sel.name)} <span class="small muted">كود ${esc(sel.code)} · ${esc(sel.branch)} · ${esc(sel.dept||'')} · ${esc(sel.shift)}</span></h3><button class="btn sm pri" onclick="hrExportEmp('${esc(sel.code)}')">📤 تصدير الموظف</button></div>
      <div class="row" style="gap:6px;margin-bottom:8px"><span class="badge b-green">حضور ${fmt(s.present)}</span><span class="badge b-gold">تأخير ${fmt(s.lateDays)} يوم · ${fmt(s.late)} دقيقة</span><span class="badge b-red">غياب ${fmt(s.abs)}</span><span class="badge b-gray">راحة ${fmt(s.off)}</span><span class="badge b-blue">إجازة ${fmt(s.leave)}</span></div>
      <div class="tbl-wrap" style="max-height:55vh"><table><thead><tr><th>اليوم</th><th>الحالة</th><th>دخول</th><th>خروج</th><th>تأخير (دقيقة)</th></tr></thead><tbody>${R.map(d=>`<tr><td>${esc(String(d.day).slice(8,10))}</td><td><span class="badge ${HR_BADGE[d.att]||'b-gray'}">${HR_LBL[d.att]||esc(d.att)}</span>${d.src==='manual'?' <span class="small muted">(بإيد)</span>':''}</td><td>${esc(d.in||'—')}</td><td>${esc(d.out||'—')}</td><td>${d.late!=null&&d.late>0?fmt(d.late):'—'}</td></tr>`).join('')||'<tr><td colspan="5" class="empty small">مفيش بيانات</td></tr>'}</tbody></table></div></div>`;};
  return `<div class="sec-title"><h2>🗂️ ملفات الحضور</h2><div class="row" style="gap:6px"><button class="btn sm" onclick="hrShiftMonth(-1)">‹</button><b>${monthName(m)}</b><button class="btn sm" onclick="hrShiftMonth(1)">›</button><button class="btn pri" onclick="hrExportAll()" ${D?'':'disabled'}>📤 تصدير شيت الشهر (${fmt(tot)} موظف)</button></div></div>
    <div class="lock" style="margin-bottom:10px">ابحث عن موظف بكوده أو اسمه تشوف بصماته وإجازاته يوم بيوم (بالساعة الفعلية) وتصدّره. وشيت الشهر فيه كل الموظفين: الحضور والتأخير بالدقايق والغياب والراحة والإجازة. الساعات الفعلية بتظهر هنا بس (للـ HR ومدير التشغيل).</div>
    <div class="row" style="margin-bottom:8px"><input class="inp" id="hrq" placeholder="كود الموظف أو اسمه" value="${esc(HRV.q)}" style="max-width:320px" oninput="HRV.q=this.value;HRV.code='';hrSearchRender()"></div>
    <div id="hrres">${HRV.busy&&!D?'<div class="small muted">جاري التحميل…</div>':D?hrResHTML(ms,sel,detail):''}</div>`;
}
const hrResHTML=(ms,sel,detail)=>(ms.length&&!sel?`<div class="grid g-3">${ms.map(e=>`<div class="card" style="cursor:pointer" onclick="HRV.code='${esc(e.code)}';render()"><b>${esc(e.name)}</b><div class="small muted">كود ${esc(e.code)} · ${esc(e.branch)} · ${esc(e.dept||'')}</div></div>`).join('')}</div>`:HRV.q&&!ms.length&&!sel?'<div class="empty">مفيش موظف بالاسم أو الكود ده في الشهر ده</div>':'')+(sel?detail():'');
function hrSearchRender(){const D=HRV.data;if(!D)return;const ms=hrMatches();const sel=null;const el=document.getElementById('hrres');if(el)el.innerHTML=hrResHTML(ms,sel,()=>'');}
// ---------- التصدير ----------
const hrAoa=(R,e)=>{const days=daysInMonth(hrMonth());const row=[e.code,e.name,e.branch,e.dept||'',e.shift];
  for(let d=1;d<=days;d++){const x=R.find(q=>+String(q.day).slice(8,10)===d);row.push(!x?'':(HR_LBL[x.att]||x.att)+(x.in?` ${x.in}${x.out?'-'+x.out:''}`:'')+(x.late>0?` (${x.late}د)`:''));}
  return row;};
function hrSave(wb,name){try{XLSX.writeFile(wb,name);toast('📤 اتصدّر الملف');}catch(e){toast('⚠️ التصدير فشل');}}
function hrExportAll(){
  const D=HRV.data;if(!D)return;const m=hrMonth(),n=daysInMonth(m);
  const sum=[['الكود','الاسم','الفرع','القسم','الشيفت','أيام الحضور','أيام التأخير','إجمالي التأخير بالدقايق','أيام الغياب','أيام الراحة','أيام الإجازة']];
  const det=[['الكود','الاسم','الفرع','القسم','الشيفت',...Array.from({length:n},(_,i)=>i+1)]];
  for(const e of D.emps){const s=hrStats(e.code);sum.push([e.code,e.name,e.branch,e.dept||'',e.shift,s.present,s.lateDays,s.late,s.abs,s.off,s.leave]);det.push(hrAoa(D.days.filter(d=>d.code===e.code),e));}
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(sum),'ملخص');XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(det),'تفصيل الأيام');
  hrSave(wb,`حضور-${m}.xlsx`);
}
function hrExportEmp(code){
  const D=HRV.data;const e=D?.emps.find(x=>x.code===code);if(!e)return;const R=D.days.filter(d=>d.code===code),s=hrStats(code);
  const rows=[['اليوم','الحالة','دخول','خروج','تأخير (دقيقة)'],...R.map(d=>[String(d.day).slice(0,10),HR_LBL[d.att]||d.att,d.in||'',d.out||'',d.late>0?d.late:''])];
  rows.push([],['حضور',s.present],['أيام التأخير',s.lateDays],['إجمالي التأخير بالدقايق',s.late],['غياب',s.abs],['راحة',s.off],['إجازة',s.leave]);
  const wb=XLSX.utils.book_new();XLSX.utils.book_append_sheet(wb,XLSX.utils.aoa_to_sheet(rows),'الموظف');hrSave(wb,`${e.code}-${e.name}-${hrMonth()}.xlsx`);
}
