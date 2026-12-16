/* Governing signed member-demand locations from the combined analysis envelope.
 * Demand only: this module does not calculate resistance or code utilization.
 */
(function(root){
 "use strict";
 const finite=v=>typeof v==="number"&&Number.isFinite(v);
 function computeMemberDemandEnvelope(members){
  if(!Array.isArray(members))throw new Error("فهرست اعضای ترکیب بار معتبر نیست.");
  const findings=members.map(member=>{
   if(!member||typeof member.id!=="string"||!member.id.trim())throw new Error("شناسه عضو در پوش تقاضا نامعتبر است.");
   const rows=member.force_diagram_local;
   if(!Array.isArray(rows)||!rows.length)throw new Error("نمودار نیروی عضو "+member.id+" خالی است.");
   for(const p of rows)if(!p||!finite(p.x_mm)||p.x_mm<0||!finite(p.N_N)||!finite(p.V_N)||!finite(p.M_Nmm))throw new Error("ایستگاه نیرو برای عضو "+member.id+" ناقص یا نامعتبر است.");
   const peak=key=>rows.reduce((best,p)=>Math.abs(p[key])>Math.abs(best.value)?{value:p[key],abs:Math.abs(p[key]),x_mm:p.x_mm}:best,{value:rows[0][key],abs:Math.abs(rows[0][key]),x_mm:rows[0].x_mm});
   return {memberId:member.id,N:peak("N_N"),V:peak("V_N"),M:peak("M_Nmm")};
  });
  const leaders=key=>findings.slice().sort((a,b)=>b[key].abs-a[key].abs||a.memberId.localeCompare(b.memberId)).slice(0,3).map(x=>({memberId:x.memberId,...x[key]}));
  return {members:findings,leaders:{N:leaders("N"),V:leaders("V"),M:leaders("M")},status:"demand_only",approval:false,
   note:"این خروجی فقط محل و مقدار تقاضای حاکم در نمودار ترکیب‌شده را گزارش می‌کند؛ مقایسه با مقاومت، ظرفیت، ضریب اطمینان یا انطباق آیین‌نامه‌ای انجام نشده است."};
 }
 root.SAHROUDMemberDemandEnvelope={computeMemberDemandEnvelope};
})(typeof globalThis!=="undefined"?globalThis:this);

if(typeof module!=="undefined"&&module.exports)module.exports=globalThis.SAHROUDMemberDemandEnvelope;
