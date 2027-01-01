(function(root){
"use strict";
function matchesGeometry(model,p){
 const g=model&&model.geometry;
 if(!g||!p)return false;
 const pairs=[[g.lengthM,p.length],[g.widthM,p.bays*p.bayWidth],[g.eaveHeightM,p.height],[g.ridgeHeightM,p.height+p.ridge],[g.baySpacingM,p.spacing]];
 const baseMatches=pairs.every(([a,b])=>Number.isFinite(Number(a))&&Number.isFinite(Number(b))&&Math.abs(Number(a)-Number(b))<1e-5);
 if(!baseMatches)return false;
 if(Array.isArray(g.frameStationsM)&&Array.isArray(p.frameYs)){
  return g.frameStationsM.length===p.frameYs.length&&g.frameStationsM.every((x,i)=>Math.abs(Number(x)-Number(p.frameYs[i]))<1e-5);
 }
 return true;
}
function buildSegments(model,project){
 if(!model||!Array.isArray(model.nodes)||!Array.isArray(model.elements)||typeof project!=="function")throw new TypeError("مدل فضایی یا تابع تصویرسازی نامعتبر است.");
 return model.elements.map(element=>{
  const a=model.nodes[element.i],b=model.nodes[element.j];
  if(!a||!b)throw new RangeError("عضو فضایی به گره ناموجود ارجاع می‌دهد: "+String(element.id));
  const color=element.type==="frame3d"?"#00a879":String(element.role||"").includes("topChord")?"#ffb02e":String(element.role||"").includes("bottomChord")?"#36a9e1":String(element.role||"").includes("brace")?"#ff7043":"#a78bfa";
  return {a:project(a.y/1000,a.x/1000,a.z/1000),b:project(b.y/1000,b.x/1000,b.z/1000),color,width:element.type==="frame3d"?3.4:2.6,elementId:element.id};
 });
}
const api={matchesGeometry,buildSegments};
root.SAHROUDGreenhouseSpatialView=api;
if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:globalThis);
