/* AISC 360-22 Chapter D2/D3 limited axial-tension strength.
 * Gross yielding and net-section rupture are both required for full D2 strength.
 * Connection-specific An and U are evidence inputs, never inferred here.
 */
(function(root){
 "use strict";
 const num=v=>{if(typeof v==="number")return Number.isFinite(v)?v:null;if(typeof v==="string"&&v.trim()!==""){const n=Number(v);return Number.isFinite(n)?n:null;}return null;};
 const pos=v=>{const n=num(v);return n!==null&&n>0;};
 const dateOK=v=>{const m=/^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(String(v??""));if(!m)return false;const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));return d.getUTCFullYear()===+m[1]&&d.getUTCMonth()+1===+m[2]&&d.getUTCDate()===+m[3];};
 const urlOK=v=>/^https?:\/\//i.test(String(v??"").trim());
 const AISC_URL="https://www.aisc.org/aisc/publications/current-standards";
 function assessAiscD2Tension(input={}){
  const analysis=input.combinedAnalysis&&Array.isArray(input.combinedAnalysis.members)?input.combinedAnalysis:(input.analysis||{}),members=Array.isArray(analysis.members)?analysis.members:[],elements=Array.isArray(input.model?.elements)?input.model.elements:[],bank=Array.isArray(input.sectionBank)?input.sectionBank:[],records=Array.isArray(input.tensionInputs?.records)?input.tensionInputs.records:[],method=String(input.combinedAnalysis?.combinationBasis?.method||"");
  if(!members.length)return {status:"missing",members:[],summary:{tensionMembers:0,calculated:0,partial:0,missing:0,designApproval:false},detail:"ابتدا پوش نیروی محوری اعضا از تحلیل ترکیبات بار معتبر لازم است.",designApproval:false};
  if(!["LRFD","ASD"].includes(method))return {status:"missing",members:[],summary:{tensionMembers:0,calculated:0,partial:0,missing:members.length,designApproval:false},detail:"روش ترکیب بار باید صریحاً LRFD یا ASD باشد.",designApproval:false};
  const findings=[];
  for(const m of members){
   const id=String(m?.id||""),diagram=Array.isArray(m?.force_diagram_local)?m.force_diagram_local:[],valid=diagram.filter(p=>num(p?.N_N)!==null),tension=valid.filter(p=>num(p.N_N)>1e-8);
   if(!tension.length)continue;
   const issues=[],element=elements.find(e=>String(e?.id||"")===id),profile=bank.find(p=>p?.name===element?.section?.profile),matches=records.filter(r=>String(r?.memberId||"").trim()===id),record=matches[0];
   if(!id)issues.push("شناسه عضو خالی است");
   if(!element)issues.push("عضو در مدل فعلی پیدا نشد");
   if(!profile)issues.push("مقطع عضو در بانک مقاطع پیدا نشد");
   if(matches.length!==1)issues.push(matches.length?"رکورد شواهد کششی تکراری است":"رکورد سطح خالص و shear lag برای اتصال عضو ثبت نشده است");
   if(diagram.some(p=>!p||num(p?.N_N)===null))issues.push("نمودار نیروی محوری ناقص یا نامعتبر است");
   const Ag=num(profile?.area),Fy=num(profile?.Fy),Fu=num(profile?.Fu);
   if(!pos(Ag)||!pos(Fy)||!pos(Fu))issues.push("سطح ناخالص Ag، تنش تسلیم Fy و مقاومت کششی نهایی Fu مقطع باید از دیتاشیت معتبر ثبت شوند");
   if(profile&&(!String(profile.source||"").trim()||!String(profile.standard||"").trim()||!String(profile.grade||"").trim()||!urlOK(profile.sourceUrl)||!dateOK(profile.sourceDate)))issues.push("ردیابی منبع، استاندارد، گرید، URL و تاریخ خواص مقطع ناقص است");
   if(record){
    if(record.approval!==false)issues.push("رکورد شواهد باید approval:false داشته باشد");
    if(!pos(record.netArea_An_mm2))issues.push("سطح خالص An از مسیر بحرانی اتصال باید مثبت و بر حسب mm² باشد");
    if(!pos(record.shearLag_U)||num(record.shearLag_U)>1)issues.push("ضریب shear lag یعنی U باید در بازه (0,1] و بر اساس D3 مستند شود");
    for(const key of ["connectionType","netAreaSource","shearLagSource"])if(!String(record[key]||"").trim())issues.push("شرح "+key+" ثبت نشده است");
    for(const key of ["netAreaSourceUrl","shearLagSourceUrl"])if(!urlOK(record[key]))issues.push("پیوند منبع "+key+" معتبر نیست");
    for(const key of ["netAreaSourceDate","shearLagSourceDate"])if(!dateOK(record[key]))issues.push("تاریخ منبع "+key+" معتبر نیست");
   }
   if(!profile||!pos(Ag)||!pos(Fy)||!pos(Fu)||!urlOK(profile?.sourceUrl)||!dateOK(profile?.sourceDate)||!String(profile?.standard||"").trim()||!String(profile?.grade||"").trim()){
    findings.push({memberId:id,status:"missing",issues,designApproval:false});continue;
   }
   const maxT=Math.max(...tension.map(p=>num(p.N_N))),yieldPn=Fy*Ag,phiY=0.90,omegaY=1.67,yieldAvailable=method==="LRFD"?phiY*yieldPn:yieldPn/omegaY;
   if(!record||matches.length!==1||issues.length){
    findings.push({memberId:id,status:"partial",method,profile:profile.name,maxTensionDemand_N:maxT,Ag_mm2:Ag,Fy_MPa:Fy,F_u_MPa:Fu,tensileYieldNominal_N:yieldPn,tensileYieldAvailable_N:yieldAvailable,ruptureAvailable_N:null,designTensionStrength_N:null,utilization:null,issues:[...issues,"فقط تسلیم سطح ناخالص D2(a) محاسبه شده؛ ظرفیت کامل D2 بدون سطح خالص و ضریب U قابل تعیین نیست."],designApproval:false});continue;
   }
   const An=num(record.netArea_An_mm2),U=num(record.shearLag_U);
   if(An>Ag*(1+1e-8)){findings.push({memberId:id,status:"missing",issues:["سطح خالص An نمی‌تواند از سطح ناخالص Ag بیشتر باشد"],designApproval:false});continue;}
   const Ae=An*U,rupturePn=Fu*Ae,phiR=0.75,omegaR=2.0,ruptureAvailable=method==="LRFD"?phiR*rupturePn:rupturePn/omegaR,available=Math.min(yieldAvailable,ruptureAvailable),governing=yieldAvailable<=ruptureAvailable?"gross-section yielding D2(a)":"net-section rupture D2(b)";
   findings.push({memberId:id,status:"calculated_limited_scope",method,profile:profile.name,maxTensionDemand_N:maxT,Ag_mm2:Ag,An_mm2:An,U,Ae_mm2:Ae,Fy_MPa:Fy,Fu_MPa:Fu,yieldPn_N:yieldPn,yieldAvailable_N:yieldAvailable,rupturePn_N:rupturePn,ruptureAvailable_N:ruptureAvailable,designTensionStrength_N:available,utilization:maxT/available,governing,capacitySource:"AISC 360-22 D2/D3",capacitySourceUrl:AISC_URL,capacitySourceDate:"2022-08-01",issues:["کنترل محدود عضو کششی محوری؛ اتصالات، گسیختگی بلوکی J4.3، پیچ/جوش، خروج از مرکزیت، خمش همزمان و H1-2 کنترل نشده‌اند."],designApproval:false});
  }
  const calc=findings.filter(x=>x.status==="calculated_limited_scope"),partial=findings.filter(x=>x.status==="partial"),missing=findings.filter(x=>x.status==="missing"),worst=calc.reduce((a,x)=>!a||x.utilization>a.utilization?x:a,null);
  return {status:missing.length?"missing":partial.length?"partial":calc.length?"calculated_limited_scope":"not_assessed",members:findings,governingMember:worst?.memberId??null,maxUtilization:worst?.utilization??null,summary:{tensionMembers:findings.length,calculated:calc.length,partial:partial.length,missing:missing.length,designApproval:false},detail:"اعضای دارای نیروی کششی: "+findings.length+"؛ کنترل کامل محدود D2/D3: "+calc.length+"؛ فقط تسلیم ناخالص محاسبه‌شده: "+partial.length+"؛ داده ناقص: "+missing.length+(worst?"؛ بیشترین نسبت تقاضا/ظرفیت: "+worst.utilization.toFixed(3)+" در "+worst.memberId:"")+"؛ اتصالات و J4.3 خارج از دامنه‌اند.",designApproval:false};
 }
 function selfTest(){
  const profile={name:"T-test",area:2000,Fy:345,Fu:450,source:"datasheet",standard:"ASTM A36",grade:"A36",sourceUrl:"https://example.com/steel.pdf",sourceDate:"2025-01-15"};
  const base={analysis:{members:[{id:"truss-1",force_diagram_local:[{N_N:-1000},{N_N:150000},{N_N:180000}]}]},model:{elements:[{id:"truss-1",section:{profile:"T-test"}}]},sectionBank:[profile],combinedAnalysis:{combinationBasis:{method:"LRFD"}},tensionInputs:{records:[{memberId:"truss-1",approval:false,netArea_An_mm2:1800,shearLag_U:0.9,connectionType:"welded gusset",netAreaSource:"detail drawing",netAreaSourceUrl:"https://example.com/net.pdf",netAreaSourceDate:"2025-01-15",shearLagSource:"AISC D3 engineering check",shearLagSourceUrl:"https://example.com/shearlag.pdf",shearLagSourceDate:"2025-01-15"}]}};
  const r=assessAiscD2Tension(base),m=r.members[0];
  const tests=[
   ["gross yielding and net rupture calculated",m.status==="calculated_limited_scope"&&m.yieldPn_N===690000&&m.rupturePn_N===729000],
   ["LRFD lower available strength governs",m.designTensionStrength_N===Math.min(m.yieldAvailable_N,m.ruptureAvailable_N)],
   ["governing tensile demand",m.maxTensionDemand_N===180000],
   ["ASD factors",(()=>{const x=assessAiscD2Tension({...base,combinedAnalysis:{combinationBasis:{method:"ASD"}}}).members[0];return x.yieldAvailable_N===690000/1.67&&x.ruptureAvailable_N===729000/2;})()],
   ["missing connection evidence only gives partial gross yielding",(()=>{const x=assessAiscD2Tension({...base,tensionInputs:{records:[]}}).members[0];return x.status==="partial"&&x.designTensionStrength_N===null&&x.tensileYieldAvailable_N>0;})()],
   ["invalid shear lag rejected",(()=>{const x=assessAiscD2Tension({...base,tensionInputs:{records:[{...base.tensionInputs.records[0],shearLag_U:1.2}]}}).members[0];return x.status==="partial";})()],
   ["compression-only members omitted",(()=>{const x=assessAiscD2Tension({...base,analysis:{members:[{id:"truss-1",force_diagram_local:[{N_N:-200000}]}]}});return x.members.length===0&&x.status==="not_assessed";})()],
   ["design approval always false",r.designApproval===false&&m.designApproval===false]
  ];
  return {passed:tests.filter(x=>x[1]).length,total:tests.length,tests:tests.map(x=>({name:x[0],passed:!!x[1]}))};
 }
 root.SAHROUDAiscD2Tension={assessAiscD2Tension,selfTest};
 if(typeof module!=="undefined"&&module.exports)module.exports=root.SAHROUDAiscD2Tension;
})(typeof globalThis!=="undefined"?globalThis:this);
