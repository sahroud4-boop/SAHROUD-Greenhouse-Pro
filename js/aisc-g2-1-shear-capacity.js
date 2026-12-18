/* AISC 360-22 Chapter G2.1 limited shear-strength calculation.
 * Scope: rolled doubly-symmetric I sections; shear in the plane of the web;
 * unstiffened webs or webs with documented transverse-stiffener spacing.
 * Does not assess G2.2/G2.3 tension-field action, other shapes, weak-axis
 * shear, web openings, connection shear, or complete member approval.
 */
(function(root){
 "use strict";
 const num=v=>{if(typeof v==="number")return Number.isFinite(v)?v:null;if(typeof v==="string"&&v.trim()!==""){const n=Number(v);return Number.isFinite(n)?n:null;}return null;};
 const pos=v=>{const n=num(v);return n!==null&&n>0;};
 const dateOK=v=>{const m=/^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(String(v??""));if(!m)return false;const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));return d.getUTCFullYear()===+m[1]&&d.getUTCMonth()+1===+m[2]&&d.getUTCDate()===+m[3];};
 const urlOK=v=>/^https?:\/\//i.test(String(v??"").trim());
 const AISC_URL="https://www.aisc.org/aisc/publications/current-standards";
 function assessAiscG21Shear(input={}){
  const analysis=input.analysis||{},members=Array.isArray(analysis.members)?analysis.members:[],model=input.model||{},elements=Array.isArray(model.elements)?model.elements:[],bank=Array.isArray(input.sectionBank)?input.sectionBank:[],records=Array.isArray(input.shearInputs?.records)?input.shearInputs.records:[];
  const method=String(input.combinedAnalysis?.combinationBasis?.method||"");
  if(!members.length)return {status:"missing",members:[],summary:{calculated:0,missing:0,notAssessed:0,designApproval:false},detail:"ابتدا پوش نیروی برشی اعضا از تحلیل ترکیبات بار معتبر لازم است.",designApproval:false};
  if(!["LRFD","ASD"].includes(method))return {status:"missing",members:[],summary:{calculated:0,missing:members.length,notAssessed:0,designApproval:false},detail:"روش ترکیب بار باید صریحاً LRFD یا ASD باشد؛ تحلیل بار منفرد برای ظرفیت طراحی پذیرفته نیست.",designApproval:false};
  const counts=new Map();records.forEach(r=>{const id=String(r?.memberId||"").trim();if(id)counts.set(id,(counts.get(id)||0)+1);});
  const findings=[];
  for(const demand of members){
   const id=String(demand?.id||"").trim(),diagram=Array.isArray(demand?.force_diagram_local)?demand.force_diagram_local:[],hasShear=diagram.some(p=>num(p?.V_N)!==null&&Math.abs(num(p.V_N))>1e-8);
   if(!hasShear)continue;
   const element=elements.find(e=>String(e?.id||"")===id),profile=bank.find(p=>p?.name===element?.section?.profile),record=records.find(r=>String(r?.memberId||"").trim()===id),issues=[];
   if(!id)issues.push("شناسه عضو خالی است");
   if(!element)issues.push("عضو در مدل فعلی پیدا نشد");
   if(!profile)issues.push("مقطع عضو در بانک مقاطع پیدا نشد");
   if(counts.get(id)!==1)issues.push(counts.get(id)>1?"رکورد شواهد برشی تکراری است":"رکورد جهت برش و شرایط سخت‌کننده ثبت نشده است");
   if(!diagram.length||diagram.some(p=>!p||num(p.V_N)===null))issues.push("نمودار نیروی برشی ناقص یا نامعتبر است");
   if(record){
    if(record.approval!==false)issues.push("رکورد باید approval:false داشته باشد");
    if(record.shearInWebPlane!==true)issues.push("قرارگیری برش در صفحه جان باید صریحاً تأیید و مستند شود");
    for(const k of ["shearOrientationSource"])if(!String(record[k]||"").trim())issues.push("منبع تعیین جهت برش نسبت به جان ثبت نشده است");
    for(const k of ["shearOrientationSourceUrl"])if(!urlOK(record[k]))issues.push("پیوند منبع جهت برش معتبر نیست");
    for(const k of ["shearOrientationSourceDate"])if(!dateOK(record[k]))issues.push("تاریخ منبع جهت برش معتبر نیست");
    if(typeof record.transverseStiffeners!=="boolean")issues.push("وجود یا نبود سخت‌کننده‌های عرضی باید مشخص شود");
    if(!String(record.stiffenerArrangementSource||"").trim()||!urlOK(record.stiffenerArrangementSourceUrl)||!dateOK(record.stiffenerArrangementSourceDate))issues.push("منبع، پیوند و تاریخ وضعیت/آرایش سخت‌کننده‌های عرضی کامل نیست");
    if(record.transverseStiffeners===true){
     if(!pos(record.stiffenerSpacing_mm))issues.push("فاصله آزاد سخت‌کننده‌ها a باید مثبت و بر حسب mm باشد");
     if(!String(record.stiffenerSpacingSource||"").trim()||!urlOK(record.stiffenerSpacingSourceUrl)||!dateOK(record.stiffenerSpacingSourceDate))issues.push("منبع، پیوند و تاریخ فاصله سخت‌کننده‌ها کامل نیست");
    }
   }
   if(!profile||issues.length){findings.push({memberId:id,status:"missing",issues,designApproval:false});continue;}
   if(profile.shape!=="i"||record.sectionFabricationType!=="rolled"){
    findings.push({memberId:id,status:"not_assessed",profile:profile.name,issues:["این مسیر فقط برای مقاطع I دوبل‌متقارن نوردشده است؛ مقاطع ساخته‌شده/جوشی، کانال، RHS/SHS، نبشی و سایر اشکال خارج از دامنه‌اند."],designApproval:false});continue;
   }
   const d=num(profile.depth),tw=num(profile.webThickness),h=num(profile.clearWebHeight_mm??profile.clearWebHeight),E=num(profile.E),Fy=num(profile.Fy);
   if(![d,tw,h,E,Fy].every(v=>v!==null&&v>0)||h>=d||h/tw<=0||!String(profile.source||"").trim()||!String(profile.standard||"").trim()||!String(profile.grade||"").trim()||!urlOK(profile.sourceUrl)||!dateOK(profile.sourceDate)){
    findings.push({memberId:id,status:"missing",profile:profile.name,issues:["عمق d، ارتفاع آزاد جان h، ضخامت جان tw، E، Fy و ردیابی کامل دیتاشیت/گرید/استاندارد/URL/تاریخ لازم است؛ h باید از دیتاشیت با لحاظ فیله باشد."],designApproval:false});continue;
   }
   const Aw=d*tw,ht=h/tw,rolledCompactLimit=2.24*Math.sqrt(E/Fy),special=ht<=rolledCompactLimit;
   let kv=5.34;
   if(record.transverseStiffeners===true){const a=num(record.stiffenerSpacing_mm);kv=a/h>3?5.34:5+5/Math.pow(a/h,2);}
   const Cv1=special?1:(ht<=1.10*Math.sqrt(kv*E/Fy)?1:(1.10*Math.sqrt(kv*E/Fy))/ht);
   const Vn=0.6*Fy*Aw*Cv1;
   const phi=method==="LRFD"?(special?1.0:0.90):null,omega=method==="ASD"?(special?1.50:1.67):null;
   const designStrength=method==="LRFD"?phi*Vn:Vn/omega;
   const maxV=Math.max(...diagram.map(p=>Math.abs(num(p.V_N))));
   if(![Aw,kv,Cv1,Vn,designStrength,maxV].every(Number.isFinite)||designStrength<=0){findings.push({memberId:id,status:"missing",profile:profile.name,issues:["نتیجه محاسبه ظرفیت برشی از نظر عددی نامعتبر است"],designApproval:false});continue;}
   findings.push({memberId:id,status:"calculated_limited_scope",profile:profile.name,method,section:"AISC 360-22 G2.1",branch:special?"G2.1(a)":"G2.1(b)",h_mm:h,tw_mm:tw,d_mm:d,Aw_mm2:Aw,htw:ht,rolledLimit:rolledCompactLimit,kv,Cv1,Vn_N:Vn,phi_v:phi,Omega_v:omega,designShearStrength_N:designStrength,maxShearDemand_N:maxV,utilization:maxV/designStrength,governingStation:diagram.reduce((best,p)=>Math.abs(num(p.V_N))>Math.abs(num(best?.V_N??0))?p:best,null),capacitySource:"Calculated AISC 360-22 Chapter G2.1",capacitySourceUrl:AISC_URL,capacitySourceDate:"2022-08-01",issues:["فقط برش در صفحه جان و مقاومت جان طبق G2.1 کنترل شده است؛ برش محور ضعیف، G2.2/G2.3 میدان کششی، بازشوهای جان، اتصالات، اثرات موضعی و اندرکنش کامل عضو ارزیابی نشده‌اند.","نتیجه محاسبه محدود است و تأیید طراحی/سازه نیست."],designApproval:false});
  }
  const calculated=findings.filter(x=>x.status==="calculated_limited_scope"),missing=findings.filter(x=>x.status==="missing"),notAssessed=findings.filter(x=>x.status==="not_assessed"),governing=calculated.reduce((a,x)=>!a||x.utilization>a.utilization?x:a,null);
  return {status:missing.length?"missing":calculated.length?"calculated_limited_scope":"not_assessed",members:findings,governingMember:governing?.memberId??null,maxUtilization:governing?.utilization??null,summary:{calculated:calculated.length,missing:missing.length,notAssessed:notAssessed.length,designApproval:false},detail:findings.length?"محاسبه محدود G2.1 برای "+calculated.length+" عضو انجام شد؛ "+missing.length+" عضو داده ناقص و "+notAssessed.length+" عضو خارج از دامنه دارد. "+(governing?"بیشترین نسبت تقاضا/ظرفیت: "+governing.utilization.toFixed(3)+" در "+governing.memberId+".":""):"عضو دارای برش غیرصفر در پوش تحلیل یافت نشد.",designApproval:false};
 }
 function selfTest(){
  const profile={name:"W-test",shape:"i",depth:500,clearWebHeight_mm:460,webThickness:6,E:200000,Fy:345,source:"test datasheet",standard:"ASTM A6",grade:"A992",sourceUrl:"https://example.com/section.pdf",sourceDate:"2025-01-15"};
  const base={analysis:{members:[{id:"beam-1",force_diagram_local:[{V_N:100000},{V_N:-120000}]}]},model:{elements:[{id:"beam-1",section:{profile:"W-test"}}]},sectionBank:[profile],combinedAnalysis:{combinationBasis:{method:"LRFD"}},shearInputs:{records:[{memberId:"beam-1",approval:false,shearInWebPlane:true,shearOrientationSource:"verified member local axes",shearOrientationSourceUrl:"https://example.com/orientation.pdf",shearOrientationSourceDate:"2025-01-15",transverseStiffeners:false,stiffenerArrangementSource:"verified drawings",stiffenerArrangementSourceUrl:"https://example.com/stiffeners.pdf",stiffenerArrangementSourceDate:"2025-01-15",sectionFabricationType:"rolled"}]}};
  const result=assessAiscG21Shear(base),m=result.members[0];
  const tests=[
   ["rolled I G2.1 calculation",m.status==="calculated_limited_scope"&&m.branch==="G2.1(b)"&&m.Vn_N>0],
   ["LRFD design strength",m.phi_v===0.9&&Math.abs(m.designShearStrength_N-m.Vn_N*0.9)<1e-8],
   ["demand utilization",Math.abs(m.utilization-120000/m.designShearStrength_N)<1e-10],
   ["special rolled-I clause and phi=1",(()=>{const x=assessAiscG21Shear({...base,sectionBank:[{...profile,clearWebHeight_mm:80}]});return x.members[0].branch==="G2.1(a)"&&x.members[0].phi_v===1;})()],
   ["ASD factor",(()=>{const x=assessAiscG21Shear({...base,combinedAnalysis:{combinationBasis:{method:"ASD"}}});return x.members[0].Omega_v===1.67&&x.members[0].designShearStrength_N===x.members[0].Vn_N/1.67;})()],
   ["missing orientation evidence rejected",(()=>{const x=assessAiscG21Shear({...base,shearInputs:{records:[{...base.shearInputs.records[0],shearInWebPlane:false}]}});return x.members[0].status==="missing";})()],
   ["missing stiffener arrangement evidence rejected",(()=>{const x=assessAiscG21Shear({...base,shearInputs:{records:[{...base.shearInputs.records[0],stiffenerArrangementSourceUrl:""}]}});return x.members[0].status==="missing";})()],
   ["built-up section not assessed",(()=>{const x=assessAiscG21Shear({...base,shearInputs:{records:[{...base.shearInputs.records[0],sectionFabricationType:"built-up"}]}});return x.members[0].status==="not_assessed";})()],
   ["unsupported shape not assessed",(()=>{const x=assessAiscG21Shear({...base,sectionBank:[{...profile,shape:"rhs"}]});return x.members[0].status==="not_assessed";})()],
   ["approval remains false",result.designApproval===false&&m.designApproval===false]
  ];
  return {passed:tests.filter(x=>x[1]).length,total:tests.length,tests:tests.map(x=>({name:x[0],passed:!!x[1]}))};
 }
 root.SAHROUDAiscG21Shear={assessAiscG21Shear,selfTest};
 if(typeof module!=="undefined"&&module.exports)module.exports=root.SAHROUDAiscG21Shear;
})(typeof globalThis!=="undefined"?globalThis:this);
