(function(root){
"use strict";
const transverseApi=typeof module!=="undefined"&&module.exports?require("./greenhouse-mixed-frame-truss-model.js"):root.SAHROUDGreenhouseMixedFrameTrussModel;
const longitudinalApi=typeof module!=="undefined"&&module.exports?require("./greenhouse-longitudinal-bracing.js"):root.SAHROUDGreenhouseLongitudinalBracing;
function positive(value,label){const n=Number(value);if(!(Number.isFinite(n)&&n>0))throw new RangeError(label+" باید مثبت و متناهی باشد.");return n}

function buildSpatialRoofLoads(input){
 const cfg=input.roofLoads||{},vertical=Number(cfg.verticalPressureKPa??0),legacyNormal=cfg.normalPressureKPa===undefined?null:Number(cfg.normalPressureKPa),externalNormal=cfg.externalNormalPressureKPa===undefined?0:Number(cfg.externalNormalPressureKPa),internalPressure=cfg.internalPressureKPa===undefined?0:Number(cfg.internalPressureKPa),caseKey=String(cfg.verticalCaseKey||"");
 if(!Number.isFinite(vertical)||![externalNormal,internalPressure].every(Number.isFinite)||(legacyNormal!==null&&!Number.isFinite(legacyNormal)))throw new TypeError("فشار سقف باید متناهی باشد.");
 if(externalNormal<0||internalPressure<0)throw new RangeError("فشار خارجی و داخلی سقف باید به‌صورت قدرمطلق نامنفی وارد شوند.");
 if(legacyNormal!==null&&(cfg.externalNormalPressureKPa!==undefined||cfg.internalPressureKPa!==undefined))throw new RangeError("برای جلوگیری از دوباره‌شماری، فشار نرمال قدیمی را با فشار خارجی/داخلی هم‌زمان وارد نکنید.");
 const normal=legacyNormal===null?externalNormal-internalPressure:legacyNormal;
 if(vertical!==0&&!["G","S","Q"].includes(caseKey))throw new RangeError("برای فشار قائم سقف، حالت بار G/S/Q را صریح تعیین کنید.");
 const {nodes,elements,geometry}=input,bays=geometry.bays,spacing=geometry.spacing,stationXsM=geometry.stationXsM||Array.from({length:bays+1},(_,i)=>i*spacing),tributaryWidths=geometry.tributaryWidths||stationXsM.map((x,i)=>((i===0?0:stationXsM[i]-stationXsM[i-1])/2)+((i===bays?0:stationXsM[i+1]-stationXsM[i])/2));
 const byNode=new Map();
 function add(node,fx,fy,fz,key,meta){
  const k=node+":"+key;
  if(!byNode.has(k))byNode.set(k,{node,fx:0,fy:0,fz:0,mx:0,my:0,mz:0,caseKey:key,loadAudit:{source:"spatial-roof-pressure-tributary-frame",components:[]}});
  const item=byNode.get(k);item.fx+=fx;item.fy+=fy;item.fz+=fz;item.loadAudit.components.push(meta);
 }
 for(let station=0;station<=bays;station++){
  const tributaryWidth=tributaryWidths[station];
  const prefix="X"+(station+1)+"-";
  const members=elements.filter(e=>e.id.startsWith(prefix)&&e.role==="transverse-topChord");
  if(!members.length)throw new Error("اعضای وتر بالای قاب برای انتقال بار سقف پیدا نشدند.");
  for(const member of members){
   const a=nodes[member.i],b=nodes[member.j],dy=(b.y-a.y)/1000,dz=(b.z-a.z)/1000,L=Math.hypot(dy,dz);
   if(!(L>1e-9))throw new RangeError("عضو سقف برای انتقال بار طول صفر دارد.");
   if(vertical!==0){
    const total=-vertical*tributaryWidth*Math.abs(dy)*1000;
    const meta={member:member.id,mode:"vertical-projection",pressureKPa:vertical,tributaryWidthM:tributaryWidth,resultantN:{fy:0,fz:total}};
    add(member.i,0,0,total/2,caseKey,meta);add(member.j,0,0,total/2,caseKey,meta);
   }
   if(normal!==0){
    const total=normal*tributaryWidth*L*1000,fy=total*dz/L,fz=-total*dy/L;
    const meta={member:member.id,mode:"net-roof-normal-pressure",pressureKPa:normal,externalNormalPressureKPa:legacyNormal===null?externalNormal:null,internalPressureKPa:legacyNormal===null?internalPressure:null,internalPressureDirection:"outward-opposite-to-external-inward",tributaryWidthM:tributaryWidth,resultantN:{fy,fz}};
    add(member.i,0,fy/2,fz/2,"W",meta);add(member.j,0,fy/2,fz/2,"W",meta);
   }
  }
 }
 return Array.from(byNode.values());
}

function buildSpatialWallWindLoads(input){
 const cfg=input.wallWindLoads||{},legacyPressure=cfg.pressureKPa===undefined?null:Number(cfg.pressureKPa),externalPressure=cfg.externalPressureKPa===undefined?0:Number(cfg.externalPressureKPa),internalPressure=cfg.internalPressureKPa===undefined?0:Number(cfg.internalPressureKPa),pressure=legacyPressure===null?externalPressure-internalPressure:legacyPressure,direction=Number(cfg.directionY),wall=String(cfg.wall||"");
 if(![externalPressure,internalPressure].every(Number.isFinite)||externalPressure<0||internalPressure<0||(legacyPressure!==null&&(!Number.isFinite(legacyPressure)||legacyPressure<0)))throw new RangeError("قدر مطلق فشارهای خارجی و داخلی دیوار باید نامنفی و متناهی باشد.");
 if(legacyPressure!==null&&(cfg.externalPressureKPa!==undefined||cfg.internalPressureKPa!==undefined))throw new RangeError("فشار قدیمی دیوار را هم‌زمان با فشار خارجی/داخلی وارد نکنید.");
 if(![-1,1].includes(direction))throw new RangeError("جهت باد در محور عرضی باید +1 یا -1 باشد.");
 if(!["left","right"].includes(wall))throw new RangeError("سطح دیوار باید به‌صورت مستقل left یا right تعیین شود.");
 const {nodes,elements,geometry}=input,bays=geometry.bays,spacing=geometry.spacing,eave=geometry.eave,stationXsM=geometry.stationXsM||Array.from({length:bays+1},(_,i)=>i*spacing),tributaryWidths=geometry.tributaryWidths||stationXsM.map((x,i)=>((i===0?0:stationXsM[i]-stationXsM[i-1])/2)+((i===bays?0:stationXsM[i+1]-stationXsM[i])/2));
 const byNode=new Map();
 for(let station=0;station<=bays;station++){
  const tributaryWidth=tributaryWidths[station];
  const x=stationXsM[station]*1000;
  const columns=elements.filter(e=>e.role==="column"&&e.segment==="exposed"&&Math.abs(nodes[e.i].x-x)<1e-7&&Math.abs(nodes[e.j].x-x)<1e-7);
  for(const column of columns){
   const a=nodes[column.i],b=nodes[column.j],height=Math.abs(b.z-a.z)/1000;
   if(!(height>0))throw new RangeError("ارتفاع ستون برای بار باد معتبر نیست.");
   const side=wall;
   const y=side==="left"?0:geometry.width*1000;
   if(Math.abs(a.y-y)>1e-6||Math.abs(b.y-y)>1e-6)continue;
   const sign=direction;
   const total=pressure*tributaryWidth*height*1000*sign;
   // Columns run from ground (i) to eave (j), with local z aligned
   // to global +Y for the default column orientation. A +Y line load
   // therefore produces -Mx at the lower end and +Mx at the upper end.
   const consistentEndMoment=total*(height*1000)/12;
   for(const [nodeId,factor,endMoment] of [[column.i,0.5,-consistentEndMoment],[column.j,0.5,consistentEndMoment]]){
    const key=nodeId+":W";
    if(!byNode.has(key))byNode.set(key,{node:nodeId,fx:0,fy:0,fz:0,mx:0,my:0,mz:0,caseKey:"W",loadAudit:{source:"spatial-sidewall-wind-consistent-member-load",components:[]}});
    const item=byNode.get(key);item.fy+=total*factor;item.mx+=endMoment;
    item.loadAudit.components.push({member:column.id,wall:side,pressureKPa:pressure,externalPressureKPa:legacyPressure===null?externalPressure:null,internalPressureKPa:legacyPressure===null?internalPressure:null,internalPressureDirection:"opposite-to-external",directionY:sign,tributaryWidthM:tributaryWidth,heightM:height,equivalentEndMomentNmm:endMoment,resultantN:{fy:total}});
   }
  }
 }
 if(!byNode.size&&pressure!==0)throw new Error("ستون‌های نمایان دیوار برای انتقال باد پیدا نشدند.");
 return Array.from(byNode.values());
}

function buildSpatialWallWindMemberLoads(input){
 const cfg=input.wallWindLoads||{},legacyPressure=cfg.pressureKPa===undefined?null:Number(cfg.pressureKPa),externalPressure=cfg.externalPressureKPa===undefined?0:Number(cfg.externalPressureKPa),internalPressure=cfg.internalPressureKPa===undefined?0:Number(cfg.internalPressureKPa),pressure=legacyPressure===null?externalPressure-internalPressure:legacyPressure,direction=Number(cfg.directionY),wall=String(cfg.wall||"");
 if(![externalPressure,internalPressure].every(Number.isFinite)||externalPressure<0||internalPressure<0||(legacyPressure!==null&&(!Number.isFinite(legacyPressure)||legacyPressure<0)))throw new RangeError("قدر مطلق فشارهای خارجی و داخلی دیوار باید نامنفی و متناهی باشد.");
 if(legacyPressure!==null&&(cfg.externalPressureKPa!==undefined||cfg.internalPressureKPa!==undefined))throw new RangeError("فشار قدیمی دیوار را هم‌زمان با فشار خارجی/داخلی وارد نکنید.");
 if(![-1,1].includes(direction))throw new RangeError("جهت باد در محور عرضی باید +1 یا -1 باشد.");
 if(!["left","right"].includes(wall))throw new RangeError("سطح دیوار باید به‌صورت مستقل left یا right تعیین شود.");
 const {nodes,elements,geometry}=input,bays=geometry.bays,spacing=geometry.spacing,width=geometry.width,stationXsM=geometry.stationXsM||Array.from({length:bays+1},(_,i)=>i*spacing),tributaryWidths=geometry.tributaryWidths||stationXsM.map((x,i)=>((i===0?0:stationXsM[i]-stationXsM[i-1])/2)+((i===bays?0:stationXsM[i+1]-stationXsM[i])/2));
 const memberLoads=[];
 for(let station=0;station<=bays;station++){
  const tributaryWidth=tributaryWidths[station],x=stationXsM[station]*1000;
  const y=wall==="left"?0:width*1000;
  const columns=elements.filter(e=>e.role==="column"&&e.segment==="exposed"&&Math.abs(nodes[e.i].x-x)<1e-7&&Math.abs(nodes[e.j].x-x)<1e-7&&Math.abs(nodes[e.i].y-y)<1e-6&&Math.abs(nodes[e.j].y-y)<1e-6);
  for(const column of columns){
   const height=Math.abs(nodes[column.j].z-nodes[column.i].z)/1000;
   if(!(height>0))throw new RangeError("ارتفاع ستون برای بار باد معتبر نیست.");
   // For the greenhouse column orientation, local z is global +Y.
   // kPa*m is numerically equal to N/mm.
   const qz=pressure*tributaryWidth*direction;
   memberLoads.push({elementId:column.id,qx:0,qy:0,qz,caseKey:"W",loadAudit:{source:"sidewall-wind-distributed-frame-load",wall,pressureKPa:pressure,externalPressureKPa:legacyPressure===null?externalPressure:null,internalPressureKPa:legacyPressure===null?internalPressure:null,directionY:direction,tributaryWidthM:tributaryWidth,heightM:height,resultantN:{fy:qz*height*1000},distribution:"uniform local-z frame member load; no equivalent nodal loads duplicated"}});
  }
 }
 if(!memberLoads.length&&pressure!==0)throw new Error("ستون‌های نمایان دیوار برای انتقال باد پیدا نشدند.");
 return memberLoads;
}
function buildSpatialEndWallWindLoads(input){
 const cfg=input.endWallWindLoads||{},legacyPressure=cfg.pressureKPa===undefined?null:Number(cfg.pressureKPa),externalPressure=cfg.externalPressureKPa===undefined?0:Number(cfg.externalPressureKPa),internalPressure=cfg.internalPressureKPa===undefined?0:Number(cfg.internalPressureKPa),pressure=legacyPressure===null?externalPressure-internalPressure:legacyPressure,direction=Number(cfg.directionX),end=String(cfg.end||"");
 if(![externalPressure,internalPressure].every(Number.isFinite)||externalPressure<0||internalPressure<0||(legacyPressure!==null&&(!Number.isFinite(legacyPressure)||legacyPressure<0)))throw new RangeError("قدر مطلق فشارهای خارجی و داخلی دیوار انتهایی باید نامنفی و متناهی باشد.");
 if(legacyPressure!==null&&(cfg.externalPressureKPa!==undefined||cfg.internalPressureKPa!==undefined))throw new RangeError("فشار قدیمی دیوار انتهایی را هم‌زمان با فشار خارجی/داخلی وارد نکنید.");
 if(![-1,1].includes(direction))throw new RangeError("جهت باد در محور طولی باید +1 یا -1 باشد.");
 if(!["start","end"].includes(end))throw new RangeError("انتهای گلخانه باید به‌صورت مستقل start یا end تعیین شود.");
 if(pressure===0)return [];
 const {nodes,elements,geometry}=input,bays=geometry.bays,spacing=geometry.spacing,width=geometry.width,eave=geometry.eave,ridge=geometry.ridge,stationXsM=geometry.stationXsM||Array.from({length:bays+1},(_,i)=>i*spacing);
 const station=end==="start"?0:bays,x=stationXsM[station]*1000;
 function findNode(y,z){
  let best=-1,error=Infinity;
  nodes.forEach((p,i)=>{if(Math.abs(p.x-x)>1e-6)return;const d=Math.hypot(p.y-y,p.z-z);if(d<error){error=d;best=i}});
  if(best<0||error>1e-5)throw new Error("گره مرزی دیوار انتهایی در هندسه فضایی پیدا نشد.");
  return best;
 }
 const baseLeft=findNode(0,0),baseRight=findNode(width*1000,0);
 const leftEave=findNode(0,eave*1000),rightEave=findNode(width*1000,eave*1000);
 const topMembers=elements.filter(el=>el.id.startsWith("X"+(station+1)+"-")&&el.role==="transverse-topChord");
 const roofNodeIds=new Set();topMembers.forEach(el=>{roofNodeIds.add(el.i);roofNodeIds.add(el.j)});
 const rightRoof=Array.from(roofNodeIds).filter(id=>nodes[id].y>width*1000/2-1e-6&&nodes[id].y<width*1000-1e-6)
  .sort((a,b)=>nodes[b].y-nodes[a].y);
 const leftRoof=Array.from(roofNodeIds).filter(id=>nodes[id].y<width*1000/2-1e-6&&nodes[id].y>1e-6)
  .sort((a,b)=>nodes[b].y-nodes[a].y);
 const boundary=[baseLeft,baseRight,rightEave,...rightRoof,...leftRoof,leftEave];
 const polygon=boundary.map(id=>({y:nodes[id].y/1000,z:nodes[id].z/1000}));
 let twiceArea=0,cy=0,cz=0;
 for(let i=0;i<polygon.length;i++){const a=polygon[i],b=polygon[(i+1)%polygon.length],cross=a.y*b.z-b.y*a.z;twiceArea+=cross;cy+=(a.y+b.y)*cross;cz+=(a.z+b.z)*cross;}
 if(Math.abs(twiceArea)<1e-9)throw new RangeError("مساحت مؤثر دیوار انتهایی صفر است.");
 const signedArea=twiceArea/2,area=Math.abs(signedArea),centroid={y:cy/(3*twiceArea),z:cz/(3*twiceArea)};
 const tributary=new Map();
 for(let i=0;i<polygon.length;i++){
  const a=polygon[i],b=polygon[(i+1)%polygon.length],triArea=Math.abs((a.y-centroid.y)*(b.z-centroid.z)-(b.y-centroid.y)*(a.z-centroid.z))/2;
  for(const id of [boundary[i],boundary[(i+1)%boundary.length]])tributary.set(id,(tributary.get(id)||0)+triArea/2);
 }
 const loads=Array.from(tributary,([node,areaShareM2])=>({node,fx:pressure*areaShareM2*1000*direction,fy:0,fz:0,mx:0,my:0,mz:0,caseKey:"W",loadAudit:{source:"gable-end-wall-polygon-tributary-nodes",end,pressureKPa:pressure,externalPressureKPa:legacyPressure===null?externalPressure:null,internalPressureKPa:legacyPressure===null?internalPressure:null,internalPressureDirection:"opposite-to-external",directionX:direction,tributaryAreaM2:areaShareM2,wallAreaM2:area,centroidM:centroid,distribution:"polygon-edge tributary area lumped to boundary nodes; validate shell/local cladding separately"}}));
 const total=loads.reduce((sum,l)=>sum+l.fx,0);
 if(Math.abs(Math.abs(total)-Math.abs(pressure)*area*1000)>Math.max(1e-6,Math.abs(pressure)*area*1e-9))throw new Error("برآیند بار باد دیوار انتهایی با فشار خالص و مساحت سازگار نیست.");
 return loads;
}
function buildGreenhouseSpatialModel(input){
 if(!input||!input.geometry||!input.sections)throw new TypeError("هندسه و مقاطع مدل فضایی الزامی است.");
 const g=input.geometry,s=input.sections;
 const length=positive(g.lengthM,"طول گلخانه"),spacing=positive(g.baySpacingM,"فاصله قاب‌ها"),width=positive(g.widthM,"عرض گلخانه"),eave=positive(g.eaveHeightM,"ارتفاع لبه"),ridge=positive(g.ridgeHeightM,"ارتفاع تاج"),embed=positive(g.columnEmbedmentM,"طول مدفون ستون");
 const stationValues=g.frameStationsM===undefined?null:g.frameStationsM;
 let stationXsM;
 if(stationValues===null){
  const ratio=length/spacing,bayCount=Math.round(ratio);
  if(bayCount<1||Math.abs(ratio-bayCount)>1e-8)throw new RangeError("برای طول غیرمضرب، مختصات دقیق قاب‌ها الزامی است.");
  stationXsM=Array.from({length:bayCount+1},(_,i)=>i*spacing);
 }else{
  if(!Array.isArray(stationValues)||stationValues.length<2)throw new RangeError("حداقل دو مختصات قاب لازم است.");
  stationXsM=stationValues.map(Number);
  if(stationXsM.some(x=>!Number.isFinite(x))||Math.abs(stationXsM[0])>1e-8||stationXsM.some((x,i)=>i>0&&x<=stationXsM[i-1]))throw new RangeError("مختصات قاب‌ها باید از صفر شروع و اکیداً صعودی باشند.");
  if(Math.abs(stationXsM[stationXsM.length-1]-length)>1e-6)throw new RangeError("آخرین مختصات قاب باید برابر طول گلخانه باشد.");
 }
 const bays=stationXsM.length-1;
 const tributaryWidths=stationXsM.map((x,i)=>((i===0?0:stationXsM[i]-stationXsM[i-1])/2)+((i===bays?0:stationXsM[i+1]-stationXsM[i])/2));
 if(!(ridge>eave))throw new RangeError("ارتفاع تاج باید از ارتفاع لبه بیشتر باشد.");
 function section(s0,name,needsFrame){
  const out={A:positive(s0&&s0.A,name+" سطح مقطع A"),E:positive(s0&&s0.E,name+" مدول E"),section:s0&&s0.section||null};
  if(needsFrame){
   out.G=positive(s0.G,name+" مدول برشی G");
   out.Iy=positive(s0.Iy||s0.I,name+" ممان اینرسی Iy");
   out.Iz=positive(s0.Iz||s0.I,name+" ممان اینرسی Iz");
   out.J=positive(s0.J,name+" ثابت پیچشی J");
  }
  return out;
 }
 const col=section(s.column,"مقطع ستون",true);
 const chord=section(s.chord,"مقطع وتر",false);
 const web=section(s.web,"مقطع جان",false);
 const rail=section(s.longitudinalRail,"مقطع ریل طولی",false);
 const brace=section(s.longitudinalBrace,"مقطع مهاربند طولی",false);
 const purlin=section(s.longitudinalPurlin,"مقطع لاپه طولی",false);
 const bottomTie=section(s.longitudinalBottomTie,"مقطع مهاربند وتر پایین طولی",false);
 const frame2d=transverseApi.buildGreenhouseMixedFrameTrussModel({
  geometry:{bays:1,bayWidth:width,height:eave,ridge:ridge-eave,columnEmbedment:embed,transverseTrussPanels:Number(g.transverseTrussPanels||4),roofProfileType:g.roofProfileType||"gable"},
  sections:{column:{...col,I:col.Iy},chord,web}
 }).model;
 const long=longitudinalApi.buildGreenhouseLongitudinalBracing({
  lengthM:length,baySpacingM:spacing,widthM:width,eaveHeightM:eave,ridgeHeightM:ridge,frameStationsM:stationXsM,bracedBays:g.bracedBays
 });
 const nodes=[],nodeMap=new Map(),elements=[],restraints=[],edgeSet=new Set(),columnCount={belowGround:0,aboveGround:0};
 function node(x,y,z,role){
  const q=[x,y,z].map(v=>Math.round(Number(v)*1e6)/1e6),key=q.join(",");
  if(nodeMap.has(key))return nodeMap.get(key);
  const id=nodes.length;nodes.push({x:q[0],y:q[1],z:q[2],role:role||"shared"});nodeMap.set(key,id);return id;
 }
 function addElement(el){
  if(el.i===el.j)throw new RangeError("عضو فضایی دارای طول صفر است: "+el.id);
  const key=[Math.min(el.i,el.j),Math.max(el.i,el.j)].join(":");
  if(edgeSet.has(key))throw new RangeError("عضو فضایی تکراری است: "+el.id);
  edgeSet.add(key);elements.push(el);return elements.length-1;
 }
 function map2dNode(id,stationX){
  const p=frame2d.nodes[id];return node(stationX,p.x,p.y,"transverse-frame-node");
 }
 const stationXs=stationXsM.map(x=>x*1000);
 const longNodeMap=long.nodes.map(p=>node(p.x,p.y,p.z,p.role));
 const frameColumnElements=[],stationNodeMaps=[];
 for(const stationX of stationXs){
  const map=new Map();
  frame2d.nodes.forEach((p,id)=>{map.set(id,map2dNode(id,stationX))});
  stationNodeMaps.push(map);
  for(const el of frame2d.elements){
   if(el.type==="frame2d"){
    const a=frame2d.nodes[el.i],b=frame2d.nodes[el.j];
    const bottom=map.get(el.i),top=map.get(el.j);
    const props={A:col.A,E:col.E,G:col.G,Iy:col.Iy,Iz:col.Iz,J:col.J,orientation:{localY:{x:0,y:1,z:0}},role:"column",sectionKey:"column"};
    // The 2D generator already splits columns at groundline. Preserve those exact
    // segments here; splitting them a second time creates a zero-length exposed member.
    if(el.segment==="embedded"||el.segment==="exposed"){
     const idx=addElement({id:"COL-"+(stationXs.indexOf(stationX)+1)+"-"+el.id,type:"frame3d",i:bottom,j:top,...props,segment:el.segment});
     frameColumnElements.push(idx);
     if(el.segment==="embedded")columnCount.belowGround++;else columnCount.aboveGround++;
    }else{
     // Compatibility path for legacy unsplit frame2d column definitions.
     const ground=node(stationX,a.x,0,"column-groundline");
     if(a.y>=-1e-8||b.y<=0)throw new RangeError("عضو ستون قدیمی باید از زیر زمین تا بالای زمین امتداد داشته باشد.");
     const below=addElement({id:"COL-BELOW-"+(stationXs.indexOf(stationX)+1)+"-"+el.id,type:"frame3d",i:bottom,j:ground,...props,segment:"embedded"});
     const above=addElement({id:"COL-ABOVE-"+(stationXs.indexOf(stationX)+1)+"-"+el.id,type:"frame3d",i:ground,j:top,...props,segment:"exposed"});
     frameColumnElements.push(below,above);columnCount.belowGround++;columnCount.aboveGround++;
    }
   }else{
    addElement({id:"X"+(stationXs.indexOf(stationX)+1)+"-"+el.id,type:"truss3d",i:map.get(el.i),j:map.get(el.j),A:el.role==="topChord"||el.role==="bottomChord"?chord.A:web.A,E:el.E,section:el.role==="topChord"||el.role==="bottomChord"?chord.section:web.section,sectionKey:el.role==="topChord"||el.role==="bottomChord"?"chord":"web",role:"transverse-"+el.role,behavior:"axial-only"});
   }
  }
  const baseIds=frame2d.elements.filter(e=>e.type==="frame2d").map(e=>map.get(e.i));
  baseIds.forEach(id=>restraints.push({node:id,dofs:[true,true,true,true,true,true]}));
 }
 for(const m of long.members){
  const isRail=m.role==="longitudinal-eave-rail"||m.role==="longitudinal-ridge-rail",sec=isRail?rail:brace;
  addElement({id:m.id,type:"truss3d",i:longNodeMap[m.i],j:longNodeMap[m.j],A:sec.A,E:sec.E,section:sec.section,sectionKey:isRail?"longitudinalRail":"longitudinalBrace",role:m.role,behavior:"axial-only",designAssumption:"axial-only idealization; verify connection and bending behavior"});
 }
 const topNodes=new Set(),bottomNodes=new Set();
 frame2d.elements.filter(e=>e.type==="truss2d"&&e.role==="topChord").forEach(e=>{topNodes.add(e.i);topNodes.add(e.j)});
 frame2d.elements.filter(e=>e.type==="truss2d"&&e.role==="bottomChord").forEach(e=>{bottomNodes.add(e.i);bottomNodes.add(e.j)});
 for(let bay=0;bay<bays;bay++){
  for(const id of topNodes){const a=stationNodeMaps[bay].get(id),b=stationNodeMaps[bay+1].get(id),edge=[Math.min(a,b),Math.max(a,b)].join(":");if(!edgeSet.has(edge))addElement({id:"PURLIN-"+(bay+1)+"-"+id,type:"truss3d",i:a,j:b,A:purlin.A,E:purlin.E,section:purlin.section,sectionKey:"longitudinalPurlin",role:"longitudinal-roof-purlin",behavior:"axial-only",designAssumption:"axial-only idealization; verify purlin bending and restraint design"})}
  for(const id of bottomNodes){const a=stationNodeMaps[bay].get(id),b=stationNodeMaps[bay+1].get(id),edge=[Math.min(a,b),Math.max(a,b)].join(":");if(!edgeSet.has(edge))addElement({id:"BOTTOM-TIE-"+(bay+1)+"-"+id,type:"truss3d",i:a,j:b,A:bottomTie.A,E:bottomTie.E,section:bottomTie.section,sectionKey:"longitudinalBottomTie",role:"longitudinal-bottom-chord-tie",behavior:"axial-only",designAssumption:"axial-only idealization; verify actual bottom-chord restraint detail"})}
 }
 // Brace every longitudinal purlin/tie line back into the end-bay roof and bottom-plane bracing grids.
 // Without these panel-point diagonals, intermediate top-chord purlin lines can slide longitudinally
 // as independent axial chains even though the eave/ridge lines are X-braced.
 const bracedBaySet=new Set(long.bracedBays||[]);
 let roofPlanePanelBraces=0,bottomPlaneBraces=0;
 function addPanelBrace(id,i,j,role){
  addElement({id,type:"truss3d",i,j,A:brace.A,E:brace.E,section:brace.section,sectionKey:"longitudinalBrace",role,behavior:"axial-only",designAssumption:"axial-only roof/bottom-plane stability brace; verify member and connection capacity"});
 }
 const orderedTop=Array.from(topNodes).sort((a,b)=>frame2d.nodes[a].x-frame2d.nodes[b].x);
 const leftRoofNodes=orderedTop.filter(id=>frame2d.nodes[id].x<=width*500+1e-8);
 const rightRoofNodes=orderedTop.filter(id=>frame2d.nodes[id].x>=width*500-1e-8);
 const orderedBottom=Array.from(bottomNodes).sort((a,b)=>frame2d.nodes[a].x-frame2d.nodes[b].x);
 for(const bay of bracedBaySet){
  for(const [side,line] of [["left",leftRoofNodes],["right",rightRoofNodes]]){
   for(let panel=0;panel<line.length-1;panel++){
    const a=stationNodeMaps[bay].get(line[panel]),b=stationNodeMaps[bay].get(line[panel+1]);
    const c=stationNodeMaps[bay+1].get(line[panel]),d=stationNodeMaps[bay+1].get(line[panel+1]);
    addPanelBrace("ROOF-PANEL-X1-"+side.toUpperCase()+"-"+(bay+1)+"-"+(panel+1),a,d,"roof-plane-panel-brace-"+side);
    addPanelBrace("ROOF-PANEL-X2-"+side.toUpperCase()+"-"+(bay+1)+"-"+(panel+1),b,c,"roof-plane-panel-brace-"+side);
    roofPlanePanelBraces+=2;
   }
  }
  for(let panel=0;panel<orderedBottom.length-1;panel++){
   const a=stationNodeMaps[bay].get(orderedBottom[panel]),b=stationNodeMaps[bay].get(orderedBottom[panel+1]);
   const c=stationNodeMaps[bay+1].get(orderedBottom[panel]),d=stationNodeMaps[bay+1].get(orderedBottom[panel+1]);
   addPanelBrace("BOTTOM-PLANE-X1-"+(bay+1)+"-"+(panel+1),a,d,"bottom-plane-longitudinal-brace");
   addPanelBrace("BOTTOM-PLANE-X2-"+(bay+1)+"-"+(panel+1),b,c,"bottom-plane-longitudinal-brace");
   bottomPlaneBraces+=2;
  }
 }
 const roofLoads=input.roofLoads?buildSpatialRoofLoads({nodes,elements,geometry:{bays,spacing,stationXsM,tributaryWidths},roofLoads:input.roofLoads}):[];
 const wallWindMemberLoads=input.wallWindLoads?buildSpatialWallWindMemberLoads({nodes,elements,geometry:{bays,spacing,stationXsM,tributaryWidths,eave,width},wallWindLoads:input.wallWindLoads}):[];
 const endWallWindLoads=input.endWallWindLoads?buildSpatialEndWallWindLoads({nodes,elements,geometry:{bays,spacing,stationXsM,eave,width,ridge},endWallWindLoads:input.endWallWindLoads}):[];
 const loads=(Array.isArray(input.loads)?input.loads:[]).concat(roofLoads,endWallWindLoads);for(const load of loads){if(!Number.isInteger(load.node)||load.node<0||load.node>=nodes.length)throw new RangeError("شماره گره بار فضایی نامعتبر است.");const values=[load.fx??0,load.fy??0,load.fz??0,load.mx??0,load.my??0,load.mz??0].map(Number);if(!values.every(Number.isFinite))throw new TypeError("مولفه‌های بار فضایی باید متناهی باشند.");}
 const model={modelType:"sahroud-greenhouse-spatial-frame-truss-3d",units:"N, mm, MPa, mm2, mm4",geometry:{lengthM:length,widthM:width,baySpacingM:spacing,bays,stations:bays+1,frameStationsM:stationXsM.slice(),eaveHeightM:eave,ridgeHeightM:ridge,columnEmbedmentM:embed,transverseTrussPanels:Number(g.transverseTrussPanels||4)},nodes,elements,restraints,loads,memberLoads:wallWindMemberLoads,sectionCatalog:{column:col,chord,web,longitudinalRail:rail,longitudinalBrace:brace,longitudinalPurlin:purlin,longitudinalBottomTie:bottomTie},checks:{sharedNodesMerged:true,duplicateEdgesRejected:true,columnSplitAtGroundline:true,longitudinalBracingIncluded:true,roofAndWallLoadsTransferred:roofLoads.length+wallWindMemberLoads.length+endWallWindLoads.length>0,loadCombinationsComplete:false,secondOrderEffects:false,bucklingChecks:false,connectionChecks:false,foundationChecks:false,designApproval:false}};
 return {model,topology:{nodes:nodes.length,elements:elements.length,frame3d:elements.filter(e=>e.type==="frame3d").length,truss3d:elements.filter(e=>e.type==="truss3d").length,longitudinalMembers:long.members.length,roofPlanePanelBraces,bottomPlaneBraces,transverseMembers:frame2d.elements.filter(e=>e.type==="truss2d").length*(bays+1),columns:frameColumnElements.length,...columnCount},longitudinal:long,checks:{sharedEaveAndRidgeNodesMerged:true,groundlineNodesConnectBracing:true,allElementEdgesUnique:edgeSet.size===elements.length,allMemberLengthsPositive:elements.every(e=>{const a=nodes[e.i],b=nodes[e.j];return Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)>1e-8}),supportsAtEmbeddedColumnBases:restraints.length===2*(bays+1),designApproval:false}};
}
const api={buildGreenhouseSpatialModel,buildSpatialRoofLoads,buildSpatialWallWindLoads,buildSpatialWallWindMemberLoads,buildSpatialEndWallWindLoads};
root.SAHROUDGreenhouseSpatialModel=api;
if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
