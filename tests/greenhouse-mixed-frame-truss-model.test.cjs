"use strict";
const assert=require("node:assert/strict");
const {buildGreenhouseMixedFrameTrussModel,buildRoofTrussJointLoads}=require("../js/greenhouse-mixed-frame-truss-model.js");
const {splitFrameLoadCases}=require("../js/frame-load-cases.js");
const {analyzeMixedFrameTruss2D}=require("../js/mixed-frame-truss-2d-solver.js");
const input={
 geometry:{bays:1,bayWidth:12,height:5,ridge:2.4,columnEmbedment:.65,transverseTrussPanels:4,roofProfileType:"gable"},
 sections:{column:{A:6000,E:200000,I:8e8,section:"COLUMN-TEST"},chord:{A:1200,E:200000,section:"CHORD-TEST"},web:{A:800,E:200000,section:"WEB-TEST"}}
};
const built=buildGreenhouseMixedFrameTrussModel(input);
assert.equal(built.model.modelType,"greenhouse-generated-mixed-frame-truss-2d");
assert.equal(built.topology.columns,2);
assert.equal(built.topology.topChord,4);
assert.equal(built.topology.bottomChord,4);
assert.equal(built.topology.verticals,3);
assert.equal(built.topology.diagonals,2);
assert.equal(built.topology.trussMembers,13);
assert.equal(built.topology.elements,17);
assert.equal(built.model.elements.filter(e=>e.role==="column"&&e.segment==="embedded").length,2);
assert.equal(built.model.elements.filter(e=>e.role==="column"&&e.segment==="exposed").length,2);
assert.ok(built.model.elements.some(e=>e.id==="COLUMN-1-EMBEDDED"&&built.model.nodes[e.j].y===0));
assert.ok(built.model.elements.some(e=>e.id==="COLUMN-1-EXPOSED"&&built.model.nodes[e.i].y===0));
assert.equal(built.model.nodes[0].y,-650);
assert.equal(built.checks.columnTopRotationsReleased,true);
assert.equal(built.checks.allTrussMembersAxialOnly,true);
for(const roofProfileType of ["gable","arched"]){
 for(const transverseTrussPanels of [4,6,8,10,12]){
  const candidate=buildGreenhouseMixedFrameTrussModel({
   ...input,
   geometry:{...input.geometry,roofProfileType,transverseTrussPanels}
  });
  const p=transverseTrussPanels;
  assert.equal(candidate.topology.topChord,p);
  assert.equal(candidate.topology.bottomChord,p);
  assert.equal(candidate.topology.verticals,p-1);
  assert.equal(candidate.topology.diagonals,p-2);
  assert.equal(candidate.topology.trussMembers,4*p-3);
  assert.equal(candidate.topology.elements,4*p+1);
  const edges=new Set();
  for(const el of candidate.model.elements.filter(e=>e.type==="truss2d")){
   const edge=[Math.min(el.i,el.j),Math.max(el.i,el.j)].join(":");
   assert.ok(!edges.has(edge),`duplicate analytical edge: ${roofProfileType}/${p}/${el.id}`);
   edges.add(edge);
   const a=candidate.model.nodes[el.i],b=candidate.model.nodes[el.j];
   assert.ok(Math.hypot(b.x-a.x,b.y-a.y)>1e-9);
  }
 }
}

const apex=built.model.nodes.findIndex(n=>Math.abs(n.x-6000)<1e-8&&Math.abs(n.y-7400)<1e-8);
assert.ok(apex>=0);
const analyzed=analyzeMixedFrameTruss2D({...built.model,loads:[{node:apex,fy:-10000}]});
assert.equal(analyzed.equilibrium.passed,true);
assert.equal(analyzed.members.length,built.model.elements.length);
assert.ok(analyzed.members.filter(m=>m.memberType==="truss2d").every(m=>m.V_N===0&&m.M_Nmm===0));
assert.ok(analyzed.members.filter(m=>m.memberType==="truss2d").some(m=>Math.abs(m.axial_N)>1));

const stiffenedModel={
 ...built.model,
 elements:built.model.elements.map(el=>({...el,E:el.E*1e6})),
 loads:[{node:apex,fy:-10000}]
};
const stiffened=analyzeMixedFrameTruss2D(stiffenedModel);
assert.equal(stiffened.equilibrium.passed,true,"uniform stiffness scaling must preserve equilibrium");
assert.equal(stiffened.members.length,analyzed.members.length);
for(let i=0;i<analyzed.members.length;i++){
 const a=analyzed.members[i],b=stiffened.members[i];
 if(a.memberType==="truss2d")assert.ok(Math.abs(a.axial_N-b.axial_N)<=1e-5*Math.max(1,Math.abs(a.axial_N)),"uniform E scaling must preserve truss axial forces");
}
const maxDisp=result=>Math.max(...result.displacements.map(d=>Math.abs(d.value)));
assert.ok(Math.abs(maxDisp(stiffened)*1e6-maxDisp(analyzed))<=1e-5*Math.max(1,maxDisp(analyzed)),"uniform E scaling must inversely scale displacements");

const two=buildGreenhouseMixedFrameTrussModel({...input,geometry:{...input.geometry,bays:2}});
assert.equal(two.topology.columns,3);
assert.equal(two.topology.topChord,8);
assert.equal(two.topology.trussMembers,26);
assert.equal(two.model.nodes.filter(n=>Math.abs(n.x-12000)<1e-8&&Math.abs(n.y-5000)<1e-8).length,1,"adjacent trusses must share the middle eave node");
assert.equal(two.topology.elements,32);
assert.throws(()=>buildGreenhouseMixedFrameTrussModel({...input,sections:{...input.sections,web:null}}),/مقطع جان خرپا/);

const unstableBarModel={
 nodes:[{x:0,y:0},{x:1000,y:0}],
 elements:[{id:"BAR-ONLY",type:"truss2d",i:0,j:1,A:1000,E:200000}],
 restraints:[{node:0,dofs:[true,true,true]}],
 loads:[{node:1,fy:-1000}]
};
assert.throws(()=>analyzeMixedFrameTruss2D(unstableBarModel),/ناپایدار|تکین|سختی/,"a pin-ended single bar must not be accepted as a stable 2D structure");
const zeroLengthModel={
 nodes:[{x:0,y:0},{x:0,y:0}],
 elements:[{id:"ZERO",type:"truss2d",i:0,j:1,A:1000,E:200000}],
 restraints:[{node:0,dofs:[true,true,true]},{node:1,dofs:[true,true,true]}],
 loads:[]
};
assert.throws(()=>analyzeMixedFrameTruss2D(zeroLengthModel),/اتصال عضو نامعتبر|طول عضو/,"zero-length analytical members must be rejected");


const roofLoaded=buildGreenhouseMixedFrameTrussModel({
 ...input,
 roofLoads:{verticalPressureKPa:2,normalPressureKPa:0,tributaryWidthM:5,verticalCaseKey:"S"}
});
assert.ok(roofLoaded.checks.roofLoadsTransferredByTributaryArea);
assert.ok(roofLoaded.model.loads.length>0);
assert.ok(roofLoaded.model.loads.every(load=>load.loadAudit.components.every(c=>c.caseKey==="S")));
assert.ok(Math.abs(roofLoaded.model.loads.reduce((sum,load)=>sum+load.fy,0)+120000)<1e-6,
 "vertical roof pressure must equal pressure times longitudinal tributary width times horizontal roof projection");
assert.ok(Math.abs(roofLoaded.model.loads.reduce((sum,load)=>sum+load.fx,0))<1e-8);
const splitRoof=splitFrameLoadCases(roofLoaded.model);
assert.equal(splitRoof.ok,true);
assert.deepEqual(splitRoof.keys,["S"]);
assert.equal(splitRoof.cases.S.loads.length,roofLoaded.model.loads.length);
assert.equal(splitRoof.cases.S.elementLoads.length,0);
const roofAnalysis=analyzeMixedFrameTruss2D(splitRoof.cases.S);
assert.equal(roofAnalysis.equilibrium.passed,true,"transferred roof gravity/snow nodal loads must solve and satisfy global equilibrium");
assert.ok(roofAnalysis.members.some(m=>m.memberType==="truss2d"&&Math.abs(m.axial_N)>1),"roof pressure must develop axial demand in the truss members");

const roofWind=buildGreenhouseMixedFrameTrussModel({
 ...input,
 roofLoads:{verticalPressureKPa:0,normalPressureKPa:2,tributaryWidthM:5,verticalCaseKey:"G"}
});
assert.ok(Math.abs(roofWind.model.loads.reduce((sum,load)=>sum+load.fx,0))<1e-6,
 "symmetric inward roof-normal wind must have cancelling global horizontal resultants");
assert.ok(roofWind.model.loads.reduce((sum,load)=>sum+load.fy,0)<-1,
 "inward roof-normal pressure must act downward on both roof slopes");
const splitWind=splitFrameLoadCases(roofWind.model);
assert.equal(splitWind.ok,true);
assert.deepEqual(splitWind.keys,["W"]);
const windAnalysis=analyzeMixedFrameTruss2D(splitWind.cases.W);
assert.equal(windAnalysis.equilibrium.passed,true,"transferred inward roof wind nodal loads must solve and satisfy global equilibrium");

assert.throws(()=>buildRoofTrussJointLoads({nodes:[],topChordMembers:[],verticalPressureKPa:2,normalPressureKPa:0,tributaryWidthM:0,verticalCaseKey:"S"}),/عرض بارگیر/);
const unclassified=splitFrameLoadCases({...roofLoaded.model,loads:[{node:0,fx:0,fy:-1}]});
assert.equal(unclassified.ok,false);

const wallWind=buildGreenhouseMixedFrameTrussModel({
 ...input,
 wallWindLoads:[{columnIndex:0,pressureKPa:1,tributaryWidthM:5,caseKey:"W"}]
});
assert.equal(wallWind.model.elementLoads.length,1);
assert.equal(wallWind.checks.wallWindTransferredToColumnMembers,true);
assert.equal(wallWind.model.elementLoads[0].element,1);
assert.equal(wallWind.model.elements[wallWind.model.elementLoads[0].element].segment,"exposed");
assert.ok(Math.abs(wallWind.model.elementLoads[0].qy+5)<1e-10,
 "positive global-X wind on an upward vertical column must map to negative local-y line load");
const splitWall=splitFrameLoadCases(wallWind.model);
assert.equal(splitWall.ok,true);
assert.deepEqual(splitWall.keys,["W"]);
assert.equal(splitWall.cases.W.elementLoads.length,1);
const wallAnalysis=analyzeMixedFrameTruss2D(splitWall.cases.W);
assert.equal(wallAnalysis.equilibrium.passed,true,
 "wall wind transferred as column frame-member load must satisfy global equilibrium");
assert.ok(Math.abs(wallAnalysis.equilibrium.applied.fx-25000)<1e-6,
 "1 kPa on 5 m tributary width over a 5 m column must equal 25 kN");
assert.throws(()=>buildGreenhouseMixedFrameTrussModel({
 ...input,wallWindLoads:[{columnIndex:4,pressureKPa:1,tributaryWidthM:5,caseKey:"W"}]
}),/بار باد ستون/);

console.log("Greenhouse mixed frame-truss topology and analysis tests passed.");
