/* Geometric plate-element ratios only; deliberately no code classification or resistance. */
(function(root){
 "use strict";
 const positive=v=>Number.isFinite(Number(v))&&Number(v)>0;
 function auditISectionPlateGeometry(profile){
  if(!profile||profile.shape!=="i")return {status:"missing",profile:profile?.name||null,reason:"فقط هندسه مقطع I متقارن با جان مرکزی در این غربالگری پشتیبانی می‌شود."};
  const d=Number(profile.depth),bf=Number(profile.flangeWidth),tw=Number(profile.webThickness),tf=Number(profile.flangeThickness);
  if(![d,bf,tw,tf].every(positive)||2*tf>=d||tw>=bf)return {status:"missing",profile:profile.name||null,reason:"عمق، عرض بال و ضخامت جان/بال باید مثبت و از نظر هندسی سازگار باشند."};
  const flangeOutstand=(bf-tw)/2,webClear=d-2*tf;
  return {status:"review",profile:profile.name||null,geometry:"idealized-symmetric-I",units:"mm",
   flangeOutstand_mm:flangeOutstand,webClearHeight_mm:webClear,flangeThickness_mm:tf,webThickness_mm:tw,
   flangeOutstandToThickness:flangeOutstand/tf,webClearHeightToThickness:webClear/tw,
   assumptions:["جان در مرکز و مقطع I متقارن فرض شده است","عرض آزاد بال از (bf-tw)/2 محاسبه شده است","فیله، شعاع نورد، تلرانس، کمانش اعوجاجی و شرایط تکیه‌گاهی ورق مدل نشده‌اند"],
   limitation:"این خروجی فقط نسبت‌های هندسی b/t و h/t است؛ طبقه‌بندی مقطع، حد مجاز، مقاومت یا تأیید آیین‌نامه‌ای محاسبه نمی‌شود."};
 }
 function auditReferencedProfiles(input={}){
  const names=[...new Set((Array.isArray(input.memberProfiles)?input.memberProfiles:[]).filter(Boolean).map(String))];
  const bank=Array.isArray(input.sectionBank)?input.sectionBank:[];
  const results=names.map(name=>{const p=bank.find(x=>x?.name===name);return p?auditISectionPlateGeometry(p):{status:"missing",profile:name,reason:"مقطع در بانک پیدا نشد."}});
  return {results,summary:{total:results.length,review:results.filter(x=>x.status==="review").length,missing:results.filter(x=>x.status==="missing").length,designApproval:false}};
 }
 root.SAHROUDSectionPlateGeometry={auditISectionPlateGeometry,auditReferencedProfiles};
})(typeof globalThis!=="undefined"?globalThis:window);
