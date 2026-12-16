(function(root){"use strict";
function auditGreenhouseLoadPath(input){
 const errors=[],warnings=[],p=input&&input.geometry||{},bearing=input&&input.bearingAudit||{};
 const bays=Number(p.bays),frames=Number(input&&input.frames),footings=Number(p.footingCount),footingDepth=Number(p.footingDepth),footingLength=Number(p.footingLength),footingWidth=Number(p.footingWidth),embed=Number(p.columnEmbedment);
 if(!Number.isInteger(bays)||bays<1)errors.push("تعداد دهانه‌ها برای مسیر انتقال بار معتبر نیست.");
 if(!Number.isInteger(frames)||frames<2)errors.push("تعداد قاب‌ها برای مسیر انتقال بار معتبر نیست.");
 const expectedColumns=Number.isInteger(bays)&&Number.isInteger(frames)?frames*(bays+1):null;
 const expectedTrusses=Number.isInteger(bays)&&Number.isInteger(frames)?frames*bays:null;
 if(bearing.passed!==true)errors.push("تکیه‌گاه‌های انتهایی خرپای عرضی از نظر هندسی هم‌راستا تأیید نشده‌اند.");
 if(Number.isFinite(expectedTrusses)&&Number(bearing.trussCount)!==expectedTrusses)errors.push("تعداد خرپاهای گزارش‌شده با تعداد قاب × دهانه برابر نیست.");
 if(Number.isFinite(expectedTrusses)&&Number(bearing.bearingCount)!==2*expectedTrusses)errors.push("تعداد نقاط انتهایی اتکا با دو انتهای هر خرپا برابر نیست.");
 if(!Number.isInteger(footings)||footings!==expectedColumns)errors.push("تعداد پی‌ها با فرض یک پی زیر هر ستون برابر نیست؛ انتظار "+expectedColumns+" پی.");
 if(!(Number.isFinite(footingLength)&&footingLength>0&&Number.isFinite(footingWidth)&&footingWidth>0&&Number.isFinite(footingDepth)&&footingDepth>0))errors.push("ابعاد سه‌گانه پی باید مثبت و مشخص باشند.");
 if(!(Number.isFinite(embed)&&embed>0))errors.push("طول مدفون ستون در بتن باید از جزئیات پروژه ثبت شود.");
 else if(Number.isFinite(footingDepth)&&footingDepth>0&&embed>footingDepth)errors.push("طول مدفون ستون از عمق پی بیشتر است.");
 if(Number.isFinite(footingDepth)&&footingDepth>0&&Number.isFinite(embed)&&embed>0&&embed<=footingDepth)warnings.push("طول مدفون فقط از نظر هندسی در عمق پی جا می‌گیرد؛ گیرایی و انتقال نیرو در بتن کنترل نشده است.");
 warnings.push("اتصال خرپا به ستون (ورق نشیمن/گاست، پیچ و جوش) فاقد کنترل مقاومت و جزئیات اجرایی است.");
 warnings.push("ظرفیت ستون و ناحیه اتصال/دفن آن، شکست موضعی بتن، بیرون‌کشیدگی و محصورشدگی آرماتور تأیید نشده‌اند.");
 warnings.push("ظرفیت پی، فشار زیر پی، لغزش، واژگونی، برش پانچ، خمش، آرماتور و ظرفیت باربری خاک در این ممیزی بررسی نشده‌اند.");
 warnings.push("بارهای باد/برف/زلزله و ترکیبات بار حاکم به این زنجیره متصل نشده‌اند؛ مسیر بار فقط از نظر هندسه و تعداد اجزا بررسی می‌شود.");
 return {geometryPathComplete:errors.length===0,errors,warnings,expected:{transverseTrusses:expectedTrusses,bearingEndpoints:Number.isFinite(expectedTrusses)?2*expectedTrusses:null,columns:expectedColumns,footings:expectedColumns},actual:{transverseTrusses:Number(bearing.trussCount),bearingEndpoints:Number(bearing.bearingCount),footings,footingLength,footingWidth,footingDepth,columnEmbedment:embed},stages:[{key:"truss-to-column",label:"خرپا به ستون",geometry:bearing.passed===true,engineeringVerified:false},{key:"column-to-footing",label:"ستون مدفون به پی",geometry:errors.every(x=>!x.includes("پی")&&!x.includes("مدفون")),engineeringVerified:false},{key:"footing-to-soil",label:"پی به خاک",geometry:Number.isFinite(footingDepth)&&footingDepth>0&&Number.isFinite(footingLength)&&footingLength>0&&Number.isFinite(footingWidth)&&footingWidth>0,engineeringVerified:false}],scope:"geometry-and-count-continuity-only; not a structural load-path or code-compliance certification"};
}
const api={auditGreenhouseLoadPath};root.SAHROUDGreenhouseLoadPathAudit=api;if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
