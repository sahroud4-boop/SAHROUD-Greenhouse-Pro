(function(root){
"use strict";
const finitePositive=(v,label)=>{const n=Number(v);if(!Number.isFinite(n)||n<=0)throw new RangeError(label+" باید عددی و مثبت باشد.");return n};
function buildRoofProfileGeometry(input){
 const width=finitePositive(input&&input.width,"عرض سقف"),eave=finitePositive(input&&input.eaveHeight,"ارتفاع لبه"),rise=finitePositive(input&&input.rise,"ارتفاع تاج/خیز");
 const panels=Number(input&&input.panels),type=String(input&&input.type||"gable");
 if(!Number.isInteger(panels)||panels<4||panels>24||panels%2)throw new RangeError("تعداد پنل‌ها باید زوج و بین ۴ تا ۲۴ باشد.");
 if(!["gable","arched"].includes(type))throw new RangeError("نوع پروفیل سقف نامعتبر است.");
 const top=[],bottom=[];
 for(let i=0;i<=panels;i++){
  const t=i/panels,x=width*t,shape=type==="gable"?1-Math.abs(2*t-1):4*t*(1-t);
  top.push([x,eave+rise*shape]);bottom.push([x,eave]);
 }
 const groups={topChord:[],bottomChord:[],verticals:[],diagonals:[]};
 const length=m=>Math.hypot(m.end[0]-m.start[0],m.end[1]-m.start[1]);
 for(let i=0;i<panels;i++){
  groups.topChord.push({id:"top-"+(i+1),start:top[i],end:top[i+1],role:"top-chord",panel:i+1});
  groups.bottomChord.push({id:"bottom-"+(i+1),start:bottom[i],end:bottom[i+1],role:"bottom-chord",panel:i+1});
  if(i<panels-1)groups.verticals.push({id:"vertical-"+(i+1),start:bottom[i+1],end:top[i+1],role:"vertical-web",panel:i+1});
  if(i===0||i===panels-1)continue;
  const mid=panels/2,start=i<mid?bottom[i]:bottom[i+1],end=i<mid?top[i+1]:top[i];
  groups.diagonals.push({id:"diagonal-"+(i+1),start,end,role:"diagonal-web",panel:i+1});
 }
 const lengths=Object.fromEntries(Object.entries(groups).map(([k,arr])=>[k,arr.map(length)]));
 const chordLength=lengths.topChord.reduce((a,b)=>a+b,0),bottomLength=lengths.bottomChord.reduce((a,b)=>a+b,0);
 const roofSurfaceArea=chordLength*Number(input.length||0)*Number(input.bays||1);
 if(!Number.isFinite(roofSurfaceArea)||roofSurfaceArea<=0)throw new RangeError("طول سازه و تعداد دهانه برای مساحت پوشش معتبر نیست.");
 return {type:"roof-profile-geometry",profile:type,width,eaveHeight:eave,rise,panels,nodes:{top,bottom},members:groups,lengths,summary:{topChordLength:chordLength,bottomChordLength:bottomLength,totalMemberLength:Object.values(lengths).flat().reduce((a,b)=>a+b,0),roofSurfaceArea,roofSurfaceAreaBasis:"profile arc/chord segment length × greenhouse length × bays; excludes overlaps, end walls and openings"}};
}
const api={buildRoofProfileGeometry};root.SAHROUDGreenhouseRoofProfiles=api;if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
