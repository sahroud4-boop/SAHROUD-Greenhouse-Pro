(function(root){
"use strict";
function finitePositive(value){return Number.isFinite(Number(value))&&Number(value)>0}
function buildGreenhouseMemberTakeoff(input){
 if(!input||typeof input!=="object")throw new TypeError("ورودی متره باید یک شیء باشد.");
 const p=input.geometry||{},frames=Number(input.frames),slopeLength=Number(input.slopeLength),intervals=input.braceIntervals;
 const bays=Number(p.bays),length=Number(p.length),height=Number(p.height),embed=Number(p.columnEmbedment);
 if(!Number.isInteger(frames)||frames<1||!Number.isInteger(bays)||bays<1||!finitePositive(length)||!finitePositive(height)||!Number.isFinite(embed)||embed<0||!finitePositive(slopeLength))throw new RangeError("پارامترهای هندسی متره نامعتبرند.");
 if(!Array.isArray(intervals))throw new TypeError("فهرست بازه‌های مهاربندی باید آرایه باشد.");
 const specs=p.memberSpecs||{},mass=Number(p.mass),braceMass=Number(p.bracingMass);
 const members=[
  {key:"columns",name:"ستون‌ها (ارتفاع روی پی + طول مدفون)",count:frames*(bays+1),unitLength:height+embed,basis:"طول هر ستون = ارتفاع روی پی ("+height.toFixed(3)+" m) + طول مدفون در بتن ("+embed.toFixed(3)+" m) = "+(height+embed).toFixed(3)+" m"},
  {key:"rafters",name:"رفترهای شیبدار",count:frames*2*bays,unitLength:slopeLength,basis:"دو شیب برای هر دهانه در هر قاب"},
  {key:"eaves",name:"تیرهای طولی لبه/مرز دهانه",count:bays+1,unitLength:length,basis:"خطوط طولی مرزی دهانه‌ها"},
  {key:"ridges",name:"تیرهای طولی تاج",count:bays,unitLength:length,basis:"یک خط تاج برای هر دهانه"},
  {key:"purlins",name:"لاپه‌های میانی سقف (مفهومی)",count:2*bays,unitLength:length,basis:"دو خط میانی در هر دهانه"}
 ];
 const braceSideLength=intervals.reduce((sum,x)=>sum+4*Math.hypot(Number(x.span),height),0);
 const braceRoofLength=intervals.reduce((sum,x)=>sum+4*bays*Math.hypot(Number(x.span),slopeLength),0);
 const braceCount=intervals.length*(4+4*bays),braceTotalLength=braceSideLength+braceRoofLength;
 members.push({key:"braces",name:"مهاربندهای طولی دیوار و سقف",count:braceCount,unitLength:braceCount?braceTotalLength/braceCount:0,totalLength:braceTotalLength,basis:"دهانه‌های طولی "+intervals.map(x=>x.bay).join("، ")+"؛ دو دیوار طولی و تمام شیب‌های سقف"});
 members.forEach(m=>{
  if(m.key!=="braces")m.totalLength=m.count*m.unitLength;
  const spec=specs[m.key]||{};
  m.profile=spec.profile||(m.key==="braces"?"مهاربند":"");
  const unit=m.key==="braces"?(braceMass>0?braceMass:null):(Number.isFinite(Number(spec.massPerM))&&Number(spec.massPerM)>0?Number(spec.massPerM):(mass>0?mass:null));
  m.massPerM=unit;
  m.weight=unit===null?null:m.totalLength*unit;
 });
 const totalSteelLength=members.reduce((sum,m)=>sum+m.totalLength,0);
 const weight=members.every(m=>m.weight!==null)?members.reduce((sum,m)=>sum+m.weight,0):null;
 return {members,braceCount,braceTotalLength,totalSteelLength,weight,columnCutLength:height+embed};
}
const api={buildGreenhouseMemberTakeoff};
if(typeof module!=="undefined"&&module.exports)module.exports=api;
root.SAHROUDGreenhouseMemberTakeoff=api;
})(typeof globalThis!=="undefined"?globalThis:this);
