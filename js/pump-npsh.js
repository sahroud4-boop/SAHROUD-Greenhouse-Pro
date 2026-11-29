(function(root){
"use strict";
const G=9.80665;
function waterVaporPressureKPa(tempC){
 const t=Number(tempC);
 if(!Number.isFinite(t)||t<1||t>100)return null;
 const mmHg=Math.pow(10,8.07131-1730.63/(233.426+t));
 return mmHg*0.133322368;
}
function calculatePumpNPSH(input){
 if(!input||typeof input!=="object")return {ok:false,error:"ورودی‌های تحلیل مکش نامعتبر است."};
 const v={flowM3h:Number(input.flowM3h),atmosphericPressureKPa:Number(input.atmosphericPressureKPa),waterTemperatureC:Number(input.waterTemperatureC),staticSuctionHeadM:Number(input.staticSuctionHeadM),suctionLengthM:Number(input.suctionLengthM),suctionDiameterMm:Number(input.suctionDiameterMm),frictionFactor:Number(input.frictionFactor),minorLossK:Number(input.minorLossK),waterDensityKgM3:Number(input.waterDensityKgM3),npshrM:input.npshrM==null||input.npshrM===""?null:Number(input.npshrM),safetyMarginM:input.safetyMarginM==null||input.safetyMarginM===""?null:Number(input.safetyMarginM)};
 if(!Number.isFinite(v.flowM3h)||v.flowM3h<=0||!Number.isFinite(v.atmosphericPressureKPa)||v.atmosphericPressureKPa<=0||!Number.isFinite(v.waterTemperatureC)||v.waterTemperatureC<1||v.waterTemperatureC>100||!Number.isFinite(v.staticSuctionHeadM)||!Number.isFinite(v.suctionLengthM)||v.suctionLengthM<0||!Number.isFinite(v.suctionDiameterMm)||v.suctionDiameterMm<=0||!Number.isFinite(v.frictionFactor)||v.frictionFactor<0||!Number.isFinite(v.minorLossK)||v.minorLossK<0||!Number.isFinite(v.waterDensityKgM3)||v.waterDensityKgM3<=0)return {ok:false,error:"دبی، فشار مطلق جو، دما (۱ تا ۱۰۰°C)، چگالی، قطر، طول و ضرایب خط مکش را بررسی کنید."};
 if(v.npshrM!==null&&(!Number.isFinite(v.npshrM)||v.npshrM<0))return {ok:false,error:"NPSHr باید صفر یا مثبت باشد."};
 if(v.safetyMarginM!==null&&(!Number.isFinite(v.safetyMarginM)||v.safetyMarginM<0))return {ok:false,error:"حاشیه ایمنی باید صفر یا مثبت باشد."};
 const vaporPressureKPa=waterVaporPressureKPa(v.waterTemperatureC);
 if(vaporPressureKPa===null||v.atmosphericPressureKPa<=vaporPressureKPa)return {ok:false,error:"فشار مطلق جو باید از فشار بخار آب در دمای واردشده بیشتر باشد."};
 const d=v.suctionDiameterMm/1000,area=Math.PI*d*d/4,velocity=(v.flowM3h/3600)/area,velocityHead=velocity*velocity/(2*G);
 const majorLossM=v.frictionFactor*(v.suctionLengthM/d)*velocityHead,minorLossM=v.minorLossK*velocityHead,totalSuctionLossM=majorLossM+minorLossM;
 const atmosphericHeadM=v.atmosphericPressureKPa*1000/(v.waterDensityKgM3*G),vaporHeadM=vaporPressureKPa*1000/(v.waterDensityKgM3*G);
 const npshaM=atmosphericHeadM+v.staticSuctionHeadM-vaporHeadM-totalSuctionLossM;
 if(!Number.isFinite(npshaM)||npshaM<=0)return {ok:false,error:"NPSHa محاسبه‌شده صفر یا منفی است؛ شرایط مکش یا ورودی‌ها باید فوراً بازبینی شوند.",npshaM,velocityMs:velocity,totalSuctionLossM,vaporPressureKPa};
 const differenceM=v.npshrM===null?null:npshaM-v.npshrM;
 const requiredWithMarginM=v.npshrM===null||v.safetyMarginM===null?null:v.npshrM+v.safetyMarginM;
 const marginSatisfied=requiredWithMarginM===null?null:npshaM>=requiredWithMarginM;
 return {ok:true,flowM3h:v.flowM3h,atmosphericPressureKPa:v.atmosphericPressureKPa,waterTemperatureC:v.waterTemperatureC,waterDensityKgM3:v.waterDensityKgM3,vaporPressureKPa,atmosphericHeadM,vaporHeadM,staticSuctionHeadM:v.staticSuctionHeadM,velocityMs:velocity,majorLossM,minorLossM,totalSuctionLossM,npshaM,npshrM:v.npshrM,differenceM,safetyMarginM:v.safetyMarginM,requiredWithMarginM,marginSatisfied};
}
root.SAHROUDPumpNPSH={waterVaporPressureKPa,calculatePumpNPSH};
if(typeof module!=="undefined"&&module.exports)module.exports=root.SAHROUDPumpNPSH;
if(typeof document!=="undefined")document.addEventListener("DOMContentLoaded",function(){
 const hydro=document.getElementById("hydro");if(!hydro)return;
 const card=document.createElement("section");card.className="card";
 card.innerHTML='<h3>بررسی مکش پمپ و NPSH در ورودی پمپ</h3><p class="muted">NPSHa برای مخزن باز با فشار سطح آزاد برابر فشار مطلق جو محاسبه می‌شود. هد استاتیک مثبت یعنی سطح آب بالاتر از محور پمپ و منفی یعنی پایین‌تر از آن. افت مکش از رابطه Darcy–Weisbach و ضریب افت موضعی K محاسبه می‌شود.</p>'+
 '<div class="g3"><div><label>دبی پمپ (m³/h)</label><input id="pumpNpshFlow" type="number" min="0.001" step=".01" placeholder="دبی نقطه کار"></div><div><label>فشار مطلق جو (kPa abs)</label><input id="pumpNpshAtmosphere" type="number" min="1" step=".01" placeholder="اندازه‌گیری/ایستگاه معتبر"></div><div><label>دمای آب (°C؛ ۱ تا ۱۰۰)</label><input id="pumpNpshWaterTemp" type="number" min="1" max="100" step=".1" placeholder="دمای واقعی آب"></div>'+
 '<div><label>هد استاتیک مکش (m)</label><input id="pumpNpshStaticHead" type="number" step=".01" placeholder="مثبت: سطح آب بالاتر از پمپ"></div><div><label>طول خط مکش (m)</label><input id="pumpNpshSuctionLength" type="number" min="0" step=".1" placeholder="طول واقعی"></div><div><label>قطر داخلی خط مکش (mm)</label><input id="pumpNpshSuctionDiameter" type="number" min=".1" step=".1" placeholder="قطر داخلی واقعی"></div>'+
 '<div><label>ضریب اصطکاک Darcy (f)</label><input id="pumpNpshFriction" type="number" min="0" step=".001" placeholder="از محاسبه/مرجع"></div><div><label>مجموع ضریب افت موضعی K</label><input id="pumpNpshMinorK" type="number" min="0" step=".1" placeholder="زانو، شیر، صافی و ورودی"></div><div><label>چگالی آب (kg/m³)</label><input id="pumpNpshDensity" type="number" min=".1" step=".1" placeholder="داده معتبر آب"></div>'+
 '<div><label>NPSHr پمپ در نقطه کار (m؛ اختیاری)</label><input id="pumpNpshRequired" type="number" min="0" step=".01" placeholder="از منحنی سازنده"></div><div><label>حاشیه ایمنی موردنیاز (m؛ اختیاری)</label><input id="pumpNpshSafetyMargin" type="number" min="0" step=".01" placeholder="طبق سازنده/معیار پروژه"></div></div>'+
 '<div class="toolbar"><button type="button" id="pumpNpshFillBtn" class="btn-soft">برداشت دبی و NPSHr از نقطه کار پمپ</button><button type="button" id="pumpNpshRunBtn">محاسبه NPSHa</button></div><div id="pumpNpshOutput"></div>'+
 '<div class="notice">این محاسبه برای منبع باز و سطح آزاد در فشار جو است. مخزن تحت فشار، مکش چندمنبعه، ضربه قوچ و جریان گذرا مدل نشده‌اند. فشار جو باید فشار مطلق محلی در شرایط واقعی باشد؛ فشار گیج قابل جایگزینی مستقیم نیست. فشار بخار آب با رابطه Antoine در بازه ۱ تا ۱۰۰°C محاسبه می‌شود. NPSHr باید از منحنی سازنده در همان دبی و سرعت دورانی وارد شود. حاشیه ایمنی عمومی فرض نمی‌شود؛ اگر وارد نشود، نرم‌افزار فقط اختلاف NPSHa−NPSHr را گزارش می‌کند.</div>';
 hydro.appendChild(card);
 const $=id=>document.getElementById(id);
 const saved=()=>{try{return typeof activeProject!=="undefined"?activeProject?.hydroponics?.input||{}:{}}catch(e){return {}}};
 const p=saved(),ids=["pumpNpshFlow","pumpNpshAtmosphere","pumpNpshWaterTemp","pumpNpshStaticHead","pumpNpshSuctionLength","pumpNpshSuctionDiameter","pumpNpshFriction","pumpNpshMinorK","pumpNpshRequired","pumpNpshSafetyMargin"];
 for(const id of ids)if(p[id]!==undefined&&$(id))$(id).value=p[id];
 if(p.pumpWaterDensity!==undefined&&$("pumpNpshDensity"))$("pumpNpshDensity").value=p.pumpWaterDensity;
 let last=null;
 $("pumpNpshFillBtn").addEventListener("click",()=>{
  const op=root.SAHROUDPumpSelectionLast;
  if(!op||!op.ok){$("pumpNpshOutput").innerHTML='<p class="status error">ابتدا نقطه کار پمپ را در ماژول بالاتر محاسبه کنید یا دبی را دستی وارد کنید.</p>';return}
  $("pumpNpshFlow").value=op.flowM3h;
  if(op.npshrM!==null&&op.npshrM!==undefined)$("pumpNpshRequired").value=op.npshrM;
  if($("pumpWaterDensity")?.value)$("pumpNpshDensity").value=$("pumpWaterDensity").value;
 });
 $("pumpNpshRunBtn").addEventListener("click",()=>{
  const result=calculatePumpNPSH({flowM3h:$("pumpNpshFlow").value,atmosphericPressureKPa:$("pumpNpshAtmosphere").value,waterTemperatureC:$("pumpNpshWaterTemp").value,staticSuctionHeadM:$("pumpNpshStaticHead").value,suctionLengthM:$("pumpNpshSuctionLength").value,suctionDiameterMm:$("pumpNpshSuctionDiameter").value,frictionFactor:$("pumpNpshFriction").value,minorLossK:$("pumpNpshMinorK").value,waterDensityKgM3:$("pumpNpshDensity").value,npshrM:$("pumpNpshRequired").value,safetyMarginM:$("pumpNpshSafetyMargin").value});
  last=result;const out=$("pumpNpshOutput"),fmt=n=>Number(n).toLocaleString("fa-IR",{maximumFractionDigits:3});
  if(!result.ok){out.innerHTML='<p class="status error">'+result.error+'</p>';return}
  const status=result.marginSatisfied===null?(result.differenceM===null?"NPSHr ثبت نشده؛ فقط NPSHa محاسبه شد":(result.differenceM>=0?"NPSHa از NPSHr بیشتر است":"NPSHa از NPSHr کمتر است")):(result.marginSatisfied?"حاشیه ایمنی ورودی تأمین شده است":"حاشیه ایمنی ورودی تأمین نشده است");
  out.innerHTML='<div class="result"><h4>نتیجه تحلیل مکش</h4><p><b>NPSHa = '+fmt(result.npshaM)+' m</b></p><p>فشار بخار: '+fmt(result.vaporPressureKPa)+' kPa · سرعت خط مکش: '+fmt(result.velocityMs)+' m/s</p><p>افت عمده: '+fmt(result.majorLossM)+' m · افت موضعی: '+fmt(result.minorLossM)+' m · کل افت مکش: '+fmt(result.totalSuctionLossM)+' m</p><p>NPSHr: '+(result.npshrM===null?"ثبت نشده":fmt(result.npshrM)+" m")+' · اختلاف NPSHa−NPSHr: '+(result.differenceM===null?"نامشخص":fmt(result.differenceM)+" m")+'</p><p><b>'+status+'</b></p></div>';
  try{if(typeof activeProject!=="undefined"&&activeProject){activeProject.hydroponics=activeProject.hydroponics||{};activeProject.hydroponics.input=activeProject.hydroponics.input||{};for(const id of ids)activeProject.hydroponics.input[id]=$(id).value;activeProject.hydroponics.input.pumpWaterDensity=$("pumpNpshDensity").value;if(typeof saveProject==="function")saveProject()}}catch(e){}
 });
});
})(typeof globalThis!=="undefined"?globalThis:this);
