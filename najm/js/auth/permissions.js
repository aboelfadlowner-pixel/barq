// نجم أبو الفضل — الصلاحيات: مين يشوف ويقيّم مين، وقفل اليوم
// مدير الفريش: أقسامه من حسابه، ولو فاضية ← أقسام الفريش فود من الإعدادات (البقاله)
// ليدر القسم (المصنع): موظفين مجموعته بس. مدير الفريش العادي: أقسامه (ومن غير موظفي المصنع)
const freshScope=(u,e)=>(S.settings.ratingGroups||[]).some(g=>g.leader===u.username&&(g.members||[]).map(String).includes(String(e.code)))||(!isLeaderBr(e)&&freshDepts(u).includes(e.dept));
const freshDepts=u=>(u?.depts&&u.depts.length)?u.depts:(S.settings.freshDepts||[]);
// اللي ليه حساب مدير مبيتقيّمش (المدير بيقيّم موظفين) — بيفضل في رجل اليوم والعامل المثالي
// اللي ليه حساب مبيتقيّمش من حد (المدير بيقيّم موظفين، ومدير التشغيل بيقيّم المديرين والكاميرات) — ومفيش حد بيقيّم اللي بنفس صلاحيته
// الاستثناء: الهايجين بيقيّم اللبس لكل الموظفين حتى اللي ليهم حسابات مديرين (إلا مسؤول هايجين زيه)
// الاستثناء: هيد الكاشير بيقيّمه مديره (فرع / شيفت / هايجين / كاميرات) كموظف، وهيد الكاشير مبيقيّمش هيد كاشير زيه
const isMgrEmp=code=>(S.mgrs||S.users||[]).some(u=>u.active!==false&&u.emp_code&&String(u.emp_code)===String(code)&&!((u.role==='headcashier'||u.role==='cameras')&&USER?.role!==u.role)&&!(USER?.role==='hygiene'&&String(u.username)!==String(USER?.username)));
// مدير الشيفت ملوش دعوة بقسم البقاله (الفريش فود): بيقيّمه مدير الفرع ومدير الفريش بس
const ratableBy=(u,e)=>!isMgrEmp(e.code)&&!(u?.role==='shift'&&isFresh(e));
const ratable=e=>ratableBy(USER,e);
function inScope(e){
  if(!USER) return false; if(USER.role==='ops') return true;
  if(!inUserBranch(USER,e.branch)) return false;
  if(USER.role==='shift'&&!userGroups(USER).includes(shiftGroup(e.shift))) return false;   // Between مع الليل
  if(USER.role==='shift'&&isFresh(e)) return false;   // البقاله: مدير الفرع + مدير الفريش بس
  if(USER.role==='headcashier'&&e.dept!==(S.settings.cashierDept||'قسم الكاشير')) return false;   // هيد الكاشير: كاشيرات فرعه
  if(USER.role==='fresh'&&!freshScope(USER,e)) return false;
  return true;
}
function deptInScope(branch,dept){
  if(!USER) return false; if(USER.role==='ops') return true;
  if(!inUserBranch(USER,staffBranchOf(branch))) return false;
  if(USER.role==='fresh'&&!freshDepts(USER).includes(dept)) return false;
  return true;
}
// ---------- Rating (managers) ----------
const todayC=()=>ymd(new Date());
// اليوم بيتقفل للمديرين: لو اتعلن رجل اليوم، أو اتقفل اليوم، أو الشهر بقى نهائي، أو اليوم لسه ماجاش. الأيام القديمة في الشهر مفتوحة (تجربة أول شهر)
const closeOf=(d,gk)=>S.closes?.[d]?.[gk]||null;
function dayLocked(e){if(isOps())return false;const t=todayC();const W=peekDay(DATE).winners||{};const gk=groupKey(e);
  return DATE>t||monthFinal(monthOf(DATE))||!!W[e.branch+'|'+e.shift]||!!W[gk]||!!closeOf(DATE,gk)?.closed_by;}
