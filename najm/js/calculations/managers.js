// نجم أبو الفضل — المدير المثالي: تقييم التشغيل + أداء الفريق + التصويت، ورصيد السوق
// =========================================================
// دوري المديرين + سوق الانتقالات
//   نقاط المدير = تقييم مدير التشغيل اليومي (لحد 10) + رجل اليوم من فريقه + كؤوس فريقه − الكروت الحمرا
//   الرصيد (المحفظة) = نقاط الشهور المقفولة + مكافأة المدير المثالي − اللي اتصرف في السوق
// =========================================================
const MGR_DEF={rating:1,winner:20,gold:100,silver:60,bronze:40,top10:20,red:-10,bonus:50};
const mgrPts=()=>Object.assign({},MGR_DEF,S.settings.mgrPoints||{});
function inScopeOf(u,e){if(!u||!e||u.role==='ops')return false;if(!inUserBranch(u,e.branch))return false;if(u.role==='shift'&&!userGroups(u).includes(shiftGroup(e.shift)))return false;if(u.role==='shift'&&isFresh(e))return false;if(u.role==='fresh'&&!freshScope(u,e))return false;return true;}
function managers(){return (S.mgrs||S.users||[]).filter(u=>u.role!=='ops'&&u.role!=='hr'&&u.role!=='hygiene'&&u.role!=='headcashier'&&u.role!=='cameras'&&u.active!==false);}
const mgrName=un=>(S.mgrs||S.users||[]).find(u=>u.username===un)?.name||un;
// تقييم المدير الساري في يوم: آخر تقييم لحد اليوم ده — مدير التشغيل بيقيّم المديرين كل 4 أيام (دورات ثابتة 1-4 / 5-8 …) والتقييم بيكمّل لحد ما يتغيّر
function mgrCritAt(d,un){let best=null,bd='';for(const [day,o] of Object.entries(S.mgrCrit||{})){if(day<=d&&o[un]&&(bd===''||day>bd)){bd=day;best=o[un];}}return best?{arr:best,from:bd}:null;}
const mgrRated=(d,un)=>S.mgrDaily?.[d]?.[un]!=null||!!mgrCritAt(d,un);
// التقييم الفني بس: أول 4 بنود (البند الخامس القديم «الصلاة» مبقاش بيتحسب)
const MGR_N=4,MGR_MAX=MGR_N*2;
function mgrDayPts(d,un){const c=mgrCritAt(d,un);if(c)return c.arr.slice(0,MGR_N).reduce((x,y)=>x+(y||0),0);return S.mgrDaily?.[d]?.[un]??0;}
function mgrMonth(u,month,upto){
  const P=mgrPts();const days=monthDays(month,upto);let rating=0,wins=0,reds=0,cups=0;
  for(const d of days){rating+=mgrDayPts(d,u.username);for(const codes of Object.values(peekDay(d).winners||{}))for(const c of codes)if(inScopeOf(u,emp(c)))wins++;}
  const R=ranks();const team=activeEmps().filter(e=>inScopeOf(u,e));
  for(const e of team){const t=cupOf(prizeRank(e.code));if(t)cups+=P[t];reds+=cardCount(e.code,month,upto).r||0;}
  const medals=medalOf('m:'+u.username,month);   // 🏅 وسام برق لكل وسام +100 نقطة (من الإعدادات)
  return {rating,wins,cups,reds,medals,team:team.length,total:Math.round(rating*P.rating+wins*P.winner+cups+reds*P.red+medals*medalPts())};
}
const balanceOf=un=>(S.ledger||[]).filter(l=>l.username===un).reduce((a,l)=>a+(+l.points||0),0);
// المدير المثالي: تقييم مدير التشغيل (فني) + أداء المدير نفسه كموظف (بصمة وهايجين وكاميرات). أداء الفريق والتصويت مش في التقييم — مؤشرات للألقاب والأوسمة والسوق بس
const MGR_W=()=>{const w=S.settings.mgrWeights||{};return {ops:+(w.ops??50),own:+(w.own??50)};};
const votesOf=un=>(LIVE?S.voteCounts?.[un]?.votes:(S.votes||[]).filter(v=>v.month===monthOf(DATE)&&v.manager===un).length)||0;
// أداء المدير نفسه كموظف: البصمة + الهايجين + الكاميرات (من اللي بيقيّموه) كنسبة من الممكن في الأيام اللي اتسجلت
function mgrOwnPct(u,month,upto){
  const me=mgrEmp(u);if(!me)return null;const am=+(S.settings.att?.on??2);let num=0,den=0;
  for(const d of monthDays(month,upto)){const s=score(d,me.code);if(s.st==='abs'){den+=am+1+camQ(d)*2;continue;}if(!WORK_ST.includes(s.st))continue;
    num+=(s.att||0)+(s.hy||0)+(s.cam||0);den+=am+(s.hy!=null?1:0)+(s.cam!=null?camQ(d)*2:0);}
  return den?num/den*100:null;
}
function mgrScore(u,month,upto){
  const days=monthDays(month,upto);let s=0,n=0;for(const d of days){const has=mgrRated(d,u.username);if(has){s+=mgrDayPts(d,u.username);n++;}}
  const ops=n?s/n/MGR_MAX*100:0;const own=mgrOwnPct(u,month,upto);
  // مؤشرات استثنائية (مش في التقييم الأساسي ولا في التأهل للمدير المثالي): أداء الفريق وتصويت الموظفين
  const team=activeEmps().filter(e=>inScopeOf(u,e)).map(e=>msOf(e).monthScore).filter(v=>v!=null);const teamPct=team.length?team.reduce((a,b)=>a+b,0)/team.length:0;
  const maxV=Math.max(0,...managers().map(x=>votesOf(x.username)));const v=votesOf(u.username);const votePct=maxV?v/maxV*100:0;
  const W=MGR_W();const score=own==null?Math.round(ops):Math.round((ops*W.ops+own*W.own)/((W.ops+W.own)||1));
  return {opsPct:ops,ownPct:own,teamPct,votes:v,votePct,score};
}
const mgrEmp=u=>{const c=u?.emp_code||(S.mgrs||S.users||[]).find(x=>x.username===u?.username)?.emp_code;return c?emp(c):null;};
function mgrRanks(){const m=monthOf(DATE);return managers().map(u=>({u,...mgrMonth(u,m,DATE),...mgrScore(u,m,DATE),bal:balanceOf(u.username)})).sort((a,b)=>b.score-a.score||b.opsPct-a.opsPct);}
const mgrOfMonth=m=>(S.ledger||[]).find(l=>l.id===`bonus|${m}|${l.username}`);

// ---------- ألقاب المديرين (من المؤشرات الاستثنائية، من غير ما تأثر على التقييم الأساسي) ----------
// أعلى واحد في كل مؤشر بياخد اللقب (والمؤشر لازم يكون أكبر من صفر)
function mgrTitles(u){
  const m=monthOf(DATE),pm=prevMonth(m),pl=`${pm}-${pad(daysInMonth(pm))}`;const L=managers().map(x=>({x,s:mgrScore(x,m,DATE),p:mgrScore(x,pm,pl)}));
  const best=(f,min=0)=>{let b=null;for(const r of L)if(f(r)>min&&(!b||f(r)>f(b)))b=r;return b?.x.username;};
  const me=L.find(r=>r.x.username===u.username);if(!me)return [];const T=[];
  if(best(r=>r.s.opsPct)===u.username)T.push('المدرب الأفضل');
  if(best(r=>r.s.votes)===u.username)T.push('القائد');
  if(best(r=>r.p.opsPct>0?r.s.opsPct-r.p.opsPct:0)===u.username)T.push('المطوّر');
  if((me.s.ownPct??0)>=98&&monthDays(m,DATE).length>=10)T.push('الملتزم');
  if(!T.length){   // كل مدير ليه لقب: على حسب أقوى نقطة عنده (ومن غير بيانات كفاية: مدير الفريق)
    const c=[['مدرب الفريق',me.s.opsPct],['صاحب الانضباط',me.s.ownPct],['مدير الفريق',me.s.teamPct],['محبوب الفريق',me.s.votePct]].filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
    T.push(c.length?c[0][0]:'مدير الفريق');}
  return T;
}

// ---------- كارت المدير (زي كارت اللاعب): فني · بصمة وهايجين · فريق · أصوات · رجال يوم ----------
const MC_LBL=[['ops','فني'],['own','بصمة'],['team','فريق'],['votes','أصوات'],['wins','رجال يوم']];
function mgrCardStats(u){
  const m=monthOf(DATE);const sc=mgrScore(u,m,DATE),mm=mgrMonth(u,m,DATE);const c=v=>v==null?null:Math.max(30,Math.min(99,Math.round(v)));
  const rated=monthDays(m,DATE).some(d=>mgrRated(d,u.username));
  const hasTeam=activeEmps().some(e=>inScopeOf(u,e)&&msOf(e).monthScore!=null);
  const st={ops:rated?c(35+sc.opsPct*.64):null,own:sc.ownPct!=null?c(35+sc.ownPct*.64):null,team:hasTeam?c(35+sc.teamPct*.64):null,votes:(sc.votes||sc.votePct)?c(35+sc.votePct*.64):null,wins:mm.wins?c(45+6*mm.wins):null};
  // التقييم الإجمالي = تقييم التشغيل + أداء المدير نفسه بس (الفريق والتصويت والرجال مؤشرات للألقاب)
  const ovr=(rated||sc.ownPct!=null)?c(35+sc.score*.64):null;
  return {...st,ovr,tier:ovr==null?'bronze':ovr>=85?'gold':ovr>=70?'silver':'bronze',votesN:sc.votes,winsN:mm.wins,titles:mgrTitles(u)};
}
