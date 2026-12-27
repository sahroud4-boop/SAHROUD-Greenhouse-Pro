(function(root){
"use strict";
function buildTransversePrattTruss(input){
 const width=Number(input&&input.width),eave=Number(input&&input.eaveHeight),rise=Number(input&&input.rise),panels=Number(input&&input.panels),profile=String(input&&input.profile||"gable");
 if(![width,eave,rise].every(v=>Number.isFinite(v)&&v>0)||!Number.isInteger(panels)||panels<4||panels>12||panels%2!==0||!["gable","arched"].includes(profile))throw new RangeError("ابعاد خرپای عرضی، نوع پروفیل یا تعداد پنل‌ها نامعتبر است؛ تعداد پنل باید زوج و بین ۴ تا ۱۲ باشد.");
 const nodes={top:[],bottom:[]};
 for(let i=0;i<=panels;i++){
  const t=i/panels,x=width*t,shape=profile==="gable"?1-Math.abs(2*t-1):4*t*(1-t);
  nodes.top.push([x,eave+rise*shape]);
  nodes.bottom.push([x,eave]);
 }
 const topChord=[],bottomChord=[],verticals=[],diagonals=[];
 for(let i=0;i<panels;i++){
  topChord.push({id:"top-"+(i+1),start:nodes.top[i],end:nodes.top[i+1],role:"top-chord",panel:i+1});
  bottomChord.push({id:"bottom-"+(i+1),start:nodes.bottom[i],end:nodes.bottom[i+1],role:"bottom-chord",panel:i+1});
  if(i<panels-1)verticals.push({id:"vertical-"+(i+1),start:nodes.bottom[i+1],end:nodes.top[i+1],role:"vertical-web",panel:i+1});
  if(i===0||i===panels-1)continue;
  const mid=panels/2;
  const start=i<mid?nodes.bottom[i]:nodes.bottom[i+1];
  const end=i<mid?nodes.top[i+1]:nodes.top[i];
  diagonals.push({id:"diagonal-"+(i+1),start,end,role:"diagonal-web",panel:i+1});
 }
 return {type:"pratt-concept",profile,width,eaveHeight:eave,rise,panels,nodes,members:{topChord,bottomChord,verticals,diagonals},counts:{topChord:topChord.length,bottomChord:bottomChord.length,verticals:verticals.length,diagonals:diagonals.length,total:topChord.length+bottomChord.length+verticals.length+diagonals.length}};
}
const api={buildTransversePrattTruss};
root.SAHROUDGreenhouseTransverseTruss=api;
if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
