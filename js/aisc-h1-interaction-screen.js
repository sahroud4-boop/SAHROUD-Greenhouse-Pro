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
   const nodes=Array.isArray(model.nodes)?model.nodes:[],n1=element?nodes[element.i]:null,n2=element?nodes[element.j]:null;
   const length=n1&&n2&&[n1.x,n1.y,n2.x,n2.y].every(v=>num(v)!==null)?Math.hypot(num(n2.x)-num(n1.x),num(n2.y)-num(n1.y)):null;
   if(!Number.isFinite(length)||length<=0)issues.push("طول هندسی عضو از گره‌های مدل قابل استخراج نیست");
   if(diagram.length<2||diagram.some((p,i)=>i>0&&num(p.x_mm)<=num(diagram[i-1].x_mm))||Math.abs(num(diagram[0]?.x_mm)||0)>1e-6||!Number.isFinite(length)||Math.abs(num(diagram.at(-1)?.x_mm)-length)>Math.max(1,1e-6*length))issues.push("نمودار ترکیبی باید مرتب و تمام طول عضو را از x=0 تا انتها پوشش دهد");
   const rows=Array.isArray(m.combinationRows)?m.combinationRows:[];
   if(Number.isFinite(length)&&num(m.length_mm)!==null&&Math.abs(num(m.length_mm)-length)>Math.max(1,1e-6*length))issues.push("طول عضو در خروجی ترکیب با طول هندسی مدل تطابق ندارد");
   if(!rows.length||rows.some(row=>!Number.isFinite(num(row?.factor))||!Array.isArray(row?.member?.local_end_forces_N_Nmm)||row.member.local_end_forces_N_Nmm.length<3||![row.member.local_end_forces_N_Nmm[0],row.member.local_end_forces_N_Nmm[1],row.member.local_end_forces_N_Nmm[2],row.member.uniform_load_local_N_per_mm?.qx??0,row.member.uniform_load_local_N_per_mm?.qy??0].every(v=>num(v)!==null)))issues.push("ردیابی بارهای هر حالت برای بازسازی پیوسته N(x) و M(x) موجود نیست");
   const axis=element?.section?.bendingAxis;
   if(!["x","y"].includes(axis))issues.push("محور خمشی عضو در مدل صریحاً تعیین نشده است");
   if(r){
    if(r.approval!==false)issues.push("رکورد باید صریحاً تأییدنشده و صرفاً برای غربالگری ثبت شود");
    if(r.designMethod!==basis.method)issues.push("روش طراحی مقاومت‌ها با روش ترکیب بار یکسان نیست");
    if(r.designStandard!=="AISC 360"||String(r.designEdition)!=="2022"||r.designClause!=="H1-1a/H1-1b")issues.push("این غربالگر فقط شواهد AISC 360-22 بند H1-1a/H1-1b را می‌پذیرد");
    if(!positive(r.Pc_design_N)||!positive(r.Mc_design_Nmm))issues.push("Pc_design_N و Mc_design_Nmm باید مثبت و از قبل طبق مبنای معتبر تعیین شده باشند");
    if(r.bendingAxis!==axis)issues.push("محور مقاومت خمشی با محور عضو در مدل تطابق ندارد");
    if(r.sectionSymmetry!=="doubly-symmetric"||r.memberScope!=="compression-plus-single-axis-flexure")issues.push("دامنه H1-1a/b فقط برای عضو دوبل‌متقارن تحت فشار و خمش حول محور اصلی در این غربالگر پذیرفته می‌شود");
    for(const k of ["capacitySource","designStandard","designEdition","designClause","designApplicability"])if(!String(r[k]||"").trim())issues.push("مدرک "+k+" ثبت نشده است");
    for(const k of ["capacitySourceUrl","designSourceUrl"])if(!url(r[k]))issues.push("پیوند HTTP(S) برای "+k+" معتبر نیست");
    for(const k of ["capacitySourceDate","designSourceDate"])if(!iso(r[k]))issues.push("تاریخ "+k+" معتبر نیست و باید YYYY-MM-DD باشد");
    const ax=r.axisMapping||{};
    if(ax.framePlane!=="global_XY"||ax.frameMomentComponent!=="local_Mz"||ax.sectionBendingAxis!==axis||!String(ax.orientationDescription||"").trim()||!String(ax.source||"").trim()||!url(ax.sourceUrl)||!iso(ax.sourceDate))issues.push("نگاشت local_Mz به محور مقطع و سند جهت‌گذاری نصب کامل نیست");
   }
   if(issues.length){findings.push({memberId:id,status:"missing",issues,stations:[]});continue;}
   const Pc=num(r.Pc_design_N),Mc=num(r.Mc_design_Nmm),stations=[];let tensionSegments=0;
   let n0=0,n1c=0,m0=0,m1c=0,m2=0;
   for(const row of rows){
    const q=row.member.local_end_forces_N_Nmm,load=row.member.uniform_load_local_N_per_mm||{qx:0,qy:0},f=num(row.factor);
    n0+=f*(-num(q[0]));n1c+=f*(-num(load.qx));m0+=f*(-num(q[2]));m1c+=f*num(q[1]);m2+=f*num(load.qy)/2;
   }
   const NAt=x=>n0+n1c*x,MAt=x=>m0+m1c*x+m2*x*x;
   const tol=1e-5;
   for(const p of diagram){
    const x=num(p.x_mm),scaleN=Math.max(1,Math.abs(NAt(x))),scaleM=Math.max(1,Math.abs(MAt(x)));
    if(Math.abs(NAt(x)-num(p.N_N))>tol*scaleN||Math.abs(MAt(x)-num(p.M_Nmm))>tol*scaleM){issues.push("نمودار نیرو با بازسازی بارهای ترکیب‌شده و نیروهای انتهایی عضو تطابق ندارد");break;}
   }
   if(issues.length){findings.push({memberId:id,status:"missing",issues,stations:[]});continue;}
   const rootsLinear=(a,b,target)=>Math.abs(b)>1e-14?[(target-a)/b]:[];
   const rootsQuadratic=(a,b,c)=>{
    if(Math.abs(c)<=1e-14)return rootsLinear(a,b,0);
    const d=b*b-4*c*a;if(d<0)return [];
    const sd=Math.sqrt(Math.max(0,d));return [(-b-sd)/(2*c),(-b+sd)/(2*c)];
   };
   const breakpoints=[0,length,...diagram.map(p=>num(p.x_mm)),...rootsLinear(n0,n1c,0),...rootsLinear(n0,n1c,-0.2*Pc),...rootsQuadratic(m0,m1c,m2)]
    .filter(x=>Number.isFinite(x)&&x>=-1e-8&&x<=length+1e-8).map(x=>Math.max(0,Math.min(length,x))).sort((a,b)=>a-b)
    .filter((x,i,a)=>i===0||Math.abs(x-a[i-1])>1e-7);
   const candidates=breakpoints.slice();
   for(let i=0;i<breakpoints.length-1;i++){
    const a=breakpoints[i],b=breakpoints[i+1],mid=(a+b)/2,Nmid=NAt(mid),Mmid=MAt(mid);
    if(Nmid>1e-9){tensionSegments++;continue;}
    const high=(-Nmid)/Pc>=0.2,signM=Mmid<0?-1:1;
    const derivativeConstant=high?-n1c/Pc:-n1c/(2*Pc);
    const derivativeSlope=(high?8/9:1)*signM*2*m2/Mc;
    const derivativeIntercept=derivativeConstant+(high?8/9:1)*signM*m1c/Mc;
    if(Math.abs(derivativeSlope)>1e-14){const x=-derivativeIntercept/derivativeSlope;if(x>a+1e-8&&x<b-1e-8)candidates.push(x);}
   }
   for(const x of candidates){
    const N=NAt(x),M=MAt(x);if(N>1e-9)continue;
    const Pr=Math.max(0,-N),Mr=Math.abs(M),axialRatio=Pr/Pc,flexuralRatio=Mr/Mc;
    const interactionRatio=axialRatio>=0.2?axialRatio+(8/9)*flexuralRatio:axialRatio/2+flexuralRatio;
    if(![Pr,Mr,axialRatio,flexuralRatio,interactionRatio].every(Number.isFinite)){issues.push("نتیجه H1 از نظر عددی نامعتبر است");break;}
    stations.push({x_mm:x,Pr_N:Pr,Mr_Nmm:Mr,axialRatio,flexuralRatio,interactionRatio,formula:axialRatio>=0.2?"H1-1a":"H1-1b"});
   }
   if(issues.length){findings.push({memberId:id,status:"missing",issues,stations});continue;}
   const governing=stations.reduce((a,b)=>!a||b.interactionRatio>a.interactionRatio?b:a,null);
   findings.push({memberId:id,status:"review",bendingAxis:axis,designMethod:r.designMethod,Pc_design_N:Pc,Mc_design_Nmm:Mc,governing,tensionSegments,exceeded:!!governing&&governing.interactionRatio>1,scopeComplete:tensionSegments===0,issues:tensionSegments?["این غربالگر فقط فشار+خمش H1-1a/b را پوشش می‌دهد؛ نواحی کششی به کنترل H1-2 نیاز دارند و ارزیابی نشده‌اند"]:["نسبت با مقاومت‌های طراحی ورودی محاسبه شد؛ ظرفیت Pc/Mc در این ماژول محاسبه نشده است"],stations});
  }
  const missing=findings.filter(x=>x.status==="missing"),exceeded=findings.filter(x=>x.exceeded),tension=findings.reduce((n,x)=>n+(x.tensionSegments||0),0);
  return {status:missing.length?"missing":findings.length?"review":"missing",members:findings,summary:{compressionMembers:findings.length,missing:missing.length,exceeded:exceeded.length,tensionUnassessed:tension},detail:!findings.length?"عضو دارای فشار محوری در پوش ترکیب بار پیدا نشد؛ این به معنی انجام کنترل اندرکنش همه اعضا نیست.":missing.length?missing.length+" عضو دارای فشار، شواهد یا داده کافی برای غربالگری ندارند.":exceeded.length?exceeded.length+" عضو با نسبت H1 بزرگ‌تر از 1.0 مشاهده شد؛ مقاومت‌ها و ترکیب بار را بازبینی کنید.":tension?"نسبت H1 فشار+خمش محاسبه شد، اما ایستگاه‌های کششی و کنترل H1-2 پوشش داده نشده‌اند.":"نسبت H1-1a/b در ایستگاه‌های فشار+خمش با Pc/Mc مستند ورودی محاسبه شد؛ ظرفیت‌ها محاسبه مستقل نشده‌اند و نتیجه فقط غربالگری است."};
 }
 root.SAHROUDAiscH1Interaction={assessAiscH1Interaction};
 if(typeof module!=="undefined"&&module.exports)module.exports=root.SAHROUDAiscH1Interaction;
})(typeof globalThis!=="undefined"?globalThis:this);
