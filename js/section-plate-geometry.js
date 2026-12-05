/* Geometric plate-element ratios only; deliberately no code classification or resistance. */
(function(root){
 "use strict";
 const numeric=v=>(typeof v==="number"&&Number.isFinite(v))||(typeof v==="string"&&v.trim()!==""&&Number.isFinite(Number(v)));
 const positive=v=>numeric(v)&&Number(v)>0;
 function auditISectionPlateGeometry(profile){
  if(!profile||!["i","rhs","shs"].includes(profile.shape))return {status:"missing",profile:profile?.name||null,reason:"این غربالگری هندسه ایده‌آل مقاطع I، RHS و SHS را پشتیبانی می‌کند."};
  const raw=[profile.depth,profile.flangeWidth,profile.webThickness,profile.flangeThickness];
  if(!raw.every(positive))return {status:"missing",profile:profile.name||null,reason:"ابعاد خارجی و ضخامت‌ها باید عدد واقعی مثبت یا رشته عددی معتبر باشند؛ ورودی غیرعددی پذیرفته نیست."};
  const [d,bf,tw,tf]=raw.map(Number);
  if(![d,bf,tw,tf].every(positive)||2*tf>=d||(profile.shape==="i"?tw>=bf:2*tw>=bf))return {status:"missing",profile:profile.name||null,reason:"ابعاد خارجی و ضخامت‌های جان/دیواره باید مثبت و سازگار باشند؛ در مقطع I جان باید از عرض بال کوچک‌تر باشد و در مقاطع توخالی عرض تخت دیواره مثبت بماند."};
  if(profile.shape==="shs"&&Math.abs(d-bf)>1e-6)return {status:"missing",profile:profile.name||null,reason:"برای SHS، عمق و عرض خارجی باید برابر باشند؛ برای مقطع مستطیلی از RHS استفاده کنید."};
  if(profile.shape==="i"){
   const flangeOutstand=(bf-tw)/2,webClear=d-2*tf;
   const ratios=[flangeOutstand/tf,webClear/tw];
   if(![flangeOutstand,webClear,...ratios].every(Number.isFinite))return {status:"missing",profile:profile.name||null,reason:"نسبت‌های هندسی به‌دلیل سرریز یا نامعتبر بودن محاسبات عددی قابل گزارش نیستند."};
   return {status:"review",profile:profile.name||null,geometry:"idealized-symmetric-I",units:"mm",
    flangeOutstand_mm:flangeOutstand,webClearHeight_mm:webClear,flangeThickness_mm:tf,webThickness_mm:tw,
    flangeOutstandToThickness:flangeOutstand/tf,webClearHeightToThickness:webClear/tw,
    assumptions:["جان در مرکز و مقطع I متقارن فرض شده است","عرض آزاد بال از (bf-tw)/2 محاسبه شده است","فیله، شعاع نورد، تلرانس، کمانش اعوجاجی و شرایط تکیه‌گاهی ورق مدل نشده‌اند"],
    limitation:"فقط نسبت‌های هندسی محاسبه می‌شوند؛ طبقه‌بندی مقطع، حد مجاز، مقاومت یا تأیید آیین‌نامه‌ای محاسبه نمی‌شود."};
  }
  const flatWidth=bf-2*tw,flatHeight=d-2*tf;
  const ratios=[flatWidth/tf,flatHeight/tw];
  if(![flatWidth,flatHeight,...ratios].every(Number.isFinite))return {status:"missing",profile:profile.name||null,reason:"نسبت‌های هندسی به‌دلیل سرریز یا نامعتبر بودن محاسبات عددی قابل گزارش نیستند."};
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
 function selfTest(){
  const checks=[];
  const test=(name,condition)=>checks.push({name,passed:!!condition});
  const i=auditISectionPlateGeometry({name:"I-test",shape:"i",depth:300,flangeWidth:150,webThickness:8,flangeThickness:10});
  test("I-section flat geometry",i.status==="review"&&Math.abs(i.flangeOutstand_mm-71)<1e-9&&Math.abs(i.webClearHeight_mm-280)<1e-9);
  const rhs=auditISectionPlateGeometry({name:"RHS-test",shape:"rhs",depth:200,flangeWidth:100,webThickness:4,flangeThickness:4});
  test("RHS flat geometry",rhs.status==="review"&&rhs.flatWidth_mm===92&&rhs.flatHeight_mm===192);
  const shs=auditISectionPlateGeometry({name:"SHS-test",shape:"shs",depth:100,flangeWidth:100,webThickness:3,flangeThickness:3});
  test("SHS classification label",shs.status==="review"&&shs.geometry==="idealized-square-hollow");
  test("unsupported section rejection",auditISectionPlateGeometry({shape:"chs",depth:100,flangeWidth:50,webThickness:3,flangeThickness:3}).status==="missing");
  test("inconsistent dimensions rejection",auditISectionPlateGeometry({shape:"rhs",depth:8,flangeWidth:100,webThickness:4,flangeThickness:4}).status==="missing");
  test("valid thick-web I geometry",auditISectionPlateGeometry({shape:"i",depth:200,flangeWidth:80,webThickness:60,flangeThickness:10}).status==="review");
  test("non-square SHS rejection",auditISectionPlateGeometry({shape:"shs",depth:100,flangeWidth:90,webThickness:3,flangeThickness:3}).status==="missing");
  const refs=auditReferencedProfiles({memberProfiles:["RHS-test","absent"],sectionBank:[{name:"RHS-test",shape:"rhs",depth:200,flangeWidth:100,webThickness:4,flangeThickness:4}]});
  test("referenced profile audit counts",refs.summary.total===2&&refs.summary.review===1&&refs.summary.missing===1&&refs.summary.designApproval===false);
  test("I-section zero flange outstand rejection",auditISectionPlateGeometry({shape:"i",depth:200,flangeWidth:60,webThickness:60,flangeThickness:10}).status==="missing");
  test("RHS zero flat wall rejection",auditISectionPlateGeometry({shape:"rhs",depth:200,flangeWidth:80,webThickness:40,flangeThickness:4}).status==="missing");
  test("zero thickness rejection",auditISectionPlateGeometry({shape:"shs",depth:100,flangeWidth:100,webThickness:0,flangeThickness:3}).status==="missing");
  test("negative dimension rejection",auditISectionPlateGeometry({shape:"rhs",depth:200,flangeWidth:100,webThickness:4,flangeThickness:-1}).status==="missing");
  test("non-finite dimension rejection",auditISectionPlateGeometry({shape:"i",depth:300,flangeWidth:150,webThickness:"NaN",flangeThickness:10}).status==="missing");
  test("I-section flange thickness reaches half-depth rejected",auditISectionPlateGeometry({shape:"i",depth:100,flangeWidth:80,webThickness:8,flangeThickness:50}).status==="missing");
  test("RHS sidewall thickness reaches half-width rejected",auditISectionPlateGeometry({shape:"rhs",depth:100,flangeWidth:80,webThickness:40,flangeThickness:4}).status==="missing");
  test("RHS top-bottom thickness reaches half-depth rejected",auditISectionPlateGeometry({shape:"rhs",depth:8,flangeWidth:100,webThickness:4,flangeThickness:4}).status==="missing");
  return {passed:checks.every(x=>x.passed),summary:{total:checks.length,passed:checks.filter(x=>x.passed).length,failed:checks.filter(x=>!x.passed).length},checks};
 }
 root.SAHROUDSectionPlateGeometry={auditISectionPlateGeometry,auditReferencedProfiles,selfTest};
})(typeof globalThis!=="undefined"?globalThis:window);
