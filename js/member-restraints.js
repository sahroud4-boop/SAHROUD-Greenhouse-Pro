/* Explicit member restraint and unbraced-length register. Values are user/engineer inputs, never inferred from geometry. */
(function(root){
 "use strict";
 const TYPES=["column","rafter","brace","longitudinal","other"];
 const numeric=v=>(typeof v==="number"&&Number.isFinite(v))||(typeof v==="string"&&v.trim()!==""&&Number.isFinite(Number(v)));
 const positive=v=>numeric(v)&&Number(v)>0;
 function validateMemberRestraints(input={}){
  const records=Array.isArray(input.records)?input.records:[];
  const errors=[],warnings=[],seen=new Set(),validated=[];
  records.forEach((r,i)=>{
   const at="رکورد "+(i+1)+" ";
   if(!r||typeof r!=="object"||Array.isArray(r)){errors.push(at+"باید شیء باشد");return}
   const id=String(r.memberId||"").trim();
   if(!id)errors.push(at+"شناسه عضو خالی است");
   else if(seen.has(id))errors.push(at+"شناسه تکراری است: "+id);else seen.add(id);
   if(!TYPES.includes(r.memberType))errors.push(at+"نوع عضو نامعتبر است");
   for(const key of ["unbracedLengthX_mm","unbracedLengthY_mm"]){
    if(!positive(r[key]))errors.push(at+key+" باید طول مثبت بر حسب mm باشد");
   }
   if(r.lateralTorsionalUnbracedLength_mm!==null&&r.lateralTorsionalUnbracedLength_mm!==undefined&&r.lateralTorsionalUnbracedLength_mm!==""&&!positive(r.lateralTorsionalUnbracedLength_mm))errors.push(at+"طول مهارنشده جانبی-پیچشی باید مثبت و بر حسب mm باشد یا خالی بماند");
   if(!String(r.lateralRestraint||"").trim())errors.push(at+"شرح مهار جانبی ثبت نشده است");
   if(!String(r.torsionalRestraint||"").trim())errors.push(at+"شرح مهار پیچشی ثبت نشده است");
   if(!String(r.endCondition||"").trim())errors.push(at+"شرایط انتهایی/اتصال ثبت نشده است");
   if(!String(r.source||"").trim())errors.push(at+"منبع نقشه/جزئیات/دستور مهندس ثبت نشده است");
   const dateText=String(r.date??""),dateMatch=/^(\d{4})-(\d{2})-(\d{2})$/.exec(dateText);
   const validDate=!!dateMatch&&Number.isFinite(Date.parse(dateText+"T00:00:00Z"))&&new Date(dateText+"T00:00:00Z").toISOString().slice(0,10)===dateText;
   if(!validDate)errors.push(at+"تاریخ باید یک روز تقویمی معتبر به شکل YYYY-MM-DD باشد");
   if(r.restraints!==undefined&&!Array.isArray(r.restraints))errors.push(at+"restraints باید آرایه باشد");
   if(Array.isArray(r.restraints))r.restraints.forEach((p,j)=>{
    if(!p||typeof p!=="object"||Array.isArray(p)){errors.push(at+"محل مهار "+(j+1)+" باید شیء دارای مختصات و نوع باشد");return}
    if(!numeric(p.position_mm)||Number(p.position_mm)<0)errors.push(at+"محل مهار "+(j+1)+" باید مختصات معتبر و نامنفی mm داشته باشد");
    if(!String(p.type||"").trim())errors.push(at+"نوع مهار "+(j+1)+" ثبت نشده است");
   });
   validated.push({...r,memberId:id});
  });
  return {ok:errors.length===0,errors,warnings,records:validated,summary:{records:records.length,valid:errors.length===0?records.length:0,errors:errors.length}};
 }
 function assessMemberRestraints(input={}){
  const checked=validateMemberRestraints(input);
  const ids=Array.isArray(input.memberIds)?input.memberIds.map(x=>String(x)):checked.records.map(x=>x.memberId);
  const byId=new Map(checked.records.map(x=>[x.memberId,x]));
  const members=ids.map(id=>({memberId:id,status:byId.has(id)&&checked.ok?"review":"missing",detail:byId.has(id)&&checked.ok?"داده مهار ثبت شده؛ صحت جزئیات و قابلیت مهار باید با نقشه و مهندس کنترل شود":"رکورد معتبر و کامل برای این عضو ثبت نشده است"}));
  return {ok:checked.ok,errors:checked.errors,members,summary:{members:members.length,documented:members.filter(x=>x.status==="review").length,missing:members.filter(x=>x.status==="missing").length,designApproval:false}};
 }

 function auditLtbUnbracedLengthConsistency(input={}){
  const memberRecords=Array.isArray(input.memberRecords)?input.memberRecords:[],ltbRecords=Array.isArray(input.ltbRecords)?input.ltbRecords:[];
  const toleranceRaw=input.tolerance_mm===undefined||input.tolerance_mm===null||input.tolerance_mm===""?1:(numeric(input.tolerance_mm)?Number(input.tolerance_mm):null);
  if(toleranceRaw===null||toleranceRaw<=0||toleranceRaw>10)return {ok:false,results:[],summary:{members:memberRecords.length,consistent:0,missing:memberRecords.length,mismatch:0,designApproval:false},detail:"تلرانس ممیزی باید عدد مثبت و حداکثر ۱۰ mm باشد؛ تلرانس نامعتبر یا بیش از حد بزرگ، ممیزی را متوقف می‌کند."};
  const tolerance=toleranceRaw;
  if(memberRecords.length===0)return {ok:false,results:[],summary:{members:0,consistent:0,missing:0,mismatch:0,designApproval:false},detail:"دفتر ممیزی فاقد رکورد عضو است؛ نتیجه خالی به‌معنای سازگاری یا تأیید نیست."};
  const byId=new Map(),duplicateIds=new Set(),memberIds=new Set(),duplicateMemberIds=new Set();
  memberRecords.forEach(r=>{const key=String(r?.memberId||"");if(memberIds.has(key))duplicateMemberIds.add(key);else memberIds.add(key)});
  ltbRecords.forEach(r=>{const key=String(r?.memberId||"");if(byId.has(key))duplicateIds.add(key);else byId.set(key,r)});
  const results=memberRecords.map(r=>{
   const id=String(r?.memberId||""),ltb=byId.get(id),issues=[];
   const length=Number(ltb?.memberLength_mm),declared=Number(r?.lateralTorsionalUnbracedLength_mm);
   if(!id)issues.push("شناسه عضو خالی است");
   if(!ltb)issues.push("رکورد متناظر LTB وجود ندارد");
   if(duplicateIds.has(id))issues.push("برای این عضو بیش از یک رکورد LTB ثبت شده است");
   if(duplicateMemberIds.has(id))issues.push("برای این عضو بیش از یک رکورد مهار در دفتر اعضا ثبت شده است");
   if(!positive(length))issues.push("طول هندسی معتبر در دفتر LTB موجود نیست");
   if(!positive(declared))issues.push("طول مهارنشده جانبی-پیچشی مستند نشده است");
   const points=(Array.isArray(r?.restraints)?r.restraints:[]).filter(p=>p?.effectiveForLtb===true);
   if(points.length<2)issues.push("حداقل دو نقطه انتهایی/میانی با اثر LTB صریح و مستند لازم است");
   const positions=points.map(p=>numeric(p.position_mm)?Number(p.position_mm):NaN);
   if(positions.some(x=>!Number.isFinite(x)||x<0||!positive(length)||x>length+tolerance))issues.push("مختصات یکی از نقاط مهار LTB خارج از طول عضو یا نامعتبر است");
   if(points.some(p=>!String(p.source||"").trim()))issues.push("منبع هر نقطه مؤثر بر LTB باید ثبت شود");
   const sorted=[...positions].sort((a,b)=>a-b);
   if(sorted.some((x,i)=>i>0&&Math.abs(x-sorted[i-1])<=tolerance))issues.push("مختصات نقاط مهار LTB تکراری یا نزدیک‌تر از تلرانس هستند");
   let maxGap=null;
   if(positive(length)&&sorted.length>=2&&sorted.every(x=>Number.isFinite(x)&&x>=0&&x<=length+tolerance)){
    if(Math.abs(sorted[0])>tolerance||Math.abs(sorted[sorted.length-1]-length)>tolerance)issues.push("نقاط مهار مستند، ابتدا و انتهای عضو را پوشش نمی‌دهند؛ شرایط انتهایی نباید فرض شود");
    else maxGap=Math.max(...sorted.slice(1).map((x,i)=>x-sorted[i]));
   }
   const complete=issues.length===0;
   const consistent=complete&&Math.abs(maxGap-declared)<=tolerance;
   if(complete&&!consistent)issues.push("طول مهارنشده ثبت‌شده با بیشترین فاصله نقاط مهار صریحاً مؤثر بر LTB یکسان نیست");
   return {memberId:id,status:!complete?"missing":consistent?"review":"mismatch",declaredLb_mm:positive(declared)?declared:null,derivedMaxGap_mm:maxGap,delta_mm:complete?maxGap-declared:null,issues,designApproval:false};
  });
  return {ok:results.every(x=>x.status==="review"),results,summary:{members:results.length,consistent:results.filter(x=>x.status==="review").length,missing:results.filter(x=>x.status==="missing").length,mismatch:results.filter(x=>x.status==="mismatch").length,designApproval:false},detail:"این ممیزی فقط سازگاری طول ثبت‌شده با فاصله نقاطی را بررسی می‌کند که کاربر صریحاً به‌عنوان مهار مؤثر بر LTB و با منبع مشخص علامت زده است؛ وجود پرلین یا مهاربند هندسی به‌تنهایی مهار مؤثر محسوب نمی‌شود و نتیجه تأیید طراحی نیست."};
 }
 function selfTest(){
 const checks=[],test=(name,ok)=>checks.push({name,passed:!!ok});
 const b={memberId:"M1",memberType:"rafter",unbracedLengthX_mm:1000,unbracedLengthY_mm:1000,lateralTorsionalUnbracedLength_mm:500,lateralRestraint:"documented",torsionalRestraint:"documented",endCondition:"documented",source:"drawing",date:"2026-12-03",restraints:[]};
 test("valid record",validateMemberRestraints({records:[b]}).ok);
 test("duplicate member id rejected",!validateMemberRestraints({records:[b,{...b}]}).ok);
 test("invalid date rejected",!validateMemberRestraints({records:[{...b,date:"2026-02-30"}]}).ok);
 const p=[{position_mm:0,effectiveForLtb:true,source:"S"},{position_mm:500,effectiveForLtb:true,source:"S"},{position_mm:1000,effectiveForLtb:true,source:"S"}];
 const a=auditLtbUnbracedLengthConsistency({memberRecords:[{...b,restraints:p}],ltbRecords:[{memberId:"M1",memberLength_mm:1000}]});
 test("LTB max gap consistency",a.ok&&a.results[0].derivedMaxGap_mm===500);
 const m=auditLtbUnbracedLengthConsistency({memberRecords:[{...b,lateralTorsionalUnbracedLength_mm:400,restraints:p}],ltbRecords:[{memberId:"M1",memberLength_mm:1000}]});
 test("LTB declared gap mismatch",m.summary.mismatch===1);
 const o=auditLtbUnbracedLengthConsistency({memberRecords:[{...b,restraints:[p[0],{...p[2],position_mm:1100}]}],ltbRecords:[{memberId:"M1",memberLength_mm:1000}]});
 test("out-of-member LTB point rejected",o.summary.missing===1);
 const interior=auditLtbUnbracedLengthConsistency({memberRecords:[{...b,restraints:[{position_mm:100,effectiveForLtb:true,source:"S"},{position_mm:900,effectiveForLtb:true,source:"S"}]}],ltbRecords:[{memberId:"M1",memberLength_mm:1000}]});
 test("missing end restraint evidence rejected",interior.summary.missing===1);
 const none=auditLtbUnbracedLengthConsistency({memberRecords:[{...b,restraints:[]}],ltbRecords:[{memberId:"M1",memberLength_mm:1000}]});
 test("no effective LTB restraints rejected",none.summary.missing===1);
 return {passed:checks.every(x=>x.passed),summary:{total:checks.length,passed:checks.filter(x=>x.passed).length,failed:checks.filter(x=>!x.passed).length},checks};
 }
 root.SAHROUDMemberRestraints={validateMemberRestraints,assessMemberRestraints,auditLtbUnbracedLengthConsistency,TYPES,selfTest};
})(typeof globalThis!=="undefined"?globalThis:window);

/* Load the optional interactive LTB evidence audit UI after this API is registered. */
(function(){if(typeof document==='undefined')return;const s=document.createElement('script');s.src='js/ltb-restraint-audit-panel.js';s.defer=true;document.head.appendChild(s);})();
