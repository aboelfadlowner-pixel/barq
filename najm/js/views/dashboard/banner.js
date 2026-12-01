// نجم أبو الفضل — بانر لوحة الفروع: مشاهد بتتبدّل لوحدها زي شاشة الفرع (رجال النهارده · المتصدرين · دوري الأقسام · شارة الكابتن)
// الأرقام نسب مئوية بس (الكميات مخفية). بيتحدّث مع الصفحة، ومكانه (المشهد الحالي) بيفضل لما الصفحة تتعاد رسمها.
const BAN={i:0,paused:false,t:null,DUR:8000};
function banScenes(bs){
  const m=monthOf(DATE),D=peekDay(DATE),R=ranks(),out=[];
  const person=(e,sub)=>`<div class="glass grow person" onclick="openEmp('${e.code}')">${ava(e,'sm')}<div style="min-width:0"><b>${esc(e.name)}</b><div class="ban-sub">${sub}</div></div></div>`;
  // 1) رجل النهارده: لو اتعلن بنعرضه، ولو لسه ماتعلنش بنعرض المرشحين (بالنجوم لحد دلوقتي) — المشهد ده دايمًا موجود وأول واحد
  const win=[];for(const[k,codes]of Object.entries(D.winners||{})){if(!bs.some(b=>k.startsWith(b+'|')))continue;codes.forEach(c=>{const e=emp(c);if(e)win.push({e,sh:k.split('|')[1]});});}
  if(win.length)out.push({a:'#127a5e',b:'#0d4a3a',h:`🏆 رجل النهارده <small>${esc(DATE)}</small>`,body:`<div class="row">${win.slice(0,6).map(x=>person(x.e,`${esc(x.e.dept||'')} · ${esc(x.e.branch)}`)).join('')}</div>`});
  else{const cand=[];for(const b of bs)for(const g of SHIFT_GROUPS){const L=activeEmps().filter(e=>e.branch===b&&shiftGroup(e.shift)===g);const top=rankGroup(DATE,L).slice(0,2);top.forEach(x=>cand.push({e:x.e,s:x.s.total,g}));}
    cand.sort((x,y)=>y.s-x.s);
    out.push({a:'#127a5e',b:'#0d4a3a',h:`🏆 رجل النهارده <small>${esc(DATE)}</small>`,body:cand.length?`<div class="ban-sub" style="margin:-4px 0 2px">لسه ماتعلنش — المرشحين بالنجوم لحد دلوقتي:</div><div class="row">${cand.slice(0,6).map(x=>person(x.e,`${esc(x.e.dept||'')} · ${GROUP_NAME[x.g]||''} · ${fmt(x.s,2)} نجمة`)).join('')}</div>`:`<div class="glass" style="font-size:16px">رجل النهارده لسه ماتعلنش — بيظهر هنا أول ما مدير التشغيل يعتمده.</div>`});}
  // 2) متصدرين الشهر
  const top=R.rows.filter(x=>bs.includes(x.e.branch)).slice(0,3);
  if(top.length)out.push({a:'#7a5a12',b:'#4a3508',h:`👑 متصدرين ${monthName(m)} <small>الـ KPI</small>`,body:`<div class="row">${top.map((x,i)=>`<div class="glass grow person" onclick="openEmp('${x.e.code}')"><span class="ban-medal">${['🥇','🥈','🥉'][i]}</span>${ava(x.e,'sm')}<div style="min-width:0"><b>${esc(x.e.name)}</b><div class="ban-sub">${esc(x.e.branch)} · ${kpiTxt(x.ms)}</div></div></div>`).join('')}</div>`});
  // 3) دوري الأقسام (نسبة التارجت)
  const units=[];for(const b of bs)for(const d of tgtUnits(b,m,true)){const p=deptProgress(m,b,d,DATE);if(p&&p.pct!=null)units.push({d,b,pct:p.pct});}
  units.sort((x,y)=>y.pct-x.pct);
  if(units.length)out.push({a:'#2c3e9b',b:'#1b2766',h:'🎯 دوري الأقسام <small>تحقيق التارجت</small>',body:`<div class="row">${units.slice(0,6).map((u,i)=>`<div class="glass grow"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><b>#${fmt(i+1)} ${esc(u.d)}${bs.length>1?` <span class="ban-sub">${esc(u.b)}</span>`:''}</b><b>${fmt(u.pct)}%${u.pct>=100?' ✔':''}</b></div><div class="ban-bar"><i style="width:${Math.min(100,u.pct)}%"></i></div></div>`).join('')}</div>`});
  // 4) شارة الكابتن
  const caps=captainsIn(m,DATE,e=>bs.includes(e.branch)).filter(c=>c.pct!=null).sort((x,y)=>y.pct-x.pct);
  if(caps.length)out.push({a:'#6a3fb5',b:'#3f2380',h:'🎗️ شارة الكابتن <small>المنتجات اللي مركزين عليها</small>',body:`<div class="row">${caps.slice(0,6).map(c=>{const e=emp(c.code);return `<div class="glass grow person"><div class="ban-ring" style="--p:${Math.min(100,c.pct)}"><b>${c.pct>=100?'✔':fmt(c.pct)+'%'}</b></div><div style="min-width:0"><b>${esc(c.name)}</b><div class="ban-sub">${esc(e?.name||'')}</div></div></div>`;}).join('')}</div>`});
  return out;
}
function dashBannerHTML(bs){
  const S_=banScenes(bs);if(!S_.length)return '';
  if(BAN.i>=S_.length)BAN.i=0;
  return `<section class="ban" id="ban" aria-label="مشاهد لوحة الفروع">${S_.map((s,k)=>`<div class="ban-scene ${k===BAN.i?'on':''}" data-a="${s.a}" data-b="${s.b}"><h2>${s.h}</h2>${s.body}</div>`).join('')}
    <div class="ban-ctrl"><button class="ban-btn" onclick="banGo(BAN.i-1,true)" aria-label="اللي قبله">›</button><div class="ban-dots">${S_.map((_,k)=>`<button class="ban-dot ${k===BAN.i?'on':''}" onclick="banGo(${k},true)" aria-label="مشهد ${k+1}"></button>`).join('')}</div><button class="ban-btn" onclick="banToggle()" id="banPP">${BAN.paused?'▶ كمّل':'⏸ إيقاف'}</button><button class="ban-btn" onclick="banGo(BAN.i+1,true)" aria-label="اللي بعده">‹</button></div></section>`;
}
function banApply(){
  const el=document.getElementById('ban');if(!el)return;const sc=[...el.querySelectorAll('.ban-scene')],dots=[...el.querySelectorAll('.ban-dot')];
  sc.forEach((s,k)=>s.classList.toggle('on',k===BAN.i));dots.forEach((d,k)=>{d.classList.remove('on');});void el.offsetWidth;dots[BAN.i]?.classList.add('on');
  const s=sc[BAN.i];if(s){el.style.setProperty('--ban-a',s.dataset.a);el.style.setProperty('--ban-b',s.dataset.b);}
  el.style.setProperty('--ban-dur',BAN.DUR+'ms');el.classList.toggle('paused',BAN.paused);
}
function banGo(n,manual){const el=document.getElementById('ban');if(!el)return;const c=el.querySelectorAll('.ban-scene').length;if(!c)return;BAN.i=((n%c)+c)%c;banApply();banSchedule();}
function banSchedule(){clearTimeout(BAN.t);if(BAN.paused||document.hidden||!document.getElementById('ban'))return;BAN.t=setTimeout(()=>banGo(BAN.i+1),BAN.DUR);}
function banToggle(){BAN.paused=!BAN.paused;const b=document.getElementById('banPP');if(b)b.textContent=BAN.paused?'▶ كمّل':'⏸ إيقاف';banApply();banSchedule();}
// بعد كل رسم للصفحة: لو لوحة الفروع ظاهرة نشغّل البانر، وإلا نوقفه
function banAfterRender(){clearTimeout(BAN.t);const el=document.getElementById('ban');if(!el)return;banApply();
  el.onmouseenter=()=>{if(!BAN.paused){clearTimeout(BAN.t);el.classList.add('paused');}};el.onmouseleave=()=>{if(!BAN.paused){el.classList.remove('paused');banSchedule();}};
  if(window.matchMedia&&matchMedia('(prefers-reduced-motion: reduce)').matches)BAN.paused=true,document.getElementById('banPP').textContent='▶ كمّل';
  banSchedule();}
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearTimeout(BAN.t);else banSchedule();});
