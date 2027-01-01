/* SAHROUD structural check register — transparent scope/status reporting, not code approval. */
(function(root){
 "use strict";
 const STATUS={calculated:"محاسبه‌شده (غربالگری)",missing:"نیازمند ورودی",review:"نیازمند بازبینی مهندسی",not_assessed:"ارزیابی‌نشده / پیاده‌سازی‌نشده"};
 const numeric=v=>{if(typeof v==="number")return Number.isFinite(v)?v:null;if(typeof v==="string"&&v.trim()!==""){const n=Number(v);return Number.isFinite(n)?n:null;}return null;};
 const validPositive=v=>{const n=numeric(v);return n!==null&&n>0;};
 const validIsoDate=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v??""));if(!m)return false;const t=Date.parse(String(v)+"T00:00:00Z");return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===String(v)};
 function assessLtbInputReadiness(input={}){
  const model=input.model||{},elements=Array.isArray(model.elements)?model.elements:[],nodes=Array.isArray(model.nodes)?model.nodes:[];
  const rafters=elements.filter(e=>String(e.id||"").startsWith("رفتر "));
  const records=Array.isArray(input.memberRestraints?.records)?input.memberRestraints.records:[];
  const bank=Array.isArray(input.sectionBank)?input.sectionBank:[];
  if(!rafters.length)return {status:"missing",rafters:[],detail:"در مدل قاب فعلی عضو رفتر قابل شناسایی وجود ندارد؛ ابتدا مدل و تحلیل قاب را بسازید."};
  const findings=rafters.map(e=>{
   const id=String(e.id),matches=records.filter(r=>String(r?.memberId)===id),record=matches[0],profileName=e.section?.profile,profile=bank.find(p=>p?.name===profileName);
   const ni=nodes[e.i],nj=nodes[e.j];
   const validCoordinate=v=>numeric(v)!==null;
   const x1=numeric(ni?.x),y1=numeric(ni?.y),x2=numeric(nj?.x),y2=numeric(nj?.y);
   const length=ni&&nj&&[x1,y1,x2,y2].every(v=>v!==null)?Math.hypot(x2-x1,y2-y1):null;
   const lb=numeric(record?.lateralTorsionalUnbracedLength_mm),issues=[];
   if(matches.length>1)issues.push("برای این رفتر بیش از یک رکورد مهار ثبت شده است");
   if(!record)issues.push("رکورد مهار عضو ثبت نشده");
   else {
    if(record.memberType!=="rafter")issues.push("نوع رکورد باید rafter باشد");
    if(lb===null||lb<=0)issues.push("طول مهارنشده جانبی‌ـ‌پیچشی Lb ثبت نشده");
    if(length&&lb>length+1e-6)issues.push("طول Lb از طول هندسی عضو بیشتر است");
    for(const key of ["lateralRestraint","torsionalRestraint","endCondition","source"])if(!String(record[key]||"").trim())issues.push("شرح "+key+" ثبت نشده");
    const dateText=String(record.date??""),dateMatch=/^(\d{4})-(\d{2})-(\d{2})$/.exec(dateText);
    const validDate=!!dateMatch&&Number.isFinite(Date.parse(dateText+"T00:00:00Z"))&&new Date(dateText+"T00:00:00Z").toISOString().slice(0,10)===dateText;
    if(!validDate)issues.push("تاریخ رکورد باید یک روز تقویمی معتبر به شکل YYYY-MM-DD باشد");
    if(Array.isArray(record.restraints)&&length!==null&&record.restraints.some(p=>!p||typeof p!=="object"||Array.isArray(p)||p.position_mm===null||p.position_mm===undefined||numeric(p.position_mm)===null||numeric(p.position_mm)<0||numeric(p.position_mm)>length+1e-6))issues.push("مختصات یکی از مهارهای ثبت‌شده نامعتبر یا خارج از طول عضو است");
   }
   if(length===null||!Number.isFinite(length)||length<=0)issues.push("طول هندسی عضو از گره‌های مدل قابل استخراج نیست");
   if(!profile)issues.push("مقطع عضو در بانک مقاطع پیدا نشد");
   else {
    for(const key of ["E","Fy","Wx","Wy","J","Cw"])if(!validPositive(profile[key]))issues.push("خاصیت معتبر "+key+" در بانک مقاطع موجود نیست");
    if(!String(profile.source||"").trim()||!String(profile.standard||"").trim()||!String(profile.grade||"").trim()||!/^https?:\/\//i.test(String(profile.sourceUrl||""))||!validIsoDate(profile.sourceDate))issues.push("ردیابی منبع و تاریخ دیتاشیت مقطع کامل نیست");
   }
   return {memberId:id,profile:profileName||null,length_mm:length,Lb_mm:lb,status:issues.length?"missing":"review",issues};
  });
  const missing=findings.filter(x=>x.status==="missing");
  return {status:missing.length?"missing":"review",rafters:findings,detail:missing.length?"مدارک پایه برای همه رفترها کامل نیست: "+missing.map(x=>x.memberId+" — "+x.issues.join("، ")).join(" | "):"طول عضو، Lb، شرح مهار، شرایط انتهایی و خواص مستند E/Fy/W/J/Cw ثبت شده‌اند؛ این فقط آمادگی مستندات پایه است. Cb/نمودار لنگر، سختی و ظرفیت مهارها، محل اعمال بار، مقطع/محور واجد شرایط، ضابطه طراحی و معادلات مقاومت هنوز باید تعیین و پیاده‌سازی شوند؛ هیچ ظرفیت LTB محاسبه نشده است."};
 }
 function assessEulerDemandScreen(input={}){
  const model=input.model||{},analysis=input.analysis||{},bank=Array.isArray(input.sectionBank)?input.sectionBank:[];
  const elements=Array.isArray(model.elements)?model.elements:[],nodes=Array.isArray(model.nodes)?model.nodes:[],members=Array.isArray(analysis.members)?analysis.members:[];
  const Kx=numeric(input.Kx),Ky=numeric(input.Ky),columns=elements.filter(e=>String(e.id||"").startsWith("ستون-"));
  if(!columns.length||!validPositive(Kx)||!validPositive(Ky))return {status:"missing",columns:[],detail:"برای غربالگری بار محوری ستون‌ها، ستون‌های مدل و ضرایب مؤثر Kx/Ky مثبت و مشخص لازم‌اند."};
  const findings=columns.map(e=>{
   const member=members.find(m=>String(m.id)===String(e.id)),profile=bank.find(p=>p.name===e.section?.profile),ni=nodes[e.i],nj=nodes[e.j];
   const validCoordinate=v=>numeric(v)!==null;const x1=numeric(ni?.x),y1=numeric(ni?.y),x2=numeric(nj?.x),y2=numeric(nj?.y);const L=ni&&nj&&[x1,y1,x2,y2].every(v=>v!==null)?Math.hypot(x2-x1,y2-y1):null,issues=[];
   if(!member||!Array.isArray(member.force_diagram_local)||!member.force_diagram_local.length||member.force_diagram_local.some(p=>!p||typeof p!=="object"||p.N_N===null||p.N_N===undefined||numeric(p.N_N)===null))issues.push("نمودار نیروی محوری عضو تحلیل‌شده در دسترس نیست");
   if(!profile||![profile.area,profile.E,profile.Ix,profile.Iy].every(validPositive))issues.push("A، E، Ix و Iy معتبر از بانک مقاطع لازم است");
   if(L===null||!Number.isFinite(L)||L<=0)issues.push("طول هندسی ستون نامعتبر است");
   if(issues.length)return {memberId:String(e.id),status:"missing",issues};
   const compression_N=Math.max(0,...member.force_diagram_local.map(p=>-numeric(p.N_N)));
   const pcrX=Math.PI**2*Number(profile.E)*Number(profile.Ix)/(Kx*L)**2,pcrY=Math.PI**2*Number(profile.E)*Number(profile.Iy)/(Ky*L)**2,pcrMin=Math.min(pcrX,pcrY),ratio=compression_N/pcrMin;
   if(![compression_N,pcrX,pcrY,pcrMin,ratio].every(Number.isFinite)||pcrX<=0||pcrY<=0||pcrMin<=0||ratio<0){
    return {memberId:String(e.id),status:"missing",issues:["نتایج غربالگری اویلر از نظر عددی نامعتبر یا خارج از محدوده قابل نمایش است؛ مقادیر ورودی و واحدها را بررسی کنید"]};
   }
   return {memberId:String(e.id),profile:profile.name,length_mm:L,compression_N,pcrX_N:pcrX,pcrY_N:pcrY,pcrMin_N:pcrMin,ratio,governingAxis:pcrX<=pcrY?"x":"y",status:"review",issues:["غربالگری بار محوری در برابر بار بحرانی اویلر؛ ظرفیت طراحی آیین‌نامه‌ای نیست و اثرات نقص، تسلیم، کمانش موضعی و مرتبه دوم را پوشش نمی‌دهد"]};
  });
  const missing=findings.filter(x=>x.status==="missing");
  return {status:missing.length?"missing":"review",columns:findings,detail:missing.length?"برخی ستون‌ها ورودی ناقص دارند: "+missing.map(x=>x.memberId+" — "+x.issues.join("، ")).join(" | "):"نسبت N/Pcr اویلر برای ستون‌ها قابل گزارش است؛ تفسیر آن صرفاً غربالگری الاستیک است، نه ضریب بهره‌برداری طراحی."};
 }
 function assessShearDemandScreen(input={}){
  const analysis=input.analysis||{},members=Array.isArray(analysis.members)?analysis.members:[];
  if(!members.length)return {status:"missing",members:[],detail:"ابتدا تحلیل قاب و نمودار نیروی برشی اعضا باید تولید شود."};
  const findings=members.map(member=>{
   const id=String(member?.id||"عضو بدون شناسه"),section=member?.section||{},Av=numeric(section.Av);
   const diagram=Array.isArray(member?.force_diagram_local)?member.force_diagram_local:[];
   const issues=[];
   if(Av===null||Av<=0)issues.push("سطح مؤثر برش Av معتبر و مثبت در مقطع ثبت نشده");
   if(Av!==null&&Av>0){
    if(!String(section.AvSource||"").trim())issues.push("منبع اختصاصی Av از دیتاشیت ثبت نشده");
    if(!/^https?:\/\//i.test(String(section.AvSourceUrl||"")))issues.push("پیوند HTTP(S) منبع Av ثبت نشده");
    if(!validIsoDate(section.AvSourceDate))issues.push("تاریخ معتبر منبع Av به شکل YYYY-MM-DD ثبت نشده");
   }
   if(!diagram.length||diagram.some(p=>!p||typeof p!=="object"||numeric(p.V_N)===null))issues.push("نمودار نیروی برشی معتبر در تحلیل عضو موجود نیست");
   if(issues.length)return {memberId:id,status:"missing",issues};
   const maxV=Math.max(...diagram.map(p=>Math.abs(numeric(p.V_N))));
   const tau=maxV/Av;
   if(!Number.isFinite(maxV)||!Number.isFinite(tau))return {memberId:id,status:"missing",issues:["تنش برشی از نظر عددی نامعتبر است"]};
   return {memberId:id,Av_mm2:Av,maxV_N:maxV,maxAverageShearStress_MPa:tau,status:"review",issues:["تنش برشی متوسط V/Av فقط غربالگری تقاضاست؛ توزیع تنش، ظرفیت برشی آیین‌نامه‌ای، کمانش جان و اثرات موضعی کنترل نشده‌اند"]};
  });
  const missing=findings.filter(x=>x.status==="missing");
  const valid=findings.filter(x=>x.status==="review");
  const max=valid.reduce((best,x)=>!best||x.maxAverageShearStress_MPa>best.maxAverageShearStress_MPa?x:best,null);
  return {status:missing.length?"missing": "review",members:findings,maxAverageShearStress_MPa:max?.maxAverageShearStress_MPa??null,governingMember:max?.memberId??null,detail:missing.length?"برای بعضی اعضا داده کافی جهت غربالگری تنش برشی وجود ندارد: "+missing.map(x=>x.memberId+" — "+x.issues.join("، ")).join(" | "):"بیشینه تنش برشی متوسط V/Av برابر "+max.maxAverageShearStress_MPa.toFixed(3)+" MPa در "+max.memberId+" است؛ این مقدار ظرفیت برشی یا نسبت بهره‌برداری آیین‌نامه‌ای نیست."};
 }

 function assessMemberDemandReadiness(input={}){
  const envelope=input.demandEnvelope||null,model=input.model||{},elements=Array.isArray(model.elements)?model.elements:[],bank=Array.isArray(input.sectionBank)?input.sectionBank:[];
  if(!envelope||envelope.status!=="demand_only"||envelope.approval!==false||!Array.isArray(envelope.members)||!envelope.members.length)return {status:"missing",members:[],detail:"پوش تقاضای معتبر و تأییدنشده از ترکیب بار لازم است."};
  const findings=envelope.members.map(d=>{
   const element=elements.find(e=>String(e?.id||"")===String(d?.memberId||"")),profileName=element?.section?.profile||null,profile=bank.find(p=>p?.name===profileName),issues=[];
   if(!element)issues.push("عضو در مدل فعلی پیدا نشد");
   if(!profileName)issues.push("شناسه مقطع به عضو متصل نیست");
   if(profileName&&!profile)issues.push("مقطع در بانک مقاطع پیدا نشد");
   if(profile){
    for(const key of ["area","E","Fy","Ix","Iy","Wx","Wy"])if(!validPositive(profile[key]))issues.push("خاصیت "+key+" ناموجود یا نامعتبر است");
    if(!String(profile.source||"").trim())issues.push("عنوان منبع دیتاشیت ثبت نشده");
    if(!String(profile.standard||"").trim())issues.push("استاندارد مقطع ثبت نشده");
    if(!String(profile.grade||"").trim())issues.push("گرید فولاد ثبت نشده");
    if(!/^https?:\/\//i.test(String(profile.sourceUrl||"")))issues.push("پیوند HTTP(S) دیتاشیت ثبت نشده");
    if(!validIsoDate(profile.sourceDate))issues.push("تاریخ معتبر دیتاشیت ثبت نشده");
   }
   for(const key of ["N","V","M"]){const v=d?.[key];if(!v||numeric(v.value)===null||numeric(v.abs)===null||numeric(v.x_mm)===null)issues.push("تقاضای "+key+" یا ایستگاه آن ناقص است");}
   return {memberId:String(d?.memberId||"بدون شناسه"),profile:profileName,status:issues.length?"missing":"review",demand:{N:d?.N||null,V:d?.V||null,M:d?.M||null},issues};
  });
  const missing=findings.filter(x=>x.status==="missing");
  return {status:missing.length?"missing":"review",members:findings,detail:missing.length?missing.length+" عضو از "+findings.length+" عضو، داده یا مدرک پایه ناقص دارند؛ ظرفیت و نسبت بهره‌برداری محاسبه نشده است.":"برای همه اعضای پوش، خواص پایه و ردیابی دیتاشیت ثبت شده است؛ این فقط آمادگی داده است و تأیید ظرفیت یا انطباق نیست."};
 }

 function assessAiscH1Interaction(input={}){
  const combined=input.combinedAnalysis||{},raw=combined.combinationBasis||{};
  const basis=combined.members?.length?{reference:raw.reference,edition:raw.edition,clause:raw.clause,method:raw.method,runAt:combined.runAt,caseNames:(combined.cases||[]).map(x=>x.name),approval:false}:null;
  const records=Array.isArray(input.interactionEvidence?.records)?input.interactionEvidence.records.map(r=>({...r})):[];
  const byId=new Map(records.map(r=>[String(r.memberId||""),r]));
  (input.compressionDesign?.members||[]).filter(x=>x.status==="calculated_limited_scope"&&validPositive(x.Pc_design_N)).forEach(x=>{
   let r=byId.get(String(x.memberId));
   if(!r){r={memberId:String(x.memberId)};records.push(r);byId.set(String(x.memberId),r);}
   r.Pc_design_N=x.Pc_design_N;r.designMethod=x.method;r.capacitySource=x.capacitySource;r.capacitySourceUrl=x.capacitySourceUrl;r.capacitySourceDate=x.capacitySourceDate;
  });
  const api=root.SAHROUDAiscH1Interaction;
  return api?.assessAiscH1Interaction({analysis:{members:Array.isArray(combined.members)?combined.members:[]},model:input.model||{},evidence:{records},demandBasis:basis})||{status:"missing",members:[],summary:{compressionMembers:0,missing:0,exceeded:0,tensionUnassessed:0},detail:"ماژول غربالگری اندرکنش H1 بارگذاری نشده است"};
 }
 function assessStructuralChecks(input={}){
  const analysis=input.analysis||null,model=input.model||null,bank=Array.isArray(input.sectionBank)?input.sectionBank:[];
  const members=analysis&&Array.isArray(analysis.members)?analysis.members:[];
  const elements=model&&Array.isArray(model.elements)?model.elements:[];
  const columns=elements.filter(e=>String(e.id||"").startsWith("ستون-"));
  const allElastic=members.length>0&&members.every(m=>{const s=m.section||{};return [s.A,s.W,s.Fy].every(validPositive)&&["x","y"].includes(s.bendingAxis)});
  const axisMappingFindings=members.map(m=>{
   const s=m.section||{},angle=numeric(s.sectionRotationDeg),axis=s.bendingAxis;
   let mappedAxis=null;
   if(angle!==null){
    const normalized=((angle%180)+180)%180,tolerance=1e-6;
    if(Math.min(normalized,180-normalized)<=tolerance)mappedAxis="x";
    else if(Math.abs(normalized-90)<=tolerance)mappedAxis="y";
   }
   const ok=["x","y"].includes(axis)&&mappedAxis===axis;
   return {memberId:String(m.id||"عضو بدون شناسه"),axis:axis||null,sectionRotationDeg:angle,mappedAxis,ok};
  });
  const axisMappingMissing=axisMappingFindings.filter(x=>!x.ok);
  const axisMappingStatus=!members.length||axisMappingMissing.length?"missing":"review";
  const axisMappingDetail=!members.length?"پس از تحلیل قاب، محور اصلی مقطع و زاویه چرخش واقعی هر عضو لازم است.":axisMappingMissing.length?"نگاشت محور/زاویه برای این اعضا ناقص یا ناسازگار است: "+axisMappingMissing.map(x=>x.memberId+" (محور "+(x.axis||"ثبت‌نشده")+"، زاویه "+(x.sectionRotationDeg===null?"ثبت‌نشده":x.sectionRotationDeg)+"°، محور متناظر "+(x.mappedAxis||"نامعتبر")+")").join("؛ "):"محور مقطع و زاویه ثبت‌شده برای همه اعضا سازگارند (۰/۱۸۰° ↔ X، ۹۰/۲۷۰° ↔ Y). این فقط سازگاری داده‌های مدل است؛ جهت نصب واقعی باید با نقشه اجرایی/دیتاشیت یا بازدید سایت تطبیق داده شود. حل‌گر قاب دوبعدی همچنان فقط خمش صفحه‌ای حول Mz محلی را حل می‌کند و کوپل خمش سه‌بعدی را مدل نمی‌کند.";
  const kx=numeric(input.Kx),ky=numeric(input.Ky);
  const profiles=columns.map(e=>bank.find(p=>p.name===e.section?.profile)).filter(Boolean);
  const eulerReady=columns.length>0&&validPositive(kx)&&validPositive(ky)&&profiles.length===columns.length&&profiles.every(p=>[p.area,p.E,p.Ix,p.Iy].every(validPositive));
  const referencedProfiles=[...new Set(elements.map(e=>e.section?.profile).filter(Boolean))];
  const referencedRecords=referencedProfiles.map(name=>({name,profile:bank.find(p=>p.name===name)||null}));
  const missingProfileRecords=referencedRecords.filter(x=>!x.profile);
  const incompleteProfileRecords=referencedRecords.filter(x=>x.profile&&[x.profile.area,x.profile.Fy,x.profile.E,x.profile.Ix,x.profile.Iy,x.profile.Wx,x.profile.Wy].some(v=>!validPositive(v)));
  const untraceableProfileRecords=referencedRecords.filter(x=>x.profile&&(!String(x.profile.source||"").trim()||!String(x.profile.standard||"").trim()||!String(x.profile.grade||"").trim()||!/^https?:\/\//i.test(String(x.profile.sourceUrl||""))||!validIsoDate(x.profile.sourceDate)));
  const profileTraceStatus=!referencedRecords.length||missingProfileRecords.length||incompleteProfileRecords.length?"missing":untraceableProfileRecords.length?"missing":"review";
  const profileTraceDetail=!referencedRecords.length?"در مدل تحلیل‌شده هنوز مقطع ثبت‌شده‌ای به اعضا متصل نیست":missingProfileRecords.length?"رکوردهای بانک مقاطع پیدا نشد: "+missingProfileRecords.map(x=>x.name).join("، "):incompleteProfileRecords.length?"خواص A، Fy، E، Ix، Iy، Wx و Wy برای این مقاطع کامل نیست: "+incompleteProfileRecords.map(x=>x.name).join("، "):untraceableProfileRecords.length?"برای این مقاطع عنوان منبع، استاندارد، گرید، پیوند HTTP(S) و تاریخ منبع کامل نیست: "+untraceableProfileRecords.map(x=>x.name).join("، "):"خواص اصلی، استاندارد، گرید، پیوند منبع و تاریخ ثبت شده‌اند؛ اصالت دیتاشیت و انطباق خواص همچنان نیازمند بررسی مهندس است";
  const eulerDemandScreen=assessEulerDemandScreen(input);
  const shearDemandScreen=assessShearDemandScreen(input);
  const shearCapacityDesign=root.SAHROUDAiscG21Shear?.assessAiscG21Shear({analysis,model,sectionBank:bank,combinedAnalysis:input.combinedAnalysis||{},shearInputs:input.shearInputs||{records:[]}})||{status:"missing",members:[],summary:{calculated:0,missing:0,notAssessed:0,designApproval:false},detail:"ماژول محدود مقاومت برشی AISC G2.1 بارگذاری نشده است",designApproval:false};
  const tensionDesign=root.SAHROUDAiscD2Tension?.assessAiscD2Tension({analysis,model,sectionBank:bank,combinedAnalysis:input.combinedAnalysis||{},tensionInputs:input.tensionInputs||{records:[]}})||{status:"missing",members:[],summary:{tensionMembers:0,calculated:0,partial:0,missing:0,designApproval:false},detail:"ماژول محدود مقاومت کششی AISC D2/D3 بارگذاری نشده است",designApproval:false};
  const tensionFlexureInteraction=root.SAHROUDAiscH1TensionFlexure?.assessAiscH1TensionFlexure({tensionDesign,demandBasis:input.tensionFlexureInputs?.demandBasis||{},evidence:input.tensionFlexureInputs||{records:[]}})||{status:"missing",members:[],summary:{tensionMembers:0,calculated:0,review:0,missing:0,designApproval:false},detail:"ماژول محدود اندرکنش کشش و خمش H1.2 بارگذاری نشده است",designApproval:false};
  const blockShearDesign=root.SAHROUDAiscJ43BlockShear?.assessAiscJ43BlockShear({designBasis:input.blockShearInputs?.designBasis||{},blockShearInputs:input.blockShearInputs||{records:[]}})||{status:"missing",connections:[],summary:{total:0,calculated:0,review:0,missing:0,designApproval:false},detail:"ماژول محدود J4.3 بارگذاری نشده است",designApproval:false};
  const boltEvidence=root.SAHROUDAiscJ3BoltEvidence?.assessAiscJ3BoltEvidence({designBasis:input.boltInputs?.designBasis||{},boltInputs:input.boltInputs||{records:[]}})||{status:"not_assessed",connections:[],summary:{total:0,ready:0,missing:0,designApproval:false,capacityCalculated:false},detail:"ماژول ممیزی شواهد پیچ J3 بارگذاری نشده است"};
  const compressionDesign=root.SAHROUDAiscCompressionStrength?.assessAiscE3E4Compression({model,combinedAnalysis:input.combinedAnalysis||{},sectionBank:bank,compressionInputs:input.compressionInputs||{records:[]}})||{status:"missing",members:[],summary:{compressionMembers:0,calculated:0,missing:0,notAssessed:0,designApproval:false},detail:"ماژول محاسبه ظرفیت فشاری AISC E3/E4 بارگذاری نشده است",designApproval:false};
  const compressionByMember=new Map((compressionDesign.members||[]).filter(x=>x.status==="calculated_limited_scope"&&validPositive(x.Pc_design_N)).map(x=>[String(x.memberId),x]));
  const interactionEvidence=Array.isArray(input.evidence?.records)?input.evidence.records.map(record=>{
   const calculated=compressionByMember.get(String(record?.memberId||""));
   if(!calculated)return record;
   const governingMode=typeof calculated.governingMode==="string"&&calculated.governingMode.trim()?calculated.governingMode.trim():(typeof calculated.compressionGoverningMode==="string"&&calculated.compressionGoverningMode.trim()?calculated.compressionGoverningMode.trim():(typeof calculated.governing_mode==="string"&&calculated.governing_mode.trim()?calculated.governing_mode.trim():null));
   return {...record,Pc_design_N:calculated.Pc_design_N,designMethod:calculated.method,capacitySource:calculated.capacitySource,capacitySourceUrl:calculated.capacitySourceUrl,capacitySourceDate:calculated.capacitySourceDate,compressionCapacityBasis:"AISC 360-22 Chapter E limited E3/E4-2 calculation",compressionGoverningMode:governingMode,governingMode};
  }):input.evidence?.records;
  const interactionScreen=assessAiscH1Interaction({...input,interactionEvidence:{...(input.interactionEvidence||{}),records:interactionEvidence||[]},compressionDesign});
  const torsionMissing=referencedRecords.filter(x=>!x.profile||!validPositive(x.profile.J)||!validPositive(x.profile.Cw));
  const torsionStatus=!referencedRecords.length||torsionMissing.length||profileTraceStatus==="missing"?"missing":"review";
  const torsionDetail=!referencedRecords.length?"هیچ مقطع ارجاع‌شده‌ای برای ممیزی خواص پیچشی وجود ندارد":torsionMissing.length?"ثابت J (mm⁴) یا Cw (mm⁶) برای این مقاطع ثبت نشده است: "+torsionMissing.map(x=>x.name).join("، "):profileTraceStatus==="missing"?"ردیابی منبع، استاندارد، گرید، پیوند و تاریخ دیتاشیت برای همه مقاطع کامل نیست":"J و Cw همراه با مشخصات منبع ثبت شده‌اند؛ صحت دیتاشیت و تناسب خواص با شکل/محور مقطع باید مهندسی بازبینی شود؛ این وضعیت محاسبه ظرفیت یا کنترل LTB نیست";

  const ltbEvidence=root.SAHROUDLtbInputRegister?.assessLtbDesignInputs({model,ltbInputs:input.ltbInputs||{records:[]}})||{status:"missing",rafters:[],detail:"ماژول دفتر شواهد LTB بارگذاری نشده است"};
  const ltbRafters=Array.isArray(ltbEvidence.rafters)?ltbEvidence.rafters:[];
  const ltbCalculated=ltbRafters.filter(x=>["pass","fail"].includes(x.f2Design?.status));
  const ltbUnassessed=ltbRafters.filter(x=>!["pass","fail"].includes(x.f2Design?.status));
  const ltbDetail=ltbRafters.length
   ? "رفترهای مدل: "+ltbRafters.length+"؛ محاسبه F2: "+ltbCalculated.length+" (قبول محدود: "+ltbCalculated.filter(x=>x.f2Design.status==="pass").length+"، بیش از ظرفیت: "+ltbCalculated.filter(x=>x.f2Design.status==="fail").length+")؛ ارزیابی‌نشده: "+ltbUnassessed.length+". "+(ltbEvidence.detail||"")+" این خروجی فقط برای خمش خالص، I دوبل‌متقارن فشرده و شواهد Lb/Cb/مهار معتبر است."
   : (ltbEvidence.detail||"رفتر قابل شناسایی نیست؛ ظرفیت F2 محاسبه نشده است.");
  const plateGeometrySelfTest=root.SAHROUDSectionPlateGeometry?.selfTest?.()||null;
  const memberRestraintsSelfTest=root.SAHROUDMemberRestraints?.selfTest?.()||null;
  const ltbInputSelfTest=root.SAHROUDLtbInputRegister?.selfTest?.()||null;
  const ltbInputReadiness=assessLtbInputReadiness(input);
  const plateResults=Array.isArray(input.plateGeometry?.results)?input.plateGeometry.results:[];
  const plateGeometryDetail=plateResults.length?plateResults.map(p=>{
   if(p.status!=="review")return String(p.profile||"مقطع نامشخص")+": "+String(p.reason||"هندسه قابل محاسبه نیست");
   const values=p.geometry==="idealized-symmetric-I"?[
    "پیش‌آمدگی بال/tf="+Number(p.flangeOutstandToThickness).toFixed(2),
    "ارتفاع آزاد جان/tw="+Number(p.webClearHeightToThickness).toFixed(2)
   ]:[
    "عرض تخت/tf="+Number(p.flatWidthToThickness).toFixed(2),
    "ارتفاع تخت/tw="+Number(p.flatHeightToThickness).toFixed(2)
   ];
   return String(p.profile||"مقطع نامشخص")+": "+values.join("؛ ");
  }).join(" | "):"خروجی تفصیلی نسبت‌های هندسی برای مقاطع ارجاع‌شده در دسترس نیست.";
  const demandEnvelope=input.demandEnvelope||null;
  const memberDemandReadiness=assessMemberDemandReadiness(input);
  const demandKeys=["N","V","M"];
  const demandEnvelopeValid=!!demandEnvelope&&demandEnvelope.status==="demand_only"&&demandEnvelope.approval===false&&Array.isArray(demandEnvelope.members)&&demandEnvelope.members.length>0&&demandEnvelope.leaders&&demandKeys.every(key=>Array.isArray(demandEnvelope.leaders[key])&&demandEnvelope.leaders[key].length>0&&demandEnvelope.leaders[key].every(x=>x&&String(x.memberId||"").trim()&&numeric(x.value)!==null&&numeric(x.x_mm)!==null));
  const demandLeaderDetail=demandEnvelopeValid?demandKeys.map(key=>{
   const leader=demandEnvelope.leaders[key][0];
   return (key==="N"?"N":key==="V"?"V":"M")+" حاکم: "+leader.memberId+"، "+numeric(leader.value)+"، x="+numeric(leader.x_mm)+" mm";
  }).join(" | "):"";
  const checks=[
   {id:"bolt-evidence-j3",name:"آمادگی شواهد اتصالات پیچی AISC J3",status:boltEvidence.status,detail:boltEvidence.detail},
   {id:"plate-geometry-self-test",name:"آزمون داخلی ماژول هندسه مقاطع ورقی",status:plateGeometrySelfTest?(plateGeometrySelfTest.passed?"calculated":"review"):"not_assessed",detail:plateGeometrySelfTest?("آزمون‌های داخلی: "+plateGeometrySelfTest.summary.passed+"/"+plateGeometrySelfTest.summary.total+" موفق؛ ناموفق: "+plateGeometrySelfTest.summary.failed+(plateGeometrySelfTest.passed?"":" — "+plateGeometrySelfTest.checks.filter(x=>!x.passed).map(x=>x.name).join("، "))):"تابع آزمون خودکار ماژول هندسه مقاطع بارگذاری نشده است"},
   {id:"member-restraints-self-test",name:"آزمون داخلی ممیزی مهار اعضا و سازگاری LTB",status:memberRestraintsSelfTest?(memberRestraintsSelfTest.passed?"calculated":"review"):"not_assessed",detail:memberRestraintsSelfTest?("آزمون‌های داخلی: "+memberRestraintsSelfTest.summary.passed+"/"+memberRestraintsSelfTest.summary.total+" موفق؛ ناموفق: "+memberRestraintsSelfTest.summary.failed+(memberRestraintsSelfTest.passed?"":" — "+memberRestraintsSelfTest.checks.filter(x=>!x.passed).map(x=>x.name).join("، "))):"تابع آزمون خودکار ماژول ممیزی مهار اعضا بارگذاری نشده است"},
   {id:"ltb-input-self-test",name:"آزمون داخلی اعتبارسنجی ورودی‌های LTB",status:ltbInputSelfTest?(ltbInputSelfTest.passed?"calculated":"review"):"not_assessed",detail:ltbInputSelfTest?("آزمون‌های داخلی: "+ltbInputSelfTest.summary.passed+"/"+ltbInputSelfTest.summary.total+" موفق؛ ناموفق: "+ltbInputSelfTest.summary.failed+(ltbInputSelfTest.passed?"":" — "+ltbInputSelfTest.checks.filter(x=>!x.passed).map(x=>x.name).join("، "))):"تابع آزمون خودکار اعتبارسنجی ورودی‌های LTB بارگذاری نشده است"},
   {id:"frame",name:"تحلیل قاب دوبعدی",status:analysis&&members.length?"calculated":"missing",detail:analysis&&members.length?"حل خطی الاستیک قاب و خروجی اعضا موجود است":"مدل قاب باید تولید و تحلیل شود"},
   {id:"combined-demand-envelope",name:"پوش تقاضای حاکم ترکیب بار اعضا (N، V، M)",status:demandEnvelopeValid?"review":"missing",detail:demandEnvelopeValid?"پوش تقاضای ترکیبی برای "+demandEnvelope.members.length+" عضو متصل است؛ "+demandLeaderDetail+"؛ این فقط گزارش تقاضا است و مقایسه ظرفیت/بهره‌برداری یا تأیید آیین‌نامه‌ای انجام نشده است":"ابتدا ترکیب بار خطی را اجرا کنید تا پوش تقاضای معتبر N، V و M به دفتر کنترل‌ها متصل شود؛ هیچ ظرفیت مقاومتی از این کنترل استنتاج نمی‌شود."},
   {id:"member-demand-readiness",name:"تطبیق تقاضای N/V/M با داده مستند مقطع همه اعضا",status:memberDemandReadiness.status,detail:memberDemandReadiness.detail},
   {id:"frame-axis-mapping",name:"تطبیق محور اصلی مقطع و زاویه نصب با صفحه قاب",status:axisMappingStatus,detail:axisMappingDetail},
   {id:"equilibrium",name:"تعادل کلی نیرو و لنگر",status:analysis?.equilibrium?(analysis.equilibrium.passed?"calculated":"review"):"missing",detail:analysis?.equilibrium?(analysis.equilibrium.passed?"باقیمانده تعادل در تلرانس حل‌گر است":"باقیمانده تعادل از تلرانس حل‌گر بیشتر است"):"نتیجه تحلیل و واکنش‌ها در دسترس نیست"},
   {id:"section-data",name:"کامل‌بودن و ردیابی‌پذیری داده مقاطع",status:profileTraceStatus,detail:profileTraceDetail},
   {id:"torsional-properties",name:"کامل‌بودن خواص پیچشی J و تابیدگی Cw",status:torsionStatus,detail:torsionDetail},
   {id:"elastic-demand",name:"تقاضای تنش الاستیک در طول اعضا",status:allElastic?"calculated":"missing",detail:allElastic?"غربالگری تنش نرمال با A، W و Fy و محور خمشی ثبت‌شده؛ نه کنترل مقاومت طراحی":"برای همه اعضا A، W، Fy و محور خمشی معتبر و متصل به مدل لازم است"},
   {id:"euler",name:"غربالگری کمانش اویلر و نسبت N/Pcr ستون‌ها",status:eulerReady?(eulerDemandScreen.status==="missing"?"missing":"review"):"missing",detail:eulerReady?eulerDemandScreen.detail:"مقطع معتبر ستون، Ag، E، Ix، Iy و ضرایب Kx/Ky مهندس لازم است"},
   {id:"shear-demand",name:"غربالگری تنش برشی متوسط V/Av",status:shearDemandScreen.status,detail:shearDemandScreen.detail},
   {id:"shear-capacity",name:"محاسبه محدود مقاومت برشی AISC G2.1 برای مقاطع I نوردشده",status:shearCapacityDesign.status,detail:shearCapacityDesign.detail},
   {id:"tension-capacity",name:"محاسبه محدود مقاومت کششی محوری AISC D2/D3",status:tensionDesign.status,detail:tensionDesign.detail},
   {id:"local-buckling",name:"کمانش موضعی و اعوجاجی مقاطع",status:(input.plateGeometry?.summary?.total>0&&input.plateGeometry.summary.missing===0)?"review":"missing",detail:(input.plateGeometry?.summary?.total>0&&input.plateGeometry.summary.missing===0)?"نسبت‌های هندسی اجزای ورقی محاسبه شده‌اند. "+plateGeometryDetail+"؛ این اعداد فقط نسبت هندسی‌اند؛ طبقه‌بندی آیین‌نامه‌ای، حد مجاز، کمانش اعوجاجی و مقاومت هنوز پیاده‌سازی نشده‌اند و به ضابطه معتبر نیاز دارند.":"هندسه معتبر اجزای مقطع برای همه پروفیل‌های ارجاع‌شده در مدل در دسترس نیست؛ برای محاسبه نسبت‌های هندسی، شکل پشتیبانی‌شده (I متقارن، RHS یا SHS) و ابعاد سازگار باید در بانک مقاطع ثبت شود. "+plateGeometryDetail},
   {id:"ltb-input-readiness",name:"آمادگی مستندات پایه برای کمانش جانبی‌ـ‌پیچشی رفتر",status:ltbInputReadiness.status,detail:ltbInputReadiness.detail},
   {id:"ltb-design-inputs",name:"کامل‌بودن شواهد تکمیلی طراحی LTB",status:ltbEvidence.status,detail:ltbEvidence.detail},
   {id:"ltb",name:"محاسبه محدود مقاومت خمشی و کمانش جانبی‌ـ‌پیچشی رفتر طبق AISC F2",status:ltbCalculated.length?"review":ltbEvidence.status==="missing"?"missing":"review",detail:ltbDetail},
   {id:"interaction",name:"غربالگری محدود اندرکنش فشار و خمش AISC H1-1a/1b",status:interactionScreen.status,detail:interactionScreen.detail},
   {id:"tension-flexure-interaction",name:"اندرکنش محدود کشش و خمش AISC H1.2 / H1-1a,b",status:tensionFlexureInteraction.status,detail:tensionFlexureInteraction.detail},
   {id:"interaction-full",name:"اندرکنش کامل N-M-V و کنترل اعضای کششی",status:"not_assessed",detail:"H1-2 اعضای کششی، خمش دومحوره، ظرفیت‌های محاسبه‌شده خودکار، برش و اندرکنش کامل هنوز پیاده‌سازی نشده‌اند"},
   {id:"second-order",name:"تحلیل مرتبه دوم و اثر P-Δ / P-δ",status:"not_assessed",detail:"حل‌گر فعلی خطی الاستیک و با تغییرشکل کوچک است"},
   {id:"unbraced-length",name:"طول مهارنشده و شرایط انتهایی اعضا",status:(input.memberRestraints&&input.memberIds?.length&&input.memberIds.every(id=>input.memberRestraints.records?.some(r=>r.memberId===String(id)))&&root.SAHROUDMemberRestraints?.validateMemberRestraints(input.memberRestraints).ok)?"review":"missing",detail:(input.memberRestraints&&input.memberIds?.length&&input.memberIds.every(id=>input.memberRestraints.records?.some(r=>r.memberId===String(id)))&&root.SAHROUDMemberRestraints?.validateMemberRestraints(input.memberRestraints).ok)?"رکورد مهار برای همه اعضای مدل موجود است؛ کفایت مهار، طول‌های مؤثر و شرایط اتصال باید مستقل با نقشه و مهندس بازبینی شوند":"برای تمام اعضای مدل، طول مهارنشده، مهار جانبی/پیچشی، شرایط انتهایی، منبع و تاریخ معتبر ثبت نشده است"},
   {id:"block-shear",name:"کنترل محدود گسیختگی بلوکی اتصالات AISC J4.3",status:blockShearDesign.status,detail:blockShearDesign.detail},
   {id:"connections",name:"طراحی کامل اتصالات و انتقال نیرو",status:"not_assessed",detail:"ممیزی شواهد پیچ J3 افزوده شده، اما ظرفیت پیچ، اندرکنش کشش/برش، bearing/tear-out، جوش، ورق اتصال، گاست و جزئیات انتقال نیرو هنوز محاسبه و تأیید نشده‌اند"},
   {id:"bracing",name:"طراحی ظرفیت مهاربندی و پایداری کلی سه‌بعدی",status:"not_assessed",detail:"مدل خرپای طولی فعلی محوری و ساده‌شده است؛ پایداری کلی و ظرفیت کامل مهاربندها تأیید نمی‌شود"},
   {id:"code-scope",name:"انطباق و دامنه کاربرد آیین‌نامه",status:"review",detail:"گلخانه سازه‌ای با کاربری و رفتار خاص است؛ دامنه مبحث دهم مقررات ملی ساختمان (ویرایش ۱۴۰۱) برای ساختمان‌هاست و نباید بدون احراز دامنه کاربرد، به‌طور خودکار تنها مبنای طراحی گلخانه فرض شود. استاندارد ملی ایران ۱۵۵۶۵-۱ (سازه گلخانه) و نشریه ۴۷۴ (مبانی و ضوابط طراحی گلخانه، ۱۳۸۷) باید از نسخه‌های معتبر و کامل بررسی شوند. درباره دامنه، اعتبار و تفاوت احتمالی این دو مرجع، مرجع حاکم پروژه باید با استناد به اسناد رسمی و تأیید مرجع صدور مجوز/مهندس مسئول تعیین و در پرونده طراحی ثبت شود. تا ثبت شماره و ویرایش سند، بندهای دقیق، ترکیبات بار و روش طراحی مصوب پروژه، هیچ کنترل مقاومتی نباید تأیید آیین‌نامه‌ای تلقی شود."}
  ];
  return {statusLabels:STATUS,checks,shearDemandScreen,shearCapacityDesign,tensionDesign,tensionFlexureInteraction,blockShearDesign,boltEvidence,memberDemandReadiness,ltbEvidence,compressionDesign,interactionScreen,summary:{total:checks.length,calculated:checks.filter(x=>x.status==="calculated").length,missing:checks.filter(x=>x.status==="missing").length,review:checks.filter(x=>x.status==="review").length,notAssessed:checks.filter(x=>x.status==="not_assessed").length,notImplemented:checks.filter(x=>x.status==="not_assessed").length,designApproval:false}};
 }
 root.SAHROUDStructuralCheckRegister={assessStructuralChecks,assessMemberDemandReadiness,assessLtbInputReadiness,assessEulerDemandScreen,assessShearDemandScreen,STATUS};
})(typeof globalThis!=="undefined"?globalThis:window);
