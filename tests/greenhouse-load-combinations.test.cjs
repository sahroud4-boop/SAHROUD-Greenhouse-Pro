"use strict";
const assert=require("node:assert/strict");
const {buildSpatialLoadCombinations}=require("../js/greenhouse-load-combinations.js");
const model={
 nodes:[{x:0,y:0,z:0},{x:1000,y:0,z:0}],
 elements:[{id:"E1",type:"frame3d",i:0,j:1,A:1000,E:200000}],
 restraints:[{node:0,dofs:[true,true,true,true,true,true]}],
 loads:[
  {node:1,fx:0,fy:0,fz:-1000,mx:0,my:0,mz:0,caseKey:"G",loadAudit:{source:"dead"}},
  {node:1,fx:0,fy:0,fz:-2000,mx:0,my:0,mz:0,caseKey:"S",loadAudit:{source:"snow"}},
  {node:1,fx:500,fy:0,fz:0,mx:0,my:0,mz:0,caseKey:"W",loadAudit:{source:"wind"}}
 ],
 memberLoads:[
  {elementId:"E1",qx:0,qy:0,qz:2,caseKey:"W",loadAudit:{source:"sidewall-wind"}},
  {elementId:"E1",qx:0,qy:1,qz:0,caseKey:"S",loadAudit:{source:"member-snow"}}
 ]
};
const combos=buildSpatialLoadCombinations(model,[
 {id:"ULS-USER-1",title:"User-defined test combination",factors:{G:1.2,S:1.5,W:0.8}},
 {id:"REVERSAL",factors:{G:1,S:0,W:-1}}
]);
assert.equal(combos.length,2);
assert.equal(combos[0].model.loads.length,1);
assert.equal(combos[0].model.loads[0].fz,-4200);
assert.equal(combos[0].model.loads[0].fx,400);
assert.equal(combos[0].model.loads[0].loadAudit.components.length,3);
assert.equal(combos[0].model.memberLoads.length,1);
assert.equal(combos[0].model.memberLoads[0].qz,1.6);
assert.equal(combos[0].model.memberLoads[0].qy,1.5);
assert.equal(combos[0].model.memberLoads[0].caseKey,"COMBO:ULS-USER-1");
assert.equal(combos[0].model.memberLoads[0].loadAudit.components.length,2);
assert.equal(combos[0].model.loadCombination.codeComplianceVerified,false);
assert.equal(combos[1].model.loads[0].fx,-500);
assert.equal(combos[1].model.loads[0].fz,-1000);
assert.equal(combos[1].model.memberLoads[0].qz,-2);
assert.equal(combos[1].model.memberLoads[0].qy,0);
const memberOnly=buildSpatialLoadCombinations({...model,loads:[]},[{id:"MEMBER-ONLY",factors:{W:2}}])[0];
assert.equal(memberOnly.model.loads.length,0);
assert.equal(memberOnly.model.memberLoads[0].qz,4);
assert.throws(()=>buildSpatialLoadCombinations(model,[{id:"BAD",factors:{G:1,UNKNOWN:1}}]),/در مدل وجود ندارد/);
assert.throws(()=>buildSpatialLoadCombinations(model,[{id:"BAD",factors:{G:"NaN"}}]),/باید متناهی باشد/);
assert.throws(()=>buildSpatialLoadCombinations(model,[{id:"BAD",factors:{G:0,S:0,W:0}}]),/بار گره‌ای یا گسترده غیرصفری/);
assert.throws(()=>buildSpatialLoadCombinations(model,[{id:"DUP",factors:{G:1}},{id:"DUP",factors:{S:1}}]),/یکتا باشد/);
assert.throws(()=>buildSpatialLoadCombinations({...model,loads:[{node:1,fz:1}]},[{id:"MISSING-CASE",factors:{G:1}}]),/caseKey مستقل و صریح/);
assert.throws(()=>buildSpatialLoadCombinations({...model,memberLoads:[{elementId:"E1",qz:1}]},[{id:"MISSING-MEMBER-CASE",factors:{W:1}}]),/caseKey مستقل و صریح/);
assert.throws(()=>buildSpatialLoadCombinations({...model,memberLoads:[{elementId:"UNKNOWN",qz:1,caseKey:"W"}]},[{id:"UNKNOWN-MEMBER",factors:{W:1}}]),/شناسه عضو موجود/);
assert.throws(()=>buildSpatialLoadCombinations({...model,memberLoads:[{elementId:"E1",qz:"Infinity",caseKey:"W"}]},[{id:"BAD-MEMBER",factors:{W:1}}]),/باید متناهی باشد/);
const {analyzeFrameTruss3D}=require("../js/mixed-frame-truss-3d-solver.js");
const memberOnlyModel={
 nodes:[{x:0,y:0,z:0},{x:3000,y:0,z:0}],
 elements:[{id:"BEAM",type:"frame3d",i:0,j:1,A:6000,E:200000,G:76923,Iy:8e8,Iz:1.2e9,J:1.6e9}],
 restraints:[{node:0,dofs:[true,true,true,true,true,true]}],
 loads:[],
 memberLoads:[{elementId:"BEAM",qx:0,qy:0,qz:-1,caseKey:"W"}]
};
const firstOrder=analyzeFrameTruss3D(memberOnlyModel);
const doubled=buildSpatialLoadCombinations(memberOnlyModel,[{id:"W-2X",factors:{W:2}}])[0];
assert.equal(doubled.model.memberLoads.length,1);
const doubledAnalysis=analyzeFrameTruss3D(doubled.model);
const firstTip=firstOrder.displacements.find(d=>d.node===1&&d.dof==="uz_mm").value;
const doubledTip=doubledAnalysis.displacements.find(d=>d.node===1&&d.dof==="uz_mm").value;
assert.ok(Math.abs(doubledTip-2*firstTip)<1e-8*Math.max(1,Math.abs(doubledTip)),"distributed member-load factor must reach the spatial solver");
assert.ok(Math.abs(doubledAnalysis.equilibrium.support.fz-2*firstOrder.equilibrium.support.fz)<1e-7);
console.log("greenhouse-load-combinations: nodal and distributed member load factor regression tests passed");
