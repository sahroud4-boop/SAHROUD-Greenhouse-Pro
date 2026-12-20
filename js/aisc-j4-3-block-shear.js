/* AISC 360-22 J4.3 limited block shear strength for documented connection paths.
 * Areas, Ubs, and connection force are evidence inputs; no connection geometry is inferred.
 */
(function(root){
 "use strict";
 const num=v=>{if(typeof v==="number")return Number.isFinite(v)?v:null;if(typeof v==="string"&&v.trim()!==""){const n=Number(v);return Number.isFinite(n)?n:null;}return null;};
 const pos=v=>{const n=num(v);return n!==null&&n>0;};
 const url=v=>{const s=String(v??"").trim();return s.startsWith("https://")||s.startsWith("http://");};
 const date=v=>{const s=String(v??"");if(s.length!==10||s[4]!=="-"||s[7]!=="-")return false;const d=new Date(s+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;};
 function assessAiscJ43BlockShear(input={}){
  const basis=input.designBasis||{},records=Array.isArray(input.blockShearInputs?.records)?input.blockShearInputs.records:[];
  const basisOK=basis.approval===false&&basis.reference==="AISC 360"&&String(basis.edition)==="2022"&&basis.clause==="J4.3"&&["LRFD","ASD"].includes(String(basis.method||""));
  if(!basisOK)return {status:"missing",connections:[],summary:{total:records.length,calculated:0,missing:records.length,designApproval:false},detail:"مبنای طراحی AISC 360-22 J4.3 و روش LRFD/ASD باید صریح و تأییدنشده ثبت شود.",designApproval:false};
  if(!records.length)return {status:"not_assessed",connections:[],summary:{total:0,calculated:0,missing:0,designApproval:false},detail:"هیچ هندسه اتصال و مسیر گسیختگی بلوکی ثبت نشده است؛ ظرفیت اتصالات محاسبه نشده است.",designApproval:false};
  const ids=new Set(),findings=[];
  for(const r of records){
   const id=String(r?.connectionId||"").trim(),issues=[];
   if(!id)issues.push("شناسه اتصال الزامی است");
   if(ids.has(id))issues.push("شناسه اتصال تکراری است");ids.add(id);
   if(r?.approval!==false)issues.push("approval باید false باشد");
   if(r?.designMethod!==basis.method)issues.push("روش طراحی رکورد با مبنای پروژه یکسان نیست");
   for(const k of ["connectionType","connectedElement","failurePathDescription","geometrySource","materialGrade","materialSource","demandSource"])if(!String(r?.[k]||"").trim())issues.push("شرح "+k+" ثبت نشده است");
   for(const k of ["geometrySourceUrl","materialSourceUrl","demandSourceUrl"])if(!url(r?.[k]))issues.push("URL معتبر "+k+" ثبت نشده است");
   for(const k of ["geometrySourceDate","materialSourceDate","demandSourceDate"])if(!date(r?.[k]))issues.push("تاریخ معتبر "+k+" ثبت نشده است");
   const Agv=num(r?.Agv_mm2),Anv=num(r?.Anv_mm2),Ant=num(r?.Ant_mm2),Fy=num(r?.Fy_MPa),Fu=num(r?.Fu_MPa),Ubs=num(r?.Ubs),Ru=num(r?.requiredStrength_N);
   if(!pos(Agv)||!pos(Anv)||!pos(Ant))issues.push("Agv، Anv و Ant باید از مسیرهای شکست مستند و مثبت باشند");
   if(pos(Agv)&&pos(Anv)&&Anv>Agv*(1+1e-9))issues.push("سطح خالص برشی Anv نمی‌تواند از سطح ناخالص برشی Agv بیشتر باشد");
   if(!pos(Fy)||!pos(Fu)||Fu<Fy)issues.push("Fy و Fu باید معتبر و مثبت باشند و Fu نباید کمتر از Fy باشد");
   if(Ubs!==1&&Ubs!==0.5)issues.push("Ubs فقط 1 برای تنش کششی یکنواخت یا 0.5 برای تنش غیریکنواخت است؛ انتخاب باید مستند باشد");
   if(!String(r?.UbsStressDistribution||"").trim())issues.push("توضیح توزیع تنش کششی برای انتخاب Ubs ثبت نشده است");
   if(!pos(Ru))issues.push("نیروی موردنیاز اتصال Ru باید از ترکیب بار و مسیر انتقال نیرو مستند باشد");
   if(issues.length){findings.push({connectionId:id||null,status:"missing",issues,designApproval:false});continue;}
   const shearRupture=0.60*Fu*Anv+Ubs*Fu*Ant;
   const shearYieldLimit=0.60*Fy*Agv+Ubs*Fu*Ant;
   const Rn=Math.min(shearRupture,shearYieldLimit),phi=0.75,omega=2.0;
   const available=basis.method==="LRFD"?phi*Rn:Rn/omega,utilization=Ru/available;
   if(![shearRupture,shearYieldLimit,Rn,available,utilization].every(Number.isFinite)||available<=0){findings.push({connectionId:id,status:"missing",issues:["خروجی عددی ظرفیت بلوکی نامعتبر است"],designApproval:false});continue;}
   findings.push({connectionId:id,status:"review",method:basis.method,Agv_mm2:Agv,Anv_mm2:Anv,Ant_mm2:Ant,Fy_MPa:Fy,Fu_MPa:Fu,Ubs,Ru_N:Ru,Rn_shearRupture_N:shearRupture,Rn_shearYieldLimit_N:shearYieldLimit,Rn_N:Rn,phi,omega,availableStrength_N:available,utilization,governingLimitState:shearRupture<=shearYieldLimit?"shear rupture term":"shear yielding limit",exceeded:utilization>1,capacitySource:"AISC 360-22 J4.3 Eq. J4-5",capacitySourceUrl:"https://www.aisc.org/aisc/publications/current-standards",designApproval:false,issues:["کنترل محدود گسیختگی بلوکی مسیر ثبت‌شده است؛ پیچ، جوش، لهیدگی، لغزش، پارگی لبه، خمش ورق، block shear مسیرهای جایگزین و ظرفیت کلی اتصال کنترل نشده‌اند."]});
  }
  const missing=findings.filter(x=>x.status==="missing"),review=findings.filter(x=>x.status==="review"),worst=review.reduce((a,b)=>!a||b.utilization>a.utilization?b:a,null);
  return {status:missing.length?"missing":review.length?"review":"not_assessed",connections:findings,summary:{total:findings.length,calculated:0,review:review.length,missing:missing.length,designApproval:false},governingConnection:worst?.connectionId??null,maxUtilization:worst?.utilization??null,detail:"اتصالات ثبت‌شده: "+findings.length+"؛ ظرفیت محدود J4.3 محاسبه‌شده برای مسیرهای مستند: "+review.length+"؛ داده ناقص: "+missing.length+"؛ تأیید طراحی: خیر.",designApproval:false};
 }
 function selfTest(){
  const basis={approval:false,reference:"AISC 360",edition:"2022",clause:"J4.3",method:"LRFD"};
  const rec={connectionId:"G1",approval:false,designMethod:"LRFD",connectionType:"bolted gusset",connectedElement:"gusset plate",failurePathDescription:"two shear planes and one perpendicular tension plane",geometrySource:"issued connection drawing C-01",geometrySourceUrl:"https://example.com/drawing",geometrySourceDate:"2026-01-01",materialGrade:"A36",materialSource:"mill certificate",materialSourceUrl:"https://example.com/material",materialSourceDate:"2026-01-01",demandSource:"governing load combination U1",demandSourceUrl:"https://example.com/calculation",demandSourceDate:"2026-01-01",Agv_mm2:2000,Anv_mm2:1600,Ant_mm2:800,Fy_MPa:345,Fu_MPa:450,Ubs:1,UbsStressDistribution:"uniform",requiredStrength_N:500000};
  const run=r=>assessAiscJ43BlockShear({designBasis:basis,blockShearInputs:{records:[r]}});
  const good=run(rec),badArea=run({...rec,Anv_mm2:2500}),badU=run({...rec,Ubs:0.8}),badApproval=run({...rec,approval:true});
  const checks=[{name:"J4-5 minimum nominal strength",passed:Math.abs(good.connections[0].Rn_N-Math.min(.6*450*1600+450*800,.6*345*2000+450*800))<1e-6},{name:"LRFD available strength",passed:Math.abs(good.connections[0].availableStrength_N-.75*good.connections[0].Rn_N)<1e-6},{name:"reject Anv greater than Agv",passed:badArea.connections[0].status==="missing"},{name:"reject unsupported Ubs",passed:badU.connections[0].status==="missing"},{name:"reject approval flag",passed:badApproval.connections[0].status==="missing"},{name:"no design approval",passed:good.designApproval===false}];
  return {passed:checks.every(x=>x.passed),summary:{total:checks.length,passed:checks.filter(x=>x.passed).length,failed:checks.filter(x=>!x.passed).length},checks};
 }
 root.SAHROUDAiscJ43BlockShear={assessAiscJ43BlockShear,selfTest};
 if(typeof module!=="undefined"&&module.exports)module.exports=root.SAHROUDAiscJ43BlockShear;
})(typeof globalThis!=="undefined"?globalThis:this);
