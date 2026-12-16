/* Limited AISC 360-22 H1-1a/H1-1b compression + major-axis flexure screen.
 * Uses externally documented design strengths; it does NOT calculate Pn/Mn or certify code applicability.
 */
(function(root){
 "use strict";
 const num=v=>{if(typeof v==="number")return Number.isFinite(v)?v:null;if(typeof v==="string"&&v.trim()!==""){const n=Number(v);return Number.isFinite(n)?n:null;}return null;};
 const positive=v=>{const n=num(v);return n!==null&&n>0;};
 const iso=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v??""));if(!m)return false;const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));return d.getUTCFullYear()===+m[1]&&d.getUTCMonth()+1===+m[2]&&d.getUTCDate()===+m[3];};
 const url=v=>/^https?:\/\//i.test(String(v??"").trim());
 function assessAiscH1Interaction(input={}){
  const analysis=input.analysis||{},model=input.model||{},members=Array.isArray(analysis.members)?analysis.members:[],elements=Array.isArray(model.elements)?model.elements:[],records=Array.isArray(input.evidence?.records)?input.evidence.records:[],basis=input.demandBasis||null;
  const basisReady=!!basis&&basis.approval===false&&String(basis.reference||"").trim()!==""&&String(basis.edition||"").trim()!==""&&String(basis.clause||"").trim()!==""&&["LRFD","ASD"].includes(String(basis.method||""))&&String(basis.runAt||"").trim()!==""&&Array.isArray(basis.caseNames)&&basis.caseNames.length>0;
  if(!members.length)return {status:"missing",members:[],summary:{compressionMembers:0,missing:0,exceeded:0,tensionUnassessed:0},detail:"ابتدا تحلیل ترکیب بار خطی معتبر اجرا شود؛ تحلیل حالت بار منفرد برای این کنترل پذیرفته نیست."};
  if(!basisReady)return {status:"missing",members:[],summary:{compressionMembers:0,missing:members.length,exceeded:0,tensionUnassessed:0},detail:"مرجع، ویرایش، بند، روش LRFD/ASD، زمان اجرا و نام ترکیب‌های بار باید ثبت شوند."};
  const ids=new Set(),duplicates=new Set();records.forEach(r=>{const id=String(r?.memberId||"");if(ids.has(id))duplicates.add(id);ids.add(id);});
  const findings=[];
  for(const m of members){
   const id=String(m?.id||""),diagram=Array.isArray(m?.force_diagram_local)?m.force_diagram_local:[],compression=diagram.some(p=>num(p?.N_N)!==null&&num(p.N_N)<-1e-9);
   if(!compression)continue;
   const issues=[],element=elements.find(e=>String(e?.id||"")===id),matches=records.filter(r=>String(r?.memberId||"")===id),r=matches[0];
   if(!id)issues.push("شناسه عضو خالی است");
   if(!element)issues.push("عضو در مدل فعلی پیدا نشد");
   if(matches.length>1||duplicates.has(id))issues.push("رکورد شواهد اندرکنش تکراری است");
   if(!r)issues.push("مقاومت‌های طراحی مستند Pc و Mc برای عضو ثبت نشده‌اند");
   if(!diagram.length||diagram.some(p=>!p||num(p.x_mm)===null||num(p.N_N)===null||num(p.M_Nmm)===null))issues.push("نمودار ترکیبی باید در تمام ایستگاه‌ها x، N و M عددی داشته باشد");
   const axis=element?.section?.bendingAxis;
   if(!["x","y"].includes(axis))issues.push("محور خمشی عضو در مدل صریحاً تعیین نشده است");
   if(r){
    if(r.approval!==false)issues.push("رکورد باید صریحاً تأییدنشده و صرفاً برای غربالگری ثبت شود");
    if(r.designMethod!==basis.method)issues.push("روش طراحی مقاومت‌ها با روش ترکیب بار یکسان نیست");
    if(!positive(r.Pc_design_N)||!positive(r.Mc_design_Nmm))issues.push("Pc_design_N و Mc_design_Nmm باید مثبت و از قبل طبق مبنای معتبر تعیین شده باشند");
    if(r.bendingAxis!==axis)issues.push("محور مقاومت خمشی با محور عضو در مدل تطابق ندارد");
    if(r.sectionSymmetry!=="doubly-symmetric"||r.memberScope!=="compression-plus-major-axis-flexure")issues.push("دامنه H1-1a/b فقط برای عضو دوبل‌متقارن تحت فشار و خمش حول محور اصلی در این غربالگر پذیرفته می‌شود");
    for(const k of ["capacitySource","designStandard","designEdition","designClause","designApplicability"])if(!String(r[k]||"").trim())issues.push("مدرک "+k+" ثبت نشده است");
    for(const k of ["capacitySourceUrl","designSourceUrl"])if(!url(r[k]))issues.push("پیوند HTTP(S) برای "+k+" معتبر نیست");
    for(const k of ["capacitySourceDate","designSourceDate"])if(!iso(r[k]))issues.push("تاریخ "+k+" معتبر نیست و باید YYYY-MM-DD باشد");
    const ax=r.axisMapping||{};
    if(ax.framePlane!=="global_XY"||ax.frameMomentComponent!=="local_Mz"||ax.sectionBendingAxis!==axis||!String(ax.orientationDescription||"").trim()||!String(ax.source||"").trim()||!url(ax.sourceUrl)||!iso(ax.sourceDate))issues.push("نگاشت local_Mz به محور مقطع و سند جهت‌گذاری نصب کامل نیست");
   }
   if(issues.length){findings.push({memberId:id,status:"missing",issues,stations:[]});continue;}
   const Pc=num(r.Pc_design_N),Mc=num(r.Mc_design_Nmm),stations=[];let tensionStations=0;
   for(const p of diagram){
    const N=num(p.N_N),M=num(p.M_Nmm),x=num(p.x_mm);
    if(N>1e-9){tensionStations++;continue;}
    const Pr=Math.max(0,-N),Mr=Math.abs(M),axialRatio=Pr/Pc,flexuralRatio=Mr/Mc;
    const interactionRatio=axialRatio>=0.2?axialRatio+(8/9)*flexuralRatio:axialRatio/2+flexuralRatio;
    if(![Pr,Mr,axialRatio,flexuralRatio,interactionRatio].every(Number.isFinite)){issues.push("نتیجه H1 از نظر عددی نامعتبر است");break;}
    stations.push({x_mm:x,Pr_N:Pr,Mr_Nmm:Mr,axialRatio,flexuralRatio,interactionRatio,formula:axialRatio>=0.2?"H1-1a":"H1-1b"});
   }
   if(issues.length){findings.push({memberId:id,status:"missing",issues,stations});continue;}
   const governing=stations.reduce((a,b)=>!a||b.interactionRatio>a.interactionRatio?b:a,null);
   findings.push({memberId:id,status:"review",bendingAxis:axis,designMethod:r.designMethod,Pc_design_N:Pc,Mc_design_Nmm:Mc,governing,tensionStations,exceeded:!!governing&&governing.interactionRatio>1,scopeComplete:tensionStations===0,issues:tensionStations?["این غربالگر فقط فشار+خمش H1-1a/b را پوشش می‌دهد؛ "+tensionStations+" ایستگاه کششی به کنترل H1-2 نیاز دارد و ارزیابی نشده است"]:["نسبت با مقاومت‌های طراحی ورودی محاسبه شد؛ ظرفیت Pc/Mc در این ماژول محاسبه نشده است"],stations});
  }
  const missing=findings.filter(x=>x.status==="missing"),exceeded=findings.filter(x=>x.exceeded),tension=findings.reduce((n,x)=>n+(x.tensionStations||0),0);
  return {status:missing.length?"missing":findings.length?"review":"missing",members:findings,summary:{compressionMembers:findings.length,missing:missing.length,exceeded:exceeded.length,tensionUnassessed:tension},detail:!findings.length?"عضو دارای فشار محوری در پوش ترکیب بار پیدا نشد؛ این به معنی انجام کنترل اندرکنش همه اعضا نیست.":missing.length?missing.length+" عضو دارای فشار، شواهد یا داده کافی برای غربالگری ندارند.":exceeded.length?exceeded.length+" عضو با نسبت H1 بزرگ‌تر از 1.0 مشاهده شد؛ مقاومت‌ها و ترکیب بار را بازبینی کنید.":tension?"نسبت H1 فشار+خمش محاسبه شد، اما ایستگاه‌های کششی و کنترل H1-2 پوشش داده نشده‌اند.":"نسبت H1-1a/b در ایستگاه‌های فشار+خمش با Pc/Mc مستند ورودی محاسبه شد؛ ظرفیت‌ها محاسبه مستقل نشده‌اند و نتیجه فقط غربالگری است."};
 }
 root.SAHROUDAiscH1Interaction={assessAiscH1Interaction};
 if(typeof module!=="undefined"&&module.exports)module.exports=root.SAHROUDAiscH1Interaction;
})(typeof globalThis!=="undefined"?globalThis:this);
