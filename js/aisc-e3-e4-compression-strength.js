/* AISC 360-22 Chapter E limited compression-strength calculation.
 * Scope: doubly-symmetric I sections with nonslender elements; E3 flexural
 * buckling about both principal axes and E4-2 torsional buckling about the
 * shear center. Other shapes, slender elements, built-up/offset-braced cases
 * are explicitly not assessed. This is not a complete member/system approval.
 */
(function(root){
 "use strict";
 const num=v=>{if(typeof v==="number")return Number.isFinite(v)?v:null;if(typeof v==="string"&&v.trim()!==""){const n=Number(v);return Number.isFinite(n)?n:null;}return null;};
 const positive=v=>{const n=num(v);return n!==null&&n>0;};
 const validDate=v=>{const m=/^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(String(v??""));if(!m)return false;const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));return d.getUTCFullYear()===+m[1]&&d.getUTCMonth()+1===+m[2]&&d.getUTCDate()===+m[3];};
 const validUrl=v=>{const s=String(v??"").trim().toLowerCase();return s.startsWith("https://")||s.startsWith("http://");};
 const AISC_URL="https://www.aisc.org/aisc/publications/current-standards";
 function columnCurve(Fe,Fy){
  if(!(positive(Fe)&&positive(Fy)))return null;
  const ratio=Fy/Fe;
  const Fn=ratio<=2.25?Math.pow(0.658,ratio)*Fy:0.877*Fe;
  return Number.isFinite(Fn)&&Fn>0?{Fe_MPa:Fe,FyOverFe:ratio,branch:ratio<=2.25?"inelastic-E3-2":"elastic-E3-3",Fn_MPa:Fn}:null;
 }
 function assessAiscE3E4Compression(input={}){
  const model=input.model||{},nodes=Array.isArray(model.nodes)?model.nodes:[],elements=Array.isArray(model.elements)?model.elements:[],bank=Array.isArray(input.sectionBank)?input.sectionBank:[],combined=input.combinedAnalysis||{},members=Array.isArray(combined.members)?combined.members:[],records=Array.isArray(input.compressionInputs?.records)?input.compressionInputs.records:[];
  const basis=combined.combinationBasis||{},method=String(basis.method||"");
  if(!members.length)return {status:"missing",members:[],summary:{compressionMembers:0,calculated:0,missing:0,notAssessed:0,designApproval:false},detail:"ابتدا تحلیل ترکیبات بار معتبر را اجرا کنید؛ تحلیل حالت بار منفرد برای استخراج ظرفیت طراحی این مسیر پذیرفته نیست.",designApproval:false};
  if(!["LRFD","ASD"].includes(method))return {status:"missing",members:[],summary:{compressionMembers:0,calculated:0,missing:members.length,notAssessed:0,designApproval:false},detail:"روش ترکیب بار باید صریحاً LRFD یا ASD باشد.",designApproval:false};
  const counts=new Map();records.forEach(r=>{const id=String(r?.memberId||"").trim();if(id)counts.set(id,(counts.get(id)||0)+1);});
  const findings=[];
  for(const demand of members){
   const id=String(demand?.id||"").trim(),diagram=Array.isArray(demand?.force_diagram_local)?demand.force_diagram_local:[];
   const compression=diagram.some(p=>num(p?.N_N)!==null&&num(p.N_N)<-1e-8);
   if(!compression)continue;
   const element=elements.find(e=>String(e?.id||"")===id),record=records.find(r=>String(r?.memberId||"").trim()===id),profile=bank.find(p=>p?.name===element?.section?.profile),issues=[];
   if(!id)issues.push("شناسه عضو خالی است");
   if(!element)issues.push("عضو در مدل فعلی پیدا نشد");
   if(!record)issues.push("رکورد طول مؤثر و مهار پیچشی برای عضو ثبت نشده است");
   if(counts.get(id)>1)issues.push("رکوردهای طول مؤثر برای این عضو تکراری‌اند");
   if(!profile)issues.push("مقطع عضو در بانک مقاطع پیدا نشد");
   if(!diagram.length||diagram.some(p=>!p||num(p.N_N)===null))issues.push("نمودار نیروی محوری ترکیب بار ناقص است");
   const ni=element?nodes[element.i]:null,nj=element?nodes[element.j]:null;
   const coords=[ni?.x,ni?.y,nj?.x,nj?.y].map(num),length=coords.every(v=>v!==null)?Math.hypot(coords[2]-coords[0],coords[3]-coords[1]):null;
   if(!positive(length))issues.push("طول هندسی عضو از گره‌های مدل معتبر نیست");
   if(record){
    for(const [k,label] of [["Lcx_mm","طول مؤثر خمشی محور X"],["Lcy_mm","طول مؤثر خمشی محور Y"],["Lcz_mm","طول مؤثر پیچشی"]])if(!positive(record[k]))issues.push(label+" باید مثبت و بر حسب mm باشد");
    for(const [k,label] of [["effectiveLengthSource","مرجع تعیین طول مؤثر"],["torsionalRestraintSource","مرجع مهار پیچشی"]])if(!String(record[k]||"").trim())issues.push(label+" ثبت نشده است");
    for(const k of ["effectiveLengthSourceUrl","torsionalRestraintSourceUrl"])if(!validUrl(record[k]))issues.push(k+" باید پیوند HTTP(S) معتبر داشته باشد");
    for(const k of ["effectiveLengthSourceDate","torsionalRestraintSourceDate"])if(!validDate(record[k]))issues.push(k+" باید تاریخ معتبر YYYY-MM-DD باشد");
    if(record.approval!==false)issues.push("رکورد باید approval:false داشته باشد؛ ثبت داده به معنی تأیید طراحی نیست");
    if(record.torsionAboutShearCenter!==true)issues.push("این نسخه فقط پیچش حول مرکز برش را با E4-2 می‌پذیرد");
    if(num(record.lateralBraceOffset_mm)!==0)issues.push("مهار خارج از مرکز برش است؛ E4-10/E4-12 یا تحلیل کمانش مقید لازم است و در این نسخه ارزیابی نمی‌شود");
   }
   if(!profile||issues.length){findings.push({memberId:id,status:"missing",issues,designApproval:false});continue;}
   if(profile.shape!=="i"){findings.push({memberId:id,status:"not_assessed",profile:profile.name,issues:["فقط مقاطع I دوبل‌متقارن در این مرحله پشتیبانی می‌شوند؛ سایر اشکال به E4/E5/E6/E7 یا تحلیل اختصاصی نیاز دارند"],designApproval:false});continue;}
   if(record.sectionFabricationType!=="rolled"){findings.push({memberId:id,status:"not_assessed",profile:profile.name,issues:["در این نسخه فقط I نوردشده با حد Case 1 جدول B4.1a پشتیبانی می‌شود؛ مقطع ساخته‌شده/جوشی باید با Case 2 و k_c بررسی شود"],designApproval:false});continue;}
   const A=num(profile.area),E=num(profile.E),Fy=num(profile.Fy),Ix=num(profile.Ix),Iy=num(profile.Iy),J=num(profile.J),Cw=num(profile.Cw),d=num(profile.depth),bf=num(profile.flangeWidth),tw=num(profile.webThickness),tf=num(profile.flangeThickness);
   const props=[A,E,Fy,Ix,Iy,J,Cw,d,bf,tw,tf];
   if(!props.every(v=>v!==null&&v>0)||!(Ix>Iy)||2*tf>=d||tw>=bf){findings.push({memberId:id,status:"missing",profile:profile.name,issues:["خواص هندسی/مقاومتی A,E,Fy,Ix,Iy,J,Cw و ابعاد I معتبر و سازگار نیستند"],designApproval:false});continue;}
   if(!String(profile.source||"").trim()||!String(profile.standard||"").trim()||!String(profile.grade||"").trim()||!validUrl(profile.sourceUrl)||!validDate(profile.sourceDate)){findings.push({memberId:id,status:"missing",profile:profile.name,issues:["ردیابی منبع، استاندارد، گرید، URL و تاریخ دیتاشیت مقطع کامل نیست"],designApproval:false});continue;}
   const rootEF=Math.sqrt(E/Fy),lambdaFlange=(bf/2)/tf,lambdaWeb=(d-2*tf)/tw,limitFlange=0.56*rootEF,limitWeb=1.49*rootEF;
   if(lambdaFlange>limitFlange+1e-9||lambdaWeb>limitWeb+1e-9){findings.push({memberId:id,status:"not_assessed",profile:profile.name,compactness:{lambdaFlange,limitFlange,lambdaWeb,limitWeb},issues:["مقطع دارای عنصر لاغر طبق غربالگری B4.1a است؛ ظرفیت باید با E7 و سطح مؤثر Ae محاسبه شود که هنوز در این مرحله پیاده‌سازی نشده است"],designApproval:false});continue;}
   const rx=Math.sqrt(Ix/A),ry=Math.sqrt(Iy/A),Lcx=num(record.Lcx_mm),Lcy=num(record.Lcy_mm),Lcz=num(record.Lcz_mm);
   const FeX=Math.PI**2*E/Math.pow(Lcx/rx,2),FeY=Math.PI**2*E/Math.pow(Lcy/ry,2);
   const curveX=columnCurve(FeX,Fy),curveY=columnCurve(FeY,Fy);
   if(!curveX||!curveY){findings.push({memberId:id,status:"missing",profile:profile.name,issues:["تنش کمانش خمشی E3 از نظر عددی نامعتبر است"],designApproval:false});continue;}
   const PnX=curveX.Fn_MPa*A,PnY=curveY.Fn_MPa*A;
   const torsionApplicable=Lcz>Lcy+1e-9;
   let torsion=null;
   if(torsionApplicable){
    const G=77200; // AISC 360-22 steel shear modulus, MPa (11,200 ksi)
    const FeZ=(Math.PI**2*E*Cw/(Lcz*Lcz)+G*J)/(Ix+Iy),curveZ=columnCurve(FeZ,Fy);
    if(!curveZ){findings.push({memberId:id,status:"missing",profile:profile.name,issues:["تنش کمانش پیچشی E4-2 از نظر عددی نامعتبر است"],designApproval:false});continue;}
    torsion={Fe_MPa:FeZ,...curveZ,Pn_N:curveZ.Fn_MPa*A,applicable:true,equation:"E4-2"};
   }
   const modes=[{mode:"flexural-X",Pn_N:PnX,curve:curveX},{mode:"flexural-Y",Pn_N:PnY,curve:curveY},...(torsion?[{mode:"torsional",Pn_N:torsion.Pn_N,curve:torsion}]:[])].sort((a,b)=>a.Pn_N-b.Pn_N);
   const governing=modes[0],Pn=modes.reduce((v,x)=>Math.min(v,x.Pn_N),Infinity),factor=method==="LRFD"?0.90:1/1.67,Pc=Pn*factor;
   const compressionDemand=Math.max(0,...diagram.map(p=>-num(p.N_N)));
   const ratio=compressionDemand/Pc;
   if(![rx,ry,FeX,FeY,PnX,PnY,Pn,Pc,compressionDemand,ratio].every(Number.isFinite)||Pc<=0){findings.push({memberId:id,status:"missing",profile:profile.name,issues:["خروجی ظرفیت یا نسبت محوری از نظر عددی نامعتبر است"],designApproval:false});continue;}
   findings.push({memberId:id,status:"calculated_limited_scope",profile:profile.name,length_mm:length,method,standard:"AISC 360-22",clause:"E2/E3/E4-2/B4.1a",section:{A_mm2:A,E_MPa:E,Fy_MPa:Fy,Ix_mm4:Ix,Iy_mm4:Iy,J_mm4:J,Cw_mm6:Cw,rx_mm:rx,ry_mm:ry},effectiveLengths:{Lcx_mm:Lcx,Lcy_mm:Lcy,Lcz_mm:Lcz},compactness:{lambdaFlange,limitFlange,lambdaWeb,limitWeb,nonslender:true},modes:{flexuralX:{...curveX,Pn_N:PnX},flexuralY:{...curveY,Pn_N:PnY},torsional:torsion},torsionApplicable,governingMode:governing.mode,Pn_N:Pn,designFactor:factor,Pc_design_N:Pc,compressionDemand_N:compressionDemand,axialUtilization:ratio,capacitySource:"Calculated by SAHROUD using AISC 360-22 Chapter E (limited E3/E4-2 scope)",capacitySourceUrl:AISC_URL,capacitySourceDate:"2022-08-01",designApproval:false,issues:["فقط مقاومت محوری عضو I دوبل‌متقارن با عناصر غیرفشرده‌لاغر و پیچش حول مرکز برش؛ خمش، برش، اثر مرتبه دوم، نقص/تنش پسماند، مهارها و پایداری کلی در این مقدار تأیید نمی‌شوند"]});
  }
  const orphanRecords=records.filter(r=>!members.some(m=>String(m?.id||"")===String(r?.memberId||"")));
  const calculated=findings.filter(x=>x.status==="calculated_limited_scope"),missing=findings.filter(x=>x.status==="missing"),notAssessed=findings.filter(x=>x.status==="not_assessed");
  return {status:missing.length||notAssessed.length?"review":"calculated_limited_scope",members:findings,orphanRecords,summary:{compressionMembers:findings.length,calculated:calculated.length,missing:missing.length,notAssessed:notAssessed.length,orphanRecords:orphanRecords.length,designApproval:false},detail:"ظرفیت فشاری محدود E3/E4-2 برای اعضای واجد شرایط محاسبه شد. برای عضو دارای رکورد ناقص، شکل مقطع خارج از دامنه یا عنصر لاغر، ظرفیت تولید نشد. خروجی به‌تنهایی تأیید کامل عضو یا سازه نیست.",designApproval:false};
 }
 function selfTest(){
  const profile={name:"I-test",shape:"i",area:6912,E:200000,Fy:345,Ix:1.6e8,Iy:1.6e7,J:3e5,Cw:1e10,depth:400,flangeWidth:200,webThickness:12,flangeThickness:12,source:"test section",standard:"AISC",grade:"A992",sourceUrl:"https://example.com/section",sourceDate:"2026-12-01"};
  const model={nodes:[{x:0,y:0},{x:0,y:3000}],elements:[{id:"C1",i:0,j:1,section:{profile:"I-test"}}]};
  const combinedAnalysis={combinationBasis:{method:"LRFD"},members:[{id:"C1",force_diagram_local:[{N_N:-100000},{N_N:-120000}]}]};
  const record={memberId:"C1",approval:false,sectionFabricationType:"rolled",Lcx_mm:3000,Lcy_mm:4000,Lcz_mm:5000,effectiveLengthSource:"test calc",effectiveLengthSourceUrl:"https://example.com/effective",effectiveLengthSourceDate:"2026-12-01",torsionalRestraintSource:"test drawing",torsionalRestraintSourceUrl:"https://example.com/brace",torsionalRestraintSourceDate:"2026-12-01",torsionAboutShearCenter:true,lateralBraceOffset_mm:0};
  const run=(r=record,p=profile,m=combinedAnalysis)=>assessAiscE3E4Compression({model,combinedAnalysis:m,sectionBank:[p],compressionInputs:{records:[r]}});
  const good=run(),g=good.members[0];
  const slender=run(record,{...profile,webThickness:2});
  const offset=run({...record,lateralBraceOffset_mm:25});
  const missing=run({...record,effectiveLengthSourceUrl:""});
  const shape=run(record,{...profile,shape:"channel"});
  const asd=assessAiscE3E4Compression({model,combinedAnalysis:{...combinedAnalysis,combinationBasis:{method:"ASD"}},sectionBank:[profile],compressionInputs:{records:[record]}});
  const noMethod=assessAiscE3E4Compression({model,combinedAnalysis:{...combinedAnalysis,combinationBasis:{method:""}},sectionBank:[profile],compressionInputs:{records:[record]}});
  const orphan=run({...record,memberId:"C2"});
  const builtUp=run({...record,sectionFabricationType:"built-up"});\n  const pass=good.summary.calculated===1&&g.Pc_design_N>0&&g.designApproval===false&&g.torsionApplicable&&g.governingMode&&slender.members[0].status==="not_assessed"&&offset.members[0].status==="missing"&&missing.members[0].status==="missing"&&shape.members[0].status==="not_assessed"&&builtUp.members[0].status==="not_assessed"&&asd.members[0].method==="ASD"&&Math.abs(asd.members[0].designFactor-1/1.67)<1e-12&&noMethod.status==="missing"&&orphan.summary.orphanRecords===1;
  return {passed:pass,checks:11,detail:pass?"E3/E4-2, LRFD/ASD, local slenderness gate, offset-bracing gate, evidence gates and orphan records passed.":"One or more E3/E4 regression checks failed."};
 }
 const api={assessAiscE3E4Compression,selfTest,columnCurve};root.SAHROUDAiscCompressionStrength=api;
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
