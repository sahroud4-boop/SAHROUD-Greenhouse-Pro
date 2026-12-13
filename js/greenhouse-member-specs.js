(function(root){
 "use strict";
 const KEYS=["columns","rafters","eaves","ridges","purlins","braces"];
 function positive(value){const n=Number(value);return Number.isFinite(n)&&n>0?n:null}
 function buildMemberSpecs(input){
  if(!input||typeof input!=="object")throw new TypeError("ورودی بانک مقاطع اعضا نامعتبر است.");
  const out={};
  for(const key of KEYS){
   const row=input[key]||{},profile=String(row.profileName||"").trim(),item=row.profile||null;
   if(item&&String(item.name||"").trim()!==profile)throw new Error("نام مقطع بانک با انتخاب گروه "+key+" یکسان نیست.");
   const raw=row.enteredMass,entered=raw!==null&&raw!==undefined&&String(raw).trim()!==""?positive(raw):null;
   const catalog=item?positive(item.mass):null;
   const massPerM=entered??catalog;
   out[key]={
    profile,
    massPerM,
    massSource:entered!==null?"manual":catalog!==null?"section-bank":null,
    section:item?{
     name:item.name,shape:item.shape||null,depth:item.depth??null,
     flangeWidth:item.flangeWidth??null,webThickness:item.webThickness??null,
     flangeThickness:item.flangeThickness??null,area:item.area??null,Fy:item.Fy??null,
     E:item.E??null,Ix:item.Ix??null,Iy:item.Iy??null,Wx:item.Wx??null,Wy:item.Wy??null,
     sectionRotationDeg:Number(item.sectionRotationDeg)||0
    }:null
   };
  }
  return out;
 }
 const api={buildMemberSpecs,keys:KEYS.slice()};
 root.SAHROUDGreenhouseMemberSpecs=api;
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
