// نجم أبو الفضل — تشغيل التطبيق: التابات والتنقل وعرض الشاشة وبداية التحميل
/* =========================================================
   نجم أبو الفضل — KPI / رجل اليوم / العامل المثالي / الكروت / الكابتن
   ========================================================= */
// =========================================================
// UI
// =========================================================
let VIEW='dash', DATE=bizToday(), F={branch:'', shift:'', dept:'', q:''};
const TABS=[
  // مين يشوف إيه: الزائر (الترتيب ورجل اليوم والعامل المثالي) · الموظف بكوده · المديرين · التشغيل كل حاجة
  ['dash','لوحة الفروع',()=>true],
  ['me','صفحتي',()=>true],
  ['rate',()=>isCam()?'الكاميرات':isHC()?'الكاشيرات':isOps()?'الموظفين':'تقييم اليوم',()=>isMgr()],
  ['day','رجل اليوم',()=>true],
  ['month','العامل المثالي',()=>true],
  ['players','كروت اللاعبين',()=>!isGuest()&&(!isOps()||S.settings.showPlayersOps===true)],   // مدير التشغيل: مخفي من الإعدادات (showPlayersOps)
  ['progress','تقارير التقدّم',()=>isMgr()&&!isHy()&&!isLimited()],
  ['vote','صوّت لمديرك',()=>isEmp()],
  ['totw','التشكيلة المثالية',()=>!isGuest()&&!isHR()&&(isOps()||S.settings.totwAll===true)],   // مدير التشغيل بس لحد ما يتفعّل للكل من الإعدادات (totwAll)
  ['league','سوق الانتقالات',()=>isMgr()&&!isLimited()],
  ['target',()=>isEmp()?'تارجت قسمي':'التارجت والكابتن',()=>!isGuest()],
  ['review','أيام للمراجعة',()=>canReview()],
  ['hr','ملفات الحضور',()=>canHrFile()],
  ['cards','الكروت',()=>isMgr()&&!isHy()&&!isLimited()],
  ['emps','ملفات الموظفين',()=>isMgr()&&!isHy()&&!isLimited()&&(!isOps()||S.settings.showEmpsOps===true)],   // مدير التشغيل: مخفي من الإعدادات (showEmpsOps)
  ['settings','الإعدادات',()=>isOps()],
  ['screens','شاشات التلفزيون',()=>isMgr()],
];
// الـ HR بتشوف تابين بس: أيام للمراجعة والبحث/التصدير
const HR_TABS=['review','hr'];
const tabOn=t=>t[2]()&&(!isHR()||HR_TABS.includes(t[0]));
function renderNav(){
  const pend=isOps()?S.cards.filter(c=>cardStatus(c)==='pending').length+(S.appeals||[]).filter(a=>a.status==='pending').length+(S.attAppeals||[]).filter(a=>a.status==='pending').length:0;
  $('#nav').innerHTML=TABS.filter(tabOn).map(t=>`<button class="${VIEW===t[0]?'on':''}" onclick="go('${t[0]}')">${typeof t[1]==='function'?t[1]():t[1]}${t[0]==='review'&&reviewPending()?`<span class="cnt">${fmt(reviewPending())}</span>`:''}${t[0]==='cards'&&pend?`<span class="cnt">${fmt(pend)}</span>`:''}${t[0]==='rate'&&myUnrated().length?`<span class="cnt">${fmt(myUnrated().length)}</span>`:''}</button>`).join('');
  $('#roleBtn').innerHTML=USER?`🔐 ${esc(USER.name)} · ${ROLES[USER.role]} — خروج`:isEmp()?`👤 ${esc(emp(ME).name.split(' ')[0])} — خروج`:'دخول';
}
function go(v){if(v!=='rate')RATE_ONLY=null;VIEW=v;render();window.scrollTo(0,0);}
// شهر نهائي (اتعتمد أو عدّى يوم النهائي): البصمات والنجوم متجمّدة — للمراجعة بس، والتحديث من الشيت مبيلمسهوش
function frozenBanner(){const m=monthOf(DATE);return m<monthOf(ymd(new Date()))&&monthFinal(m)?`<div class="lock" style="margin-bottom:10px;border-color:var(--gold)">🔒 <b>${monthName(m)} شهر نهائي</b> — للمراجعة بس. تحديثات الشيت مبتغيّرش فيه، وأي تعديل بيتسجل بسبب.</div>`:'';}
function shiftMonth(n){const d=new Date(DATE+'T00:00:00');const day=d.getDate();d.setDate(1);d.setMonth(d.getMonth()+n);d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));DATE=ymd(d);$('#dayPick').value=DATE;RANK_CACHE=null;LIVE?refresh():render();}
function render(){
  if(TV_FULL){tvUpdate();return;}
  if(!TABS.find(t=>t[0]===VIEW&&tabOn(t)))VIEW=isHR()?'review':'dash';
  renderNav();
  $('#main').innerHTML=frozenBanner()+{screens:()=>`<h2>📺 شاشات التلفزيون</h2><div class="card" style="max-width:560px"><div class="small muted" style="margin-bottom:8px">الروابط دي عامة (من غير تسجيل دخول) — افتحها على التلفزيون وسيبها شغالة: بتعرض رجل اليوم ودوري الأقسام والكابتن والكروت الخضرا والكؤوس، وبتتحدث كل دقيقة. «لوحة الفروع» بتعرض الفرعين مع بعض.</div>${tvLinks()}</div>`,dash:vDash,me:vMe,league:vLeague,progress:vProgress,vote:vVote,players:vPlayers,rate:vRate,day:vDay,totw:vTotw,month:vMonth,target:vTarget,cards:vCards,review:vReview,dayq:vDayq,hr:vHr,emps:vEmps,settings:vSettings}[VIEW]();
  if(typeof banAfterRender==='function')banAfterRender();
  tvEmbAfter();   // مشاهد لوحة الفروع بتتقلب لوحدها   // بانر لوحة الفروع بيتشغّل لو ظاهر
  notifyUnrated();   // تنبيه المقيّم لو في موظف بصم ولسه ماتقيّمش
}
// فروع الناس (الشاشات والتقييم والترتيب) — من غير «المحلات» اللي ليها مبيعات وتارجت لوحدها (الباريستا والايس كريم) وناسها لسه مع فرعهم (البيطاش)
const branches=()=>S.branches.filter(b=>b.kind!=='shop'&&!(factoryOff()&&isFactoryBr(b.name))).map(b=>b.name);
// فروع المبيعات والتارجت: الفروع + المحلات (محل = قسم أو أكتر من فرع، بمبيعاته وتارجته لوحده)
const salesBranches=()=>S.branches.map(b=>b.name);
const shopOf=b=>S.branches.find(x=>x.kind==='shop'&&x.name===b)||null;
const staffBranchOf=b=>shopOf(b)?.staff||b;
const tgtBranchOf=(branch,dept)=>S.branches.find(x=>x.kind==='shop'&&x.staff===branch&&(x.depts||[]).includes(dept))?.name||branch;   // فرع المبيعات اللي القسم ده بيتحسب عليه
const deptsOf=(b,withShops)=>{const sh=shopOf(b);if(sh)return [...(sh.depts||[])].sort();
  return [...new Set(activeEmps().filter(e=>!b||e.branch===b).map(e=>e.dept).filter(d=>d&&(!b||withShops||tgtBranchOf(b,d)===b)))].sort();};
(async()=>{
  if(DEMO){demoSeed();}else await load();
  let saved=null;try{saved=JSON.parse(sessionStorage.getItem('najm-user')||'null');}catch(e){}
  const TVQ=new URLSearchParams(location.search).get('tv');
  if(TVQ!==null){saved=null;tvInit(TVQ);}
  const dp=$('#dayPick');dp.value=DATE;dp.onchange=()=>{if(dp.value){DATE=dp.value;RANK_CACHE=null;LIVE?refresh():render();}};
  render();
  if(DEMO){LIVE=false;const f=$('#demoFlag');f.innerHTML='🧪 نسخة تجريبية بأرقام وهمية — مفيش حاجة بتتحفظ · الدخول بكود البصمة: التشغيل <b>ops / 0000</b> · مدير البيطاش <b>278 / 1111</b> · مدير الصبح <b>189 / 2222</b> · مدير الليل <b>65 / 3333</b> · الهايجين <b>62 / 7777</b> · الكاميرات <b>20 / 4444</b> · هيد الكاشير <b>21 / 4545</b> · أي موظف تاني <b>كوده / 1234</b> · كود اللاعب في السوق <b>123456</b>';render();if(TV_FULL){TV_READY=true;}return;}
  try{
    if(saved?.pin){const u=await sbRpc('najm_login',{p_user:saved.username,p_pin:saved.pin});if(u){USER={username:u.username,name:u.name,role:u.role,emp_code:u.emp_code||'',branch:u.branch||'',branches:u.branches||[],shifts:u.shifts||[],shift:u.shift||'',depts:u.depts||[]};PIN=saved.pin;}}
    await pull();LIVE=true;
  }catch(e){LIVE=false;if(saved&&!saved.pin&&S.users.some(x=>x.username===saved.username))USER=saved;}
  liveFlag();render();
  if(TV_FULL){TV_READY=true;tvCelebrateCheck();}
  setInterval(()=>{if(document.visibilityState==='visible')refresh(true);},60000);
})();
