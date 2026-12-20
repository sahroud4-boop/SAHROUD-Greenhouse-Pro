/* AISC 360-22 H1.2 tension + flexure interaction.
 * H1-1a/H1-1b use Chapter D tensile strength and Chapter F flexural strength.
 * H1-2 is an optional Cb multiplier, NOT a separate interaction equation.
 * The module requires concurrent, same-combination station demands and documented capacities.
 */
(function(root){
 "use strict";
 const num=v=>{if(typeof v==="number")return Number.isFinite(v)?v:null;if(typeof v==="string"&&v.trim()!==""){const n=Number(v);return Number.isFinite(n)?n:null;}return null;};
 const pos=v=>{const n=num(v);return n!==null&&n>0;};
 const url=v=>{const s=String(v??"").trim();return s.startsWith("https://")||s.startsWith("http://");};
 const date=v=>{const s=String(v??"");if(s.length!==10||s[4]!=="-"||s[7]!=="-")return false;const d=new Date(s+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;};
 function assessAiscH1TensionFlexure(input={}){
  const tension=input.tensionDesign||{}, members=Array.isArray(tension.members)?tension.members:[], records=Array.isArray(input.evidence?.records)?input.evidence.records:[], basis=input.demandBasis||{};
  const basisOK=basis.approval===false&&["LRFD","ASD"].includes(String(basis.method||""))&&String(basis.reference||"").trim()&&String(basis.edition||"").trim()&&String(basis.clause||"").trim();
  if(!basisOK)return {status:"missing",members:[],summary:{tensionMembers:0,calculated:0,missing:0,designApproval:false},detail:"مبنای طراحی، روش LRFD/ASD، مرجع، ویرایش و بند باید مستند باشد.",designApproval:false};
  const findings=[];
  for(const td of members){
   if(td.status!=="calculated_limited_scope")continue;
   const id=String(td.memberId||""), matches=records.filter(r=>String(r?.memberId||"")===id),r=matches[0],issues=[];
   if(matches.length!==1)issues.push(matches.length?"رکورد اندرکنش تکراری است":"شواهد مقاومت خمشی و تقاضای همزمان ثبت نشده است");
   if(!r){findings.push({memberId:id,status:"missing",issues,designApproval:false});continue;}
   if(r.approval!==false)issues.push("approval باید false باشد");
   if(r.designMethod!==basis.method||td.method!==basis.method)issues.push("روش طراحی ظرفیت و تقاضا باید یکسان باشد");
   if(r.designStandard!=="AISC 360"||String(r.designEdition)!=="2022"||r.designClause!=="H1.2")issues.push("این ماژول فقط AISC 360-22 بند H1.2 را می‌پذیرد");
   if(r.sectionSymmetry!=="doubly-symmetric")issues.push("دامنه این نسخه به مقاطع دوبل‌متقارن محدود است");
   if(!["x","y"].includes(r.bendingAxis))issues.push("محور هندسی خمشی x یا y باید مشخص باشد");
   if(!pos(r.Mc_design_Nmm))issues.push("مقاومت خمشی طراحی Mc طبق فصل F باید مثبت و مستند باشد");
   if(!url(r.flexuralCapacitySourceUrl)||!date(r.flexuralCapacitySourceDate)||!String(r.flexuralCapacitySource||"").trim())issues.push("منبع، URL و تاریخ مقاومت خمشی کامل نیست");
   const stations=Array.isArray(r.stations)?r.stations:[];
   if(!stations.length)issues.push("ایستگاه‌های تقاضای همزمان N-M ثبت نشده‌اند");
   const seen=new Set();
   for(const p of stations){
    const key=String(p?.combinationId||"")+"|"+String(p?.x_mm);
    if(!String(p?.combinationId||"").trim()||!pos(p?.x_mm)&&num(p?.x_mm)!==0||!pos(p?.Pr_N)||!pos(p?.Mr_Nmm))issues.push("هر ایستگاه باید combinationId، x_mm، Pr_N کششی و قدرمطلق Mr_Nmm مثبت داشته باشد");
    if(seen.has(key))issues.push("ایستگاه تکراری در یک ترکیب بار ثبت شده است");
    seen.add(key);
   }
   if(issues.length){findings.push({memberId:id,status:"missing",issues,designApproval:false});continue;}
   const Pt=num(td.designTensionStrength_N),Mc=num(r.Mc_design_Nmm);
   if(!pos(Pt)){findings.push({memberId:id,status:"missing",issues:["ظرفیت کششی کامل D2/D3 در دسترس نیست"],designApproval:false});continue;}
   const evaluated=stations.map(p=>{
    const pr=num(p.Pr_N),mr=num(p.Mr_Nmm),ratio=pr/Pt,flex=mr/Mc;
    return {combinationId:String(p.combinationId),x_mm:num(p.x_mm),Pr_N:pr,Mr_Nmm:mr,axialRatio:ratio,flexuralRatio:flex,interactionRatio:ratio>=0.2?ratio+(8/9)*flex:ratio/2+flex,formula:ratio>=0.2?"H1-1a":"H1-1b"};
   });
   const governing=evaluated.reduce((a,b)=>!a||b.interactionRatio>a.interactionRatio?b:a,null);
   let h12=null;
   const E=num(r.E_MPa),Iy=num(r.Iy_mm4),Lb=num(r.Lb_mm);
   if(r.sectionSymmetry==="doubly-symmetric"&&pos(E)&&pos(Iy)&&pos(Lb)&&url(r.h12SourceUrl)&&date(r.h12SourceDate)){
    const Pey=Math.PI**2*E*Iy/(Lb*Lb),alpha=basis.method==="LRFD"?1.0:1.6;
    if(pos(Pey))h12={Pey_N:Pey,alpha,CbMultiplier:Math.sqrt(1+alpha*governing.Pr_N/Pey),appliedToMc:false,note:"ضریب فقط مجاز است Cb در فصل F را افزایش دهد؛ این خروجی آن را به Mc اعمال نمی‌کند. برای استفاده، محاسبه F2 باید با Cb اصلاح‌شده تکرار شود."};
   }
   findings.push({memberId:id,status:"review",method:basis.method,Pt_design_N:Pt,Mc_design_Nmm:Mc,governing,stations:evaluated,h12,exceeded:governing.interactionRatio>1,designApproval:false,issues:["این غربالگری فقط اندرکنش تک‌محوره کشش+خمش برای عضو دوبل‌متقارن را ارزیابی می‌کند؛ برش، پیچش، خروج از مرکزیت و اتصالات خارج از دامنه‌اند.",...(h12?[]:["H1-2 محاسبه نشده است؛ E، Iy، Lb و مدارک معتبر Cb ارائه نشده‌اند یا کافی نیستند."])]});
  }
  const missing=findings.filter(x=>x.status==="missing"),review=findings.filter(x=>x.status==="review"),worst=review.reduce((a,b)=>!a||b.governing.interactionRatio>a.governing.interactionRatio?b:a,null);
  return {status:missing.length?"missing":review.length?"review":"not_assessed",members:findings,summary:{tensionMembers:findings.length,calculated:0,review:review.length,missing:missing.length,designApproval:false},governingMember:worst?.memberId??null,maxInteraction:worst?.governing.interactionRatio??null,detail:"اعضای کششی دارای ظرفیت کامل D2/D3: "+findings.length+"؛ دارای شواهد کامل اندرکنش و نسبت قابل بازبینی: "+review.length+"؛ داده ناقص: "+missing.length+"؛ این خروجی تأیید طراحی نیست.",designApproval:false};
 }
 function selfTest(){
  const td={status:"calculated_limited_scope",memberId:"T1",method:"LRFD",designTensionStrength_N:100000};
  const rec={memberId:"T1",approval:false,designMethod:"LRFD",designStandard:"AISC 360",designEdition:"2022",designClause:"H1.2",sectionSymmetry:"doubly-symmetric",bendingAxis:"x",Mc_design_Nmm:20000000,flexuralCapacitySource:"verified F2",flexuralCapacitySourceUrl:"https://example.com/f2",flexuralCapacitySourceDate:"2026-01-01",stations:[{combinationId:"U1",x_mm:0,Pr_N:30000,Mr_Nmm:10000000}]};
  const base={tensionDesign:{members:[td]},demandBasis:{approval:false,method:"LRFD",reference:"AISC",edition:"2022",clause:"H1.2"},evidence:{records:[rec]}};
  const out=assessAiscH1TensionFlexure(base),bad=assessAiscH1TensionFlexure({...base,evidence:{records:[{...rec,Mc_design_Nmm:null}] }});
  const checks=[{name:"H1-1a interaction for tension",passed:out.members[0]?.governing?.formula==="H1-1a"&&Math.abs(out.members[0].governing.interactionRatio-(0.3+8/9*0.5))<1e-10},{name:"missing flexural capacity is not calculated",passed:bad.members[0]?.status==="missing"},{name:"no design approval",passed:out.designApproval===false},{name:"H1-2 multiplier is not silently applied",passed:out.members[0]?.h12===null}];
  return {passed:checks.every(x=>x.passed),summary:{total:checks.length,passed:checks.filter(x=>x.passed).length,failed:checks.filter(x=>!x.passed).length},checks};
 }
 root.SAHROUDAiscH1TensionFlexure={assessAiscH1TensionFlexure,selfTest};
 if(typeof module!=="undefined"&&module.exports)module.exports=root.SAHROUDAiscH1TensionFlexure;
})(typeof globalThis!=="undefined"?globalThis:this);
