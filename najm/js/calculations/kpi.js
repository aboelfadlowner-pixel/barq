// نجم أبو الفضل — الـ KPI الشخصي للشهر وشرط العشرة الأوائل (KPI + نقط التارجت)
// ---------- month summary & ranks ----------
function monthSummary(e,month,upto){
  const days=monthDays(month,upto);let n=0,sum=0,wins=0,abs=0,late=0,worked=0,off=0,leave=0;
  for(const d of days){const s=score(d,e.code);if(WORK_ST.includes(s.st))worked++;if(s.st==='off')off++;if(s.st==='leave')leave++;if(s.st==='abs')abs++;if(s.st==='late'||s.st==='vlate'||s.st==='xlate')late++;if(s.total!=null&&s.st!=='abs'){n++;sum+=s.total;}if(isWinner(d,e.code))wins++;}
  const avg=n?sum/n:null;const cards=cardCount(e.code,month,upto);const cp=cardPts(cards);
  // الـ KPI بالنقط: كل يوم بنجومه (5 نجوم = نقط يوم كامل ≈ 19.2) + ½ المثالي + الكروت (+10 / −5 / −20)
  // الفلوس = النقط لحد أقصى الشهر (500)، والزيادة بتعلّي الترتيب بس · النسبة % = النقط ÷ نقط الأيام اللي اتحسبت (الغياب بيتحسب صفر)
  const R=rulesFor(month),dm=dayPts(month),cap=+R.kpiPts||500;
  const md=medalOf(e.code,month)*medalPts();   // 🏅 وسام برق (+100 نقطة لكل وسام، أي عدد في الشهر)
  const kpiPts=avg!=null||md?Math.max(0,Math.round((avg!=null?sum/5*dm:0)+cp+md)):null;
  const kpiMoney=kpiPts==null?null:Math.min(cap,kpiPts);
  const monthScore=kpiPts!=null&&(n+abs)>0?Math.round(kpiPts/(dm*(n+abs))*100):null;
  const left=daysInMonth(month)-days.length;   // أيام فاضلة في الشهر
  return {n,avg,wins,abs,late,worked,off,leave,medal:md,kpiPts,kpiMoney,kpiMax:cap,offMax:allowedOff(month),left,cards,cardPts:cp,monthScore,target:empTarget(e,month,upto)};
}
const KPI_G=()=>+RULES().goal||85, TGT_G=()=>+RULES().targetGoal||100;
// التأهل: الـ KPI + نقط التارجت + أقل أيام شغل (لو لسه في أيام فاضلة في الشهر، بيتحسب «لسه يقدر يلحق»)
// التأهل (العامل المثالي والجوايز): الـ KPI + مغابش خالص ومخدش غير إجازاته الأسبوعية (المرضي بيطلّعه). التارجت منفصل: ليه مكافأته الخاصة ومبيدخلش في التأهل
function qualify(ms,tg){const k=ms.monthScore;const abs=ms.abs||0,off=ms.off||0,offMax=ms.offMax??allowedOff(monthOf(DATE));
  const kOk=k!=null&&k>=KPI_G(),tOk=tg?.dept!=null&&tg.dept>=TGT_G(),dOk=abs===0&&off<=offMax,dDone=(ms.left||0)===0;
  return {kOk,tOk,dOk,dDone,abs,off,offMax,ok:kOk&&dOk};}
// عرض الـ KPI بالنقط (من غير فلوس — الفلوس للتشغيل بس)
const kpiTxt=ms=>ms?.kpiPts==null?'—':`${fmt(ms.kpiPts)} نقطة`;

// وسام برق: مدير التشغيل بيديه لموظف مميز — مرة في الشهر، +نقط (الإعدادات)
const medalPts=()=>+(S.settings.medalPts??100);
// عدد أوسمة برق للموظف (أو المدير: كود «m:اسم-الدخول») في الشهر
const medalOf=(code,month)=>(S.medals||[]).filter(x=>x.code===code&&(x.month||monthOf(x.day))===month).length;
// خصم التارجت (%): خصومات مدير التشغيل (تلاعب مثلاً) + الكاميرات: كل موظف حاضر ماتقيّمش (من الإعدادات)
function tgtPenaltyPct(code,month){
  let p=0;if(LIVE&&month===monthOf(DATE))p+=S.tgtPenalties?.[code]||0;else p+=(S.penalties||[]).filter(x=>x.code===code&&x.month===month).reduce((a,x)=>a+x.pct,0);
  const miss=LIVE&&month===monthOf(DATE)?(S.camMissing?.[code]||0):camMissedLocal(code,month);
  p+=miss*(+(S.settings.camMissPct??2));return Math.min(100,p);}
// نسخة التجربة: نفس najm_cam_missing
function camMissedLocal(code,month){const u=(S.users||[]).find(x=>x.role==='cameras'&&x.emp_code===code&&x.active!==false);if(!u)return 0;let n=0;const T=todayC();
  for(const d of monthDays(month)){if(d>=T)break;const D=S.days[d];if(!D)continue;for(const e of activeEmps()){if(!inUserBranch(u,e.branch))continue;const st=D.att[e.code];
    if(['on','late','vlate','xlate'].includes(st)&&(D.pray?.[e.code]==null||D.brk?.[e.code]==null))n++;}}return n;}

// ---------- هيد الكاشير: باندات +/− على نقط تارجت الكاشير ----------
const cashierBands=()=>{const sv=S.settings.cashierBands||[];return CASHIER_BANDS_DEF.map(b=>({...b,pts:+(sv.find(x=>x.id===b.id)?.pts??b.pts)}));};
// صافي نقط الباندات للكاشير في الشهر (لايف: من الداتابيز للكل · تجربة: من الأحداث المحلية)
function cashierPts(code,month){if(LIVE&&month===monthOf(DATE))return S.cashierPts?.[code]||0;return (S.cashierEvents||[]).filter(x=>x.code===code&&String(x.day).startsWith(month)).reduce((a,x)=>a+x.pts,0);}
const isCashierEmp=e=>e?.dept===(S.settings.cashierDept||'قسم الكاشير');
