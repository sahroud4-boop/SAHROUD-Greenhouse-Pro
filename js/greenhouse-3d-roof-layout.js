(function(root){
"use strict";
function buildGreenhouse3DRoofLayout(input){
 if(!input||typeof input!=="object")throw new TypeError("ورودی پروفیل سقف سه‌بعدی نامعتبر است.");
 const bays=Number(input.bays),bayWidth=Number(input.bayWidth),length=Number(input.length),height=Number(input.height),rise=Number(input.ridge),panels=Number(input.panels||4),profile=String(input.profile||"gable");
 const frameYs=Array.isArray(input.frameYs)?input.frameYs.slice():null;
 if(!Number.isInteger(bays)||bays<1||![bayWidth,length,height,rise].every(v=>Number.isFinite(v)&&v>0)||!Number.isInteger(panels)||panels<4||panels>24||panels%2||!["gable","arched"].includes(profile))throw new RangeError("ابعاد، نوع پروفیل یا تعداد پنل سقف سه‌بعدی نامعتبر است.");
 if(!frameYs||frameYs.length<2||frameYs.some((v,i)=>!Number.isFinite(v)||(i&&v<=frameYs[i-1]))||Math.abs(frameYs[0])>1e-8||Math.abs(frameYs[frameYs.length-1]-length)>1e-6)throw new RangeError("مختصات قاب‌های سقف باید از صفر تا طول گلخانه، صعودی و کامل باشند.");
 const shape=t=>profile==="gable"?1-Math.abs(2*t-1):4*t*(1-t);
 const topNodes=Array.from({length:panels+1},(_,i)=>{const t=i/panels;return {t,x:t*bayWidth,y:height+rise*shape(t)}});
 const rafters=[],ridges=[],purlins=[];
 frameYs.forEach((z,frameIndex)=>{for(let bay=0;bay<bays;bay++){const x0=bay*bayWidth;for(let i=0;i<panels;i++){const a=topNodes[i],b=topNodes[i+1];rafters.push({id:"profile-rafter-"+(rafters.length+1),role:"rafters",start:[x0+a.x,a.y,z],end:[x0+b.x,b.y,z],frame:frameIndex+1,bay:bay+1,panel:i+1,profile});}}});
 for(let bay=0;bay<bays;bay++){
  const x0=bay*bayWidth;
  ridges.push({id:"profile-ridge-"+(ridges.length+1),role:"ridges",start:[x0+bayWidth/2,height+rise,0],end:[x0+bayWidth/2,height+rise,length],bay:bay+1,profile});
  for(const t of [.25,.75])purlins.push({id:"profile-purlin-"+(purlins.length+1),role:"purlins",start:[x0+t*bayWidth,height+rise*shape(t),0],end:[x0+t*bayWidth,height+rise*shape(t),length],bay:bay+1,position:t,profile});
 }
 return {type:"greenhouse-3d-roof-layout",profile,panels,frameYs,topNodes,rafters,ridges,purlins,members:[...rafters,...ridges,...purlins],counts:{rafters:rafters.length,ridges:ridges.length,purlins:purlins.length}};
}
const api={buildGreenhouse3DRoofLayout};
root.SAHROUDGreenhouse3DRoofLayout=api;
if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
