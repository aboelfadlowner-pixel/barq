// نجم أبو الفضل — التشكيلة المثالية: أحسن 10 موظفين + 2 مديرين على مستوى المؤسسة، بتتغير كل دورة (4 أيام)
// الاختيار بيتحسب «كأننا في آخر يوم في الدورة اللي خلصت» (نفس تقييم الكارت) — فبيثبت طول الدورة الحالية
const TOTW_N=10, TOTW_M=2;
const totwHasAcct=code=>(S.mgrs||S.users||[]).some(x=>x.active!==false&&String(x.emp_code)===String(code));
function withDate(d,fn){const sv=DATE;DATE=d;RANK_CACHE=null;try{return fn();}finally{DATE=sv;RANK_CACHE=null;}}
// آخر دورة خلصت: من..لـ (والدورة الحالية بتخلص امتى)
function totwCycle(){const t=bizToday(),cs=cycleStart(t);const p=new Date(cs+'T00:00:00');p.setDate(p.getDate()-1);const pd=ymd(p);
  const cur=cycleEnd(t);const left=Math.round((new Date(cur+'T00:00:00')-new Date(t+'T00:00:00'))/864e5)+1;
  const sameM=monthOf(cycleEnd(pd))===monthOf(t);   // أول الشهر: بيانات الشهر اللي فات مش محمّلة، فبنحسب من أول دورة في الشهر الحالي
  return {from:sameM?cycleStart(pd):cs,to:sameM?cycleEnd(pd):cs,curStart:cs,curEnd:cur,left,today:t};}
// أماكن الكروت على الملعب (x% من اليمين · y% من فوق): الأحسن في النص، والموظفين بالتبادل فوق وتحت
const TOTW_TOP=[[50,23.5],[18,23.5],[82,23.5],[33,39.5],[67,39.5]];
const TOTW_BOT=[[50,76.5],[33,60.5],[67,60.5],[18,76.5],[82,76.5]];
function totwPick(to){return withDate(to,()=>{
  const E=activeEmps().filter(e=>!totwHasAcct(e.code)).map(e=>({e,ovr:futStats(e).ovr})).filter(x=>x.ovr!=null).sort((a,b)=>b.ovr-a.ovr||String(a.e.name).localeCompare(String(b.e.name),'ar')).slice(0,TOTW_N);
  const M=managers().map(u=>({u,ovr:mgrCardStats(u).ovr})).filter(x=>x.ovr!=null).sort((a,b)=>b.ovr-a.ovr||String(a.u.name).localeCompare(String(b.u.name),'ar')).slice(0,TOTW_M);
  return {E,M};});}
// لو الدورة مفيهاش مديرين/موظفين كفاية (بيانات ناقصة) نكمّل من حساب النهارده
function totwPickFull(C){let P=totwPick(C.to);let asOf=C.to;
  if(C.today!==C.to&&(P.M.length<TOTW_M||P.E.length<TOTW_N)){const Q=totwPick(C.today);if(Q.M.length>P.M.length||Q.E.length>P.E.length){P=Q;asOf=C.today;}}
  return {P,asOf};}
function totwSlot(html,x,y,click){return `<div class="tp-c" style="right:${x}%;top:${y}%"${click?` onclick="${click}" role="button"`:''}>${html}</div>`;}
function vTotw(){
  const C=totwCycle();let html='';
  const F=totwPickFull(C);
  const R=withDate(F.asOf,()=>{const P=F.P;const parts=[];
    P.E.forEach((x,i)=>{const s=(i%2?TOTW_BOT:TOTW_TOP)[i>>1];parts.push(totwSlot(futCard(x.e,'tp'),s[0],s[1],isMgr()?`openEmp('${esc(x.e.code)}')`:''));});
    P.M.forEach((x,i)=>parts.push(totwSlot(mgrFutCard(x.u,'tp','',true),50,i?92.5:7.5,isMgr()?`openMgrProfile('${esc(x.u.username)}')`:'')));
    return {parts,n:P.E.length,m:P.M.length};});
  html=R.parts.join('');
  return `<div class="sec-title"><h2>🏟️ التشكيلة المثالية</h2></div>
  <div class="card" style="margin-bottom:12px"><div class="row" style="gap:8px;flex-wrap:wrap"><span class="badge b-blue">أداء ${esc(C.from.slice(8))} ← ${esc(C.to.slice(8))} (${esc(monthName(monthOf(C.to)))})</span><span class="badge b-gold">بتتغير بعد ${fmt(C.left)} ${C.left===1?'يوم':'أيام'}</span>${isOps()&&S.settings.totwAll!==true?'<span class="badge">👁️ ظاهرة لمدير التشغيل بس</span>':''}</div>
    <div class="small muted" style="margin-top:6px">أحسن ${TOTW_N} موظفين + ${TOTW_M} مديرين على مستوى المؤسسة (من غير تقسيم فروع) حسب تقييم الكارت لآخر دورة خلصت. دوس على أي كارت تفتح ملفه.</div></div>
  <div class="tp-wrap"><div class="tp-pitch"><i class="tp-mid"></i><i class="tp-circ"></i><i class="tp-b1"></i><i class="tp-b2"></i><i class="tp-s1"></i><i class="tp-s2"></i>${html||'<div class="empty" style="color:#fff">لسه مفيش بيانات كفاية للدورة دي</div>'}</div></div>`;
}
