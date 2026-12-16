(function(root){"use strict";
function validDate(value){const s=String(value??"");if(!/^\\d{4}-\\d{2}-\\d{2}$/.test(s))return false;const d=new Date(s+"T00:00:00Z");return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===s;}
function validateCombinationBasis(input={}){
 const fields={reference:String(input.reference??"").trim(),edition:String(input.edition??"").trim(),clause:String(input.clause??"").trim(),date:String(input.date??"").trim(),url:String(input.url??"").trim(),method:String(input.method??"").trim()};
 const issues=[];
 if(!fields.reference)issues.push("عنوان/شناسه مرجع ترکیبات بار ثبت نشده است.");
 if(!fields.edition)issues.push("ویرایش مرجع ثبت نشده است.");
 if(!fields.clause)issues.push("شماره بند یا جدول مرجع ثبت نشده است.");
 if(!validDate(fields.date))issues.push("تاریخ مرجع باید یک تاریخ معتبر به شکل YYYY-MM-DD باشد.");
 try{const u=new URL(fields.url);if(!["http:","https:"].includes(u.protocol))throw new Error();fields.url=u.href;}catch(_){issues.push("پیوند مرجع باید یک نشانی HTTP یا HTTPS معتبر باشد.");}
 if(!["LRFD","ASD","other"].includes(fields.method))issues.push("روش طراحی باید LRFD، ASD یا other مشخص شود.");
 return {ok:issues.length===0,status:issues.length?"missing":"review",basis:fields,issues,approval:false,detail:issues.length?issues.join(" "):"مشخصات مرجع ترکیبات بار ثبت شده‌اند؛ اصالت سند، دامنه کاربرد، ضرایب، جهت علامت بار و انطباق آن با پروژه هنوز باید توسط مهندس مسئول بررسی شوند. ثبت مرجع به معنی تأیید آیین‌نامه‌ای نیست."};
}
const api={validateCombinationBasis,validDate};root.SAHROUDCombinationBasis=api;if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
