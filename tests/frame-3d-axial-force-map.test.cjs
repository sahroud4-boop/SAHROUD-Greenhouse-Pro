"use strict";
const assert=require("node:assert/strict");
const {buildAxialForceMap}=require("../js/frame-3d-axial-force-map.js");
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
console.log("3D solver axial-force mapping regression tests passed.");
