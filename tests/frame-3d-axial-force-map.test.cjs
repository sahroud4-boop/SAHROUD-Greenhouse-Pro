"use strict";
const assert=require("node:assert/strict");
const {buildAxialForceMap}=require("../js/frame-3d-axial-force-map.js");
const {analyzeFrameTruss3D}=require("../js/mixed-frame-truss-3d-solver.js");
const model={elements:[{id:"F-T",type:"frame3d"},{id:"F-C",type:"frame3d"},{id:"T-T",type:"truss3d"},{id:"T-C",type:"truss3d"}]};
const analysis={members:[
{id:"F-T",localEndForces:{N1_N:-100000,N2_N:100000}},
{id:"F-C",localEndForces:{N1_N:80000,N2_N:-80000}},
{id:"T-T",axial_N:50000},
{id:"T-C",axial_N:-25000}
]};
const result=buildAxialForceMap(model,analysis);
assert.equal(result.complete,true);
assert.deepEqual(result.axialForcesByElementId,{"F-T":100000,"F-C":-80000,"T-T":50000,"T-C":-25000});
assert.equal(result.checks.allModelMembersMappedExactlyOnce,true);
const bad=buildAxialForceMap({elements:[{id:"F",type:"frame3d"}]},{members:[{id:"F",localEndForces:{N1_N:-100,N2_N:90}}]});
assert.equal(bad.complete,false);assert.equal(bad.rejected[0].reason,"nonuniform-axial-force-needs-member-load-profile");
const missing=buildAxialForceMap({elements:[{id:"F",type:"frame3d"}]},{members:[]});
assert.equal(missing.complete,false);assert.equal(missing.rejected[0].reason,"missing-analysis-result");
assert.throws(()=>buildAxialForceMap(model,analysis,{relativeTolerance:-1}),/tolerance/);
assert.throws(()=>buildAxialForceMap(model,{members:[...analysis.members,{id:"F-T",axial_N:1}]}),/unique/);
function solveSingleMember(type,fx){
 const element=type==="frame3d"?{id:"M1",type,i:0,j:1,A:6000,E:200000,G:76923,Iy:8e8,Iz:1.2e9,J:1.6e9}:{id:"M1",type,i:0,j:1,A:6000,E:200000};
 const m={nodes:[{x:0,y:0,z:0},{x:3000,y:0,z:0}],elements:[element],restraints:[{node:0,dofs:[true,true,true,true,true,true]},{node:1,dofs:[false,true,true,false,false,false]}],loads:[{node:1,fx,fy:0,fz:0,mx:0,my:0,mz:0}]};
 return analyzeFrameTruss3D(m);
}
for(const type of ["frame3d","truss3d"]){
 const t=solveSingleMember(type,1000),c=solveSingleMember(type,-1000);
 const mappedT=buildAxialForceMap({elements:[{id:"M1",type}]},t),mappedC=buildAxialForceMap({elements:[{id:"M1",type}]},c);
 assert.equal(mappedT.complete,true);assert.equal(mappedC.complete,true);
 assert.ok(mappedT.axialForcesByElementId.M1>0,"positive axial load at the free end must map to tension");
 assert.ok(mappedC.axialForcesByElementId.M1<0,"negative axial load at the free end must map to compression");
 assert.ok(Math.abs(mappedT.axialForcesByElementId.M1-1000)<1e-6);
 assert.ok(Math.abs(mappedC.axialForcesByElementId.M1+1000)<1e-6);
}
console.log("3D solver axial-force mapping regression tests passed.");
