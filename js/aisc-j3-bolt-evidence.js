/* SAHROUD AISC J3 bolted-connection evidence readiness. No bolt capacity is inferred. */
(function(root){
 "use strict";
 const num=v=>{if(typeof v==="number")return Number.isFinite(v)?v:null;if(typeof v==="string"&&v.trim()!==""){const n=Number(v);return Number.isFinite(n)?n:null;}return null;};
 const positive=v=>num(v)!==null&&num(v)>0;
 const date=v=>{const s=String(v??"");if(!/^\d{4}-\d{2}-\d{2}$/.test(s))return false;const t=Date.parse(s+"T00:00:00Z");return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s;};
 const url=v=>/^https?:\/\//i.test(String(v??""));
 function assessAiscJ3BoltEvidence(input={}){
  const basis=input.designBasis||{},records=Array.isArray(input.boltInputs?.records)?input.boltInputs.records:[];
  const basisOk=basis.approval===false&&basis.reference==="AISC 360"&&String(basis.edition||"")==="2022"&&basis.clause==="J3"&&["LRFD","ASD"].includes(basis.method);
  const connections=records.map(r=>{
   const issues=[];
   if(!r||typeof r!=="object"||Array.isArray(r))return {connectionId:"نامشخص",status:"missing",issues:["رکورد اتصال باید یک شیء معتبر باشد"]};
   if(!String(r.connectionId||"").trim())issues.push("شناسه اتصال ثبت نشده");
   if(r.approval!==false)issues.push("رکورد باید صریحاً approval=false داشته باشد");
   if(!["LRFD","ASD"].includes(r.designMethod)||r.designMethod!==basis.method)issues.push("روش طراحی رکورد با مبنای LRFD/ASD یکسان نیست");
   for(const [key,label] of [["boltSpecification","استاندارد/رده پیچ"],["boltGrade","گرید پیچ"],["holeType","نوع سوراخ"],["connectionType","نوع اتصال"],["connectedElements","اعضای متصل"],["threadCondition","وضعیت رزوه در صفحه برش"],["loadPathDescription","شرح مسیر انتقال نیرو"]])if(!String(r[key]||"").trim())issues.push(label+" ثبت نشده");
   for(const [key,label] of [["boltDiameter_mm","قطر پیچ"],["boltCount","تعداد پیچ"],["holeDiameter_mm","قطر سوراخ"],["gripLength_mm","طول گیرایی"],["edgeDistance_mm","فاصله لبه"],["pitch_mm","گام پیچ"],["plateThickness_mm","ضخامت ورق"]])if(!positive(r[key]))issues.push(label+" معتبر و مثبت نیست");
   if(!Number.isInteger(num(r.boltCount))||num(r.boltCount)<1)issues.push("تعداد پیچ باید عدد صحیح مثبت باشد");
   for(const [prefix,label] of [["geometry","هندسه اتصال"],["boltMaterial","مصالح پیچ"],["plateMaterial","مصالح ورق"],["demand","تقاضای اتصال"]]){
    if(!String(r[prefix+"Source"]||"").trim())issues.push("شرح منبع "+label+" ثبت نشده");
    if(!url(r[prefix+"SourceUrl"]))issues.push("پیوند منبع "+label+" معتبر نیست");
    if(!date(r[prefix+"SourceDate"]))issues.push("تاریخ منبع "+label+" معتبر نیست");
   }
   if(!positive(r.boltFu_MPa))issues.push("Fu پیچ از گواهی/استاندارد معتبر لازم است");
   if(!positive(r.plateFu_MPa)||!positive(r.plateFy_MPa)||num(r.plateFu_MPa)<num(r.plateFy_MPa))issues.push("Fy/Fu ورق معتبر نیست یا Fu از Fy کمتر است");
   if(!positive(r.requiredShear_N))issues.push("تقاضای برشی اتصال از ترکیب بار حاکم ثبت نشده");
   if(r.requiredTension_N===undefined||num(r.requiredTension_N)===null||num(r.requiredTension_N)<0)issues.push("تقاضای کششی اتصال باید عددی نامنفی باشد؛ صفر نیز صریح ثبت شود");
   if(!String(r.governingCombinationId||"").trim())issues.push("شناسه ترکیب بار حاکم ثبت نشده");
   if(r.threadsInShearPlane!==true&&r.threadsInShearPlane!==false)issues.push("وضعیت قرارگیری رزوه در صفحه برش باید صریح باشد");
   return {connectionId:String(r.connectionId||"نامشخص"),status:issues.length?"missing":"review",boltCount:num(r.boltCount),boltDiameter_mm:num(r.boltDiameter_mm),governingCombinationId:r.governingCombinationId||null,issues,detail:issues.length?"مدارک پایه اتصال ناقص است؛ ظرفیت پیچ/ورق محاسبه نشده.":"شواهد پایه پیچ، هندسه، مصالح و تقاضا ثبت شده است؛ هنوز هیچ ظرفیت یا نسبت بهره‌برداری J3 محاسبه نشده است."};
  });
  const missing=connections.filter(x=>x.status==="missing").length;
  const status=!basisOk?"missing":!connections.length?"not_assessed":missing?"missing":"review";
  return {status,connections,summary:{total:connections.length,ready:connections.filter(x=>x.status==="review").length,missing,designApproval:false,capacityCalculated:false},detail:!basisOk?"مبنای ثبت باید AISC 360-22، بند J3، روش LRFD یا ASD و approval=false باشد.":!connections.length?"برای کنترل J3 هنوز رکورد مستند اتصال پیچ‌ومهره‌ای ثبت نشده است.":missing?connections.length+" اتصال بررسی شد؛ "+missing+" رکورد مدرک یا ورودی پایه ناقص دارد.":"شواهد پایه همه اتصالات ثبت شده است؛ کنترل‌های J3.4/J3.6، J3.10 و سایر حالات شکست هنوز محاسبه نشده‌اند."};
 }
 function selfTest(){
  const checks=[];const record={connectionId:"C1",approval:false,designMethod:"LRFD",boltSpecification:"ASTM F3125",boltGrade:"A325",holeType:"standard",connectionType:"bearing-type",connectedElements:"gusset and chord",threadCondition:"threads included",loadPathDescription:"bolt group",boltDiameter_mm:20,boltCount:4,holeDiameter_mm:22,gripLength_mm:30,edgeDistance_mm:40,pitch_mm:60,plateThickness_mm:10,geometrySource:"drawing",geometrySourceUrl:"https://example.com/g",geometrySourceDate:"2026-01-01",boltMaterialSource:"certificate",boltMaterialSourceUrl:"https://example.com/b",boltMaterialSourceDate:"2026-01-01",plateMaterialSource:"certificate",plateMaterialSourceUrl:"https://example.com/p",plateMaterialSourceDate:"2026-01-01",demandSource:"load combination",demandSourceUrl:"https://example.com/d",demandSourceDate:"2026-01-01",boltFu_MPa:825,plateFy_MPa:250,plateFu_MPa:400,requiredShear_N:100000,requiredTension_N:0,governingCombinationId:"U1",threadsInShearPlane:true};
  const basis={approval:false,reference:"AISC 360",edition:"2022",clause:"J3",method:"LRFD"};
  const good=assessAiscJ3BoltEvidence({designBasis:basis,boltInputs:{records:[record]}});
  checks.push({name:"complete evidence is readiness only",passed:good.status==="review"&&good.connections[0].status==="review"&&good.summary.capacityCalculated===false});
  checks.push({name:"missing hole geometry evidence is rejected",passed:assessAiscJ3BoltEvidence({designBasis:basis,boltInputs:{records:[{...record,geometrySourceUrl:""}]}}).connections[0].status==="missing"});
  checks.push({name:"approval cannot be self-asserted",passed:assessAiscJ3BoltEvidence({designBasis:basis,boltInputs:{records:[{...record,approval:true}]}}).connections[0].status==="missing"});
  checks.push({name:"empty records remain not assessed",passed:assessAiscJ3BoltEvidence({designBasis:basis,boltInputs:{records:[]}}).status==="not_assessed"});
  checks.push({name:"unsupported design basis is rejected",passed:assessAiscJ3BoltEvidence({designBasis:{...basis,method:"OTHER"},boltInputs:{records:[record]}}).status==="missing"});
  return {passed:checks.every(x=>x.passed),summary:{total:checks.length,passed:checks.filter(x=>x.passed).length,failed:checks.filter(x=>!x.passed).length},checks};
 }
 root.SAHROUDAiscJ3BoltEvidence={assessAiscJ3BoltEvidence,selfTest};
 if(typeof module!=="undefined"&&module.exports)module.exports=root.SAHROUDAiscJ3BoltEvidence;
})(typeof globalThis!=="undefined"?globalThis:window);
