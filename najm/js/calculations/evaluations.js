// نجم أبو الفضل — التقييم الفني: البنود من 0 لـ 2 ونجمة المدير المباشر
const q25=x=>Math.round(x*4)/4;
// 4 بنود (0 لـ 2) ← نجمة لأقرب ربع — التقييم الناقص لسه من غير نجمة (القديم اللي فيه 5 بيتحسب بأول 4)
function crit(arr){if(!arr||arr.length<4)return null;const a=arr.slice(0,4);if(a.some(v=>v==null))return null;return q25(a.reduce((x,y)=>x+y,0)/8);}
// المصنع (leaderBranches): مدير المصنع + ليدر القسم من غير شيفتات — بيتحسب زي الفريش (نص / نص)
const isLeaderBr=e=>(S.settings.leaderBranches||['المصنع']).includes(e?.branch);
const ratingGroups=()=>S.settings.ratingGroups||[];
const groupOf=code=>ratingGroups().find(g=>(g.members||[]).map(String).includes(String(code)))||null;
const isFresh=e=>isLeaderBr(e)||((S.settings.freshDepts||[]).includes(e?.dept)&&(!(S.settings.freshExceptBranches||['عين شمس']).includes(e?.branch)||(S.settings.freshStrictDepts||['قسم الفاكهه']).includes(e?.dept)));   // عين شمس مفيهاش مدير فريش: مدير الفرع + مدير الشيفت
// الحساب بيعتبر القسم فريش من تاريخ معيّن (settings.freshFrom[القسم] = أول يوم) — عشان قسم يتضاف في نص السنة من غير ما أرقام الشهور اللي فاتت تتغيّر
const freshOn=(e,d)=>isFresh(e)&&!(S.settings.freshFrom?.[e.dept]&&String(d)<String(S.settings.freshFrom[e.dept]));
// direct manager star: half branch manager + half shift manager; in fresh-food departments a third each with the fresh-food manager
// تقييم المديرين كل 4 أيام (1، 5، 9، … 29): التقييم بيكمّل لوحده على الأيام اللي بعده لحد ما المدير يعدّله
// (نفس najm_carry_fill / najm_carry_forward في الداتابيز). البصمة والهايجين والبونص كل يوم.
const RATE_EVERY=4,CARRY_FIELDS=['br','sh','fr','ops'];
// النظام الجديد (من scoreV2From): صلاة المدير اتشالت ونصها (½) راح للكاميرات → الكاميرات من 1 (صلاة ½ + بريك ½) بدل ½
const SCORE_V2_FROM=()=>S.settings.scoreV2From||'2026-12-03';
const v2=d=>String(d)>=SCORE_V2_FROM();
const mgrK=d=>1;   // المدير المباشر من 1 دايمًا (النص نجمة اللي اتشالت من الصلاة راحت للكاميرات)
const camQ=d=>v2(d)?.5:CAM_Q;   // الكاميرات من 3/12: الصلاة ½ + البريك ½ (قبلها ¼ + ¼)
const shiftDay=(d,n)=>{const t=new Date(`${d}T12:00:00`);t.setDate(t.getDate()+n);return ymd(t);};
const cycleStart=d=>{const n=+d.slice(8);return d.slice(0,8)+pad(n-(n-1)%RATE_EVERY);};
const cycleEnd=d=>{const s=+cycleStart(d).slice(8);const last=new Date(+d.slice(0,4),+d.slice(5,7),0).getDate();return d.slice(0,8)+pad(Math.min(last,s+RATE_EVERY-1));};
const isRateDay=d=>cycleStart(d)===d;
// التقييم الساري في يوم: {arr, carried, from} — from = اليوم اللي اتقيّم فيه فعلاً (null لو قبل الفترة المحمّلة)
// show=false (للحساب): التقييم بيكمّل بس على يوم ليه سجل للموظف (بصمة أو أي تقييم) — زي الداتابيز بالظبط
const hasRow=(D,code)=>!!(D.att?.[code]||D.full?.[code]||D.pub?.[code]||D.bonus?.[code]||['br','sh','fr','ops','hy'].some(f=>D[f]?.[code]));
const _PD=new Map();   // الأيام اللي قبل يوم معيّن (40 يوم) — بتتحسب مرة بدل ما نعمل Date جديد كل نداء
const prevDays=d=>{let a=_PD.get(d);if(!a){a=[];for(let i=1;i<=40;i++)a.push(shiftDay(d,-i));_PD.set(d,a);}return a;};
function rateOf(d,f,code,show){
  const D=peekDay(d);const own=D[f]?.[code];
  if(!CARRY_FIELDS.includes(f))return {arr:own||null,carried:false,from:own?d:null};
  if(!own&&!show&&!hasRow(D,code))return {arr:null,carried:false,from:null};
  if(own&&!D.carry?.[code]?.includes(f))return {arr:own,carried:false,from:d};
  for(const p of prevDays(d)){if(p.slice(0,7)!==d.slice(0,7))break;const P=S.days[p];if(!P)continue;   // التقييم بيكمّل جوه الشهر بس
    const a=P[f]?.[code];if(!a)continue;
    if(!P.carry?.[code]?.includes(f))return {arr:own||a,carried:true,from:p};}
  return own?{arr:own,carried:true,from:null}:{arr:null,carried:false,from:null};
}
const rateArr=(d,f,code)=>rateOf(d,f,code).arr;
const rateDone=(d,f,code)=>{const a=f==='hy'?peekDay(d).hy?.[code]:rateOf(d,f,code,true).arr;return f==='hy'?hyScore(a)!=null:crit(a)!=null&&(!['br','sh'].includes(f)||v2(d)||a[4]!=null);};
// التقييم محتاج مراجعة في الدورة دي: ماشي على تقييم من دورة قبل كده (المدير يعدّله أو يدوس تأكيد — مش إجباري)
const rateStale=(d,f,code)=>{if(!CARRY_FIELDS.includes(f))return false;const r=rateOf(d,f,code,true);return !!r.arr&&r.carried&&(r.from==null||r.from<cycleStart(d));};
// ---------- الدرجة الكاملة لعدم التقييم (نفس najm_score في الداتابيز) ----------
// بعد وقت إغلاق اليوم: البند الناقص بياخد الكامل عشان محدش يتظلم من تقصير المقيّم (من settings.autoFullFrom)
const AUTOFULL_FROM=()=>S.settings.autoFullFrom||'2026-12-05';
const AUTO_LBL={br:'مدير الفرع',sh:'مدير الشيفت',fr:'مدير الفريش',hy:'الهايجين',cam:'الكاميرات'};
const closePassed=(e,d)=>!!e&&Date.now()>closeDeadline(d,'|'+shiftGroup(e.shift)).getTime();
const isAcctEmp=code=>(S.mgrs||S.users||[]).some(u=>u.active!==false&&u.emp_code&&String(u.emp_code)===String(code)&&['branch','shift','fresh','ops'].includes(u.role));
const autoOn=(d,code,e)=>WORK_ST.includes(peekDay(d).att[code])&&String(d)>=AUTOFULL_FROM()&&!isLeaderBr(e);
// المدير قيّم الموظف ده بإيده في الدورة (مش مكمّل من دورة قبلها)؟
function manualIn(code,f,cs,ce){for(let d=cs;d<=ce;d=shiftDay(d,1)){const D=S.days[d];if(D&&D[f]?.[code]&&!D.carry?.[code]?.includes(f))return true;}return false;}
function mgrStar(d,code,e){
  const st=peekDay(d).att[code];if(st==='abs'||isOffSt(st))return {mgr:null,mc:false,parts:{br:null,sh:null,fr:null},auto:[]};   // يوم غياب أو راحة: مفيش نجوم مديرين
  let b=crit(rateArr(d,'br',code)),s=crit(rateArr(d,'sh',code)),f=crit(rateArr(d,'fr',code));const o=crit(rateArr(d,'ops',code));const auto=[];
  // الدورة (4 أيام) خلصت وبعد إغلاق آخر يوم فيها: مدير الفرع / الشيفت / الفريش اللي ماقيّمش بإيده ← الكامل (إلا لو مدير التشغيل قيّم بدله بإيده)
  if(autoOn(d,code,e)&&!isAcctEmp(code)){const cs=cycleStart(d),ce=cycleEnd(d);
    if(closePassed(e,ce)){const om=manualIn(code,'ops',cs,ce);
      if(!manualIn(code,'br',cs,ce)){b=om?null:1;if(!om)auto.push('br');}
      if(freshOn(e,d)){if(!manualIn(code,'fr',cs,ce)){f=om?null:1;if(!om)auto.push('fr');}}
      else if(!manualIn(code,'sh',cs,ce)){s=om?null:1;if(!om)auto.push('sh');}}}
  let mgr,mc;
  // مدير التشغيل بيقيّم بدل أي مدير ناقص: نصه بيتاخد من تقييمه (ولو الاتنين قيّموا تقييم التشغيل مبيتحسبش)
  const h1=b??o,h2=(freshOn(e,d)?f:s)??o;   // أقسام الفريش: مدير الفرع + مدير الفريش بس (مدير الشيفت مالوش دعوة)
  mgr=h1==null&&h2==null?null:q25(((h1||0)+(h2||0))/2*mgrK(d));mc=h1!=null&&h2!=null;
  return {mgr,mc,parts:{br:b,sh:s,fr:f,ops:o},auto};
}
