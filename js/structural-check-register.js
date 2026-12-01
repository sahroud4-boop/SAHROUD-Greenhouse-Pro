/* SAHROUD structural check register — transparent scope/status reporting, not code approval. */
(function(root){
 "use strict";
 const STATUS={calculated:"محاسبه‌شده (غربالگری)",missing:"نیازمند ورودی",review:"نیازمند بازبینی مهندسی",absent:"پیاده‌سازی نشده"};
 const validPositive=v=>Number.isFinite(Number(v))&&Number(v)>0;
 function assessStructuralChecks(input={}){
  const analysis=input.analysis||null,model=input.model||null,bank=Array.isArray(input.sectionBank)?input.sectionBank:[];
  const members=analysis&&Array.isArray(analysis.members)?analysis.members:[];
  const elements=model&&Array.isArray(model.elements)?model.elements:[];
  const columns=elements.filter(e=>String(e.id||"").startsWith("ستون-"));
  const allElastic=members.length>0&&members.every(m=>{const s=m.section||{};return [s.A,s.W,s.Fy].every(validPositive)&&["x","y"].includes(s.bendingAxis)});
  const kx=Number(input.Kx),ky=Number(input.Ky);
  const profiles=columns.map(e=>bank.find(p=>p.name===e.section?.profile)).filter(Boolean);
  const eulerReady=columns.length>0&&validPositive(kx)&&validPositive(ky)&&profiles.length===columns.length&&profiles.every(p=>[p.area,p.E,p.Ix,p.Iy].every(validPositive));
  const checks=[
   {id:"frame",name:"تحلیل قاب دوبعدی",status:analysis&&members.length?"calculated":"missing",detail:analysis&&members.length?"حل خطی الاستیک قاب و خروجی اعضا موجود است":"مدل قاب باید تولید و تحلیل شود"},
   {id:"equilibrium",name:"تعادل کلی نیرو و لنگر",status:analysis?.equilibrium?(analysis.equilibrium.passed?"calculated":"review"):"missing",detail:analysis?.equilibrium?(analysis.equilibrium.passed?"باقیمانده تعادل در تلرانس حل‌گر است":"باقیمانده تعادل از تلرانس حل‌گر بیشتر است"):"نتیجه تحلیل و واکنش‌ها در دسترس نیست"},
   {id:"elastic-demand",name:"تقاضای تنش الاستیک در طول اعضا",status:allElastic?"calculated":"missing",detail:allElastic?"غربالگری تنش نرمال با A، W و Fy و محور خمشی ثبت‌شده؛ نه کنترل مقاومت طراحی":"برای همه اعضا A، W، Fy و محور خمشی معتبر و متصل به مدل لازم است"},
   {id:"euler",name:"غربالگری کمانش اویلر ستون‌ها",status:eulerReady?"calculated":"missing",detail:eulerReady?"Pcr الاستیک دو محور با Kx و Ky ورودی و خواص مقطع بانک قابل محاسبه است":"مقطع معتبر ستون، Ag، E، Ix، Iy و ضرایب Kx/Ky مهندس لازم است"},
   {id:"shear-capacity",name:"مقاومت برشی مقطع",status:"absent",detail:"تنش برشی متوسط ممکن است گزارش شود؛ ظرفیت برشی و ضوابط طراحی پیاده‌سازی نشده است"},
   {id:"local-buckling",name:"کمانش موضعی و اعوجاجی مقاطع",status:"absent",detail:"به هندسه اجزای مقطع، ضخامت‌ها و ضابطه معتبر متناسب با نوع مقطع نیاز دارد"},
   {id:"ltb",name:"کمانش جانبی-پیچشی رفتر",status:"absent",detail:"طول مهارنشده، مهار جانبی/پیچشی، خواص پیچشی و ضابطه طراحی موجود نیست"},
   {id:"interaction",name:"اندرکنش آیین‌نامه‌ای N-M-V",status:"absent",detail:"معادلات مقاومت و ضرایب آیین‌نامه‌ای و ترکیبات بار تأییدشده اعمال نشده‌اند"},
   {id:"second-order",name:"تحلیل مرتبه دوم و اثر P-Δ / P-δ",status:"absent",detail:"حل‌گر فعلی خطی الاستیک و با تغییرشکل کوچک است"},
   {id:"unbraced-length",name:"طول مهارنشده و شرایط انتهایی اعضا",status:"missing",detail:"طول‌های مهارنشده واقعی و شرایط مهار/اتصال باید از نقشه و جزئیات اجرایی ثبت شوند"},
   {id:"connections",name:"طراحی اتصالات و انتقال نیرو",status:"absent",detail:"ظرفیت پیچ، جوش، ورق اتصال، گاست و جزئیات انتقال نیرو محاسبه نمی‌شود"},
   {id:"bracing",name:"طراحی ظرفیت مهاربندی و پایداری کلی سه‌بعدی",status:"absent",detail:"مدل خرپای طولی فعلی محوری و ساده‌شده است؛ پایداری کلی و ظرفیت کامل مهاربندها تأیید نمی‌شود"},
   {id:"code-scope",name:"انطباق و دامنه کاربرد آیین‌نامه",status:"review",detail:"مرجع طراحی، ویرایش و شمول مقررات برای گلخانه باید توسط مهندس تعیین و مستند شود"}
  ];
  return {statusLabels:STATUS,checks,summary:{total:checks.length,calculated:checks.filter(x=>x.status==="calculated").length,missing:checks.filter(x=>x.status==="missing").length,review:checks.filter(x=>x.status==="review").length,notImplemented:checks.filter(x=>x.status==="absent").length,designApproval:false}};
 }
 root.SAHROUDStructuralCheckRegister={assessStructuralChecks,STATUS};
})(typeof globalThis!=="undefined"?globalThis:window);
