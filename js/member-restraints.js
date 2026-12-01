/* Explicit member restraint and unbraced-length register. Values are user/engineer inputs, never inferred from geometry. */
(function(root){
 "use strict";
 const TYPES=["column","rafter","brace","longitudinal","other"];
 const positive=v=>Number.isFinite(Number(v))&&Number(v)>0;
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
   if(!r.date||!/^\\d{4}-\\d{2}-\\d{2}$/.test(String(r.date)))errors.push(at+"تاریخ باید به شکل YYYY-MM-DD ثبت شود");
   if(r.restraints!==undefined&&!Array.isArray(r.restraints))errors.push(at+"restraints باید آرایه باشد");
   if(Array.isArray(r.restraints))r.restraints.forEach((p,j)=>{
    if(!positive(p.position_mm))errors.push(at+"محل مهار "+(j+1)+" باید مختصات مثبت mm داشته باشد");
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
 root.SAHROUDMemberRestraints={validateMemberRestraints,assessMemberRestraints,TYPES};
})(typeof globalThis!=="undefined"?globalThis:window);
