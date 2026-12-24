"use strict";
const assert=require("node:assert/strict");
const {buildSpatialEndWallWindLoads}=require("../js/greenhouse-spatial-model.js");
const nodes=[
 {x:0,y:0,z:0},
 {x:0,y:12000,z:0},
 {x:0,y:0,z:5000},
 {x:0,y:12000,z:5000},
 {x:0,y:6000,z:7400}
];
const elements=[
 {id:"X1-LEFT-ROOF",i:2,j:4,role:"transverse-topChord"},
 {id:"X1-RIGHT-ROOF",i:4,j:3,role:"transverse-topChord"}
];
const input={nodes,elements,geometry:{bays:1,spacing:5,width:12,eave:5,ridge:7.4},endWallWindLoads:{externalPressureKPa:1.2,internalPressureKPa:0.2,directionX:1,end:"start"}};
const loads=buildSpatialEndWallWindLoads(input);
assert.ok(loads.length>=3,"gable polygon should distribute load to its roof ridge and eave/base boundary nodes");
const totalFx=loads.reduce((s,l)=>s+l.fx,0);
const expectedArea=12*5+12*(7.4-5)/2;
const expectedForce=1.0*expectedArea*1000;
assert.ok(Math.abs(totalFx-expectedForce)<1e-7,"wind resultant must include the triangular gable area");
const centroid=loads[0].loadAudit.centroidM;
assert.ok(Math.abs(loads[0].loadAudit.wallAreaM2-expectedArea)<1e-9);
const momentY=loads.reduce((s,l)=>s+nodes[l.node].z*l.fx,0);
const momentZ=loads.reduce((s,l)=>s-nodes[l.node].y*l.fx,0);
assert.ok(Math.abs(momentY-totalFx*centroid.z*1000)<1e-6,"resultant moment about global Y must match the reported pressure centroid");
assert.ok(Math.abs(momentZ+totalFx*centroid.y*1000)<1e-6,"resultant moment about global Z must match the reported pressure centroid");
assert.equal(buildSpatialEndWallWindLoads({...input,endWallWindLoads:{externalPressureKPa:0,internalPressureKPa:0,directionX:1,end:"start"}}).length,0);
assert.throws(()=>buildSpatialEndWallWindLoads({...input,endWallWindLoads:{pressureKPa:1,externalPressureKPa:1,internalPressureKPa:0,directionX:1,end:"start"}}),/هم‌زمان/);
console.log("Spatial end-wall wind load regression tests passed (gable area, resultant, centroid moments, zero pressure and duplicate-pressure guard).");
