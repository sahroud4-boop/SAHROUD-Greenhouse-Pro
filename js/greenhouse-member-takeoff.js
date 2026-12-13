(function(root){
"use strict";
function finitePositive(value){return Number.isFinite(Number(value))&&Number(value)>0}
function distance(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])}
function buildGreenhouseMemberTakeoff(input){
 if(!input||typeof input!=="object")throw new TypeError("ورودی متره باید یک شیء باشد.");
 const p=input.geometry||{},frames=Number(input.frames),slopeLength=Number(input.slopeLength),intervals=input.braceIntervals;
 const bays=Number(p.bays),bayWidth=Number(p.bayWidth),length=Number(p.length),height=Number(p.height),ridge=Number(p.ridge),embed=Number(p.columnEmbedment);
 if(!Number.isInteger(frames)||frames<1||!Number.isInteger(bays)||bays<1||![length,height,bayWidth,ridge,slopeLength].every(finitePositive)||!Number.isFinite(embed)||embed<0)throw new RangeError("پارامترهای هندسی متره نامعتبرند.");
 if(!Array.isArray(intervals))throw new TypeError("فهرست بازه‌های مهاربندی باید آرایه باشد.");
 const specs=p.memberSpecs||{},mass=Number(p.mass),braceMass=Number(p.bracingMass),width=bays*bayWidth;
 const members=[
  {key:"columns",name:"ستون‌ها (ارتفاع روی پی + طول مدفون)",count:frames*(bays+1),unitLength:height+embed,basis:"طول هر ستون = ارتفاع روی پی ("+height.toFixed(3)+" m) + طول مدفون در بتن ("+embed.toFixed(3)+" m) = "+(height+embed).toFixed(3)+" m"},
  {key:"rafters",name:"رفترهای شیبدار",count:frames*2*bays,unitLength:slopeLength,basis:"دو شیب برای هر دهانه در هر قاب"},
  {key:"eaves",name:"تیرهای طولی لبه/مرز دهانه",count:bays+1,unitLength:length,basis:"خطوط طولی مرزی دهانه‌ها"},
  {key:"ridges",name:"تیرهای طولی تاج",count:bays,unitLength:length,basis:"یک خط تاج برای هر دهانه"},
  {key:"purlins",name:"لاپه‌های میانی سقف (مفهومی)",count:2*bays,unitLength:length,basis:"دو خط میانی در هر دهانه"}
 ];
 const braceMembers=[];
 const addBrace=(kind,bay,interval,start,end)=>{
  braceMembers.push({id:"brace-"+(braceMembers.length+1),kind,bay,interval,start,end,length:distance(start,end)});
 };
 intervals.forEach((item,index)=>{
  const bayIndex=Number(item.bay),z0=Number(item.y0),z1=Number(item.y1);
  if(!Number.isInteger(bayIndex)||bayIndex<1||bayIndex>Math.ceil(Number(input.longitudinalBays)||Infinity)||!Number.isFinite(z0)||!Number.isFinite(z1)||z1<=z0)throw new RangeError("مختصات یا شماره دهانه مهاربندی نامعتبر است.");
  for(const x of [0,width]){
   addBrace("side-wall",bayIndex,index+1,[x,0,z0],[x,height,z1]);
   addBrace("side-wall",bayIndex,index+1,[x,height,z0],[x,0,z1]);
  }
  for(let j=0;j<bays;j++){
   const x=j*bayWidth,mid=x+bayWidth/2,right=x+bayWidth;
   addBrace("roof",bayIndex,index+1,[x,height,z0],[mid,height+ridge,z1]);
   addBrace("roof",bayIndex,index+1,[mid,height+ridge,z0],[right,height,z1]);
   addBrace("roof",bayIndex,index+1,[x,height,z1],[mid,height+ridge,z0]);
   addBrace("roof",bayIndex,index+1,[mid,height+ridge,z1],[right,height,z0]);
  }
 });
 const braceCount=braceMembers.length,braceTotalLength=braceMembers.reduce((sum,m)=>sum+m.length,0);
 members.push({key:"braces",name:"مهاربندهای طولی دیوار و سقف",count:braceCount,unitLength:braceCount?braceTotalLength/braceCount:0,totalLength:braceTotalLength,basis:"متره بر اساس مختصات واقعی گره‌های مهاربندی در مدل سه‌بعدی؛ دهانه‌ها: "+intervals.map(x=>x.bay).join("، ")});
 members.forEach(m=>{
  if(m.key!=="braces")m.totalLength=m.count*m.unitLength;
  const spec=specs[m.key]||{};
  m.profile=spec.profile||(m.key==="braces"?"مهاربند":"");
  const catalogMass=Number.isFinite(Number(spec.massPerM))&&Number(spec.massPerM)>0?Number(spec.massPerM):null;\n  const unit=m.key==="braces"?(catalogMass??(braceMass>0?braceMass:null)):(catalogMass??(mass>0?mass:null));
  m.massPerM=unit;
  m.weight=unit===null?null:m.totalLength*unit;
 });
 const totalSteelLength=members.reduce((sum,m)=>sum+m.totalLength,0);
 const weight=members.every(m=>m.weight!==null)?members.reduce((sum,m)=>sum+m.weight,0):null;
 return {members,braceCount,braceTotalLength,braceMembers,totalSteelLength,weight,columnCutLength:height+embed};
}
const api={buildGreenhouseMemberTakeoff};
if(typeof module!=="undefined"&&module.exports)module.exports=api;
root.SAHROUDGreenhouseMemberTakeoff=api;
})(typeof globalThis!=="undefined"?globalThis:this);
