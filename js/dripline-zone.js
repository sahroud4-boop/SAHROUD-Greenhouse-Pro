(function(){
"use strict";
function solveDriplineZonePressure(model){
 if(!model||typeof model!=="object"||!Array.isArray(model.headerSegments)||!Array.isArray(model.laterals)||!model.headerSegments.length||!model.laterals.length)return null;
 const source=Number(model.sourcePressureHeadM);
 if(!Number.isFinite(source)||source<=0)return null;
 const segments=model.headerSegments.map((s,i)=>{
  if(!s||typeof s!=="object")return null;
  const length=Number(s.lengthM),diameter=Number(s.diameterMm),f=Number(s.frictionFactor),k=Number(s.minorLossK),rise=Number(s.elevationRiseM??0);
  if(!Number.isFinite(length)||length<0||!Number.isFinite(diameter)||diameter<=0||!Number.isFinite(f)||f<0||!Number.isFinite(k)||k<0||!Number.isFinite(rise))return null;
  return {id:String(s.id??"").trim(),lengthM:length,diameterMm:diameter,frictionFactor:f,minorLossK:k,elevationRiseM:rise,index:i};
 });
 if(segments.some(s=>!s)||segments.some(s=>!s.id)||new Set(segments.map(s=>s.id)).size!==segments.length)return null;
 const ids=new Set();
 const laterals=model.laterals.map(l=>{
  if(!l||typeof l!=="object")return null;
  const id=String(l.id??"").trim(),tap=Number(l.tapIndex);
  if(!id||ids.has(id)||!Number.isInteger(tap)||tap<1||tap>segments.length)return null;
  ids.add(id);
  const vals=["emitterCount","spacingM","diameterMm","frictionFactor","minorLossKPerSegment","nominalFlowLph","nominalPressureHeadM","pressureExponent"].map(k=>Number(l[k]));
  if(vals.some(x=>!Number.isFinite(x)))return null;
  if(!Number.isInteger(vals[0])||vals[0]<2||vals[0]>5000||vals[1]<=0||vals[2]<=0||vals[3]<0||vals[4]<0||vals[5]<=0||vals[6]<=0||vals[7]<0)return null;
  const rise=Number(l.elevationRiseM??0),min=l.minPressureHead==null||l.minPressureHead===""?null:Number(l.minPressureHead),max=l.maxPressureHead==null||l.maxPressureHead===""?null:Number(l.maxPressureHead);
  if(!Number.isFinite(rise)||(min===null)!==(max===null)||(min!==null&&(!Number.isFinite(min)||!Number.isFinite(max)||min<0||max<=min)))return null;
  return {id,tapIndex:tap,emitterCount:vals[0],spacingM:vals[1],diameterMm:vals[2],frictionFactor:vals[3],minorLossKPerSegment:vals[4],nominalFlowLph:vals[5],nominalPressureHeadM:vals[6],pressureExponent:vals[7],elevationRiseM:rise,minPressureHead:min,maxPressureHead:max};
 });
 if(laterals.some(l=>!l))return null;
 let lateralResults=[],headerResults=[],converged=false,iterations=0;
 let previousFlows=Array(laterals.length).fill(0);
 for(let iter=0;iter<300;iter++){
  iterations=iter+1;
  const pressuresAtTap=Array(segments.length).fill(source),headerFlows=Array(segments.length).fill(0);
  for(let i=0;i<segments.length;i++){
   let flowLph=0;
   for(let j=0;j<laterals.length;j++)if(laterals[j].tapIndex>=i+1)flowLph+=previousFlows[j];
   headerFlows[i]=flowLph;
   const s=segments[i],q=flowLph/3600000,d=s.diameterMm/1000,area=Math.PI*d*d/4,velocity=q/area,vh=velocity*velocity/(2*9.80665);
   const loss=(s.frictionFactor*(s.lengthM/d)+s.minorLossK)*vh;
   pressuresAtTap[i]=(i===0?source:pressuresAtTap[i-1])-loss-s.elevationRiseM;
  }
  lateralResults=[];
  for(let j=0;j<laterals.length;j++){
   const l=laterals[j],p=pressuresAtTap[l.tapIndex-1];
   if(!Number.isFinite(p)||p<=0)return null;
   const r=globalThis.solveDriplinePressureProfile(l.emitterCount,l.spacingM,l.diameterMm,l.frictionFactor,l.minorLossKPerSegment,p,l.nominalFlowLph,l.nominalPressureHeadM,l.pressureExponent,l.elevationRiseM,l.minPressureHead,l.maxPressureHead);
   if(!r)return null;
   lateralResults.push({...r,id:l.id,tapIndex:l.tapIndex,inletPressureHeadM:p});
  }
  const flows=lateralResults.map(r=>r.totalFlowLph);
  let delta=0;
  for(let j=0;j<flows.length;j++)delta=Math.max(delta,Math.abs(flows[j]-previousFlows[j]));
  previousFlows=previousFlows.map((x,j)=>.5*x+.5*flows[j]);
  if(delta<1e-7){converged=true;break}
 }
 const pressuresAtTap=Array(segments.length).fill(source),headerFlows=Array(segments.length).fill(0);
 for(let i=0;i<segments.length;i++){
  let flow=0;for(let j=0;j<laterals.length;j++)if(laterals[j].tapIndex>=i+1)flow+=lateralResults[j].totalFlowLph;
  headerFlows[i]=flow;
  const s=segments[i],q=flow/3600000,d=s.diameterMm/1000,area=Math.PI*d*d/4,velocity=q/area,vh=velocity*velocity/(2*9.80665);
  const loss=(s.frictionFactor*(s.lengthM/d)+s.minorLossK)*vh;
  pressuresAtTap[i]=(i===0?source:pressuresAtTap[i-1])-loss-s.elevationRiseM;
 }
 const header=segments.map((s,i)=>{const q=headerFlows[i]/3600000,d=s.diameterMm/1000,area=Math.PI*d*d/4,velocity=q/area,vh=velocity*velocity/(2*9.80665);return {id:s.id,flowLph:headerFlows[i],velocityMs:velocity,majorLossM:s.frictionFactor*(s.lengthM/d)*vh,minorLossM:s.minorLossK*vh,pressureAtEndHeadM:pressuresAtTap[i],lengthM:s.lengthM}});
 const totalFlowLph=lateralResults.reduce((a,r)=>a+r.totalFlowLph,0);
 return {sourcePressureHeadM:source,totalFlowLph,totalFlowM3h:totalFlowLph/1000,headerSegments:header,laterals:lateralResults,minimumLateralInletPressureHeadM:Math.min(...lateralResults.map(x=>x.inletPressureHeadM)),maximumLateralInletPressureHeadM:Math.max(...lateralResults.map(x=>x.inletPressureHeadM)),minimumEmitterPressureHeadM:Math.min(...lateralResults.map(x=>x.minPressureHeadM)),maximumEmitterPressureHeadM:Math.max(...lateralResults.map(x=>x.maxPressureHeadM)),allCatalogPressureRangesSatisfied:lateralResults.some(x=>x.allEmittersWithinCatalogPressureRange===false)?false:lateralResults.every(x=>x.allEmittersWithinCatalogPressureRange===true)?true:null,converged,iterations};
}
globalThis.solveDriplineZonePressure=solveDriplineZonePressure;
if(typeof document!=="undefined")document.addEventListener("DOMContentLoaded",function(){
 const hydro=document.getElementById("hydro");if(!hydro)return;
 const card=document.createElement("div");card.className="card";
 card.innerHTML=`<h3>تحلیل زون چندلتراله و هدر مشترک</h3>
 <p class="muted">این ماژول یک هدر خطی و چند لترال مستقل متصل به نقاط برداشت را به‌صورت تکراری حل می‌کند. دبی لترال‌ها از فشار محلی و رابطه فشار–دبی قطره‌چکان به‌دست می‌آید؛ افت هدر با مجموع دبی پایین‌دست هر قطعه محاسبه می‌شود. شبکه حلقوی، هدرهای شاخه‌ای چندمسیره، شیر و فیلتر در این مدل نیستند.</p>
 <label>مدل زون (JSON)</label><textarea id="zoneNetworkJson" rows="14" dir="ltr" style="text-align:left;font-family:monospace" spellcheck="false" placeholder='{"sourcePressureHeadM":20,"headerSegments":[{"id":"H1","lengthM":20,"diameterMm":50,"frictionFactor":0.025,"minorLossK":1,"elevationRiseM":0},{"id":"H2","lengthM":20,"diameterMm":40,"frictionFactor":0.025,"minorLossK":1,"elevationRiseM":0}],"laterals":[{"id":"L1","tapIndex":1,"emitterCount":20,"spacingM":0.3,"diameterMm":16,"frictionFactor":0.03,"minorLossKPerSegment":0.1,"nominalFlowLph":2,"nominalPressureHeadM":10,"pressureExponent":0.5,"elevationRiseM":0},{"id":"L2","tapIndex":2,"emitterCount":20,"spacingM":0.3,"diameterMm":16,"frictionFactor":0.03,"minorLossKPerSegment":0.1,"nominalFlowLph":2,"nominalPressureHeadM":10,"pressureExponent":0.5,"elevationRiseM":0}]}'></textarea>
 <div class="toolbar"><button type="button" id="zoneExampleBtn" class="btn-soft">نمونه آموزشی</button><button type="button" id="zoneSolveBtn">حل زون چندلتراله</button><button type="button" id="zoneCsvBtn" class="btn-soft">خروجی CSV</button></div><div id="zoneNetworkOutput"></div>
 <div class="notice">تمام قطرها، ضرایب f و K، فشار منبع، شیب ارتفاعی و مشخصات قطره‌چکان باید از نقشه، اندازه‌گیری یا کاتالوگ واقعی وارد شوند. نمونه آموزشی فقط برای آزمون عملکرد است. نتایج به یک هدر خطی با برداشت‌های متوالی محدود است و جایگزین تحلیل شبکه کامل یا طراحی نهایی پمپ نیست.</div>`;
 hydro.appendChild(card);
 const example={sourcePressureHeadM:20,headerSegments:[{id:"H1",lengthM:20,diameterMm:50,frictionFactor:.025,minorLossK:1,elevationRiseM:0},{id:"H2",lengthM:20,diameterMm:40,frictionFactor:.025,minorLossK:1,elevationRiseM:0}],laterals:[{id:"L1",tapIndex:1,emitterCount:20,spacingM:.3,diameterMm:16,frictionFactor:.03,minorLossKPerSegment:.1,nominalFlowLph:2,nominalPressureHeadM:10,pressureExponent:.5,elevationRiseM:0},{id:"L2",tapIndex:2,emitterCount:20,spacingM:.3,diameterMm:16,frictionFactor:.03,minorLossKPerSegment:.1,nominalFlowLph:2,nominalPressureHeadM:10,pressureExponent:.5,elevationRiseM:0}]};
 const area=document.getElementById("zoneNetworkJson");if(typeof activeProject!=="undefined"&&activeProject?.hydroponics?.input?.zoneNetworkJson)area.value=activeProject.hydroponics.input.zoneNetworkJson;
 let last=null;
 const solve=()=>{let model;try{model=JSON.parse(area.value)}catch(e){document.getElementById("zoneNetworkOutput").innerHTML='<p class="status error">JSON نامعتبر: '+String(e.message)+'</p>';last=null;return null}
  last=solveDriplineZonePressure(model);const out=document.getElementById("zoneNetworkOutput");
  if(!last){out.innerHTML='<p class="status error">مدل نامعتبر یا فشار در یک نقطه غیرمثبت است. ساختار هدر، tapIndex، قطرها، طول‌ها، ضرایب و مشخصات قطره‌چکان‌ها را بررسی کنید.</p>';return null}
  const f=n=>Number(n).toLocaleString("fa-IR",{maximumFractionDigits:3});
  out.innerHTML='<div class="result"><h4>خلاصه زون</h4><p>دبی کل: <b>'+f(last.totalFlowLph)+' L/h ('+f(last.totalFlowM3h)+' m³/h)</b> · فشار ورودی هدر: <b>'+f(last.sourcePressureHeadM)+' m</b></p><p>فشار ورودی لترال‌ها: '+f(last.minimumLateralInletPressureHeadM)+' تا '+f(last.maximumLateralInletPressureHeadM)+' m آب · حداقل فشار خروجی قطره‌چکان‌ها: '+f(last.minimumEmitterPressureHeadM)+' m آب</p><p>وضعیت همگرایی: <b>'+(last.converged?'همگرا':'به حد تکرار رسید؛ ورودی‌ها بازبینی شوند')+'</b> · حدود فشار کاتالوگ: '+(last.allCatalogPressureRangesSatisfied===null?'حدود وارد نشده':last.allCatalogPressureRangesSatisfied?'همه خروجی‌ها در محدوده‌اند':'حداقل یک خروجی خارج از محدوده است')+'</p><h4>هدر مشترک</h4><div class="tablewrap"><table><thead><tr><th>قطعه</th><th>دبی (L/h)</th><th>سرعت (m/s)</th><th>افت عمده (m)</th><th>افت موضعی (m)</th><th>فشار انتها (m)</th></tr></thead><tbody>'+last.headerSegments.map(s=>'<tr><td>'+s.id+'</td><td>'+f(s.flowLph)+'</td><td>'+f(s.velocityMs)+'</td><td>'+f(s.majorLossM)+'</td><td>'+f(s.minorLossM)+'</td><td>'+f(s.pressureAtEndHeadM)+'</td></tr>').join('')+'</tbody></table></div><h4>لترال‌ها</h4><div class="tablewrap"><table><thead><tr><th>لترال</th><th>محل اتصال</th><th>فشار ورودی (m)</th><th>دبی (L/h)</th><th>حداقل فشار قطره‌چکان (m)</th><th>نسبت حداقل/حداکثر دبی</th></tr></thead><tbody>'+last.laterals.map(l=>'<tr><td>'+l.id+'</td><td>'+l.tapIndex+'</td><td>'+f(l.inletPressureHeadM)+'</td><td>'+f(l.totalFlowLph)+'</td><td>'+f(l.minPressureHeadM)+'</td><td>'+f(l.flowUniformityRatio*100)+'%</td></tr>').join('')+'</tbody></table></div></div>';
  return last;
 };
 document.getElementById("zoneExampleBtn").addEventListener("click",()=>{area.value=JSON.stringify(example,null,2);if(typeof activeProject!=="undefined"&&activeProject){activeProject.hydroponics=activeProject.hydroponics||{};activeProject.hydroponics.input=activeProject.hydroponics.input||{};activeProject.hydroponics.input.zoneNetworkJson=area.value}});
 document.getElementById("zoneSolveBtn").addEventListener("click",solve);
 document.getElementById("zoneCsvBtn").addEventListener("click",()=>{if(!last){solve();if(!last)return}const rows=[["Type","ID","TapIndex","SegmentOrEmitter","Flow_Lph","PressureHead_m","Velocity_m_s"],...last.headerSegments.map(s=>["Header",s.id,"",s.id,s.flowLph,s.pressureAtEndHeadM,s.velocityMs]),...last.laterals.flatMap(l=>l.emitters.map(e=>["Lateral",l.id,l.tapIndex,e.index,e.flowLph,e.pressureHeadM,""]))];const csv="\uFEFF"+rows.map(r=>r.map(x=>'"'+String(x??"").replace(/"/g,'""')+'"').join(",")).join("\r\n");const blob=new Blob([csv],{type:"text/csv;charset=utf-8"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download="SAHROUD_Drip_Zone_Profile.csv";a.click();URL.revokeObjectURL(url)});
});
})();