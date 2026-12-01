(function(root){"use strict";
const RECORD_TO_CASE={G:"D",Q:"L",W:"W",S:"S"};
function prepareFrameLoadInput(record,expectedCase){
 if(!record||!["D","L","W","S"].includes(expectedCase)||RECORD_TO_CASE[record.type]!==expectedCase)return {ok:false,reason:"نوع رکورد با ورودی قاب متناظر نیست."};
 const units=root.SAHROUDStructuralUnits;if(!units)return {ok:false,reason:"ماژول کنترل واحد بارگذاری نشده است."};
 const checked=units.validateLoadRecord(record,"area-load");if(!checked.ok)return {ok:false,reason:checked.reason};
 const valueKnm2=units.convert(record.value,record.unit,"kN/m²");
 if(!Number.isFinite(valueKnm2))return {ok:false,reason:"تبدیل صریح واحد به kN/m² انجام نشد."};
 if(expectedCase!=="W"&&valueKnm2<0)return {ok:false,reason:"بارهای D/L/S نباید منفی باشند؛ علامت جهت فقط برای W مجاز است."};
 if(["reference","edition","scope","date"].some(k=>!String(record[k]??"").trim()))return {ok:false,reason:"مشخصات مرجع، ویرایش، دامنه و تاریخ رکورد ناقص است."};
 let url;try{url=new URL(String(record.url||""));}catch(_){return {ok:false,reason:"نشانی منبع معتبر نیست."};}
 if(!["http:","https:"].includes(url.protocol))return {ok:false,reason:"نشانی منبع باید HTTP یا HTTPS باشد."};
 return {ok:true,caseType:expectedCase,valueKnm2,recordId:String(record.id??""),name:String(record.name||"بار ثبت‌شده"),unit:checked.parsedUnit.unit,reference:String(record.reference),edition:String(record.edition),scope:String(record.scope),date:String(record.date),url:url.href,reviewStatus:record.status==="user"?"ورودی کاربر":"نیازمند بررسی فنی",approved:false};
}
root.SAHROUDStructuralLoadCases={prepareFrameLoadInput,recordToCase:{...RECORD_TO_CASE}};
if(typeof module!=="undefined"&&module.exports)module.exports=root.SAHROUDStructuralLoadCases;
})(typeof globalThis!=="undefined"?globalThis:this);
