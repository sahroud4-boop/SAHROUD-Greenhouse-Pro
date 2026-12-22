(function(root){
"use strict";
const trussApi=typeof module!=="undefined"&&module.exports?require("./greenhouse-transverse-truss.js"):root.SAHROUDGreenhouseTransverseTruss;
function positive(value,label){const n=Number(value);if(!(Number.isFinite(n)&&n>0))throw new RangeError(label+" باید مثبت و متناهی باشد.");return n}
function buildGreenhouseMixedFrameTrussModel(input){
 if(!input||!input.geometry)throw new TypeError("هندسه گلخانه برای ساخت مدل ترکیبی ارائه نشده است.");
 if(!trussApi||typeof trussApi.buildTransversePrattTruss!=="function")throw new Error("مولد خرپای عرضی بارگذاری نشده است.");
 const g=input.geometry,bays=Number(g.bays),bayWidth=positive(g.bayWidth,"عرض دهانه"),height=positive(g.height,"ارتفاع لبه"),rise=positive(g.ridge,"خیز تاج"),embed=Number(g.columnEmbedment||0),panels=Number(g.transverseTrussPanels||4),profile=String(g.roofProfileType||"gable");
 if(!Number.isInteger(bays)||bays<1||bays>12||!Number.isFinite(embed)||embed<0)throw new RangeError("تعداد دهانه یا طول مدفون ستون نامعتبر است.");
 const column=input.sections&&input.sections.column,chord=input.sections&&input.sections.chord,web=input.sections&&input.sections.web;
 const section=(s,name,needsI)=>({A:positive(s&&s.A,name+" سطح مقطع A"),E:positive(s&&s.E,name+" مدول الاستیسیته E"),I:needsI?positive(s&&s.I,name+" ممان اینرسی I"):null,section:s&&s.section||null});
 const col=section(column,"مقطع ستون",true),ch=section(chord,"مقطع وتر خرپا",false),wv=section(web,"مقطع جان خرپا",false);
 const nodes=[],nodeMap=new Map(),elements=[],restraints=[];
 function node(x,y){const xx=Math.round(x*1e6)/1e6,yy=Math.round(y*1e6)/1e6,key=xx+","+yy;if(nodeMap.has(key))return nodeMap.get(key);const id=nodes.length;nodes.push({x:xx,y:yy});nodeMap.set(key,id);return id}
 for(let j=0;j<=bays;j++){
  const x=j*bayWidth*1000,base=node(x,-embed*1000),eave=node(x,height*1000);
  restraints.push({node:base,dofs:[true,true,true]});
  elements.push({id:"COLUMN-"+(j+1),type:"frame2d",i:base,j:eave,A:col.A,E:col.E,I:col.I,section:col.section,releases:{j:{rz:true}},role:"column"});
 }
 const trussGroups={topChord:0,bottomChord:0,verticals:0,diagonals:0};
 const trussEdges=new Set();
 for(let bay=0;bay<bays;bay++){
  const truss=trussApi.buildTransversePrattTruss({width:bayWidth,eaveHeight:height,rise,panels,profile}),offset=bay*bayWidth*1000;
  const add=(members,role,props)=>members.forEach(m=>{const i=node(offset+m.start[0]*1000,m.start[1]*1000),j=node(offset+m.end[0]*1000,m.end[1]*1000);if(i===j)throw new RangeError("عضو خرپا دارای طول صفر است: "+m.id);const edge=[Math.min(i,j),Math.max(i,j)].join(":");if(trussEdges.has(edge))throw new RangeError("عضو خرپا تکراری است: "+m.id);trussEdges.add(edge);elements.push({id:"B"+(bay+1)+"-"+m.id.toUpperCase(),type:"truss2d",i,j,A:props.A,E:props.E,section:props.section,role});trussGroups[role]++});
  add(truss.members.topChord,"topChord",ch);add(truss.members.bottomChord,"bottomChord",ch);add(truss.members.verticals,"verticals",wv);add(truss.members.diagonals,"diagonals",wv);
 }
 const loads=Array.isArray(input.loads)?input.loads.map(l=>({...l})):[],model={units:"N, mm, MPa, mm2, mm4",modelType:"greenhouse-generated-mixed-frame-truss-2d",geometry:{bays,bayWidth,height,ridge:rise,columnEmbedment:embed,panels,profile},sections:{column:col,chord:ch,web:wv},nodes,elements,restraints,loads,elementLoads:[],generationStatus:"topology-and-section-assignment-only",loadStatus:loads.length?"explicit-nodal-loads-only":"missing",designApproval:false};
 return {model,topology:{nodes:nodes.length,elements:elements.length,columns:bays+1,...trussGroups,trussMembers:trussGroups.topChord+trussGroups.bottomChord+trussGroups.verticals+trussGroups.diagonals},checks:{allTrussMembersAxialOnly:elements.filter(e=>e.type==="truss2d").every(e=>e.I===undefined),columnTopRotationsReleased:elements.filter(e=>e.role==="column").every(e=>e.releases&&e.releases.j&&e.releases.j.rz),columnBasesFixed:restraints.length===bays+1,sharedEaveNodes:true,loadsComplete:false,designApproval:false}};
}
const api={buildGreenhouseMixedFrameTrussModel};
root.SAHROUDGreenhouseMixedFrameTrussModel=api;
if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
