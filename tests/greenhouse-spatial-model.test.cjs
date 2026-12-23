"use strict";
const assert=require("node:assert/strict");
const {buildGreenhouseSpatialModel}=require("../js/greenhouse-spatial-model.js");
const built=buildGreenhouseSpatialModel({
 geometry:{lengthM:20,baySpacingM:5,widthM:12,eaveHeightM:5,ridgeHeightM:7.4,columnEmbedmentM:0.65,transverseTrussPanels:4,roofProfileType:"gable"},
 sections:{
  column:{A:6000,E:200000,G:76923,Iy:8e8,Iz:8e8,J:1.6e9,section:"COLUMN-TEST"},
  chord:{A:1200,E:200000,section:"CHORD-TEST"},
  web:{A:800,E:200000,section:"WEB-TEST"},
  longitudinalRail:{A:1500,E:200000,section:"RAIL-TEST"},
  longitudinalBrace:{A:500,E:200000,section:"BRACE-TEST"},
  longitudinalPurlin:{A:900,E:200000,section:"PURLIN-TEST"},
  longitudinalBottomTie:{A:700,E:200000,section:"BOTTOM-TIE-TEST"}
 }
});
const {model,topology,checks}=built;
assert.equal(model.modelType,"sahroud-greenhouse-spatial-frame-truss-3d");
assert.equal(model.geometry.bays,4);
assert.equal(model.geometry.stations,5);
assert.equal(topology.longitudinalMembers,28);
assert.equal(topology.frame3d,20);
assert.equal(topology.transverseMembers,65);
assert.equal(topology.truss3d,113);
assert.equal(topology.elements,133);
assert.equal(model.elements.filter(e=>e.role==="longitudinal-roof-purlin").length,8);
assert.equal(model.elements.filter(e=>e.role==="longitudinal-bottom-chord-tie").length,12);
assert.equal(topology.belowGround,10);
assert.equal(topology.aboveGround,10);
assert.equal(model.restraints.length,10);
assert.equal(model.restraints.every(r=>r.dofs.length===6&&r.dofs.every(Boolean)),true);
assert.equal(checks.sharedEaveAndRidgeNodesMerged,true);
assert.equal(checks.groundlineNodesConnectBracing,true);
assert.equal(checks.allElementEdgesUnique,true);
assert.equal(checks.allMemberLengthsPositive,true);
assert.equal(model.checks.columnSplitAtGroundline,true);
assert.equal(model.checks.designApproval,false);
for(const node of model.nodes){
 assert.ok([node.x,node.y,node.z].every(Number.isFinite));
}
const groundline=model.nodes.filter(n=>Math.abs(n.z)<1e-8);
assert.ok(groundline.some(n=>Math.abs(n.y)<1e-8));
assert.ok(groundline.some(n=>Math.abs(n.y-12000)<1e-8));
const embedded=model.nodes.filter(n=>Math.abs(n.z+650)<1e-8);
assert.equal(embedded.length,10);
const bracing=model.elements.filter(e=>String(e.role).includes("brace"));
assert.equal(bracing.length,16);
assert.ok(bracing.every(e=>e.type==="truss3d"&&e.behavior==="axial-only"));
assert.throws(()=>buildGreenhouseSpatialModel({
 geometry:{lengthM:21,baySpacingM:5,widthM:12,eaveHeightM:5,ridgeHeightM:7.4,columnEmbedmentM:.65},
 sections:{column:{A:1,E:1,G:1,I:1,J:1},chord:{A:1,E:1},web:{A:1,E:1},longitudinalRail:{A:1,E:1},longitudinalBrace:{A:1,E:1},longitudinalPurlin:{A:1,E:1},longitudinalBottomTie:{A:1,E:1}}
}),/مضرب صحیح/);

const loaded=buildGreenhouseSpatialModel({
 geometry:{lengthM:20,baySpacingM:5,widthM:12,eaveHeightM:5,ridgeHeightM:7.4,columnEmbedmentM:.65,transverseTrussPanels:4},
 sections:{
  column:{A:6000,E:200000,G:76923,Iy:8e8,Iz:8e8,J:1.6e9},
  chord:{A:1200,E:200000},web:{A:800,E:200000},
  longitudinalRail:{A:1500,E:200000},longitudinalBrace:{A:500,E:200000},
  longitudinalPurlin:{A:900,E:200000},longitudinalBottomTie:{A:700,E:200000}
 },
 loads:[{node:0,fx:100,fy:0,fz:-250,mx:0,my:0,mz:0}]
});
assert.deepEqual(loaded.model.loads,[{node:0,fx:100,fy:0,fz:-250,mx:0,my:0,mz:0}]);
assert.throws(()=>buildGreenhouseSpatialModel({
 geometry:{lengthM:20,baySpacingM:5,widthM:12,eaveHeightM:5,ridgeHeightM:7.4,columnEmbedmentM:.65},
 sections:{
  column:{A:6000,E:200000,G:76923,Iy:8e8,Iz:8e8,J:1.6e9},
  chord:{A:1200,E:200000},web:{A:800,E:200000},
  longitudinalRail:{A:1500,E:200000},longitudinalBrace:{A:500,E:200000},
  longitudinalPurlin:{A:900,E:200000},longitudinalBottomTie:{A:700,E:200000}
 },
 loads:[{node:999,fz:-1}]
}),/شماره گره بار فضایی نامعتبر/);
assert.throws(()=>buildGreenhouseSpatialModel({
 geometry:{lengthM:20,baySpacingM:5,widthM:12,eaveHeightM:5,ridgeHeightM:7.4,columnEmbedmentM:.65},
 sections:{
  column:{A:6000,E:200000,G:76923,Iy:8e8,Iz:8e8,J:1.6e9},
  chord:{A:1200,E:200000},web:{A:800,E:200000},
  longitudinalRail:{A:1500,E:200000},longitudinalBrace:{A:500,E:200000},
  longitudinalPurlin:{A:900,E:200000},longitudinalBottomTie:{A:700,E:200000}
 },
 loads:[{node:0,fz:NaN}]
}),/مولفه‌های بار فضایی باید متناهی/);

console.log("Greenhouse integrated 3D spatial model topology tests passed.");
