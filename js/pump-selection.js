(function(root){
"use strict";
function validateCurve(points,kind){
 if(!Array.isArray(points)||points.length<2)return {ok:false,error:"منحنی باید دست‌کم دو نقطه داشته باشد."};
 const clean=points.map((p,i)=>({q:Number(p?.q),v:Number(kind==="efficiency"?p?.eta:kind==="npshr"?p?.npshr:p?.h),i}));
 for(const p of clean){
  if(!Number.isFinite(p.q)||p.q<0||!Number.isFinite(p.v))return {ok:false,error:"همه مقادیر منحنی باید عددی و معتبر باشند."};
  if(kind==="efficiency"?(p.v<=0||p.v>1):kind==="npshr"?p.v<0:p.v<=0)return {ok:false,error:"هد و NPSHr باید معتبر و راندمان بین صفر و یک باشد."};
 }
 clean.sort((a,b)=>a.q-b.q);
 for(let i=1;i<clean.length;i++)if(clean[i].q<=clean[i-1].q)return {ok:false,error:"دبی نقاط منحنی باید یکتا و صعودی باشد."};
 return {ok:true,points:clean.map(p=>({q:p.q,v:p.v}))};
}
function interpolate(points,q){
 if(!Array.isArray(points)||points.length<2||q<points[0].q||q>points[points.length-1].q)return null;
 for(let i=1;i<points.length;i++)if(q<=points[i].q){
  const a=points[i-1],b=points[i],t=(q-a.q)/(b.q-a.q);
  return a.v+(b.v-a.v)*t;
 }
 return points[points.length-1].v;
}
function evaluatePumpOperatingPoint(pumpPoints,systemPoints,efficiencyPoints,npshrPoints,waterDensityKgM3){
 const pump=validateCurve(pumpPoints,"pump"),system=validateCurve(systemPoints,"system");
 if(!pump.ok)return {ok:false,status:"منحنی پمپ نامعتبر",error:pump.error};
 if(!system.ok)return {ok:false,status:"منحنی سیستم نامعتبر",error:system.error};
 const lo=Math.max(pump.points[0].q,system.points[0].q),hi=Math.min(pump.points.at(-1).q,system.points.at(-1).q);
 if(!(hi>lo))return {ok:false,status:"محدوده منحنی‌ها هم‌پوشانی ندارد",error:"محدوده دبی منحنی پمپ و سیستم مشترک نیست."};
 const knots=[lo,hi,...pump.points.filter(p=>p.q>lo&&p.q<hi).map(p=>p.q),...system.points.filter(p=>p.q>lo&&p.q<hi).map(p=>p.q)].sort((a,b)=>a-b);
 let bracket=null;
 for(let i=0;i<knots.length;i++){
  const q=knots[i],diff=interpolate(pump.points,q)-interpolate(system.points,q);
  if(Math.abs(diff)<1e-9){bracket={a:q,b:q};break}
  if(i&&bracket===null){
   const qa=knots[i-1],da=interpolate(pump.points,qa)-interpolate(system.points,qa);
   if(da*diff<0)bracket={a:qa,b:q};
  }
 }
 if(!bracket)return {ok:false,status:"نقطه کار در محدوده داده‌ها یافت نشد",error:"تقاطع منحنی پمپ و سیستم در محدوده دبی مشترک وجود ندارد؛ برون‌یابی انجام نشد."};
 let q=bracket.a;
 if(bracket.a!==bracket.b){
  let a=bracket.a,b=bracket.b,fa=interpolate(pump.points,a)-interpolate(system.points,a);
  for(let i=0;i<80;i++){q=(a+b)/2;const fm=interpolate(pump.points,q)-interpolate(system.points,q);if(Math.abs(fm)<1e-10||b-a<1e-9)break;if(fa*fm<=0)b=q;else{a=q;fa=fm}}
 }
 const head=interpolate(pump.points,q),eta=efficiencyPoints?interpolate(efficiencyPoints,q):null,npshr=npshrPoints?interpolate(npshrPoints,q):null;
 if(efficiencyPoints&&eta===null)return {ok:false,status:"منحنی راندمان خارج از دامنه",error:"نقطه کار بیرون از محدوده منحنی راندمان است؛ راندمان برون‌یابی نشد."};
 if(npshrPoints&&npshr===null)return {ok:false,status:"منحنی NPSHr خارج از دامنه",error:"نقطه کار بیرون از محدوده منحنی NPSHr است؛ برون‌یابی نشد."};
 const density=Number(waterDensityKgM3),hydraulicPowerKW=Number.isFinite(density)&&density>0?density*9.80665*(q/3600)*head/1000:null;
 return {ok:true,status:"نقطه کار درون محدوده منحنی‌ها یافت شد",flowM3h:q,headM:head,systemHeadM:interpolate(system.points,q),efficiency:eta,npshrM:npshr,hydraulicPowerKW,shaftPowerKW:eta&&hydraulicPowerKW!==null?hydraulicPowerKW/eta:null,pumpCurve:pump.points,systemCurve:system.points};
}
function buildSystemCurve(zoneModel,minHead,maxHead,samples,solver){
 const min=Number(minHead),max=Number(maxHead),n=Number(samples);
 if(!zoneModel||!Array.isArray(zoneModel.headerSegments)||!Array.isArray(zoneModel.laterals)||!Number.isFinite(min)||!Number.isFinite(max)||min<=0||max<=min||!Number.isInteger(n)||n<5||n>100||typeof solver!=="function")return {ok:false,error:"مدل زون، هد ابتدا/انتها و تعداد نمونه‌ها را بررسی کنید (۵ تا ۱۰۰)."};
 const points=[];
 for(let i=0;i<n;i++){
  const h=min+(max-min)*i/(n-1),r=solver({...zoneModel,sourcePressureHeadM:h});
  if(!r||!r.converged||!Number.isFinite(r.totalFlowM3h)||r.totalFlowM3h<0)return {ok:false,error:"حل هیدرولیکی زون در هد "+h.toFixed(3)+" m ناموفق یا غیرهمگرا شد؛ منحنی سیستم ساخته نشد."};
  points.push({q:r.totalFlowM3h,h});
 }
 points.sort((a,b)=>a.q-b.q);
 const unique=[];
 for(const p of points){
  if(unique.length&&Math.abs(p.q-unique[unique.length-1].q)<1e-8)return {ok:false,error:"دبی زون در چند هد یکسان به‌دست آمد؛ دامنه هد یا مدل شبکه را بازبینی کنید."};
  unique.push(p);
 }
 for(let i=1;i<unique.length;i++)if(unique[i].h<=unique[i-1].h)return {ok:false,error:"رابطه هد–دبی سیستم یکنواخت صعودی نیست؛ بررسی مدل شبکه لازم است."};
 return {ok:true,points:unique};
}
function applyEquipmentLossCurves(systemCurve,components,waterDensityKgM3){
 if(!Array.isArray(systemCurve)||systemCurve.length<2)return {ok:false,error:"منحنی پایه سیستم معتبر نیست."};
 if(!Array.isArray(components)||components.length<1)return {ok:false,error:"جدول تجهیزات باید دست‌کم یک مجموعه داشته باشد."};
 const density=Number(waterDensityKgM3);
 if(!Number.isFinite(density)||density<=0)return {ok:false,error:"برای تبدیل افت فشار تجهیزات به هد، چگالی مثبت و معتبر آب الزامی است."};
 const clean=[];
 for(let i=0;i<components.length;i++){
  const item=components[i]||{},name=String(item.name||"").trim(),source=String(item.source||"").trim(),count=Number(item.count);
  if(!name||!source||!Number.isInteger(count)||count<1||!Array.isArray(item.curve)||item.curve.length<2)
   return {ok:false,error:"تجهیز "+(i+1)+": نام، منبع کاتالوگ، تعداد صحیح مثبت و حداقل دو نقطه منحنی لازم است."};
  const curve=item.curve.map(p=>({qM3h:Number(p?.qM3h),pressureDropKPa:Number(p?.pressureDropKPa)}));
  for(let j=0;j<curve.length;j++){
   const point=curve[j];
   if(!Number.isFinite(point.qM3h)||point.qM3h<0||!Number.isFinite(point.pressureDropKPa)||point.pressureDropKPa<0)
    return {ok:false,error:"مقادیر دبی و افت فشار تجهیز "+name+" باید عددی و نامنفی باشند."};
   if(j&&point.qM3h<=curve[j-1].qM3h)return {ok:false,error:"دبی نقاط منحنی تجهیز "+name+" باید به ترتیب صعودی و یکتا باشد."};
  }
  clean.push({name,source,count,curve});
 }
 const points=[];
 for(const p of systemCurve){
  const q=Number(p.q),zoneHeadM=Number(p.h);
  if(!Number.isFinite(q)||q<0||!Number.isFinite(zoneHeadM))return {ok:false,error:"نقطه منحنی پایه سیستم نامعتبر است."};
  let totalPressureDropKPa=0;const equipment=[];
  for(const item of clean){
   const first=item.curve[0],last=item.curve[item.curve.length-1];
   if(q<first.qM3h||q>last.qM3h)return {ok:false,error:"دبی "+q.toFixed(3)+" m³/h خارج از دامنه منحنی کاتالوگ تجهیز «"+item.name+"» است؛ برون‌یابی انجام نشد."};
   let dp=null;
   for(let j=1;j<item.curve.length;j++)if(q<=item.curve[j].qM3h){
    const a=item.curve[j-1],b=item.curve[j],ratio=(q-a.qM3h)/(b.qM3h-a.qM3h);
    dp=a.pressureDropKPa+(b.pressureDropKPa-a.pressureDropKPa)*ratio;break;
   }
   if(dp===null)dp=last.pressureDropKPa;
   const total=dp*item.count;totalPressureDropKPa+=total;
   equipment.push({name:item.name,count:item.count,unitPressureDropKPa:dp,totalPressureDropKPa:total,source:item.source});
  }
  const equipmentLossHeadM=totalPressureDropKPa*1000/(density*9.80665);
  points.push({...p,q,zoneHeadM,equipmentPressureDropKPa:totalPressureDropKPa,equipmentLossHeadM,h:zoneHeadM+equipmentLossHeadM,equipment});
 }
 return {ok:true,points,components:clean};
}

root.SAHROUDPumpSelection={validateCurve,interpolate,evaluatePumpOperatingPoint,buildSystemCurve,applyEquipmentLossCurves};
if(typeof module!=="undefined"&&module.exports)module.exports=root.SAHROUDPumpSelection;
if(typeof document!=="undefined")document.addEventListener("DOMContentLoaded",function(){
 const hydro=document.getElementById("hydro");if(!hydro)return;
 const card=document.createElement("section");card.className="card";
 card.innerHTML='<h3>انتخاب پمپ و نقطه کار شبکه آبیاری</h3><p class="muted">منحنی واقعی پمپ و در صورت وجود منحنی راندمان و NPSHr را از کاتالوگ سازنده وارد کنید. منحنی سیستم از حل تکراری مدل زون چندلتراله در چند هد منبع ساخته می‌شود؛ مدل باید همگرا باشد. هیچ داده‌ای برون‌یابی نمی‌شود.</p>'+
 '<label>منحنی پمپ (JSON؛ دبی m³/h و هد m)</label><textarea id="pumpCurveJson" rows="5" dir="ltr" spellcheck="false" placeholder=\'[{"q":0,"h":32},{"q":5,"h":29},{"q":10,"h":23},{"q":15,"h":14}]\'></textarea>'+
 '<div class="g2"><div><label>منحنی راندمان (اختیاری؛ eta بین ۰ و ۱)</label><textarea id="pumpEfficiencyJson" rows="3" dir="ltr" spellcheck="false" placeholder=\'[{"q":2,"eta":0.45},{"q":8,"eta":0.72},{"q":14,"eta":0.58}]\'></textarea></div><div><label>منحنی NPSHr (اختیاری؛ m)</label><textarea id="pumpNpshrJson" rows="3" dir="ltr" spellcheck="false" placeholder=\'[{"q":2,"npshr":1.2},{"q":8,"npshr":2.1},{"q":14,"npshr":3.8}]\'></textarea></div></div>'+
 '<label>سازنده، مدل پمپ و مرجع دقیق کاتالوگ</label><input id="pumpCatalogSource" placeholder="سازنده / مدل / شماره منحنی یا صفحه کاتالوگ">'+
 '<label>چگالی آب (kg/m³؛ از دمای کار/داده معتبر)</label><input id="pumpWaterDensity" type="number" min="0.01" step=".1" placeholder="ورودی طراح؛ برای توان و تبدیل افت فشار تجهیزات"><label>منحنی افت فشار تجهیزات خط رانش (JSON؛ منحنی واقعی کاتالوگ)</label><textarea id="pumpEquipmentLossJson" rows="6" dir="ltr" spellcheck="false" placeholder="آرایه تجهیزات سری: name, count, source, curve[{qM3h, pressureDropKPa}]"></textarea><p class="muted">هر تجهیز/مجموعه سری باید منحنی افت فشار–دبی واقعی، تعداد و مرجع سازنده داشته باشد. برای بانک فیلترهای موازی، منحنی معادل کل بانک را وارد کنید. منحنی در هیچ نقطه‌ای برون‌یابی نمی‌شود.</p>'+
 '<div class="g3"><div><label>هد منبع حداقل (m)</label><input id="pumpSystemMinHead" type="number" min="0.01" step=".1" placeholder="هد پایین sweep"></div><div><label>هد منبع حداکثر (m)</label><input id="pumpSystemMaxHead" type="number" min="0.02" step=".1" placeholder="هد بالای sweep"></div><div><label>تعداد نمونه (۵ تا ۱۰۰)</label><input id="pumpSystemSamples" type="number" min="5" max="100" step="1" value="15"></div></div>'+
 '<div class="toolbar"><button type="button" id="pumpRunBtn">محاسبه منحنی سیستم و نقطه کار</button><button type="button" class="btn-soft" id="pumpCsvBtn">خروجی CSV منحنی‌ها</button></div><div id="pumpSelectionOutput"></div>'+
 '<div class="notice">این تحلیل به مدل هیدرولیکی زون خطی چندلتراله فعلی محدود است. هدر شاخه‌ای پیچیده، حلقه، افت فیلترها، شیرها و تجهیزات خط رانش در صورت ورود منحنی واقعی افت فشار–دبی سازنده به منحنی سیستم افزوده می‌شود؛ مسیرهای موازی باید به‌صورت منحنی معادل بانک تعریف شوند. NPSHr به‌تنهایی تأیید کاویتاسیون نیست؛ برای بررسی آن NPSHa معتبرِ مکش، تراز، فشار جو، دمای آب و افت خط مکش لازم است. توان محور فقط در صورت ورود منحنی راندمان گزارش می‌شود.</div>';
 hydro.appendChild(card);
 const $=id=>document.getElementById(id),saved=()=>{try{return typeof activeProject!=="undefined"?activeProject?.hydroponics?.input||{}:{}}catch(e){return {}}};
 const p=saved();for(const id of ["pumpCurveJson","pumpEfficiencyJson","pumpNpshrJson","pumpCatalogSource","pumpWaterDensity","pumpEquipmentLossJson","pumpSystemMinHead","pumpSystemMaxHead","pumpSystemSamples"])if(p[id]!==undefined&&$(id))$(id).value=p[id];
 let last=null,lastSystemCurve=null;
 function run(){
  const out=$("pumpSelectionOutput"),source=$("pumpCatalogSource").value.trim();
  if(!source){out.innerHTML='<p class="status error">مرجع کاتالوگ سازنده الزامی است.</p>';return null}
  let pump,eff=null,npsh=null,zone,equipment=null;
  try{pump=JSON.parse($("pumpCurveJson").value);if($("pumpEfficiencyJson").value.trim())eff=JSON.parse($("pumpEfficiencyJson").value);if($("pumpNpshrJson").value.trim())npsh=JSON.parse($("pumpNpshrJson").value);if($("pumpEquipmentLossJson").value.trim())equipment=JSON.parse($("pumpEquipmentLossJson").value);zone=JSON.parse($("zoneNetworkJson")?.value||"null")}catch(e){out.innerHTML='<p class="status error">JSON نامعتبر: '+String(e.message)+'</p>';return null}
  if(!zone){out.innerHTML='<p class="status error">ابتدا مدل زون چندلتراله را در بخش بالاتر ثبت کنید.</p>';return null}
  const vp=validateCurve(pump,"pump");if(!vp.ok){out.innerHTML='<p class="status error">'+vp.error+'</p>';return null}
  const ve=eff?validateCurve(eff,"efficiency"):null,vn=npsh?validateCurve(npsh,"npshr"):null;
  if(ve&&!ve.ok||vn&&!vn.ok){out.innerHTML='<p class="status error">'+(ve&&!ve.ok?ve.error:vn.error)+'</p>';return null}
  let sc=buildSystemCurve(zone,$("pumpSystemMinHead").value,$("pumpSystemMaxHead").value,$("pumpSystemSamples").value,root.solveDriplineZonePressure);
  if(!sc.ok){out.innerHTML='<p class="status error">'+sc.error+'</p>';return null}
  if(equipment){const withEquipment=applyEquipmentLossCurves(sc.points,equipment,$("pumpWaterDensity").value);if(!withEquipment.ok){out.innerHTML='<p class="status error">'+withEquipment.error+'</p>';return null}sc=withEquipment}
  lastSystemCurve=sc.points;last=evaluatePumpOperatingPoint(pump,sc.points,ve?.points||null,vn?.points||null,$("pumpWaterDensity").value);root.SAHROUDPumpSelectionLast=last;root.SAHROUDPumpSystemCurve=lastSystemCurve;
  const fmt=n=>Number(n).toLocaleString("fa-IR",{maximumFractionDigits:3});
  const rows=sc.points.map(x=>'<tr><td>'+fmt(x.q)+'</td><td>'+fmt(x.zoneHeadM??x.h)+'</td><td>'+fmt(x.equipmentLossHeadM??0)+'</td><td>'+fmt(x.h)+'</td></tr>').join("");
  if(!last.ok){out.innerHTML='<div class="result"><p class="status error">'+last.error+'</p><h4>منحنی سیستم محاسبه‌شده</h4><div class="tablewrap"><table><thead><tr><th>دبی (m³/h)</th><th>هد شبکه زون (m)</th><th>هد افت تجهیزات (m)</th><th>هد کل سیستم (m)</th></tr></thead><tbody>'+rows+'</tbody></table></div></div>';return null}
  const optional=(last.efficiency===null?'راندمان: منحنی وارد نشده':('راندمان: '+fmt(last.efficiency*100)+'%'))+' · '+(last.npshrM===null?'NPSHr: منحنی وارد نشده':'NPSHr: '+fmt(last.npshrM)+' m');
  out.innerHTML='<div class="result"><h4>نقطه کار محاسبه‌شده</h4><p><b>دبی: '+fmt(last.flowM3h)+' m³/h</b> · <b>هد: '+fmt(last.headM)+' m</b></p><p>'+optional+'</p><p>توان هیدرولیکی: '+(last.hydraulicPowerKW===null?'نامشخص؛ چگالی آب وارد نشده':fmt(last.hydraulicPowerKW)+' kW')+' · توان محور: '+(last.shaftPowerKW===null?'نامشخص؛ چگالی آب یا منحنی راندمان وارد نشده':fmt(last.shaftPowerKW)+' kW')+'</p><p class="muted">مرجع: '+source.replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]))+'</p><h4>منحنی سیستم</h4><div class="tablewrap"><table><thead><tr><th>دبی (m³/h)</th><th>هد منبع (m)</th></tr></thead><tbody>'+rows+'</tbody></table></div></div>';
  try{if(typeof activeProject!=="undefined"&&activeProject){activeProject.hydroponics=activeProject.hydroponics||{};activeProject.hydroponics.input=activeProject.hydroponics.input||{};for(const id of ["pumpCurveJson","pumpEfficiencyJson","pumpNpshrJson","pumpCatalogSource","pumpWaterDensity","pumpEquipmentLossJson","pumpSystemMinHead","pumpSystemMaxHead","pumpSystemSamples"])activeProject.hydroponics.input[id]=$(id).value; if(typeof saveProject==="function")saveProject()}}catch(e){}
  return last;
 }
 $("pumpRunBtn").addEventListener("click",run);
 $("pumpCsvBtn").addEventListener("click",()=>{if(!lastSystemCurve)return;const rows=[["Flow_m3h","ZoneHead_m","EquipmentLossHead_m","TotalSystemHead_m"],...lastSystemCurve.map(p=>[p.q,p.zoneHeadM??p.h,p.equipmentLossHeadM??0,p.h])];const csv="\uFEFF"+rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(",")).join("\r\n");const blob=new Blob([csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="SAHROUD_Pump_System_Curve.csv";a.click();URL.revokeObjectURL(url)});
});
})(typeof globalThis!=="undefined"?globalThis:this);
