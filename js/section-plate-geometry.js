/* Geometric plate-element ratios only; deliberately no code classification or resistance. */
(function(root){
 "use strict";
 const positive=v=>Number.isFinite(Number(v))&&Number(v)>0;
 function auditISectionPlateGeometry(profile){
  if(!profile||!["i","rhs","shs"].includes(profile.shape))return {status:"missing",profile:profile?.name||null,reason:"این غربالگری هندسه ایده‌آل مقاطع I، RHS و SHS را پشتیبانی می‌کند."};
  const d=Number(profile.depth),bf=Number(profile.flangeWidth),tw=Number(profile.webThickness),tf=Number(profile.flangeThickness);
  if(![d,bf,tw,tf].every(positive)||2*tf>=d||2*tw>=bf)return {status:"missing",profile:profile.name||null,reason:"ابعاد خارجی عمق/عرض و ضخامت جان/دیواره باید مثبت و از نظر هندسی سازگار باشند (2tf<d و 2tw<bf)."};
  if(profile.shape==="i"){
   const flangeOutstand=(bf-tw)/2,webClear=d-2*tf;
   return {status:"review",profile:profile.name||null,geometry:"idealized-symmetric-I",units:"mm",
    flangeOutstand_mm:flangeOutstand,webClearHeight_mm:webClear,flangeThickness_mm:tf,webThickness_mm:tw,
    flangeOutstandToThickness:flangeOutstand/tf,webClearHeightToThickness:webClear/tw,
    assumptions:["جان در مرکز و مقطع I متقارن فرض شده است","عرض آزاد بال از (bf-tw)/2 محاسبه شده است","فیله، شعاع نورد، تلرانس، کمانش اعوجاجی و شرایط تکیه‌گاهی ورق مدل نشده‌اند"],
    limitation:"فقط نسبت‌های هندسی محاسبه می‌شوند؛ طبقه‌بندی مقطع، حد مجاز، مقاومت یا تأیید آیین‌نامه‌ای محاسبه نمی‌شود."};
  }
  const flatWidth=bf-2*tw,flatHeight=d-2*tf;
  return {status:"review",profile:profile.name||null,geometry:profile.shape==="shs"?"idealized-square-hollow":"idealized-rectangular-hollow",units:"mm",
   flatWidth_mm:flatWidth,flatHeight_mm:flatHeight,topBottomWallThickness_mm:tf,sideWallThickness_mm:tw,
   flatWidthToThickness:flatWidth/tf,flatHeightToThickness:flatHeight/tw,
   assumptions:["ابعاد خارجی و دیواره‌های یکنواخت مستطیلی/مربعی ایده‌آل فرض شده‌اند","عرض تخت دیواره‌ها بدون کسر شعاع گوشه‌ها از bf-2tw و d-2tf برآورد شده است","شعاع گوشه، جوش، تلرانس، کمانش اعوجاجی و شرایط تکیه‌گاهی ورق مدل نشده‌اند"],
   limitation:"نسبت‌های هندسی تخت دیواره‌ها به ضخامت محاسبه می‌شوند؛ طبقه‌بندی آیین‌نامه‌ای، حد مجاز، مقاومت یا تأیید طراحی محاسبه نمی‌شود."};
 }
 function auditReferencedProfiles(input={}){
  const names=[...new Set((Array.isArray(input.memberProfiles)?input.memberProfiles:[]).filter(Boolean).map(String))];
  const bank=Array.isArray(input.sectionBank)?input.sectionBank:[];
  const results=names.map(name=>{const p=bank.find(x=>x?.name===name);return p?auditISectionPlateGeometry(p):{status:"missing",profile:name,reason:"مقطع در بانک پیدا نشد."}});
  return {results,summary:{total:results.length,review:results.filter(x=>x.status==="review").length,missing:results.filter(x=>x.status==="missing").length,designApproval:false}};
 }
 root.SAHROUDSectionPlateGeometry={auditISectionPlateGeometry,auditReferencedProfiles};
})(typeof globalThis!=="undefined"?globalThis:window);
