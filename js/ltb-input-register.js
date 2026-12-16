/* Structured, traceable LTB input evidence. This module validates inputs and assesses the narrowly scoped AISC point-torsional brace demand/capacity; it does not calculate member LTB resistance. */
(function(root){
 "use strict";
 const numeric=v=>{if(typeof v==="number")return Number.isFinite(v)?v:null;if(typeof v==="string"&&v.trim()!==""){const n=Number(v);return Number.isFinite(n)?n:null;}return null;};
 const positive=v=>{const n=numeric(v);return n!==null&&n>0;};
 const finite=v=>numeric(v)!==null;
 const validDate=value=>{
  const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value||""));
  if(!m)return false;
  const d=new Date(Date.UTC(Number(m[1]),Number(m[2])-1,Number(m[3])));
  return d.getUTCFullYear()===Number(m[1])&&d.getUTCMonth()+1===Number(m[2])&&d.getUTCDate()===Number(m[3]);
 };
 const SHAPES=["i","rhs","shs","chs","channel","angle","tee","other"];
 function validateLtbDesignInputs(input={}){
  const records=Array.isArray(input.records)?input.records:[],errors=[],seen=new Set(),validated=[];
  records.forEach((r,index)=>{
   const at="رکورد LTB "+(index+1)+" ";
   if(!r||typeof r!=="object"||Array.isArray(r)){errors.push(at+"باید شیء باشد");return}
   const memberId=String(r.memberId||"").trim();
   if(!memberId)errors.push(at+"شناسه عضو خالی است");
   else if(seen.has(memberId))errors.push(at+"شناسه عضو تکراری است: "+memberId);else seen.add(memberId);
   if(!["x","y"].includes(r.bendingAxis))errors.push(at+"محور خمشی باید x یا y باشد");
   const mapping=r.axisMapping||{};
   if(mapping.framePlane!=="global_XY"||mapping.frameMomentComponent!=="local_Mz")errors.push(at+"صفحه قاب و مؤلفه لنگر محلی باید صریحاً global_XY و local_Mz ثبت شوند");
   if(!["x","y"].includes(mapping.sectionBendingAxis))errors.push(at+"محور اصلی مقطع متناظر با خمش قاب باید صریحاً X یا Y تعیین شود");
   if(mapping.sectionBendingAxis!==r.bendingAxis)errors.push(at+"محور خمشی رکورد با نگاشت مستند قاب به محور مقطع یکسان نیست");
   if(!String(mapping.orientationDescription||"").trim())errors.push(at+"شرح جهت‌گیری واقعی مقطع نسبت به صفحه قاب ثبت نشده است");
   if(!String(mapping.source||"").trim()||!/^https?:\/\//i.test(String(mapping.sourceUrl||""))||!validDate(mapping.sourceDate))errors.push(at+"مرجع، پیوند HTTP(S) و تاریخ مدرک جهت‌گیری مقطع کامل نیست");
   if(!SHAPES.includes(r.sectionShape))errors.push(at+"شکل مقطع باید صریحاً از فهرست مجاز انتخاب شود");
   const length=numeric(r.memberLength_mm),coordinateTolerance=length!==null&&length>0?Math.max(1e-6,1e-6*length):1e-6;
   if(!positive(length))errors.push(at+"طول هندسی عضو باید مثبت و بر حسب mm باشد");
   const cb=r.cb||{};
   if(!positive(cb.value))errors.push(at+"Cb باید به‌صورت صریح و مثبت ثبت شود؛ مقدار پیش‌فرضی اعمال نمی‌شود");
   if(!String(cb.source||"").trim()||!validDate(cb.date))errors.push(at+"منبع و تاریخ تعیین Cb معتبر نیست");
   const diagram=Array.isArray(r.momentDiagram)?r.momentDiagram:[];
   if(diagram.length<2)errors.push(at+"نمودار لنگر باید دست‌کم دو ایستگاه داشته باشد");
   let previous=-Infinity;
   diagram.forEach((p,i)=>{
    const x=numeric(p?.x_mm);
    if(!finite(p?.x_mm)||!finite(p?.M_Nmm))errors.push(at+"ایستگاه "+(i+1)+" باید x بر حسب mm و M بر حسب N·mm عددی داشته باشد");
    if(x<=previous)errors.push(at+"مختصات ایستگاه‌های نمودار لنگر باید صعودی و بدون تکرار باشند");
    if(x< -coordinateTolerance||x>length+coordinateTolerance)errors.push(at+"مختصات نمودار لنگر خارج از طول عضو است");
    previous=x;
   });
   if(diagram.length>=2&&(Math.abs(Number(diagram[0]?.x_mm))>coordinateTolerance||Math.abs(Number(diagram[diagram.length-1]?.x_mm)-length)>coordinateTolerance))errors.push(at+"نمودار لنگر باید از x=0 تا انتهای طول عضو را پوشش دهد (با تلرانس عددی متناسب با طول عضو)");
   const height=r.loadHeight||{};
   if(!finite(height.value_mm)||!String(height.reference||"").trim())errors.push(at+"ارتفاع محل اعمال بار باید بر حسب mm همراه با مرجع هندسی ثبت شود");
   const restraints=Array.isArray(r.restraintEvidence)?r.restraintEvidence:[];
   if(!restraints.length)errors.push(at+"حداقل یک مدرک سختی و ظرفیت مهار لازم است");
   const restraintPositions=[];
   restraints.forEach((b,i)=>{
    const pos=numeric(b?.position_mm);
    if(!finite(b?.position_mm)||pos< -coordinateTolerance||pos>length+coordinateTolerance)errors.push(at+"مختصات مهار "+(i+1)+" خارج از طول عضو یا نامعتبر است");
    else restraintPositions.push(pos);
    if(!["twist","both_flanges_lateral"].includes(b?.restraintMode))errors.push(at+"نوع مهار "+(i+1)+" باید صریحاً twist یا both_flanges_lateral باشد؛ مهار جانبی یک‌بال تنها بدون تعیین بال فشاری و علامت لنگر پذیرفته نیست");
    if(!String(b?.connectionDetail||"").trim())errors.push(at+"جزئیات اتصال/انتقال نیرو برای مهار "+(i+1)+" ثبت نشده است");
    for(const [key,label] of [["lateralStiffness_N_per_mm","سختی جانبی N/mm"],["torsionalStiffness_Nmm_per_rad","سختی پیچشی N·mm/rad"],["lateralCapacity_N","ظرفیت جانبی N"],["torsionalCapacity_Nmm","ظرفیت پیچشی N·mm"]])if(!positive(b?.[key]))errors.push(at+"مقدار "+label+" برای مهار "+(i+1)+" باید مثبت باشد");
    if(!String(b?.source||"").trim()||!/^https?:\/\//i.test(String(b?.sourceUrl||""))||!validDate(b?.sourceDate))errors.push(at+"منبع، پیوند HTTP(S) و تاریخ مدرک مهار "+(i+1)+" کامل نیست");
   });
   restraintPositions.sort((a,b)=>a-b);
   if(restraintPositions.some((p,i)=>i>0&&Math.abs(p-restraintPositions[i-1])<=coordinateTolerance))errors.push(at+"ایستگاه‌های مهار تکراری‌اند یا با تلرانس عددی قابل تفکیک نیستند");
   if(length>0&&restraintPositions.length&&!restraintPositions.some(p=>Math.abs(p)<=coordinateTolerance))errors.push(at+"برای تعریف طول مهارنشده، ایستگاه ابتدا (x=0) باید با مدرک مستقل ثبت شود");
   if(length>0&&restraintPositions.length&&!restraintPositions.some(p=>Math.abs(p-length)<=coordinateTolerance))errors.push(at+"برای تعریف طول مهارنشده، ایستگاه انتها (x=L) باید با مدرک مستقل ثبت شود");
   const basis=r.designBasis||{};
   for(const key of ["standard","edition","clause","applicability"])if(!String(basis[key]||"").trim())errors.push(at+"مبنای طراحی: "+key+" ثبت نشده است");
   if(!/^https?:\/\//i.test(String(basis.sourceUrl||""))||!validDate(basis.sourceDate))errors.push(at+"پیوند و تاریخ منبع مبنای طراحی معتبر نیست");
   validated.push({...r,memberId});
  });
  return {ok:errors.length===0,errors,records:validated,summary:{records:records.length,valid:errors.length?0:records.length,errors:errors.length}};
 }
 function summarizeLtbBraceSpacing(record={}){
  const length=numeric(record.memberLength_mm),restraints=Array.isArray(record.restraintEvidence)?record.restraintEvidence:[];
  if(!positive(length))return {ok:false,detail:"طول عضو معتبر نیست",candidateIntervals:[],maxCandidateSpacing_mm:null};
  const points=restraints.filter(b=>["twist","both_flanges_lateral"].includes(b?.restraintMode)&&String(b?.connectionDetail||"").trim()&&positive(b?.lateralStiffness_N_per_mm)&&positive(b?.torsionalStiffness_Nmm_per_rad)&&positive(b?.lateralCapacity_N)&&positive(b?.torsionalCapacity_Nmm)&&String(b?.source||"").trim()&&/^https?:\/\//i.test(String(b?.sourceUrl||""))&&validDate(b?.sourceDate)).map(b=>numeric(b.position_mm)).filter(x=>x!==null&&x>=0&&x<=length).sort((a,b)=>a-b);
  const unique=points.filter((x,i)=>i===0||Math.abs(x-points[i-1])>Math.max(1e-6,1e-6*length));
  const hasEnds=unique.length>=2&&Math.abs(unique[0])<=Math.max(1e-6,1e-6*length)&&Math.abs(unique[unique.length-1]-length)<=Math.max(1e-6,1e-6*length);
  const candidateIntervals=hasEnds?unique.slice(1).map((end,i)=>({start_mm:unique[i],end_mm:end,spacing_mm:end-unique[i]})):[];
  return {ok:hasEnds,candidateIntervals,maxCandidateSpacing_mm:candidateIntervals.length?Math.max(...candidateIntervals.map(x=>x.spacing_mm)):null,eligibleStations:unique.length,detail:hasEnds?"فاصله‌های هندسی بین نقاط مهارِ دارای نوع و مدرک صریح استخراج شدند؛ کفایت سختی و مقاومت مهارها هنوز کنترل نشده است. این فاصله‌ها Lb طراحی تأییدشده نیستند.":"برای استخراج فاصله‌های هندسی، نقاط ابتدا و انتها و نوع مهار واجد شرایط با مدرک کامل لازم است."};
 }
 function buildLtbMomentDiagramDraft(input={}){
  const demandBasis=input.demandBasis||null;
  const model=input.model||{},analysis=input.analysis||{},elements=Array.isArray(model.elements)?model.elements:[],nodes=Array.isArray(model.nodes)?model.nodes:[],members=Array.isArray(analysis.members)?analysis.members:[];
  const existing=Array.isArray(input.existingInputs?.records)?input.existingInputs.records:[];
  const rafters=elements.filter(e=>String(e.id||"").startsWith("رفتر "));
  const errors=[],records=[];
  const basisReady=!!demandBasis&&demandBasis.approval===false&&String(demandBasis.reference||"").trim()!==""&&String(demandBasis.edition||"").trim()!==""&&String(demandBasis.clause||"").trim()!==""&&String(demandBasis.method||"").trim()!==""&&String(demandBasis.runAt||"").trim()!==""&&Array.isArray(demandBasis.caseNames)&&demandBasis.caseNames.length>0;
  if(!basisReady)errors.push("مبنای ترکیب بار ثبت‌شده و زمان اجرای آن برای ساخت تقاضای LTB موجود نیست؛ تحلیل ترکیبات را اجرا کنید.");
  rafters.forEach(e=>{
   const id=String(e.id),member=members.find(x=>String(x.id)===id),old=existing.find(x=>String(x.memberId)===id);
   const a=nodes[e.i],b=nodes[e.j],geometricLength=a&&b&&[a.x,a.y,b.x,b.y].every(finite)?Math.hypot(Number(b.x)-Number(a.x),Number(b.y)-Number(a.y)):null;
   const analysisLength=finite(member?.length_mm)?numeric(member.length_mm):null;
   const length=geometricLength!==null?geometricLength:analysisLength;
   const lengthTolerance=Number.isFinite(length)&&length>0?Math.max(1,1e-6*length):1;
   const raw=Array.isArray(member?.force_diagram_local)?member.force_diagram_local:[];
   const momentDiagram=raw.filter(p=>finite(p?.x_mm)&&finite(p?.M_Nmm)).map(p=>({x_mm:numeric(p.x_mm),M_Nmm:numeric(p.M_Nmm),N_N:finite(p?.N_N)?numeric(p.N_N):null})).sort((x,y)=>x.x_mm-y.x_mm);
   let diagramUsable=true;
   if(!member)errors.push(id+": نتیجه تحلیل عضو پیدا نشد");
   if(!Number.isFinite(length)||length<=0){errors.push(id+": طول عضو از مدل/تحلیل قابل استخراج نیست");diagramUsable=false;}
   if(geometricLength!==null&&analysisLength!==null&&Math.abs(geometricLength-analysisLength)>lengthTolerance){
    errors.push(id+": طول عضو در خروجی تحلیل با طول هندسی مدل تطابق ندارد");
    diagramUsable=false;
   }
   if(raw.length!==momentDiagram.length){errors.push(id+": یک یا چند ایستگاه نمودار لنگر دارای مختصات یا مقدار غیرعددی است");diagramUsable=false;}
   if(momentDiagram.length<2){errors.push(id+": نمودار لنگر معتبر در خروجی تحلیل موجود نیست");diagramUsable=false;}
   if(momentDiagram.some((p,i)=>i>0&&p.x_mm<=momentDiagram[i-1].x_mm)){errors.push(id+": ایستگاه‌های نمودار لنگر تکراری یا نامرتب‌اند");diagramUsable=false;}
   if(Number.isFinite(length)&&momentDiagram.some(p=>p.x_mm< -lengthTolerance||p.x_mm>length+lengthTolerance)){errors.push(id+": ایستگاه نمودار لنگر خارج از طول عضو است");diagramUsable=false;}
   if(momentDiagram.length>=2&&Number.isFinite(length)&&(Math.abs(momentDiagram[0].x_mm)>lengthTolerance||Math.abs(momentDiagram[momentDiagram.length-1].x_mm-length)>lengthTolerance)){errors.push(id+": نمودار تحلیل تمام طول عضو از ابتدا تا انتها را پوشش نمی‌دهد");diagramUsable=false;}
   if(!member||!diagramUsable) return;
   records.push({...old,memberId:id,memberLength_mm:length,momentDemandBasis:basisReady?{...demandBasis,caseNames:[...demandBasis.caseNames],approval:false}:null,bendingAxis:old?.bendingAxis||e.section?.bendingAxis||null,sectionShape:old?.sectionShape||e.section?.shape||null,axisMapping:old?.axisMapping||{framePlane:"global_XY",frameMomentComponent:"local_Mz",sectionBendingAxis:null,orientationDescription:"",source:"",sourceUrl:"",sourceDate:""},cb:old?.cb||{value:null,source:"",date:""},momentDiagram,loadHeight:old?.loadHeight||{value_mm:null,reference:""},restraintEvidence:old?.restraintEvidence||[],designBasis:old?.designBasis||{standard:"",edition:"",clause:"",applicability:"",sourceUrl:"",sourceDate:""},braceDesignBasis:old?.braceDesignBasis||{method:"AISC360-22-APP6-3-2-POINT-TORSIONAL",designMethod:"",memberScope:"",sectionSymmetry:"",bracingRole:"",loadCaseId:"",spanLength_mm:null,numberOfBracedPoints:null,E_MPa:null,Iyeff_mm4:null,ho_mm:null,maxAxialForce_N:null,betaSecIsInfinite:false,betaSec_Nmm_per_rad:null,betaSecEvidence:"",braceDemandByStation:[],source:"",sourceUrl:"",sourceDate:""}});
  });
  return {ok:rafters.length>0&&errors.length===0,records,errors,summary:{rafters:rafters.length,drafted:records.length,errors:errors.length},detail:!rafters.length?"در مدل عضو رفتر قابل شناسایی نیست":errors.length?"پیش‌نویس نمودار لنگر برای همه رفترها ساخته نشد: "+errors.join(" | "):"پیش‌نویس نمودار لنگر از خروجی آخرین تحلیل ساخته شد. Cb، سختی/ظرفیت مهار، محل بار و مبنای طراحی عمداً تعیین نشده‌اند و باید جداگانه مستند شوند."};
 }
 function selfTest(){
  const checks=[];
  const test=(name,condition)=>checks.push({name,passed:!!condition});
  const validRecord=()=>({memberId:"rafter-test",bendingAxis:"x",sectionShape:"i",axisMapping:{framePlane:"global_XY",frameMomentComponent:"local_Mz",sectionBendingAxis:"x",orientationDescription:"مقطع با محور X مطابق دیتیل جهت‌گذاری نصب شده است",source:"نقشه جهت‌گذاری مقطع",sourceUrl:"https://example.com/orientation",sourceDate:"2026-01-01"},memberLength_mm:1000,
   cb:{value:1.2,source:"test basis",date:"2026-01-01"},
   momentDiagram:[{x_mm:0,M_Nmm:0},{x_mm:1000,M_Nmm:100}],
   loadHeight:{value_mm:100,reference:"centroid"},
   restraintEvidence:[{position_mm:0,restraintMode:"twist",connectionDetail:"مهار پیچشی با اتصال مستند به دیافراگم صلب",lateralStiffness_N_per_mm:10,torsionalStiffness_Nmm_per_rad:20,lateralCapacity_N:30,torsionalCapacity_Nmm:40,source:"test",sourceUrl:"https://example.com/evidence",sourceDate:"2026-01-01"},{position_mm:500,restraintMode:"twist",connectionDetail:"مهار پیچشی با اتصال مستند به دیافراگم صلب",lateralStiffness_N_per_mm:10,torsionalStiffness_Nmm_per_rad:20,lateralCapacity_N:30,torsionalCapacity_Nmm:40,source:"test",sourceUrl:"https://example.com/evidence",sourceDate:"2026-01-01"},{position_mm:1000,restraintMode:"twist",connectionDetail:"مهار پیچشی با اتصال مستند به دیافراگم صلب",lateralStiffness_N_per_mm:10,torsionalStiffness_Nmm_per_rad:20,lateralCapacity_N:30,torsionalCapacity_Nmm:40,source:"test",sourceUrl:"https://example.com/evidence",sourceDate:"2026-01-01"}],
   designBasis:{standard:"Test standard",edition:"2026",clause:"1",applicability:"test scope",sourceUrl:"https://example.com/code",sourceDate:"2026-01-01"}});
  test("valid structured LTB record accepted",validateLtbDesignInputs({records:[validRecord()]}).ok);
  test("candidate brace spacing is derived only from documented twist restraints",summarizeLtbBraceSpacing(validRecord()).ok&&summarizeLtbBraceSpacing(validRecord()).maxCandidateSpacing_mm===500);
  const unknownRestraint=validRecord();unknownRestraint.restraintEvidence[1].restraintMode="lateral_one_flange";
  test("one-flange lateral restraint without compression-flange proof is rejected",!validateLtbDesignInputs({records:[unknownRestraint]}).ok);
  const missingAxisMapping=validRecord();delete missingAxisMapping.axisMapping;
  test("documented frame-to-section axis mapping required",!validateLtbDesignInputs({records:[missingAxisMapping]}).ok);
  const inconsistentAxisMapping=validRecord();inconsistentAxisMapping.axisMapping.sectionBendingAxis="y";
  test("frame and section bending axes must agree",!validateLtbDesignInputs({records:[inconsistentAxisMapping]}).ok);
  const near=validRecord();near.momentDiagram[1].x_mm=1000.0005;
  test("scale-aware endpoint tolerance accepted",validateLtbDesignInputs({records:[near]}).ok);
  const beyond=validRecord();beyond.momentDiagram[1].x_mm=1000.01;
  test("endpoint outside tolerance rejected",!validateLtbDesignInputs({records:[beyond]}).ok);
  const badCb=validRecord();badCb.cb.value=0;
  test("nonpositive Cb rejected",!validateLtbDesignInputs({records:[badCb]}).ok);
  const duplicate=validRecord();duplicate.memberId="rafter-test";
  test("duplicate member IDs rejected",!validateLtbDesignInputs({records:[validRecord(),duplicate]}).ok);
  const duplicateBrace=validRecord();duplicateBrace.restraintEvidence.push({...duplicateBrace.restraintEvidence[0]});
  test("duplicate restraint stations rejected",!validateLtbDesignInputs({records:[duplicateBrace]}).ok);
  const missingStartBrace=validRecord();missingStartBrace.restraintEvidence[0].position_mm=600;
  test("restraint stations must document member start and end",!validateLtbDesignInputs({records:[missingStartBrace]}).ok);

  return {passed:checks.every(x=>x.passed),summary:{total:checks.length,passed:checks.filter(x=>x.passed).length,failed:checks.filter(x=>!x.passed).length},checks};
 }
 function assessLtbBraceAdequacyReadiness(record={}){
  const d=record.braceDesignBasis||{},missing=[],results=[];
  const need=(condition,label)=>{if(!condition)missing.push(label)};
  need(d.method==="AISC360-22-APP6-3-2-POINT-TORSIONAL","روش باید AISC 360-22 Appendix 6.3.2 point torsional bracing باشد");
  need(["LRFD","ASD"].includes(d.designMethod),"روش طراحی LRFD یا ASD ثبت نشده است");
  need(d.memberScope==="flexure_only_zero_axial","دامنه عضو باید خمش در صفحه تقارن و نیروی محوری صفر باشد");
  need(record.sectionShape==="i","این کنترل فقط برای مقطع I شکل مجاز است");
  need(["singly","doubly"].includes(d.sectionSymmetry),"تقارن مقطع I ثبت نشده است");
  need(d.bracingRole==="member_stability_only","مهار باید صرفاً برای پایداری عضو باشد، نه سیستم باربر جانبی کلی");
  need(d.providedStiffnessIncludesConnectionFlexibility===true,"سختی ارائه‌شده باید انعطاف اتصال‌ها و مهارگاه‌ها را شامل شود");
  need(d.providedStrengthIncludesConnectionCapacity===true,"ظرفیت ارائه‌شده باید کنترل اتصال‌ها و اجزای انتقال نیرو را شامل شود");
  need(String(d.loadCaseId||"").trim()!=="","شناسه ترکیب بار طراحی ثبت نشده است");
  for(const [key,label] of [["spanLength_mm","طول عضو L (mm)"],["numberOfBracedPoints","تعداد نقاط مهار n"],["E_MPa","مدول الاستیسیته E (MPa)"],["Iyeff_mm4","ممان اینرسی مؤثر Iyeff (mm⁴)"],["ho_mm","فاصله مرکز تا مرکز بال‌ها ho (mm)"]])need(positive(d[key]),label+" معتبر و مثبت نیست");
  need(Number.isInteger(numeric(d.numberOfBracedPoints))&&numeric(d.numberOfBracedPoints)>=1,"تعداد نقاط مهار میانی n باید عدد صحیح مثبت باشد");
  need(positive(record.cb?.value),"ضریب Cb معتبر برای تعیین حداقل مقاومت مهار ثبت نشده است");
  need(positive(record.memberLength_mm)&&Math.abs(numeric(d.spanLength_mm)-numeric(record.memberLength_mm))<=Math.max(1,1e-6*numeric(record.memberLength_mm)),"طول عضو در مبنای طراحی با طول رکورد عضو برابر نیست");
  need(finite(d.maxAxialForce_N)&&Math.abs(numeric(d.maxAxialForce_N))<=1e-9,"صفر بودن نیروی محوری عضو مستند نشده یا عضو خارج از دامنه این کنترل است");
  const infiniteBeta=d.betaSecIsInfinite===true;
  need(infiniteBeta||positive(d.betaSec_Nmm_per_rad),"سختی اعوجاجی جان βsec باید مثبت و مستند باشد یا با دیتیل مهار تمام‌عمق، بی‌نهایت توجیه شود");
  if(infiniteBeta)need(String(d.betaSecEvidence||"").trim()!=="","مدرک اتصال مهار نزدیک هر دو بال/دیافراگم تمام‌عمق برای βsec بی‌نهایت ثبت نشده است");
  need(String(d.source||"").trim()!=="","منبع مبنای طراحی مهار ثبت نشده است");
  need(/^https?:\/\//i.test(String(d.sourceUrl||"")),"پیوند منبع مبنای طراحی مهار معتبر نیست");
  need(validDate(d.sourceDate),"تاریخ منبع مبنای طراحی مهار معتبر نیست");
  const braces=Array.isArray(record.restraintEvidence)?record.restraintEvidence:[];
  const stations=Array.isArray(d.braceDemandByStation)?d.braceDemandByStation:[];
  need(braces.length>0&&braces.every(b=>b?.restraintMode==="twist"&&String(b?.connectionDetail||"").trim()&&positive(b?.torsionalStiffness_Nmm_per_rad)&&positive(b?.torsionalCapacity_Nmm)),"هر نقطه باید مهار پیچشی با دیتیل اتصال، سختی پیچشی و ظرفیت خمشی مستند داشته باشد");
  need(stations.length===braces.length,"برای تک‌تک نقاط مهار، تقاضای مجاور باید ثبت شود");
  const tol=positive(record.memberLength_mm)?Math.max(1,1e-6*numeric(record.memberLength_mm)):1;
  const intermediateBraceCount=braces.filter(b=>numeric(b?.position_mm)>tol&&numeric(b?.position_mm)<numeric(record.memberLength_mm)-tol).length;
  need(intermediateBraceCount===numeric(d.numberOfBracedPoints),"n باید فقط تعداد نقاط مهار میانی داخل دهانه باشد؛ مهارهای تکیه‌گاهی ابتدا و انتها در n شمرده نمی‌شوند");
  const stationKeys=stations.map(x=>numeric(x?.position_mm));
  need(stationKeys.every(x=>x!==null)&&stationKeys.every((x,i)=>stationKeys.findIndex(y=>Math.abs(y-x)<=tol)===i),"موقعیت‌های braceDemandByStation باید عددی و با تلرانس هندسی یکتا باشند");
  need(stations.length===braces.length&&braces.every(b=>stationKeys.filter(x=>Math.abs(x-numeric(b.position_mm))<=tol).length===1),"برای هر مهار باید دقیقاً یک ایستگاه تقاضای متناظر وجود داشته باشد");
  const sortedBracePositions=braces.map(b=>numeric(b?.position_mm)).sort((a,b)=>a-b);
  need(sortedBracePositions.every(x=>x!==null&&x>=-tol&&x<=numeric(record.memberLength_mm)+tol),"مختصات تمام مهارها باید در طول عضو و عددی باشند");
  need(sortedBracePositions.every((x,i)=>i===0||x-sortedBracePositions[i-1]>tol),"موقعیت مهارها با تلرانس هندسی باید یکتا باشند");
  need(sortedBracePositions.length>=2&&Math.abs(sortedBracePositions[0])<=tol&&Math.abs(sortedBracePositions[sortedBracePositions.length-1]-numeric(record.memberLength_mm))<=tol,"مهارهای ابتدا و انتهای عضو باید در مجموعه نقاط ثبت شده باشند");
  if(sortedBracePositions.every(Number.isFinite)&&sortedBracePositions.length>=2){
   braces.forEach(brace=>{
    const pos=numeric(brace.position_mm),index=sortedBracePositions.findIndex(x=>Math.abs(x-pos)<=tol);
    const expected=[];
    if(index>0)expected.push(pos-sortedBracePositions[index-1]);
    if(index>=0&&index<sortedBracePositions.length-1)expected.push(sortedBracePositions[index+1]-pos);
    const station=stations.find(x=>Math.abs(numeric(x?.position_mm)-pos)<=tol);
    const supplied=Array.isArray(station?.adjacentSegments)?station.adjacentSegments.map(x=>numeric(x?.Lbr_mm)).sort((a,b)=>a-b):[];
    const expectedSorted=expected.slice().sort((a,b)=>a-b);
    if(supplied.length!==expectedSorted.length||supplied.some((x,i)=>!positive(x)||Math.abs(x-expectedSorted[i])>tol)){
     missing.push("طول و تعداد قطعات مجاور مهار "+brace.position_mm+" با فاصله واقعی بین ایستگاه‌های مهار سازگار نیست");
    }
   });
  }
  const L=numeric(d.spanLength_mm),n=numeric(d.numberOfBracedPoints),E=numeric(d.E_MPa),Iy=numeric(d.Iyeff_mm4),ho=numeric(d.ho_mm);
  const betaSec=infiniteBeta?Infinity:numeric(d.betaSec_Nmm_per_rad);
  if(!missing.length){
   const factor=d.designMethod==="LRFD"?1/0.75:3.0;
   for(const brace of braces){
    const station=stations.find(x=>Math.abs(numeric(x?.position_mm)-numeric(brace.position_mm))<=Math.max(1,1e-6*L));
    const segments=Array.isArray(station?.adjacentSegments)?station.adjacentSegments:[];
    if(!segments.length){missing.push("قطعات مجاور مهار در موقعیت "+brace.position_mm+" تعریف نشده‌اند");continue;}
    const validSegments=segments.filter(x=>positive(x?.Lbr_mm)&&positive(x?.MrOverCb_Nmm));
    if(validSegments.length!==segments.length){missing.push("Lbr و Mr/Cb تمام قطعات مجاور مهار "+brace.position_mm+" باید مثبت باشند");continue;}
    const governing=validSegments.reduce((best,x)=>Math.pow(numeric(x.MrOverCb_Nmm),2)*numeric(x.Lbr_mm)>Math.pow(numeric(best.MrOverCb_Nmm),2)*numeric(best.Lbr_mm)?x:best);
    const Lbr=numeric(governing.Lbr_mm),ratio=numeric(governing.MrOverCb_Nmm);
    const base=3.6*L/(n*E*Iy)*Math.pow(ratio,2);
    const requiredStrength=Math.max(base*(Lbr/(500*ho)),0.02*ratio*numeric(record.cb?.value||1));
    const betaT=factor*base;
    if(!(betaSec>betaT)){missing.push("βsec باید از βT بزرگ‌تر باشد؛ مهار پیچشی در موقعیت "+brace.position_mm+" به علت انعطاف اعوجاجی جان مؤثر نیست");continue;}
    const requiredStiffness=betaT/(1-betaT/betaSec);
    const actualStrength=numeric(brace.torsionalCapacity_Nmm),actualStiffness=numeric(brace.torsionalStiffness_Nmm_per_rad);
    const strengthRatio=actualStrength/requiredStrength,stiffnessRatio=actualStiffness/requiredStiffness;
    results.push({position_mm:numeric(brace.position_mm),governingLbr_mm:Lbr,governingMrOverCb_Nmm:ratio,requiredStrength_Nmm:requiredStrength,providedStrength_Nmm:actualStrength,strengthRatio,requiredStiffness_Nmm_per_rad:requiredStiffness,providedStiffness_Nmm_per_rad:actualStiffness,stiffnessRatio,status:strengthRatio>=1&&stiffnessRatio>=1?"pass":"fail"});
   }
  }
  const ready=missing.length===0&&results.length===braces.length;
  const passed=ready&&results.every(x=>x.status==="pass");
  return {status:!ready?"not_assessed":passed?"pass":"fail",method:"AISC 360-22 Appendix 6.3.2 — point torsional bracing (A-6-9 to A-6-12)",missing,results,detail:!ready?"ارزیابی مهار انجام نشد: "+missing.join("؛ "):passed?"تقاضای سختی و مقاومت خمشی مهار در تمام نقاط از ظرفیت مستند بیشتر نیست؛ این نتیجه فقط کنترل مهار نقطه‌ای در دامنه اعلام‌شده است.":"حداقل یک مهار در سختی یا مقاومت خمشی ناکافی است."};
 }


 function assessAiscF2Ltb(input={}){
  const s=input.section||{},m=input.member||{},ev=input.evidence||{},missing=[];
  const need=(ok,label)=>{if(!ok)missing.push(label)};
  need(s.shape==="i","فقط مقطع I در این نسخه پشتیبانی می‌شود");
  need(s.symmetry==="doubly"&&s.symmetryVerified===true,"دوبل‌متقارن بودن مقطع باید صریحاً تأیید شود");
  need(s.bendingAxis==="x","فقط خمش حول محور قوی X در این نسخه پشتیبانی می‌شود");
  for(const [k,label] of [["area_mm2","مساحت A"],["E_MPa","مدول E"],["Fy_MPa","تنش تسلیم Fy"],["Ix_mm4","ممان اینرسی Ix"],["Iy_mm4","ممان اینرسی Iy"],["J_mm4","ثابت پیچشی J"],["Cw_mm6","ثابت تابیدگی Cw"],["depth_mm","عمق d"],["flangeWidth_mm","عرض بال bf"],["webThickness_mm","ضخامت جان tw"],["flangeThickness_mm","ضخامت بال tf"]])need(positive(s[k]),label+" باید مثبت و مستند باشد");
  need(positive(m.Lb_mm),"طول مهارنشده Lb باید مثبت و مستند باشد");
  need(positive(m.memberLength_mm),"طول هندسی عضو باید برای کنترل Lb ثبت شود");
  need(positive(m.Lb_mm)&&positive(m.memberLength_mm)&&numeric(m.Lb_mm)<=numeric(m.memberLength_mm)+Math.max(1,1e-6*numeric(m.memberLength_mm)),"طول مهارنشده Lb نباید از طول هندسی عضو بیشتر باشد");
  need(positive(m.Cb),"ضریب Cb باید مثبت و مستند باشد");
  need(positive(m.requiredMoment_Nmm),"لنگر موردنیاز در ترکیب بار طراحی باید مثبت باشد");
  need(finite(m.maxAbsAxialForce_N)&&Math.abs(numeric(m.maxAbsAxialForce_N))<=1e-9,"این غربالگر F2 فقط خمش خالص را می‌پذیرد؛ بیشینه نیروی محوری ترکیب‌شده باید مستنداً صفر باشد");
  need(["LRFD","ASD"].includes(input.designMethod),"روش طراحی باید LRFD یا ASD باشد");
  for(const [k,label] of [["sectionSource","منبع خواص مقطع"],["sectionSourceUrl","پیوند منبع مقطع"],["sectionSourceDate","تاریخ منبع مقطع"],["lbSource","منبع تعیین Lb"],["lbSourceUrl","پیوند منبع Lb"],["lbSourceDate","تاریخ منبع Lb"],["cbSource","منبع تعیین Cb"],["cbSourceUrl","پیوند منبع Cb"],["cbSourceDate","تاریخ منبع Cb"],["loadCaseId","شناسه ترکیب بار"]]){
   const v=ev[k];need(String(v??"").trim()!=="",label+" ثبت نشده است");
  }
  for(const k of ["sectionSourceUrl","lbSourceUrl","cbSourceUrl"])need(/^https?:\/\//i.test(String(ev[k]||"")),k+" باید URL معتبر باشد");
  for(const k of ["sectionSourceDate","lbSourceDate","cbSourceDate"])need(validDate(ev[k]),k+" باید تاریخ معتبر YYYY-MM-DD باشد");
  if(missing.length)return {status:"not_assessed",method:"AISC 360-22 Section F2 (screening: doubly symmetric compact I-shape, major-axis flexure)",missing,detail:"ظرفیت LTB محاسبه نشد؛ ورودی‌ها یا مدارک لازم ناقص‌اند."};
  const A=numeric(s.area_mm2),E=numeric(s.E_MPa),Fy=numeric(s.Fy_MPa),Ix=numeric(s.Ix_mm4),Iy=numeric(s.Iy_mm4),J=numeric(s.J_mm4),Cw=numeric(s.Cw_mm6);
  if(!(Ix>Iy))return {status:"not_assessed",method:"AISC 360-22 Section F2",missing:["محور X انتخابی باید محور قوی مقطع باشد (Ix > Iy)"],detail:"جهت محور قوی با داده‌های مقطع سازگار نیست."};
  const d=numeric(s.depth_mm),bf=numeric(s.flangeWidth_mm),tw=numeric(s.webThickness_mm),tf=numeric(s.flangeThickness_mm);
  if(d<=2*tf||tw>=bf){return {status:"not_assessed",method:"AISC 360-22 Section F2",missing:["ابعاد هندسی مقطع I نامعتبر یا ناسازگارند"],detail:"هندسه مقطع با مدل ساده I دوبل‌متقارن سازگار نیست."};}
  const hw=d-2*tf,lambdaF=bf/(2*tf),lambdaW=hw/tw,root=Math.sqrt(E/Fy),lambdaFp=0.38*root,lambdaWp=3.76*root;
  if(lambdaF>lambdaFp||lambdaW>lambdaWp)return {status:"not_assessed",method:"AISC 360-22 Section F2",missing:["مقطع بر اساس حدود فشردگی F2-1 غیر فشرده است؛ این غربالگر فقط مقطع فشرده را می‌پذیرد"],compactness:{lambdaF,lambdaFp,lambdaW,lambdaWp},detail:"برای مقطع غیر فشرده باید مسیر آیین‌نامه‌ای مناسب دیگری بررسی شود."};
  const Sx=Ix/(d/2),Zx=2*(bf*tf*(d/2-tf/2)+tw*(hw/2)*(hw/4)),ho=d-tf,ry=Math.sqrt(Iy/A),rts=Math.sqrt(Math.sqrt(Iy*Cw)/Sx),c=1;
  const Mp=Fy*Zx,Lp=1.76*ry*root;
  const term=J*c/(Sx*ho),inner=term+Math.sqrt(term*term+6.76*Math.pow(0.7*Fy/E,2));
  const Lr=1.95*rts*(E/(0.7*Fy))*Math.sqrt(inner),Lb=numeric(m.Lb_mm),Cb=numeric(m.Cb);
  let Fcr=null,Mn;
  if(Lb<=Lp)Mn=Mp;
  else if(Lb<=Lr)Mn=Math.min(Cb*(Mp-(Mp-0.7*Fy*Sx)*((Lb-Lp)/(Lr-Lp))),Mp);
  else{
   const ratio=Lb/rts;
   Fcr=(Cb*Math.PI**2*E/(ratio**2))*Math.sqrt(1+0.078*(J*c/(Sx*ho))*ratio**2);
   Mn=Math.min(Fcr*Sx,Mp);
  }
  if(![Sx,Zx,ho,ry,rts,Mp,Lp,Lr,Mn].every(v=>Number.isFinite(v)&&v>0))return {status:"not_assessed",method:"AISC 360-22 Section F2",missing:["محاسبات خواص مقطع یا مقاومت، مقدار مثبت و متناهی تولید نکردند"],detail:"نتیجه محاسباتی نامعتبر است."};
  const factor=input.designMethod==="LRFD"?0.9:1/1.67,designStrength=factor*Mn,demand=numeric(m.requiredMoment_Nmm),ratio=demand/designStrength;
  return {status:ratio<=1?"pass":"fail",method:"AISC 360-22 Section F2 — F2-1 تا F2-8",missing:[],compactness:{lambdaF,lambdaFp,lambdaW,lambdaWp,flangeCompact:lambdaF<=lambdaFp,webCompact:lambdaW<=lambdaWp},section:{Sx_mm3:Sx,Zx_mm3:Zx,ho_mm:ho,ry_mm:ry,rts_mm:rts},limits:{Lp_mm:Lp,Lr_mm:Lr,Lb_mm:Lb,regime:Lb<=Lp?"yielding-no-LTB":Lb<=Lr?"inelastic-LTB":"elastic-LTB"},strength:{Mp_Nmm:Mp,Fcr_MPa:Fcr,Mn_Nmm:Mn,designStrength_Nmm:designStrength,demand_Nmm:demand,utilization:ratio,designMethod:input.designMethod},detail:ratio<=1?"تقاضای لنگر از مقاومت طراحی خمشی کمتر یا مساوی است؛ نتیجه فقط برای دامنه محدود F2 و ورودی‌های مستند معتبر است.":"تقاضای لنگر از مقاومت طراحی خمشی بیشتر است."};
 }

 function assessLtbDesignInputs(input={}){
  const model=input.model||{},elements=Array.isArray(model.elements)?model.elements:[],nodes=Array.isArray(model.nodes)?model.nodes:[];
  const rafters=elements.filter(e=>String(e.id||"").startsWith("رفتر "));
  const ltbInput=input.ltbInputs||input,records=Array.isArray(ltbInput.records)?ltbInput.records:[];
  const counts=new Map();records.forEach(r=>{const id=String(r?.memberId||"").trim();if(id)counts.set(id,(counts.get(id)||0)+1);});
  const byId=new Map();records.forEach(r=>{const id=String(r?.memberId||"").trim();if(id&&!byId.has(id))byId.set(id,r);});
  const rafterIds=new Set(rafters.map(e=>String(e.id)));
  const orphanRecords=records.filter(r=>!rafterIds.has(String(r?.memberId||"").trim())).map(r=>String(r?.memberId||"").trim()||"(شناسه خالی)");
  const duplicateRecordIds=[...counts.entries()].filter(([,count])=>count>1).map(([id])=>id);
  const findings=rafters.map(e=>{
   const id=String(e.id),record=byId.get(id),a=nodes[e.i],b=nodes[e.j];
   const ax=numeric(a?.x),ay=numeric(a?.y),bx=numeric(b?.x),by=numeric(b?.y);
   const length=a&&b&&[ax,ay,bx,by].every(v=>v!==null)?Math.hypot(bx-ax,by-ay):null;
   const issues=[];
   if(!record)issues.push("مدرک ساختاریافته LTB برای عضو ثبت نشده است");
   else{
    const local=validateLtbDesignInputs({records:[record]});
    issues.push(...local.errors);
    if(duplicateRecordIds.includes(id))issues.push("برای این عضو بیش از یک رکورد LTB ثبت شده است");
   }
   if(!Number.isFinite(length)||length<=0)issues.push("طول هندسی عضو قابل استخراج نیست");
   else if(record&&numeric(record.memberLength_mm)!==null&&Math.abs(numeric(record.memberLength_mm)-length)>Math.max(1,1e-6*length))issues.push("طول ثبت‌شده با طول هندسی مدل یکسان نیست");
   const braceAdequacy=record?assessLtbBraceAdequacyReadiness(record):{status:"not_assessed",method:"AISC 360-22 Appendix 6.3.2 — point torsional bracing",missing:["رکورد LTB ثبت نشده است"],detail:"کفایت مهار ارزیابی نشده است"};
   const diagram=Array.isArray(record?.momentDiagram)?record.momentDiagram:[];
   const memberLength=numeric(length),stationValues=diagram.map(x=>numeric(x?.x_mm)),momentValues=diagram.map(x=>numeric(x?.M_Nmm));
   const tol=Number.isFinite(memberLength)?Math.max(1,1e-6*memberLength):1;
   const momentDiagramReady=diagram.length>=2&&stationValues.every(x=>x!==null)&&momentValues.every(x=>x!==null)&&stationValues[0]!==null&&Math.abs(stationValues[0])<=tol&&Math.abs(stationValues[stationValues.length-1]-memberLength)<=tol&&stationValues.every((x,i)=>x>=0&&x<=memberLength&&(i===0||x>stationValues[i-1]));
   const demandMoment=momentDiagramReady?Math.max(...momentValues.map(x=>Math.abs(x))):null;
   const axialValues=diagram.map(x=>numeric(x?.N_N));
   const axialDemandReady=momentDiagramReady&&axialValues.every(x=>x!==null);
   const maxAbsAxialForce_N=axialDemandReady?Math.max(...axialValues.map(Math.abs)):null;
   const demandBasis=record?.momentDemandBasis||null;
   const demandBasisReady=!!demandBasis&&demandBasis.approval===false&&String(demandBasis.reference||"").trim()!==""&&String(demandBasis.edition||"").trim()!==""&&String(demandBasis.clause||"").trim()!==""&&String(demandBasis.method||"").trim()!==""&&String(demandBasis.runAt||"").trim()!==""&&Array.isArray(demandBasis.caseNames)&&demandBasis.caseNames.length>0;
   const f2Design=record?.f2Design&&momentDiagramReady&&axialDemandReady&&demandBasisReady&&Number.isFinite(memberLength)&&numeric(record.memberLength_mm)!==null&&Math.abs(numeric(record.memberLength_mm)-memberLength)<=tol?assessAiscF2Ltb({...record.f2Design,member:{...(record.f2Design.member||{}),memberLength_mm:memberLength,Cb:record.cb?.value,requiredMoment_Nmm:demandMoment,maxAbsAxialForce_N}}):{status:"not_assessed",method:"AISC 360-22 Section F2",missing:[!record?.f2Design?"ورودی f2Design برای این عضو ثبت نشده است":!demandBasisReady?"مبنای ترکیب بار و زمان استخراج نمودار تقاضا ثبت نشده یا تأییدنشده نیست":!axialDemandReady?"نمودار نیروی محوری ترکیب‌شده کامل و معتبر نیست":"نمودار لنگر کامل و معتبر یا تطابق طول عضو برای تعیین تقاضای F2 موجود نیست"],detail:"مقاومت F2 فقط پس از اتصال به نمودار ترکیب بار و اثبات خمش خالص قابل ارزیابی است."};
   return {memberId:id,length_mm:length,status:issues.length?"missing":"review",issues,braceAdequacy,f2Design};
  });
  const missing=findings.filter(x=>x.status==="missing");
  const globalIssues=[];
  if(orphanRecords.length)globalIssues.push("رکوردهای LTB بدون عضو متناظر در مدل: "+orphanRecords.join("، "));
  if(duplicateRecordIds.some(id=>!rafterIds.has(id)))globalIssues.push("شناسه‌های تکراری خارج از فهرست رفترها: "+duplicateRecordIds.filter(id=>!rafterIds.has(id)).join("، "));
  const incomplete=!rafters.length||missing.length>0||globalIssues.length>0;
  return {status:incomplete?"missing":"review",rafters:findings,orphanRecords,duplicateRecordIds,globalIssues,validation:validateLtbDesignInputs(ltbInput),detail:!rafters.length?"مدل قاب رفتر قابل شناسایی ندارد":incomplete?"ممیزی ناقص است: "+[...missing.map(x=>x.memberId+" — "+x.issues.join("، ")),...globalIssues].join(" | "):"مدارک LTB برای هر رفتر به‌صورت مستقل کامل و با هندسه مدل سازگارند؛ این فقط ممیزی مدارک است و هیچ ظرفیت یا مقاومت LTB محاسبه نمی‌شود."};
 }
 root.SAHROUDLtbInputRegister={validateLtbDesignInputs,assessLtbDesignInputs,assessLtbBraceAdequacyReadiness,assessAiscF2Ltb,buildLtbMomentDiagramDraft,summarizeLtbBraceSpacing,selfTest,SHAPES};
})(typeof globalThis!=="undefined"?globalThis:window);
