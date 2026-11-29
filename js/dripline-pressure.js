(function(){
"use strict";
function solveDriplinePressureProfile(emitterCount,spacingM,diameterMm,frictionFactor,minorLossKPerSegment,inletPressureHeadM,nominalFlowLph,nominalPressureHeadM,pressureExponent,elevationRiseM,minPressureHead,maxPressureHead){
 const raw=[emitterCount,spacingM,diameterMm,frictionFactor,minorLossKPerSegment,inletPressureHeadM,nominalFlowLph,nominalPressureHeadM,pressureExponent,elevationRiseM];
 if(raw.some(v=>v===null||v===undefined||String(v).trim()===""))return null;
 const v=raw.map(Number),[n,spacing,dmm,f,k,pIn,qNom,pNom,x,elev]=v;
 const pMin=minPressureHead==null||String(minPressureHead).trim()===""?null:Number(minPressureHead);
 const pMax=maxPressureHead==null||String(maxPressureHead).trim()===""?null:Number(maxPressureHead);
 if(v.some(z=>!Number.isFinite(z))||!Number.isInteger(n)||n<2||n>5000||spacing<=0||dmm<=0||f<0||k<0||pIn<=0||qNom<=0||pNom<=0||x<0)return null;
 if((pMin===null)!==(pMax===null)||(pMin!==null&&(!Number.isFinite(pMin)||!Number.isFinite(pMax)||pMin<0||pMax<=pMin)))return null;
 const d=dmm/1000,area=Math.PI*d*d/4,g=9.80665,flows=Array(n).fill(qNom);
 let pressures=Array(n).fill(pIn),segmentFlows=Array(n-1).fill(0),converged=false,iterations=0;
 for(let iteration=0;iteration<500;iteration++){
  iterations=iteration+1;
  for(let i=0;i<n-1;i++){let sum=0;for(let j=i+1;j<n;j++)sum+=flows[j];segmentFlows[i]=sum;}
  const nextP=Array(n).fill(pIn);let cumulativeLoss=0;
  for(let i=1;i<n;i++){
   const q=segmentFlows[i-1]/3600000,velocity=q/area,vh=velocity*velocity/(2*g);
   cumulativeLoss+=(f*(spacing/d)+k)*vh;
   nextP[i]=pIn-cumulativeLoss-elev*(i/(n-1));
  }
  if(nextP.some(z=>!Number.isFinite(z)||z<=0))return null;
  const nextQ=nextP.map(p=>qNom*Math.pow(p/pNom,x));
  let delta=0;
  for(let i=0;i<n;i++){delta=Math.max(delta,Math.abs(nextQ[i]-flows[i]));flows[i]=.5*flows[i]+.5*nextQ[i];pressures[i]=nextP[i];}
  if(delta<1e-10){converged=true;break;}
 }
 for(let i=0;i<n-1;i++){let sum=0;for(let j=i+1;j<n;j++)sum+=flows[j];segmentFlows[i]=sum;}
 const emitters=pressures.map((pressureHeadM,i)=>({index:i+1,distanceM:i*spacing,pressureHeadM,flowLph:flows[i],withinCatalogPressureRange:pMin===null?null:pressureHeadM>=pMin&&pressureHeadM<=pMax}));
 const minFlowLph=Math.min(...flows),maxFlowLph=Math.max(...flows),minPressureHeadM=Math.min(...pressures),maxPressureHeadM=Math.max(...pressures);
 return {emitterCount:n,lengthM:(n-1)*spacing,totalFlowLph:flows.reduce((a,b)=>a+b,0),minFlowLph,maxFlowLph,flowUniformityRatio:minFlowLph/maxFlowLph,minPressureHeadM,maxPressureHeadM,totalPressureDropM:pIn-minPressureHeadM,segmentFlowsLph:segmentFlows,emitters,minimumCatalogPressureHeadM:pMin,maximumCatalogPressureHeadM:pMax,allEmittersWithinCatalogPressureRange:pMin===null?null:emitters.every(e=>e.withinCatalogPressureRange),iterations,converged};
}
globalThis.solveDriplinePressureProfile=solveDriplinePressureProfile;
if(typeof document!=="undefined"){
 document.addEventListener("DOMContentLoaded",function(){
  const hydro=document.getElementById("hydro");if(!hydro)return;
  const card=document.createElement("div");card.className="card";card.innerHTML=`
   <h3>تحلیل فشار و دبی در طول لترال قطره‌ای</h3>
   <p class="muted">مدل یک لترال مستقیم با قطره‌چکان‌های هم‌فاصله است. دبی هر قطره‌چکان تابع فشار محلی بوده و افت هر قطعه با دبی تجمعی خروجی‌های پایین‌دست و رابطه دارسی–ویسباخ محاسبه می‌شود. فقط یک لترال مستقل مدل می‌شود.</p>
   <div class="g3">
   <div><label>تعداد قطره‌چکان</label><input id="dripEmitterCount" type="number" min="2" step="1" placeholder="از نقشه"></div>
   <div><label>فاصله قطره‌چکان‌ها (m)</label><input id="dripEmitterSpacing" type="number" min="0" step=".01" placeholder="واقعی"></div>
   <div><label>قطر داخلی لترال (mm)</label><input id="dripPipeDiameter" type="number" min="0" step=".1" placeholder="دیتاشیت"></div>
   <div><label>ضریب اصطکاک دارسی f</label><input id="dripFrictionFactor" type="number" min="0" step=".001" placeholder="محاسبه معتبر"></div>
   <div><label>مجموع K هر قطعه</label><input id="dripMinorKPerSegment" type="number" min="0" step=".01" placeholder="اتصالات"></div>
   <div><label>هد فشار ورودی (m آب)</label><input id="dripInletPressureHead" type="number" min="0" step=".01" placeholder="اندازه‌گیری/طراحی"></div>
   <div><label>دبی نامی هر قطره‌چکان (L/h)</label><input id="dripNominalFlow" type="number" min="0" step=".01" placeholder="کاتالوگ"></div>
   <div><label>هد فشار مرجع دبی نامی (m)</label><input id="dripNominalPressureHead" type="number" min="0" step=".01" placeholder="کاتالوگ"></div>
   <div><label>نمای رابطه فشار–دبی x</label><input id="dripPressureExponent" type="number" min="0" step=".01" placeholder="منحنی سازنده"></div>
   <div><label>افزایش تراز انتهای لترال (m)</label><input id="dripElevationRise" type="number" step=".01" placeholder="نقشه‌برداری"></div>
   <div><label>حداقل فشار کاری (m، اختیاری)</label><input id="dripMinPressureHead" type="number" min="0" step=".01" placeholder="کاتالوگ"></div>
   <div><label>حداکثر فشار کاری (m، اختیاری)</label><input id="dripMaxPressureHead" type="number" min="0" step=".01" placeholder="کاتالوگ"></div>
   </div>
   <div class="toolbar"><button type="button" id="dripSolveBtn">حل فشار و دبی لترال</button><button type="button" class="btn-soft" id="dripCsvBtn">خروجی CSV</button></div><div id="driplineOutput"></div>
   <div class="notice">رابطه q=qₙ(P/Pₙ)^x باید از داده سازنده تعیین شود. حدود فشار فقط در صورت ورود هر دو حد کنترل می‌شوند. نسبت حداقل به حداکثر دبی، شاخص مقایسه‌ای ساده است و ضریب یکنواختی استاندارد مزرعه‌ای نیست. جبران فشار با منحنی اختصاصی مدل نشده است.</div>`;
  const section=hydro.querySelector(".pagehead");section?section.after(card):hydro.appendChild(card);
  const ids=["dripEmitterCount","dripEmitterSpacing","dripPipeDiameter","dripFrictionFactor","dripMinorKPerSegment","dripInletPressureHead","dripNominalFlow","dripNominalPressureHead","dripPressureExponent","dripElevationRise","dripMinPressureHead","dripMaxPressureHead"];
  const savedHydro=typeof activeProject!=="undefined"?activeProject?.hydroponics?.input:null;if(savedHydro)ids.forEach(id=>{const el=document.getElementById(id);if(el&&savedHydro[id]!==undefined&&savedHydro[id]!==null)el.value=savedHydro[id]});
  let last=null;
  const solve=()=>{const v=id=>document.getElementById(id).value;last=solveDriplinePressureProfile(...ids.map(v));const out=document.getElementById("driplineOutput");
   if(!last){out.innerHTML='<p class="status error">ورودی‌ها ناکافی یا نامعتبرند. تعداد حداقل ۲ و پارامترهای هندسی، فشار و دبی باید معتبر باشند؛ حدود فشار سازنده را هر دو وارد کنید یا هیچ‌کدام.</p>';return}
   const f=n=>Number(n).toLocaleString("fa-IR",{maximumFractionDigits:3});
   out.innerHTML='<div class="result"><table><tbody><tr><td>طول لترال</td><td>'+f(last.lengthM)+' m</td></tr><tr><td>دبی کل</td><td>'+f(last.totalFlowLph)+' L/h</td></tr><tr><td>فشار ابتدا / حداقل فشار</td><td>'+f(last.maxPressureHeadM)+' / '+f(last.minPressureHeadM)+' m آب</td></tr><tr><td>افت فشار</td><td>'+f(last.totalPressureDropM)+' m آب</td></tr><tr><td>دبی حداقل / حداکثر قطره‌چکان</td><td>'+f(last.minFlowLph)+' / '+f(last.maxFlowLph)+' L/h</td></tr><tr><td>نسبت حداقل به حداکثر دبی</td><td>'+f(last.flowUniformityRatio*100)+'%</td></tr><tr><td>همگرایی تکرار</td><td>'+(last.converged?'همگرا':'به حد تکرار رسید؛ بازبینی ورودی‌ها')+'</td></tr></tbody></table><div class="tablewrap"><table><thead><tr><th>قطره‌چکان</th><th>فاصله (m)</th><th>فشار (m)</th><th>دبی (L/h)</th><th>حد فشار سازنده</th></tr></thead><tbody>'+last.emitters.map(e=>'<tr><td>'+e.index+'</td><td>'+f(e.distanceM)+'</td><td>'+f(e.pressureHeadM)+'</td><td>'+f(e.flowLph)+'</td><td>'+(e.withinCatalogPressureRange===null?'—':e.withinCatalogPressureRange?'مجاز':'خارج از محدوده')+'</td></tr>').join('')+'</tbody></table></div></div>';
  };
  document.getElementById("dripSolveBtn").addEventListener("click",solve);
  document.getElementById("dripCsvBtn").addEventListener("click",()=>{if(!last){solve();if(!last)return}const rows=[["Emitter","Distance_m","Pressure_head_m","Flow_Lph"],...last.emitters.map(e=>[e.index,e.distanceM,e.pressureHeadM,e.flowLph])];const csv="\\ufeff"+rows.map(r=>r.map(x=>'"'+String(x).replace(/"/g,'""')+'"').join(",")).join("\\r\\n");const blob=new Blob([csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="SAHROUD_Dripline_Profile.csv";a.click();URL.revokeObjectURL(url)});
 });
}
})();