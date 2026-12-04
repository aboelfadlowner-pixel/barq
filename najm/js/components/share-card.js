// نجم أبو الفضل — شارك كارتك على حساباتك الشخصية: بيتحوّل لصورة PNG ويتبعت بمشاركة الموبايل (واتساب / إنستجرام / فيسبوك…) أو بينزل على الجهاز
const H2C_URL='https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
function loadH2C(){return new Promise((ok,no)=>{if(window.html2canvas)return ok(window.html2canvas);const s=document.createElement('script');s.src=H2C_URL;s.onload=()=>ok(window.html2canvas);s.onerror=()=>no(new Error('تعذّر تحميل أداة الصورة — اتأكد من النت'));document.head.appendChild(s);});}
async function shareCard(name,ovr){
  const el=document.querySelector('#main .fc, main .fc, .fc');if(!el){toast('الكارت مش ظاهر');return;}
  toast('⏳ بنجهّز صورة الكارت…');
  let blob,host;
  try{const h2c=await loadH2C();
    // بنصوّر نسخة كبيرة من الكارت (xl) بدل الصغيرة عشان الجودة
    host=document.createElement('div');host.style.cssText='position:fixed;left:-10000px;top:0;z-index:-1;padding:10px';const c=el.cloneNode(true);c.classList.remove('sm','lg');c.classList.add('xl');host.appendChild(c);document.body.appendChild(host);
    const cv=await h2c(c,{backgroundColor:null,scale:3,useCORS:true,logging:false});host.remove();blob=await new Promise(r=>cv.toBlob(r,'image/png'));}
  catch(e){host?.remove();toast('⚠️ '+(e.message||'مقدرناش نجهّز الصورة'));return;}
  await shareBlob(blob,ovr?`⭐ كارتي في نجم أبو الفضل — تقييم ${ovr}`:'⭐ كارتي في نجم أبو الفضل');
}
async function shareBlob(blob,text){
  if(!blob){toast('⚠️ مقدرناش نجهّز الصورة');return;}
  const file=new File([blob],'najm-card.png',{type:'image/png'});
  try{if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:'نجم أبو الفضل',text});return;}}
  catch(e){if(e&&e.name==='AbortError')return;}   // المستخدم قفل نافذة المشاركة
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  toast('📥 الصورة نزلت على جهازك — انشرها على حساباتك');
}
// ---------- لوحة الشرف: صورة منفصلة لكل شيفت في كل فرع (رجال اليوم المعلنين) ----------
function honorBoardList(d=DATE){
  const W=peekDay(d).winners||{};const out=[];
  for(const b of branches())for(const g of SHIFT_GROUPS){const codes=(W[`${b}|${g}`]||[]).map(emp).filter(Boolean);if(codes.length)out.push({b,g,list:codes});}
  return out;
}
// بيبعت أكتر من صورة مرة واحدة (مشاركة الموبايل)، ولو الجهاز مش بيدعم بينزّلهم واحدة واحدة
async function shareBlobs(items,text){
  const files=items.filter(x=>x.blob).map(x=>new File([x.blob],x.name,{type:'image/png'}));
  if(!files.length){toast('⚠️ مقدرناش نجهّز الصور');return;}
  try{if(navigator.canShare&&navigator.canShare({files})){await navigator.share({files,title:'نجم أبو الفضل',text});return;}}
  catch(e){if(e&&e.name==='AbortError')return;}
  for(const f of files){const a=document.createElement('a');a.href=URL.createObjectURL(f);a.download=f.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);await new Promise(r=>setTimeout(r,350));}
  toast(`📥 نزلت ${files.length} صور على جهازك — واحدة لكل شيفت`);
}
async function shareHonorBoard(){
  const L=honorBoardList(DATE);if(!L.length){toast('لسه مفيش رجل يوم معلن النهارده');return;}
  toast(`⏳ بنجهّز ${L.length>1?L.length+' صور':'الصورة'}…`);
  const items=[];let h2c;
  try{h2c=await loadH2C();}catch(e){toast('⚠️ '+(e.message||'مقدرناش نجهّز الصورة'));return;}
  for(const x of L){
    const host=document.createElement('div');host.style.cssText='position:fixed;left:-10000px;top:0;z-index:-1';
    host.innerHTML=`<div id="hb" dir="rtl" style="width:560px;padding:34px 28px;border-radius:26px;background:linear-gradient(160deg,#0c4a34,#0f6b4b 55%,#0a3b2a);color:#fff;font-family:inherit;text-align:center">
      <div style="font-size:32px;font-weight:900">🏆 لوحة الشرف — رجال اليوم</div><div style="opacity:.85;margin:4px 0 6px;font-size:18px">${esc(DATE)} · نجم أبو الفضل</div>
      <div style="margin:14px 0 4px;font-size:24px;font-weight:800;color:#ffd451">${esc(x.b)} — شيفت ${esc(GROUP_NAME[x.g]||x.g)}</div><div style="display:flex;flex-direction:column;align-items:center;gap:34px;margin-top:26px">${x.list.map(e=>futCard(e,'lg')).join('')}</div>
      <div style="margin-top:20px;opacity:.7;font-size:14px">⭐ نجم أبو الفضل</div></div>`;
    document.body.appendChild(host);
    try{const cv=await h2c(host.firstElementChild,{backgroundColor:null,scale:3,useCORS:true,logging:false});items.push({blob:await new Promise(r=>cv.toBlob(r,'image/png')),name:`najm-honor-${DATE}-${items.length+1}.png`});}
    catch(e){host.remove();toast('⚠️ '+(e.message||'مقدرناش نجهّز الصورة'));return;}
    host.remove();
  }
  await shareBlobs(items,`🏆 لوحة الشرف — رجال اليوم ${DATE} · نجم أبو الفضل`);
}
