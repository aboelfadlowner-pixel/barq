// نجم أبو الفضل — تاب التارجت والكابتن
// ---------- Targets & captain ----------
let TG={branch:'',dept:'',mode:'view'};
function catalog(){ // product list: code -> name (from uploaded sales; linked to dc_products once the database is live)
  const out={};
  const add=o=>{for(const[k,v]of Object.entries(o||{}))if(!out[k])out[k]=v.name;};
  for(const m of Object.values(S.baseSales))for(const b of Object.values(m))add(b);
  for(const d of Object.values(S.sales))for(const b of Object.values(d))add(b);
  return out;
}
function vTarget(){
  const m=monthOf(DATE);
  // الموظف بيشوف تارجت قسمه بس · مدير الفرع فرعه بس · التشغيل كل الفروع
  if(isEmp()){const e=emp(ME);const g=groupOfEmp(e,m);TG.branch=g?g.branch:tgtBranchOf(e.branch,e.dept);TG.dept=g?g.name:e.dept;TG.mode='view';
    return `<div class="sec-title"><h2>🎯 تارجت ${g?'مجموعتك':'قسمك'} — ${esc(TG.dept)} · ${monthName(m)}</h2></div>${rankHTML(m,TG.branch,TG.dept)}${targetDetail(m)}`;}
  const myBr=isOps()?salesBranches():salesBranches().filter(b=>inUserBranch(USER,staffBranchOf(b)));   // فروع المبيعات اللي المستخدم يشوفها (الفرع + محلاته)
  if(!isOps()&&!myBr.includes(TG.branch))TG.branch=myBr[0]||'';
  if(!TG.branch)TG.branch=myBr[0]||branches()[0];
  const cards=tgtUnits(TG.branch,m).map(d=>{
    const p=deptProgress(m,TG.branch,d,DATE);const unitM=new Set(unitMembers(m,TG.branch,d).map(x=>x.code));const caps=captainsIn(m,DATE,e=>unitM.has(e.code));const capPeople=new Set(caps.map(c=>c.code)).size;
    return `<div class="card" style="cursor:pointer" onclick="TG.dept='${esc(d)}';TG.mode='view';render()">
      <div class="sec-title" style="margin:0 0 6px"><b>${esc(d)}</b>${isGroupUnit(m,TG.branch,d)?'<span class="badge b-purple">👥 مجموعة</span>':''}${p?`<span class="badge ${p.type==='sales'?'b-blue':'b-green'}">${p.type==='sales'?'مبيعات (كميات)':'تشغيلي'}</span>`:'<span class="badge b-gray">لم يُحدد</span>'}</div>
      ${p&&p.pct!=null?`${barHTML(p.pct,p.pace)}<div class="kv"><span>${p.pace!=null?`المفروض لحد النهارده ${fmt(p.pace)}%`:'الإنجاز'}</span><b>${fmt(p.pct)}% · ${(c=>+c?.pts>0?`${fmt(Math.round(+c.pts*tgtRatio(p.pct)))} / ${fmt(c.pts)}`:fmt(p.points))(tgtCfg(m,TG.branch,d))} نقطة</b></div>`:p?'<div class="small muted">مفيش بيانات لسه</div>':''}
      ${(c=>+c?.pts>0?`<div class="small muted">⭐ ${fmt(c.pts)} نقطة لو اتقفل</div>`:isOps()?'<div class="small" style="color:var(--red)">⭐ لسه محددتش نقط القسم ده</div>':'')(tgtCfg(m,TG.branch,d))}
      ${caps.length?`<div class="kv"><span><span class="cap-c" style="width:16px;height:16px;font-size:10px">C</span> كابتن شخصي</span><b style="color:var(--purple)">${fmt(capPeople)} موظف · ${fmt(caps.length)} منتج</b></div>`:''}
    </div>`;}).join('');
  const canUpload=isOps();   // رفع المبيعات لمدير التشغيل بس
  return `<div class="sec-title"><h2>🎯 التارجت والكابتن — ${monthName(m)}</h2>
    <div class="row">${canUpload?`<button class="btn pri" onclick="importSales()">📥 تقرير المبيعات اليومي</button>`:''}${isOps()?`<button class="btn" onclick="importSales(true)">📊 مبيعات شهر كامل (للتخطيط)</button>`:''}${canUpload?`<button class="btn" onclick="openImports()">📂 الملفات المرفوعة</button>`:''}</div></div>
    <div class="lock" style="margin-bottom:10px"><b>النقط بيحددها مدير التشغيل أول كل شهر:</b> نقط تارجت كل قسم، ونقط كل كابتن، والمطلوب للعشرة الأوائل — والتطبيق بيحسب الباقي لوحده. التارجت بالكميات للقسم كله. <b>الكابتن</b>: تارجت شخصي إضافي لكل شيف/سيلز على صنف أو أكتر، بالكمية المتباعة من شيت فوديكس (كيلو أو وحدة حسب القسم). الأقسام اللي مش مبيعات: نضافة + تقييم المدير المباشر. شكوى ضغط في البيع = −${S.settings.complaintPenalty}%.</div>
    ${isOps()?`<div class="row" style="margin-bottom:10px;gap:8px"><button class="btn gold" onclick="newGroup()">➕ مجموعة تارجت مخصصة</button>${groupsLastMonthHint(m)}</div>`:''}
    <div class="chips" style="margin-bottom:12px">${myBr.map(b=>`<button class="chip ${TG.branch===b?'on':''}" onclick="TG.branch='${esc(b)}';TG.dept='';render()">${esc(b)}</button>`).join('')}</div>
    ${ribbonHTML([TG.branch],true)}
    ${rankHTML(m,TG.branch)}
    ${TG.dept?(TG.mode==='edit'&&isOps()?targetEditor(m):targetDetail(m)):''}
    <div class="grid g-2" style="margin-top:12px">${cards||'<div class="empty">مفيش أقسام</div>'}</div>`;
}

// ---------- ترتيب الأقسام والكباتن: مين حقق التارجت وبقد إيه (الأقسام اللي مالهاش تارجت متحدد بتتخفى) ----------
function rankData(m,branch){
  const units=tgtUnits(branch,m).map(d=>{const p=deptProgress(m,branch,d,DATE);if(!p||p.pct==null)return null;
    const mem=new Set(unitMembers(m,branch,d).map(x=>x.code));
    const caps=captainsIn(m,DATE,e=>mem.has(e.code)).filter(c=>c.pct!=null).map(c=>({...c,who:emp(c.code)?.name||c.code,unit:d})).sort((a,b)=>b.pct-a.pct);
    return {d,p,caps,grp:isGroupUnit(m,branch,d),};}).filter(Boolean).sort((a,b)=>b.p.pct-a.p.pct);
  return units;
}
function rankHTML(m,branch,onlyUnit){
  let U=rankData(m,branch);if(!U.length)return '';
  const all=U.map((x,i)=>({...x,rank:i+1}));
  const shown=onlyUnit?all.filter(x=>x.d===onlyUnit):all;if(!shown.length)return '';
  const capsAll=all.flatMap(x=>x.caps).sort((a,b)=>b.pct-a.pct);
  const pace=all[0].p.pace;
  const capRow=c=>`<div class="kv" style="margin-top:6px"><span><span class="cap-c" style="width:16px;height:16px;font-size:10px">C</span> <b>${esc(c.who)}</b> <span class="small muted">· ${esc(c.name)}</span>${barHTML(c.pct,pace)}</span><b style="${c.pct>=100?'color:var(--green)':''}">${fmt(c.pct)}% ${c.pct>=100?'✔':''}</b></div>`;
  const row=x=>`<details class="card" style="margin-bottom:8px;padding:0" ${x.rank===1||onlyUnit?'open':''}><summary style="cursor:pointer;padding:10px 12px;list-style:none"><div class="sec-title" style="margin:0 0 4px"><span><b>#${fmt(x.rank)} ${esc(x.d)}</b> ${x.grp?'<span class="badge b-purple">👥 مجموعة</span>':''}${x.caps.length?`<span class="badge b-blue">${fmt(x.caps.length)} كابتن</span>`:''}</span><b style="${x.p.pct>=100?'color:var(--green)':''}">${fmt(x.p.pct)}% ${x.p.pct>=100?'✔ حقق التارجت':''}</b></div>${barHTML(x.p.pct,x.p.pace)}</summary>${x.caps.length?`<div style="border-top:1px dashed var(--line);padding:8px 12px 10px"><div class="small muted">الكباتن في القسم</div>${x.caps.map(capRow).join('')}</div>`:''}</details>`;
  const hit=all.filter(x=>x.p.pct>=100).length,capHit=capsAll.filter(c=>c.pct>=100).length;
  const sum=onlyUnit?`<span class="badge b-gold">قسمك رقم ${fmt(shown[0].rank)} من ${fmt(all.length)}</span>`:`<span class="badge b-green">${fmt(hit)} من ${fmt(all.length)} أقسام حققت التارجت</span>${capsAll.length?`<span class="badge b-purple">${fmt(capHit)} من ${fmt(capsAll.length)} كباتن حققوا تارجتهم</span>`:''}`;
  const top=!onlyUnit&&capsAll.length?`<div class="card" style="margin-top:10px"><h3 style="margin:0 0 6px">⭐ أعلى الكباتن في الفرع</h3><div class="tbl-wrap"><table><thead><tr><th>#</th><th>الكابتن</th><th>القسم</th><th>المنتج</th><th>الإنجاز</th></tr></thead><tbody>${capsAll.slice(0,10).map((c,i)=>`<tr><td>${fmt(i+1)}</td><td><b>${esc(c.who)}</b></td><td class="small">${esc(c.unit)}</td><td class="small">${esc(c.name)}</td><td><b style="${c.pct>=100?'color:var(--green)':''}">${fmt(c.pct)}% ${c.pct>=100?'✔':''}</b></td></tr>`).join('')}</tbody></table></div></div>`:'';
  return `<div style="margin:12px 0"><div class="sec-title"><h3>🏆 ${onlyUnit?'ترتيب قسمك':'ترتيب الأقسام والكباتن'} — ${esc(branch)}</h3><div class="row" style="gap:6px">${sum}</div></div><div class="small muted" style="margin-bottom:8px">العلامة على الشريط = المفروض لحد النهارده · اضغط على القسم يظهر كباتنه</div>${shown.map(row).join('')}${top}</div>`;
}
function captainPanel(m){
  const L=unitMembers(m,TG.branch,TG.dept);
  const rows=L.map(e=>({e,caps:captainsOfEmp(e,m,DATE,false)})).filter(x=>x.caps.length);
  const team=L.filter(e=>inScope(e));const can=isOps()&&team.length>0;   // الكابتن بيحطه مدير التشغيل بس
  return `<div class="card" style="margin-top:10px;border-color:#cfc4ff;background:#faf8ff"><div class="sec-title" style="margin:0 0 6px"><h3>🎗️ الكابتن الشخصي</h3><span class="small muted">كل موظف ليه صنف أو أكتر — بيتحسب من كميات الفرع في شيت فوديكس</span></div>
    ${rows.length?`<table><thead><tr><th>الموظف</th><th>المنتج</th><th>التارجت (كلي)</th><th>المتباع</th><th>الإنجاز</th><th>النقاط</th>${can?'<th></th>':''}</tr></thead><tbody>${rows.map(x=>x.caps.map((c,i)=>`<tr style="${c.active===false?'opacity:.5':''}">${i===0?`<td rowspan="${x.caps.length}"><div class="row" style="flex-wrap:nowrap;gap:6px">${ava(x.e,'sm')}<b>${esc(x.e.name)}</b></div></td>`:''}<td><span class="cap-c" style="width:18px;height:18px;font-size:11px">C</span> ${esc(c.name)} <span class="small muted">${esc(c.sku)}</span></td><td>${fmt(c.target,1)}<div class="small muted">الشهر اللي فات ${fmt(c.base,1)} · الزيادة المطلوبة ${fmt(c.need,1)}</div></td><td>${fmt(c.sold,1)}<div class="small muted">+${fmt(c.extra,1)} عن الشهر اللي فات</div></td><td style="min-width:110px">${barHTML(c.pct,null,'cap')}<span class="small">${fmt(c.pct)}%</span></td><td><b>${fmt(c.points)}</b> <span class="small muted">/ ${fmt(c.max)}</span></td>${can?`<td class="row" style="gap:4px">${inScope(x.e)?`<button class="btn sm" onclick="toggleCap('${x.e.code}','${esc(c.sku)}')">${c.active===false?'تفعيل':'إيقاف'}</button><button class="btn sm red" onclick="delCap('${x.e.code}','${esc(c.sku)}')">حذف</button>`:''}</td>`:''}</tr>`).join('')).join('')}</tbody></table>`:'<div class="small muted">لسه محدش واخد كابتن في القسم ده</div>'}
    ${can?capFormHTML(team):''}
  </div>`;
}
// فورم الكابتن: المسودة محفوظة في CAPD فمتضيعش لو الصفحة اتعادت، والمنتج بيتختار بالبحث بالاسم أو الكود (مش لازم تعرف الكود)
let CAPD={emp:'',sku:'',target:'',pts:'',q:''};
function capFormHTML(team){
  if(!team.some(e=>e.code===CAPD.emp))CAPD.emp=team[0]?.code||'';
  const cat=catalog();const nm=CAPD.sku&&cat[CAPD.sku];
  return `<div class="row" style="margin-top:8px;align-items:flex-start"><select class="inp" id="capEmp" onchange="CAPD.emp=this.value">${team.map(e=>`<option value="${e.code}" ${e.code===CAPD.emp?'selected':''}>${esc(e.name)}</option>`).join('')}</select>
    <div style="flex:1;min-width:220px"><input class="inp" id="capQ" style="width:100%" placeholder="ابحث عن المنتج بالاسم أو الكود — ${SEARCH_HINT}" value="${esc(CAPD.q)}" oninput="capSearch(this.value)">
    <div id="capPick" class="tbl-wrap" style="max-height:220px;margin-top:4px;${CAPD.q&&!nm?'':'display:none'}">${capPickHTML()}</div>
    <div id="capName" class="small" style="margin-top:4px">${nm?`✔ <b style="color:var(--purple)">${esc(nm)}</b> <span class="muted">${esc(CAPD.sku)}</span>`:'<span class="muted">اختار المنتج من القايمة</span>'}</div></div>
    <input class="inp" id="capTarget" type="number" placeholder="التارجت (كيلو أو وحدة)" style="width:130px" value="${CAPD.target}" oninput="CAPD.target=this.value">${isOps()?`<input class="inp" id="capPts" type="number" placeholder="نقط الكابتن" style="width:110px" value="${CAPD.pts}" oninput="CAPD.pts=this.value">`:''}<button class="btn pri sm" onclick="addCap()">+ كابتن</button></div>`;
}
function capPickHTML(){
  const q=CAPD.q;if(!q)return '';const cat=catalog();
  const list=Object.entries(cat).filter(([k,n])=>starMatch(q,n)||starMatch(q,k)).sort((a,b)=>a[1].length-b[1].length).slice(0,40);
  return list.length?`<table><tbody>${list.map(([k,n])=>`<tr style="cursor:pointer" onclick="capChoose('${esc(k).replace(/'/g,"\\'")}')"><td class="small">${esc(n)} <span class="muted" style="font-size:11px">${esc(k)}</span></td><td><button class="btn sm">اختار</button></td></tr>`).join('')}</tbody></table>`:'<div class="empty small">مفيش منتج بالاسم ده — جرّب كلمة أقصر أو استخدم *</div>';
}
function capSearch(v){CAPD.q=v;CAPD.sku='';const el=$('#capPick');if(el){el.style.display=v?'':'none';el.innerHTML=capPickHTML();}const n=$('#capName');if(n)n.innerHTML='<span class="muted">اختار المنتج من القايمة</span>';}
function capChoose(k){const cat=catalog();if(!cat[k])return;CAPD.sku=k;CAPD.q=cat[k];
  const q=lastMonthQty(monthOf(DATE),TG.branch,k);if(!CAPD.target&&q)CAPD.target=String(Math.round(q*S.settings.defaultMultiplier));
  const t=$('#capTarget');if(t)t.value=CAPD.target;const i=$('#capQ');if(i)i.value=CAPD.q;const el=$('#capPick');if(el)el.style.display='none';
  const n=$('#capName');if(n)n.innerHTML=`✔ <b style="color:var(--purple)">${esc(cat[k])}</b> <span class="muted">${esc(k)}</span>`;}
function addCap(){
  const cat=catalog();const k=CAPD.sku;
  const ec=CAPD.emp;const e=emp(ec);if(!e||!inScope(e)){toast('اختار موظف من فريقك');return;}
  if(!k||!cat[k]){toast('اختار المنتج من القايمة');return;}const t=+CAPD.target;if(!(t>0)){toast('حط تارجت للكابتن');return;}
  const m=monthOf(DATE);const M=S.captains[m]||(S.captains[m]={});const L=M[ec]||(M[ec]=[]);
  const ex=L.find(c=>c.sku===k);const cp=isOps()?(+CAPD.pts||null):(ex?.pts??null);
  if(ex){ex.target=t;ex.active=true;ex.pts=cp;}else L.push({sku:k,name:cat[k],target:t,pts:cp,active:true,by:USER.username});
  CAPD={emp:ec,sku:'',target:'',pts:CAPD.pts,q:''};
  save();render();push('captain',{month:m,code:ec,sku:k},{name:cat[k],target:t,pts:cp,active:true});toast('🎗️ اتفعّل الكابتن لـ '+e.name);
}
function toggleCap(code,sku){const c=(S.captains[monthOf(DATE)]?.[code]||[]).find(x=>x.sku===sku);if(!c)return;c.active=c.active===false;save();render();push('captain',{month:monthOf(DATE),code,sku},{name:c.name,target:c.target,pts:c.pts??null,active:c.active});}
async function delCap(code,sku){if(!await askConfirm('حذف الكابتن؟'))return;const M=S.captains[monthOf(DATE)];M[code]=(M[code]||[]).filter(x=>x.sku!==sku);save();render();push('captain',{month:monthOf(DATE),code,sku},null);}
function targetDetail(m){
  const p=deptProgress(m,TG.branch,TG.dept,DATE);
  const gc=groupCfgs(m).find(g=>g.branch===TG.branch&&g.name===TG.dept);
  const head=`<div class="sec-title"><h3>${esc(TG.branch)} — ${esc(TG.dept)} ${gc?'<span class="badge b-purple">👥 مجموعة</span>':''}</h3><div class="row">${isOps()?`<button class="btn sm" onclick="TG.mode='edit';render()">✏️ تعديل التارجت</button>`:''}<button class="btn sm" onclick="TG.dept='';render()">✕</button></div></div>`;
  let body;
  if(!p) body=`<div class="empty">التارجت الأساسي لسه متحددش للقسم ده</div>`;
  else if(p.type==='sales'&&p.total) body=isOps()?`<div class="tbl-wrap" style="max-height:45vh"><table><thead><tr><th>الصنف</th><th>الوحدة</th><th>الشهر اللي فات</th><th>المتباع</th></tr></thead><tbody>
    ${p.items.map(i=>`<tr><td>${esc(i.name)}</td><td class="small">${unitLabel(itemUnit(i))}</td><td>${fmt(i.last,1)}</td><td>${fmt(i.sold,1)}</td></tr>`).join('')}</tbody></table></div>
    ${[['كيلو',p.kg],['وحدات',p.unit]].filter(([,g])=>g.n).map(([l,g])=>`<div class="kv" style="margin-top:8px"><span>تارجت ${l} (المتباع ${fmt(g.sold,1)} من ${fmt(g.T,1)})</span><b>${g.pct!=null?fmt(g.pct)+'%':'—'}</b></div>`).join('')}
    ${barHTML(p.pct,p.pace)}<span class="small">${fmt(p.pct)}% — نسبة القسم (متوسط الكيلو والوحدات)</span>`:`${barHTML(p.pct,p.pace)}<div style="font-size:26px;font-weight:900;margin-top:6px">${fmt(p.pct)}%</div><div class="small muted">من التارجت${p.pace!=null?' · المفروض لحد النهارده '+fmt(p.pace)+'%':''}</div>`;
  else if(p.type==='sales') body=`<div class="tbl-wrap" style="max-height:45vh"><table><thead><tr><th>الصنف</th>${isOps()?'<th>التارجت</th><th>المتباع</th>':''}<th>الإنجاز</th></tr></thead><tbody>
    ${p.items.map(i=>`<tr><td>${esc(i.name)}</td>${isOps()?`<td>${fmt(i.target,1)}</td><td>${fmt(i.sold,1)}</td>`:''}<td style="min-width:140px">${barHTML(i.pct,p.pace)}<span class="small">${fmt(i.pct)}%</span></td></tr>`).join('')}</tbody></table></div>`;
  else body=`${isMgr()&&deptInScope(TG.branch,TG.dept)?`<div class="row" style="margin-bottom:8px"><b class="small">تسجيل يوم ${esc(DATE)}:</b>${p.kpis.filter(k=>k.kind!=='mgr').map(k=>`<label class="small">${esc(k.name)} <input class="inp" type="number" style="width:70px" value="${S.kpiVals[DATE]?.[deptKey(TG.branch,TG.dept)]?.[k.id]??''}" onchange="setKpi('${k.id}',this.value)"></label>`).join('')}</div>`:''}
    <table><thead><tr><th>المؤشر</th><th>النوع</th><th>التارجت</th><th>المحقق</th><th>الإنجاز</th></tr></thead><tbody>
    ${p.kpis.map(k=>`<tr><td>${esc(k.name)}</td><td class="small">${KPI_KINDS[k.kind]}</td><td>${fmt(k.target,1)}${k.kind==='errors'?' حد أقصى':k.kind==='score'?' متوسط':k.kind==='mgr'?'%':''}</td><td>${k.val!=null?fmt(k.val,1)+(k.kind==='mgr'?'%':''):'—'} <span class="small muted">(${fmt(k.n)} يوم)</span></td><td style="min-width:140px">${barHTML(k.pct)}<span class="small">${fmt(k.pct)}%</span></td></tr>`).join('')}</tbody></table>`;
  const membersTxt=gc?`<div class="small muted" style="margin-bottom:8px">الأعضاء (${fmt(gc.members.length)}): ${gc.members.map(c=>esc(emp(c)?.name||c)).join('، ')}</div>`:'';
  return `<div class="card">${head}${membersTxt}${body}</div>${p?.type!=='manual'?captainPanel(m):''}`;
}
function setKpi(id,v){const k=deptKey(TG.branch,TG.dept);const D=S.kpiVals[DATE]||(S.kpiVals[DATE]={});const b=D[k]||(D[k]={});if(v==='')delete b[id];else b[id]=+v;save();render();push('kpi',{day:DATE,dkey:k,branch:TG.branch},b);}
let DRAFT=null;
function baseFor(m){const pm=prevMonth(m);return Object.keys(S.baseSales[pm]?.[TG.branch]||{}).length?S.baseSales[pm][TG.branch]:salesAgg(pm,TG.branch);}
function targetEditor(m){
  const key=deptKey(TG.branch,TG.dept);
  if(!DRAFT||DRAFT._key!==key+m){const cur=S.targets[m]?.[key];DRAFT=cur?JSON.parse(JSON.stringify(cur)):{type:'sales',items:[],kpis:[]};DRAFT.items=DRAFT.items||[];DRAFT.kpis=DRAFT.kpis||[];DRAFT._key=key+m;DRAFT.mult=S.settings.defaultMultiplier;DRAFT.q='';DRAFT.totalTouched=+DRAFT.total>0;DRAFT.unitsTouched=+DRAFT.totalUnits>0;}
  const head=`<div class="sec-title"><h3>✏️ تارجت ${esc(TG.branch)} — ${esc(TG.dept)} — ${monthName(m)}</h3><div class="row"><button class="btn pri sm" onclick="saveTarget()">💾 حفظ</button><button class="btn sm" onclick="DRAFT=null;TG.mode='view';render()">إلغاء</button></div></div>
    ${Array.isArray(DRAFT.members)?groupMembersHTML():''}
    <div class="card" style="margin-bottom:10px;border-color:#cfc4ff;background:#faf8ff"><b>⭐ نقط ${Array.isArray(DRAFT.members)?'المجموعة':'القسم'} للشهر ده</b><div class="row" style="margin-top:6px">
      <label class="small">نقط التارجت لو اتقفل 100%<br><input class="inp" type="number" style="width:120px" value="${DRAFT.pts??''}" placeholder="مثلاً 100" onchange="DRAFT.pts=+this.value||null"></label></div>
      <div class="small muted" style="margin-top:4px">التارجت منفصل عن الـ KPI والجوايز — ليه مكافأته الخاصة. المطلوب: القسم يحقق ${fmt(TGT_G())}% من التارجت (من «قواعد الشهر» في الإعدادات).</div></div>
    <div class="chips" style="margin-bottom:10px"><button class="chip ${DRAFT.type==='sales'?'on':''}" onclick="DRAFT.type='sales';render()">🛒 مبيعات (كميات)</button><button class="chip ${DRAFT.type==='manual'?'on':''}" onclick="DRAFT.type='manual';render()">🧹 تشغيلي</button></div>`;
  if(DRAFT.type==='manual') return `<div class="card">${head}
    <div class="row small" style="margin-bottom:8px">قوالب: ${Object.keys(PRESETS).map(p=>`<button class="btn sm" onclick="applyPreset('${p}')">${p}</button>`).join('')}</div>
    <table><thead><tr><th>المؤشر</th><th>النوع</th><th>التارجت</th><th>الوزن</th><th></th></tr></thead><tbody>
    ${DRAFT.kpis.map((k,i)=>`<tr><td><input class="inp" value="${esc(k.name)}" onchange="DRAFT.kpis[${i}].name=this.value"></td><td><select class="inp" onchange="DRAFT.kpis[${i}].kind=this.value;render()">${Object.entries(KPI_KINDS).map(([v,t])=>`<option value="${v}" ${k.kind===v?'selected':''}>${t}</option>`).join('')}</select></td><td><input class="inp" type="number" style="width:80px" value="${k.target}" onchange="DRAFT.kpis[${i}].target=+this.value"></td><td><input class="inp" type="number" style="width:55px" value="${k.weight}" onchange="DRAFT.kpis[${i}].weight=+this.value"></td><td><button class="btn sm red" onclick="DRAFT.kpis.splice(${i},1);render()">حذف</button></td></tr>`).join('')}
    </tbody></table><button class="btn sm" style="margin-top:8px" onclick="DRAFT.kpis.push({id:uid(),name:'',kind:'score',target:9,weight:1});render()">+ مؤشر</button></div>`;
  const base=baseFor(m);const chosen=new Set(DRAFT.items.map(i=>i.key));
  return `<div class="card">${head}
    <div class="lock" style="margin-bottom:8px">لكل صنف وحدته (كيلو أو وحدة). تحت الأصناف تارجت للكيلو وتارجت للوحدات (المقترح = إجمالي مبيعات ${monthName(prevMonth(m))} × المُضاعِف) وتقدر تعدّلهم. نسبة القسم = متوسط نسبة الكيلو ونسبة الوحدات.</div>
    <div class="grid g-2"><div><h3>أصناف القسم (${fmt(chosen.size)})</h3><div class="tbl-wrap" style="max-height:50vh"><table><thead><tr><th>الصنف</th><th>الوحدة</th><th>الشهر اللي فات</th><th></th></tr></thead><tbody>
      ${DRAFT.items.map((it,i)=>`<tr><td class="small">${esc(it.name)}</td><td><select class="inp" style="width:84px" onchange="DRAFT.items[${i}].u=this.value;suggestTotal();keepScroll(render)"><option value="kg" ${itemUnit(it)==='kg'?'selected':''}>كيلو</option><option value="unit" ${itemUnit(it)==='unit'?'selected':''}>وحدة</option></select></td><td class="small">${fmt(base[it.key]?.qty,1)}</td><td><button class="btn sm red" onclick="DRAFT.items.splice(${i},1);suggestTotal();keepScroll(render)">✕</button></td></tr>`).join('')||'<tr><td colspan="4" class="empty small">اختار أصناف</td></tr>'}
      ${[['kg','كيلو'],['unit','وحدات']].filter(([u])=>DRAFT.items.some(i=>itemUnit(i)===u)).map(([u,l])=>`<tr><td colspan="2"><b>إجمالي ${l} الشهر اللي فات</b></td><td><b>${fmt(DRAFT.items.filter(i=>itemUnit(i)===u).reduce((a,i)=>a+(base[i.key]?.qty||0),0),1)}</b></td><td></td></tr>`).join('')}</tbody></table></div>
      ${(!DRAFT.items.length||DRAFT.items.some(i=>itemUnit(i)==='kg'))?`<label class="small" style="display:block;margin-top:8px"><b>🎯 تارجت الكيلو (إجمالي الأصناف اللي بالكيلو)</b><br><input class="inp" id="deptTotal" type="number" style="width:140px" value="${DRAFT.total??''}" onchange="DRAFT.total=+this.value||null;DRAFT.totalTouched=true"></label>`:''}
      ${DRAFT.items.some(i=>itemUnit(i)==='unit')?`<label class="small" style="display:block;margin-top:8px"><b>🎯 تارجت الوحدات (إجمالي الأصناف اللي بالوحدة)</b><br><input class="inp" id="deptTotalUnits" type="number" style="width:140px" value="${DRAFT.totalUnits??''}" onchange="DRAFT.totalUnits=+this.value||null;DRAFT.unitsTouched=true"></label>`:''}
      <div class="small muted" style="margin-top:6px">الكميات مخفية عن الشاشات — بتظهر نسبة واحدة للقسم (متوسط نسبة الكيلو ونسبة الوحدات).</div></div>
      <div><h3>مبيعات ${monthName(prevMonth(m))}</h3><div class="row" style="margin-bottom:6px"><input class="inp" placeholder="بحث بالاسم أو الكود — ${SEARCH_HINT}" title="${SEARCH_HINT}" value="${esc(DRAFT.q)}" oninput="itemSearch(this.value)"><label class="small">× <input class="inp" type="number" step="0.1" style="width:60px" value="${DRAFT.mult}" onchange="DRAFT.mult=+this.value;suggestTotal();render()"></label></div>
      <div id="itemList">${itemListHTML(m)}</div></div></div></div>`;
}
// قايمة أصناف الشهر اللي فات للإضافة: بحث نجمي متقدم بيتحدّث وانت بتكتب (من غير ما الصفحة تتعاد)
function itemListHTML(m){
  const base=baseFor(m);const chosen=new Set(DRAFT.items.map(i=>i.key));const q=norm(DRAFT.q),w=(q.split(' ')[0]||'').replace(/\*/g,'');
  const all=Object.entries(base).map(([k,v])=>({key:k,name:v.name,qty:v.qty}));
  const list=all.filter(x=>!q||starMatch(DRAFT.q,x.name)||starMatch(DRAFT.q,x.key)).sort((a,b)=>((w&&norm(b.name).startsWith(w))-(w&&norm(a.name).startsWith(w)))||b.qty-a.qty);
  const shown=list.slice(0,150);
  return list.length?`<div class="small muted" style="margin-bottom:4px">${q?fmt(list.length)+' صنف مطابق':'كل الأصناف ('+fmt(all.length)+')'}${list.length>shown.length?' — بنعرض أول '+fmt(shown.length)+'، اكتب أكتر عشان تضيّق':''}</div><div class="tbl-wrap" style="max-height:50vh"><table><thead><tr><th>الصنف</th><th>الكمية</th><th></th></tr></thead><tbody>${shown.map(x=>`<tr><td class="small">${esc(x.name)} <span class="muted" style="font-size:11px">${esc(x.key)}</span></td><td>${fmt(x.qty,1)}</td><td>${chosen.has(x.key)?'<span class="badge b-green">مضاف</span>':`<button class="btn sm" onclick="addItem('${esc(x.key)}')">+</button>`}</td></tr>`).join('')}</tbody></table></div>`:(all.length?'<div class="empty small">مفيش صنف بالاسم ده — جرّب كلمة أقصر أو استخدم * (جبنه*رومي)</div>':'<div class="empty small">ارفع مبيعات الشهر اللي فات الأول</div>');
}
function itemSearch(v){DRAFT.q=v;const el=document.getElementById('itemList');if(el)el.innerHTML=itemListHTML(monthOf(DATE));}
function suggestTotal(){   // المقترح لكل وحدة = إجمالي الشهر اللي فات لأصنافها × المُضاعِف (لحد ما المستخدم يعدّل الرقم بنفسه)
  const base=baseFor(monthOf(DATE));const sum=u=>DRAFT.items.filter(i=>itemUnit(i)===u).reduce((a,i)=>a+(base[i.key]?.qty||0),0);
  if(!DRAFT.totalTouched){const t=sum('kg');DRAFT.total=t>0?Math.round(t*(DRAFT.mult||1)*10)/10:null;}
  if(!DRAFT.unitsTouched){const t=sum('unit');DRAFT.totalUnits=t>0?Math.round(t*(DRAFT.mult||1)*10)/10:null;}}
// إعادة الرسم من غير ما القوايم ترجع لأولها: بنحفظ مكان التمرير (الصفحة + كل جدول) ونرجّعه
function keepScroll(fn){const ws=[...document.querySelectorAll('.tbl-wrap')].map(w=>w.scrollTop),y=window.scrollY;fn();[...document.querySelectorAll('.tbl-wrap')].forEach((w,i)=>{if(ws[i])w.scrollTop=ws[i];});window.scrollTo(0,y);}
function addItem(key){const b=baseFor(monthOf(DATE))[key];if(!b)return;DRAFT.items.push({key,name:b.name,u:'kg'});suggestTotal();keepScroll(render);}
function applyPreset(p){DRAFT.kpis=PRESETS[p].map(k=>({...k,id:uid()}));render();}
async function saveTarget(){
  const m=monthOf(DATE);const key=deptKey(TG.branch,TG.dept);
  const hasKg=DRAFT.items.some(i=>itemUnit(i)==='kg'),hasUn=DRAFT.items.some(i=>itemUnit(i)==='unit');
  if(DRAFT.type==='sales'){
    if(!DRAFT.items.length){toast('اختار أصناف القسم');return;}
    if(hasKg&&!(+DRAFT.total>0)){toast('حط تارجت الكيلو');return;}
    if(hasUn&&!(+DRAFT.totalUnits>0)){toast('حط تارجت الوحدات');return;}
  }
  const cfg=DRAFT.type==='sales'?{type:'sales',items:DRAFT.items.map(i=>({key:i.key,name:i.name,...(itemUnit(i)==='unit'?{u:'unit'}:{})})),...(hasKg?{total:+DRAFT.total}:{}),...(hasUn?{totalUnits:+DRAFT.totalUnits}:{})}:{type:'manual',kpis:DRAFT.kpis.filter(k=>k.name.trim())};
  if(DRAFT.pts>0)cfg.pts=DRAFT.pts;if(DRAFT.need>0)cfg.need=DRAFT.need;
  if(Array.isArray(DRAFT.members)){cfg.members=[...new Set(DRAFT.members.map(String))];await groupsUniq(m,key,cfg.members);}   // مجموعة مخصصة: الأعضاء
  (S.targets[m]||(S.targets[m]={}))[key]=cfg;save();DRAFT=null;TG.mode='view';render();
  if(await push('target',{month:m,dkey:key},cfg)!==false)toast('💾 اتحفظ التارجت');
}

// ---------- مجموعات التارجت المخصصة ----------
// المجموعة = اسم من عند مدير التشغيل + أعضاء (من أي قسم في الفرع) + تارجت زي القسم. العضو بياخد تارجت المجموعة بدل قسمه، ومجموعة واحدة بس لكل موظف
function newGroup(){
  const m=monthOf(DATE),br=TG.branch||salesBranches()[0];
  openModal(`<button class="x" onclick="closeModal()">✕</button><h2>➕ مجموعة تارجت مخصصة</h2><div class="small muted" style="margin-bottom:8px">فرع ${esc(br)}. اختار الاسم والأعضاء، وبعدين تحط التارجت زي أي قسم.</div>
    <label>اسم المجموعة<br><input class="inp" id="g_name" placeholder="مثلاً: فريق الشيكولاتة" style="width:100%"></label>
    <div class="small" style="margin:8px 0 4px">الأعضاء (من أي قسم في الفرع):</div>
    <input class="inp" id="g_q" placeholder="بحث بالاسم — * للبحث المتقدم" oninput="groupPickFilter()" style="width:100%;margin-bottom:6px">
    <div id="g_list" style="max-height:40vh;overflow:auto;border:1px solid var(--line);border-radius:8px;padding:6px">${groupPickHTML(m,br)}</div>
    <div class="row" style="margin-top:10px"><button class="btn pri" onclick="createGroup('${esc(br)}')">إنشاء وتحديد التارجت</button><button class="btn" onclick="closeModal()">إلغاء</button></div>`);
}
const groupPickHTML=(m,br,have=[])=>activeEmps().filter(e=>e.branch===br).sort((a,b)=>a.name.localeCompare(b.name)).map(e=>{const g=groupOfEmp(e,m);return `<label class="small" data-n="${esc(norm(e.name))}" style="display:flex;gap:6px;align-items:center;padding:3px 0"><input type="checkbox" class="g_pick" value="${esc(e.code)}" ${have.includes(String(e.code))?'checked':''}> ${esc(e.name)} <span class="muted">· ${esc(e.dept||'')}</span>${g?`<span class="badge b-purple">في ${esc(g.name)}</span>`:''}</label>`;}).join('');
function groupPickFilter(){const q=$('#g_q').value;document.querySelectorAll('#g_list label').forEach(l=>{l.style.display=!norm(q)||starMatch(q,l.dataset.n||'')?'flex':'none';});}
async function createGroup(br){
  const m=monthOf(DATE),name=($('#g_name').value||'').trim();const codes=[...document.querySelectorAll('.g_pick:checked')].map(x=>x.value);
  if(!name){toast('اكتب اسم المجموعة');return;}if(name.includes('|')){toast('الاسم مايكونش فيه |');return;}
  if(!codes.length){toast('اختار موظف واحد على الأقل');return;}
  const key=deptKey(br,name);if(S.targets[m]?.[key]){toast('الاسم ده موجود');return;}
  if(deptsOf(br).includes(name)){toast('الاسم ده نفس اسم قسم — اختار اسم تاني');return;}
  const taken=codes.filter(c=>groupOfEmp(emp(c),m));
  if(taken.length&&!await askConfirm(`${taken.length} موظف في مجموعة تانية — هيتنقلوا للمجموعة دي (مجموعة واحدة بس لكل موظف). كمّل؟`))return;
  await groupsUniq(m,key,codes);
  const cfg={type:'sales',items:[],members:codes};(S.targets[m]||(S.targets[m]={}))[key]=cfg;save();closeModal();
  TG.branch=br;TG.dept=name;TG.mode='edit';DRAFT=null;render();
  await push('target',{month:m,dkey:key},cfg);toast('👥 اتعملت المجموعة — حط التارجت وادوس حفظ');
}
// مجموعة واحدة بس لكل موظف: الأعضاء الجداد بيتشالوا من أي مجموعة تانية في نفس الشهر
async function groupsUniq(m,key,codes){
  const set=new Set(codes.map(String));
  for(const g of groupCfgs(m)){if(g.key===key)continue;const left=g.members.filter(c=>!set.has(c));
    if(left.length!==g.members.length){g.cfg.members=left;save();await push('target',{month:m,dkey:g.key},g.cfg);}}
}
function groupMembersHTML(){
  const m=monthOf(DATE),br=TG.branch;
  return `<div class="card" style="margin-bottom:10px;border-color:#cfc4ff;background:#faf8ff"><div class="sec-title" style="margin:0 0 6px"><b>👥 أعضاء المجموعة (${fmt(DRAFT.members.length)})</b><button class="btn sm red" onclick="deleteGroup()">🗑️ حذف المجموعة</button></div>
    <div class="chips" style="margin-bottom:6px">${DRAFT.members.map(c=>`<span class="chip on" style="cursor:default">${esc(emp(c)?.name||c)} <a style="cursor:pointer;margin-inline-start:4px" onclick="DRAFT.members=DRAFT.members.filter(x=>x!=='${esc(c)}');render()">✕</a></span>`).join('')||'<span class="small muted">مفيش أعضاء</span>'}</div>
    <select class="inp" id="g_add" onchange="if(this.value){DRAFT.members.push(this.value);render();}"><option value="">+ إضافة عضو…</option>${activeEmps().filter(e=>e.branch===br&&!DRAFT.members.includes(String(e.code))).sort((a,b)=>a.name.localeCompare(b.name)).map(e=>`<option value="${esc(e.code)}">${esc(e.name)} — ${esc(e.dept||'')}</option>`).join('')}</select></div>`;
}
async function deleteGroup(){
  const m=monthOf(DATE),key=deptKey(TG.branch,TG.dept);
  if(!await askConfirm(`حذف مجموعة «${TG.dept}»؟ أعضاؤها هيرجعوا لتارجت أقسامهم.`))return;
  delete S.targets[m][key];DRAFT=null;TG.dept='';TG.mode='view';save();render();await push('target',{month:m,dkey:key},null);toast('اتحذفت المجموعة');
}
// أول الشهر: مجموعات الشهر اللي فات بتتنسخ بضغطة (بالأعضاء والأصناف والتارجت الكلي) وتعدّل براحتك
function groupsLastMonthHint(m){
  const pm=prevMonth(m),mine=groupCfgs(m).length,prev=groupCfgs(pm).length;
  if(mine||!prev)return '';
  return `<button class="btn" onclick="copyGroupsLastMonth()">📋 انسخ مجموعات ${monthName(pm)} (${fmt(prev)})</button>`;
}
async function copyGroupsLastMonth(){
  const m=monthOf(DATE),pm=prevMonth(m);let src=groupCfgs(pm);
  if(!src.length&&LIVE){try{const r=await sbGet(`najm_targets?month=eq.${pm}&select=dkey,cfg`);(S.targets[pm]=Object.fromEntries(r.map(x=>[x.dkey,x.cfg])));src=groupCfgs(pm);}catch(e){}}
  if(!src.length){toast('مفيش مجموعات الشهر اللي فات');return;}
  for(const g of src){const cfg=JSON.parse(JSON.stringify(g.cfg));delete cfg.pts_done;(S.targets[m]||(S.targets[m]={}))[g.key]=cfg;await push('target',{month:m,dkey:g.key},cfg);}
  save();render();toast(`📋 اتنسخت ${src.length} مجموعة — راجع التارجت وعدّله`);
}
