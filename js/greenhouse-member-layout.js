(function(root){
"use strict";
function distance(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])}
function buildGreenhouseMemberLayout(input){
 if(!input||typeof input!=="object")throw new TypeError("ورودی چیدمان اعضا باید شیء باشد.");
 const p=input.geometry||input,bays=Number(p.bays),bayWidth=Number(p.bayWidth),length=Number(p.length),height=Number(p.height),ridge=Number(p.ridge),embed=Number(p.columnEmbedment??0);
 if(!Number.isInteger(bays)||bays<1||![bayWidth,length,height,ridge].every(v=>Number.isFinite(v)&&v>0)||!Number.isFinite(embed)||embed<0)throw new RangeError("ابعاد هندسی چیدمان اعضا نامعتبر است.");
 const ys=Array.isArray(input.frameYs)?input.frameYs.slice():Array.isArray(p.frameYs)?p.frameYs.slice():null;
 if(!ys||ys.length<2||ys.some((v,i)=>!Number.isFinite(v)||(i&&v<=ys[i-1]))||Math.abs(ys[0])>1e-8||Math.abs(ys[ys.length-1]-length)>1e-6)throw new RangeError("مختصات قاب‌ها باید از صفر تا طول گلخانه، صعودی و کامل باشند.");
 const members={columns:[],rafters:[],eaves:[],ridges:[],purlins:[],braces:[]};
 const add=(role,start,end,meta={})=>members[role].push({id:role+"-"+(members[role].length+1),role,start,end,length:distance(start,end),...meta});
 ys.forEach((z,frameIndex)=>{
  for(let j=0;j<=bays;j++){
   const x=j*bayWidth;add("columns",[x,-embed,z],[x,height,z],{frame:frameIndex+1,gridline:j});
   if(j<bays){const mid=x+bayWidth/2;add("rafters",[x,height,z],[mid,height+ridge,z],{frame:frameIndex+1,bay:j+1,side:"left"});add("rafters",[mid,height+ridge,z],[x+bayWidth,height,z],{frame:frameIndex+1,bay:j+1,side:"right"})}
  }
 });
 for(let j=0;j<=bays;j++)add("eaves",[j*bayWidth,height,0],[j*bayWidth,height,length],{gridline:j});
 for(let j=0;j<bays;j++){
  const x=j*bayWidth,mid=x+bayWidth/2;
  add("ridges",[mid,height+ridge,0],[mid,height+ridge,length],{bay:j+1});
  for(const q of [.25,.75]){const px=x+q*bayWidth,py=height+ridge*(1-Math.abs(2*q-1));add("purlins",[px,py,0],[px,py,length],{bay:j+1,position:q})}
 }
 let intervals=input.braceIntervals;
 if(!Array.isArray(intervals)){
  const selected=Array.isArray(p.bracingBays)?p.bracingBays:[];
  intervals=selected.map(bay=>({bay,y0:ys[bay-1],y1:ys[bay]}));
 }
 intervals.forEach((item,index)=>{
  const bay=Number(item.bay),z0=Number(item.y0),z1=Number(item.y1);
  if(!Number.isInteger(bay)||bay<1||bay>=ys.length||!Number.isFinite(z0)||!Number.isFinite(z1)||z1<=z0||Math.abs(z0-ys[bay-1])>1e-6||Math.abs(z1-ys[bay])>1e-6)throw new RangeError("بازه مهاربندی با مختصات قاب‌ها سازگار نیست.");
  for(const x of [0,bays*bayWidth]){
   add("braces",[x,0,z0],[x,height,z1],{kind:"side-wall",bay,interval:index+1});
   add("braces",[x,height,z0],[x,0,z1],{kind:"side-wall",bay,interval:index+1});
  }
  for(let j=0;j<bays;j++){
   const x=j*bayWidth,mid=x+bayWidth/2,right=x+bayWidth;
   add("braces",[x,height,z0],[mid,height+ridge,z1],{kind:"roof",bay,interval:index+1});
   add("braces",[mid,height+ridge,z0],[right,height,z1],{kind:"roof",bay,interval:index+1});
   add("braces",[x,height,z1],[mid,height+ridge,z0],{kind:"roof",bay,interval:index+1});
   add("braces",[mid,height+ridge,z1],[right,height,z0],{kind:"roof",bay,interval:index+1});
  }
 });
 const all=Object.values(members).flat();
 return {frameYs:ys,frames:ys.length,bays,width:bays*bayWidth,length,members,all,counts:Object.fromEntries(Object.entries(members).map(([k,v])=>[k,v.length])),totalLengths:Object.fromEntries(Object.entries(members).map(([k,v])=>[k,v.reduce((sum,m)=>sum+m.length,0)]))};
}
const api={buildGreenhouseMemberLayout};
if(typeof module!=="undefined"&&module.exports)module.exports=api;
root.SAHROUDGreenhouseMemberLayout=api;
})(typeof globalThis!=="undefined"?globalThis:this);
