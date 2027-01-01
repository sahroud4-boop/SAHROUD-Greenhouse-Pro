(function(root){
"use strict";
function positive(value,label){const n=Number(value);if(!(Number.isFinite(n)&&n>0))throw new RangeError(label+" باید مثبت و متناهی باشد.");return n}
function buildGreenhouseLongitudinalBracing(input){
 if(!input)throw new TypeError("ورودی هندسه طولی گلخانه الزامی است.");
 const length=positive(input.lengthM,"طول گلخانه"),spacing=positive(input.baySpacingM,"فاصله قاب‌ها"),width=positive(input.widthM,"عرض گلخانه"),eave=positive(input.eaveHeightM,"ارتفاع لبه"),ridge=positive(input.ridgeHeightM,"ارتفاع تاج");
 if(!(ridge>eave))throw new RangeError("ارتفاع تاج باید از ارتفاع لبه بیشتر باشد.");
 const stationValues=input.frameStationsM===undefined?null:input.frameStationsM;
 let stationCoordinates;
 if(stationValues===null){
  const ratio=length/spacing,bays=Math.round(ratio);
  if(bays<1||Math.abs(ratio-bays)>1e-8)throw new RangeError("برای طول غیرمضرب، مختصات دقیق قاب‌ها الزامی است.");
  stationCoordinates=Array.from({length:bays+1},(_,i)=>i*spacing);
 }else{
  if(!Array.isArray(stationValues)||stationValues.length<2)throw new RangeError("حداقل دو مختصات قاب لازم است.");
  stationCoordinates=stationValues.map(Number);
  if(stationCoordinates.some(x=>!Number.isFinite(x))||Math.abs(stationCoordinates[0])>1e-8||stationCoordinates.some((x,i)=>i>0&&x<=stationCoordinates[i-1]))throw new RangeError("مختصات قاب‌ها باید از صفر شروع و اکیداً صعودی باشند.");
  if(Math.abs(stationCoordinates[stationCoordinates.length-1]-length)>1e-6)throw new RangeError("آخرین مختصات قاب باید برابر طول گلخانه باشد.");
 }
 const bays=stationCoordinates.length-1;
 const requested=input.bracedBays===undefined?[0,bays-1]:input.bracedBays;
 if(!Array.isArray(requested)||!requested.length)throw new RangeError("حداقل یک دهانه مهاربندی باید انتخاب شود.");
 const selected=[...new Set(requested.map(Number))].sort((a,b)=>a-b);
 if(selected.some(i=>!Number.isInteger(i)||i<0||i>=bays))throw new RangeError("شماره دهانه مهاربندی خارج از محدوده است.");
 const nodes=[],nodeMap=new Map(),members=[],edges=new Set();
 function node(x,y,z,role){
  const key=[x,y,z].map(v=>Math.round(v*1e6)/1e6).join(",");
  if(nodeMap.has(key))return nodeMap.get(key);
  const id=nodes.length;nodes.push({id,x,y,z,role});nodeMap.set(key,id);return id;
 }
 function member(id,i,j,role,bay){
  if(i===j)throw new RangeError("عضو طولی دارای گره ابتدا و انتهای یکسان است: "+id);
  const edge=[Math.min(i,j),Math.max(i,j)].join(":");
  if(edges.has(edge))throw new RangeError("عضو طولی تکراری است: "+id);
  edges.add(edge);
  const a=nodes[i],b=nodes[j],length3d=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z);
  if(!(length3d>1e-8))throw new RangeError("طول عضو طولی باید مثبت باشد: "+id);
  members.push({id,i,j,role,bay,lengthM:length3d/1000,type:"truss3d",behavior:"axial-only"});
 }
 const stationNodes=[];
 for(let k=0;k<=bays;k++){
  const x=stationCoordinates[k]*1000;
  stationNodes.push({
   leftBase:node(x,0,0,"sidewall-base-left"),
   rightBase:node(x,width*1000,0,"sidewall-base-right"),
   leftEave:node(x,0,eave*1000,"left-eave"),
   rightEave:node(x,width*1000,eave*1000,"right-eave"),
   ridge:node(x,width*500,ridge*1000,"ridge")
  });
 }
 for(let bay=0;bay<bays;bay++){
  const a=stationNodes[bay],b=stationNodes[bay+1];
  member("EAVE-L-"+(bay+1),a.leftEave,b.leftEave,"longitudinal-eave-rail",bay);
  member("EAVE-R-"+(bay+1),a.rightEave,b.rightEave,"longitudinal-eave-rail",bay);
  member("RIDGE-"+(bay+1),a.ridge,b.ridge,"longitudinal-ridge-rail",bay);
 }
 for(const bay of selected){
  const a=stationNodes[bay],b=stationNodes[bay+1];
  member("SIDE-L-X1-"+(bay+1),a.leftBase,b.leftEave,"sidewall-brace-left",bay);
  member("SIDE-L-X2-"+(bay+1),a.leftEave,b.leftBase,"sidewall-brace-left",bay);
  member("SIDE-R-X1-"+(bay+1),a.rightBase,b.rightEave,"sidewall-brace-right",bay);
  member("SIDE-R-X2-"+(bay+1),a.rightEave,b.rightBase,"sidewall-brace-right",bay);
  member("ROOF-L-X1-"+(bay+1),a.leftEave,b.ridge,"roof-plane-brace-left",bay);
  member("ROOF-L-X2-"+(bay+1),a.ridge,b.leftEave,"roof-plane-brace-left",bay);
  member("ROOF-R-X1-"+(bay+1),a.rightEave,b.ridge,"roof-plane-brace-right",bay);
  member("ROOF-R-X2-"+(bay+1),a.ridge,b.rightEave,"roof-plane-brace-right",bay);
 }
 const counts=members.reduce((acc,m)=>(acc[m.role]=(acc[m.role]||0)+1,acc),{});
 return {modelType:"greenhouse-longitudinal-bracing-topology-3d",units:{nodeCoordinates:"mm",memberLength:"m",geometry:"m"},geometry:{lengthM:length,widthM:width,baySpacingM:spacing,bays,frameStationsM:stationCoordinates.slice(),eaveHeightM:eave,ridgeHeightM:ridge},nodes,members,bracedBays:selected,counts,checks:{uniqueMemberEdges:edges.size===members.length,allMembersHavePositiveLength:members.every(m=>m.lengthM>0),endBaysBraced:selected.includes(0)&&selected.includes(bays-1),threeDimensionalCoordinates:true,analysisReady:false,solverCompatibility:"requires-3d-frame-truss-solver",designApproval:false}};
}
const api={buildGreenhouseLongitudinalBracing};
root.SAHROUDGreenhouseLongitudinalBracing=api;
if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
