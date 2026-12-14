(function(root){"use strict";
function buildRepresentativeStations(frameYs,selectedBays=[],requestedCount=5){
 if(!Array.isArray(frameYs)||frameYs.length<2||frameYs.some((y,i)=>!Number.isFinite(Number(y))||(i>0&&Number(y)<=Number(frameYs[i-1]))))throw new Error("مختصات قاب‌های طولی باید صعودی و معتبر باشند.");
 if(!Array.isArray(selectedBays)||selectedBays.some(b=>!Number.isInteger(b)||b<1||b>=frameYs.length)||new Set(selectedBays).size!==selectedBays.length)throw new Error("فهرست دهانه‌های مهاربندی انتخاب‌شده معتبر نیست.");
 const count=Math.min(frameYs.length,Math.max(2,Math.floor(Number(requestedCount)||5)));
 const mandatory=new Set([0,frameYs.length-1]);
 for(const bay of selectedBays){mandatory.add(bay-1);mandatory.add(bay);}
 if(mandatory.size>count)throw new Error("تعداد دهانه‌های مهاربندی انتخاب‌شده از ظرفیت مدل طولی بیشتر است؛ برای حفظ انطباق دقیق هندسی، تعداد دهانه‌های انتخابی را کاهش دهید یا مدل را با ظرفیت بالاتر حل‌گر اجرا کنید.");
 const chosen=new Set(mandatory);
 while(chosen.size<count){
  let best=-1,bestDistance=-1;
  for(let i=1;i<frameYs.length-1;i++){if(chosen.has(i))continue;let distance=Infinity;for(const j of chosen)distance=Math.min(distance,Math.abs(i-j));if(distance>bestDistance){bestDistance=distance;best=i;}}
  if(best<0)break;chosen.add(best);
 }
 return [...chosen].sort((a,b)=>a-b).map(index=>({frameIndex:index,y:Number(frameYs[index])}));
}
function mapSelectedBracingBays(frameYs,stationYs,selectedBays){
 if(!Array.isArray(frameYs)||!Array.isArray(stationYs)||stationYs.length<2||!Array.isArray(selectedBays))throw new Error("ورودی نگاشت دهانه‌های مهاربندی معتبر نیست.");
 const result=[];
 for(const bay of selectedBays){
  if(!Number.isInteger(bay)||bay<1||bay>=frameYs.length)throw new Error("شماره دهانه مهاربندی خارج از محدوده قاب‌ها است.");
  const i0=stationYs.findIndex(y=>Math.abs(Number(y)-Number(frameYs[bay-1]))<1e-8),i1=stationYs.findIndex(y=>Math.abs(Number(y)-Number(frameYs[bay]))<1e-8);
  if(i0<0||i1!==i0+1)throw new Error("دو انتهای دهانه مهاربندی "+bay+" در ایستگاه‌های نماینده حضور ندارند؛ مدل‌سازی دقیق این دهانه ممکن نیست.");
  result.push({bay,y0:Number(frameYs[bay-1]),y1:Number(frameYs[bay]),representativePanel:i0});
 }
 return {panels:[...new Set(result.map(x=>x.representativePanel))].sort((a,b)=>a-b),panelMap:result};
}
const api={buildRepresentativeStations,mapSelectedBracingBays};
root.SAHROUDGreenhouseLongitudinalStations=api;
if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
