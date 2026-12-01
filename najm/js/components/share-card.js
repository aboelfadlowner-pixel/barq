// نجم أبو الفضل — شارك كارتك على حساباتك الشخصية: بيتحوّل لصورة PNG ويتبعت بمشاركة الموبايل (واتساب / إنستجرام / فيسبوك…) أو بينزل على الجهاز
const H2C_URL='https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
function loadH2C(){return new Promise((ok,no)=>{if(window.html2canvas)return ok(window.html2canvas);const s=document.createElement('script');s.src=H2C_URL;s.onload=()=>ok(window.html2canvas);s.onerror=()=>no(new Error('تعذّر تحميل أداة الصورة — اتأكد من النت'));document.head.appendChild(s);});}
async function shareCard(name,ovr){
  const el=document.querySelector('#main .fc, main .fc, .fc');if(!el){toast('الكارت مش ظاهر');return;}
  toast('⏳ بنجهّز صورة الكارت…');
  let blob;
  try{const h2c=await loadH2C();const cv=await h2c(el,{backgroundColor:null,scale:3,useCORS:true,logging:false});blob=await new Promise(r=>cv.toBlob(r,'image/png'));}
  catch(e){toast('⚠️ '+(e.message||'مقدرناش نجهّز الصورة'));return;}
  if(!blob){toast('⚠️ مقدرناش نجهّز الصورة');return;}
  const file=new File([blob],`najm-card.png`,{type:'image/png'});
  const text=`⭐ كارتي في نجم أبو الفضل${ovr?` — تقييم ${ovr}`:''}`;
  try{if(navigator.canShare&&navigator.canShare({files:[file]})){await navigator.share({files:[file],title:'كارتي',text});return;}}
  catch(e){if(e&&e.name==='AbortError')return;}   // المستخدم قفل نافذة المشاركة
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=file.name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),4000);
  toast('📥 الصورة نزلت على جهازك — انشرها على حساباتك');
}
