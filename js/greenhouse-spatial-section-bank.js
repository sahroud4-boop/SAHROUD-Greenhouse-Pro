(function(root){
"use strict";
const ROLE_KEYS=["column","chord","web","longitudinalRail","longitudinalBrace","longitudinalPurlin","longitudinalBottomTie"];
function positive(value,label){
 const n=Number(value);
 if(value===null||value===undefined||String(value).trim()===""||!Number.isFinite(n)||n<=0)throw new Error("مقدار معتبر و مثبت "+label+" در دیتاشیت مقطع ثبت نشده است.");
 return n;
}
function sourceAudit(profile){
 if(!String(profile.source||"").trim())throw new Error("عنوان منبع دیتاشیت برای مقطع "+profile.name+" ثبت نشده است.");
 if(!/^https?:\/\//i.test(String(profile.sourceUrl||"")))throw new Error("پیوند مستقیم دیتاشیت برای مقطع "+profile.name+" معتبر نیست.");
 if(!/^\d{4}-\d{2}-\d{2}$/.test(String(profile.sourceDate||"")))throw new Error("تاریخ دیتاشیت برای مقطع "+profile.name+" باید YYYY-MM-DD باشد.");
 const [y,m,d]=profile.sourceDate.split("-").map(Number),date=new Date(Date.UTC(y,m-1,d));
 if(date.getUTCFullYear()!==y||date.getUTCMonth()!==m-1||date.getUTCDate()!==d)throw new Error("تاریخ دیتاشیت مقطع "+profile.name+" معتبر نیست.");
}
function findProfile(profiles,name){
 const p=profiles.find(x=>String(x.name||"").trim().toLowerCase()===String(name||"").trim().toLowerCase());
 if(!p)throw new Error("مقطع انتخاب‌شده در بانک یافت نشد: "+String(name||"—"));
 return p;
}
function buildSpatialSectionsFromProfileBank(profiles,selection){
 if(!Array.isArray(profiles)||!selection||typeof selection!=="object")throw new TypeError("بانک مقاطع و انتخاب گروه‌های سازه‌ای الزامی است.");
 const out={};
 for(const key of ROLE_KEYS){
  const p=findProfile(profiles,selection[key]);
  sourceAudit(p);
  const A=positive(p.area,"A"),E=positive(p.E,"E");
  if(key==="column"){
   const angle=Number(p.sectionRotationDeg??0),normalized=((angle%180)+180)%180,tol=1e-6;
   let Iy,Iz;
   if(Math.min(normalized,180-normalized)<=tol){Iy=positive(p.Ix,"Ix");Iz=positive(p.Iy,"Iy");}
   else if(Math.abs(normalized-90)<=tol){Iy=positive(p.Iy,"Iy");Iz=positive(p.Ix,"Ix");}
   else throw new Error("زاویه نصب ستون "+p.name+" مایل است؛ مدل فضایی فعلی کوپل محورها را نمی‌پذیرد. زاویه باید ۰/۱۸۰ یا ۹۰/۲۷۰ درجه باشد.");
   out.column={A,E,G:positive(p.G,"G"),Iy,Iz,J:positive(p.J,"J"),section:p.name,source:p.source,sourceUrl:p.sourceUrl,sourceDate:p.sourceDate,sectionRotationDeg:angle,axisMapping:Math.abs(normalized-90)<=tol?"Iy=bank.Iy; Iz=bank.Ix":"Iy=bank.Ix; Iz=bank.Iy"};
  }else{
   out[key]={A,E,section:p.name,source:p.source,sourceUrl:p.sourceUrl,sourceDate:p.sourceDate};
  }
 }
 return {schemaVersion:"1.0",units:{A:"mm2",E:"MPa",G:"MPa",Iy:"mm4",Iz:"mm4",J:"mm4"},sections:out,assumptions:{columnLocalAxis:"solver column orientation localY=(0,1,0); principal inertias mapped explicitly from bank Ix/Iy",approval:false}};
}
const api={buildSpatialSectionsFromProfileBank,ROLE_KEYS:ROLE_KEYS.slice()};
root.SAHROUDGreenhouseSpatialSectionBank=api;
if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
