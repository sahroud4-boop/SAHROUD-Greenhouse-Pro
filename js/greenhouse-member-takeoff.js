(function(root){
"use strict";
const layoutApi=typeof module!=="undefined"&&module.exports?require("./greenhouse-member-layout.js"):root.SAHROUDGreenhouseMemberLayout;
function buildGreenhouseMemberTakeoff(input){
 if(!input||typeof input!=="object")throw new TypeError("ورودی متره باید یک شیء باشد.");
 if(!layoutApi||typeof layoutApi.buildGreenhouseMemberLayout!=="function")throw new Error("موتور مشترک چیدمان اعضا بارگذاری نشده است.");
 const p=input.geometry||{},frames=Number(input.frames),intervals=input.braceIntervals;
 if(!Number.isInteger(frames)||frames<2||!Array.isArray(intervals))throw new RangeError("تعداد قاب‌ها یا مختصات متره نامعتبر است.");
 let frameYs=Array.isArray(input.frameYs)?input.frameYs.slice():null;
 if(!frameYs){
  const spacing=Number(p.spacing);
  if(Number.isFinite(spacing)&&spacing>0){frameYs=Array.from({length:Math.max(2,Math.ceil(Number(p.length)/spacing)+1)},(_,i)=>Math.min(Number(p.length),i*spacing));if(frameYs[frameYs.length-1]<Number(p.length)-1e-6)frameYs.push(Number(p.length))}
  else frameYs=Array.from({length:frames},(_,i)=>Number(p.length)*i/(frames-1));
 }
 if(frameYs.length!==frames)throw new RangeError("تعداد قاب‌ها با مختصات متره برابر نیست.");
 const layout=layoutApi.buildGreenhouseMemberLayout({geometry:p,frameYs,braceIntervals:intervals});
 if(layout.frames!==frames)throw new RangeError("تعداد قاب‌های چیدمان با متره برابر نیست.");
 const specs=p.memberSpecs||{},mass=Number(p.mass),braceMass=Number(p.bracingMass);
 const definitions=[
  ["columns","ستون‌ها (ارتفاع روی پی + طول مدفون)","طول هر ستون شامل ارتفاع روی پی و طول مدفون در بتن"],
  ["rafters","رفترهای شیبدار","دو شیب برای هر دهانه در هر قاب؛ طول از مختصات واقعی گره‌ها"],
  ["eaves","تیرهای طولی لبه/مرز دهانه","یک عضو در هر خط طولی مرزی دهانه‌ها"],
  ["ridges","تیرهای طولی تاج","یک عضو طولی تاج برای هر دهانه"],
  ["purlins","لاپه‌های میانی سقف (مفهومی)","دو عضو طولی میانی در هر دهانه"],
  ["braces","مهاربندهای طولی دیوار و سقف","طول از مختصات واقعی ابتدا و انتهای هر مهاربند"]
 ];
 const members=definitions.map(([key,name,basis])=>{
  const items=layout.members[key],count=items.length,totalLength=items.reduce((sum,m)=>sum+m.length,0),unitLength=count?totalLength/count:0,spec=specs[key]||{};
  const catalogMass=Number.isFinite(Number(spec.massPerM))&&Number(spec.massPerM)>0?Number(spec.massPerM):null;
  const unit=key==="braces"?(catalogMass??(braceMass>0?braceMass:null)):(catalogMass??(mass>0?mass:null));
  return {key,name,count,unitLength,totalLength,basis,profile:spec.profile||(key==="braces"?"مهاربند":""),massPerM:unit,weight:unit===null?null:totalLength*unit};
 });
 const totalSteelLength=members.reduce((sum,m)=>sum+m.totalLength,0),weight=members.every(m=>m.weight!==null)?members.reduce((sum,m)=>sum+m.weight,0):null;
 const braceMembers=layout.members.braces;
 return {members,braceCount:braceMembers.length,braceTotalLength:layout.totalLengths.braces,braceMembers,totalSteelLength,weight,columnCutLength:Number(p.height)+Number(p.columnEmbedment||0),layout};
}
const api={buildGreenhouseMemberTakeoff};
if(typeof module!=="undefined"&&module.exports)module.exports=api;
root.SAHROUDGreenhouseMemberTakeoff=api;
})(typeof globalThis!=="undefined"?globalThis:this);
