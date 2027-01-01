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
assert.equal(topology.truss3d,145);
assert.equal(topology.elements,165);
assert.equal(model.elements.filter(e=>e.role==="longitudinal-roof-purlin").length,8);
assert.equal(model.elements.filter(e=>e.role==="longitudinal-bottom-chord-tie").length,12);
assert.equal(topology.belowGround,10);
assert.equal(topology.aboveGround,10);
const embeddedColumns=model.elements.filter(e=>e.role==="column"&&e.segment==="embedded");
const exposedColumns=model.elements.filter(e=>e.role==="column"&&e.segment==="exposed");
assert.equal(embeddedColumns.length,10);
assert.equal(exposedColumns.length,10);
assert.ok(embeddedColumns.every(e=>Math.abs(model.nodes[e.j].z-model.nodes[e.i].z-650)<1e-8));
assert.ok(exposedColumns.every(e=>Math.abs(model.nodes[e.j].z-model.nodes[e.i].z-5000)<1e-8));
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
assert.equal(bracing.length,48);
assert.equal(topology.roofPlanePanelBraces,16);
assert.equal(topology.bottomPlaneBraces,16);
assert.equal(model.elements.filter(e=>e.role==="roof-plane-panel-brace-left"||e.role==="roof-plane-panel-brace-right").length,16);
assert.equal(model.elements.filter(e=>e.role==="bottom-plane-longitudinal-brace").length,16);
assert.ok(bracing.every(e=>e.type==="truss3d"&&e.behavior==="axial-only"));
assert.throws(()=>buildGreenhouseSpatialModel({
 geometry:{lengthM:21,baySpacingM:5,widthM:12,eaveHeightM:5,ridgeHeightM:7.4,columnEmbedmentM:.65},
 sections:{column:{A:1,E:1,G:1,I:1,J:1},chord:{A:1,E:1},web:{A:1,E:1},longitudinalRail:{A:1,E:1},longitudinalBrace:{A:1,E:1},longitudinalPurlin:{A:1,E:1},longitudinalBottomTie:{A:1,E:1}}
}),/مختصات دقیق قاب‌ها/);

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


const roofLoaded=buildGreenhouseSpatialModel({
 geometry:{lengthM:20,baySpacingM:5,widthM:12,eaveHeightM:5,ridgeHeightM:7.4,columnEmbedmentM:.65,transverseTrussPanels:4},
 sections:{
  column:{A:6000,E:200000,G:76923,Iy:8e8,Iz:8e8,J:1.6e9},
  chord:{A:1200,E:200000},web:{A:800,E:200000},
  longitudinalRail:{A:1500,E:200000},longitudinalBrace:{A:500,E:200000},
  longitudinalPurlin:{A:900,E:200000},longitudinalBottomTie:{A:700,E:200000}
 },
 roofLoads:{verticalPressureKPa:2,verticalCaseKey:"S"}
});
const roofSum=roofLoaded.model.loads.reduce((a,l)=>({fy:a.fy+l.fy,fz:a.fz+l.fz}),{fy:0,fz:0});
assert.ok(Math.abs(roofSum.fy)<1e-7);
assert.ok(Math.abs(roofSum.fz+480000)<1e-6);
assert.equal(roofLoaded.model.checks.roofAndWallLoadsTransferred,true);
const stationVertical=Array.from({length:5},(_,station)=>roofLoaded.model.loads
 .filter(l=>Math.abs(roofLoaded.model.nodes[l.node].x-station*5000)<1e-8)
 .reduce((sum,l)=>sum+l.fz,0));
assert.deepEqual(stationVertical,[-60000,-120000,-120000,-120000,-60000]);
assert.ok(roofLoaded.model.loads.every(l=>l.caseKey==="S"));
const normalLoaded=buildGreenhouseSpatialModel({
 geometry:{lengthM:20,baySpacingM:5,widthM:12,eaveHeightM:5,ridgeHeightM:7.4,columnEmbedmentM:.65,transverseTrussPanels:4},
 sections:{
  column:{A:6000,E:200000,G:76923,Iy:8e8,Iz:8e8,J:1.6e9},
  chord:{A:1200,E:200000},web:{A:800,E:200000},
  longitudinalRail:{A:1500,E:200000},longitudinalBrace:{A:500,E:200000},
  longitudinalPurlin:{A:900,E:200000},longitudinalBottomTie:{A:700,E:200000}
 },
 roofLoads:{normalPressureKPa:2}
});
const normalSum=normalLoaded.model.loads.reduce((a,l)=>({fy:a.fy+l.fy,fz:a.fz+l.fz}),{fy:0,fz:0});
assert.ok(Math.abs(normalSum.fy)<1e-6);
assert.ok(normalSum.fz<0);
assert.ok(normalLoaded.model.loads.every(l=>l.caseKey==="W"));
const netNormalLoaded=buildGreenhouseSpatialModel({
 geometry:{lengthM:20,baySpacingM:5,widthM:12,eaveHeightM:5,ridgeHeightM:7.4,columnEmbedmentM:.65,transverseTrussPanels:4},
 sections:{
  column:{A:6000,E:200000,G:76923,Iy:8e8,Iz:8e8,J:1.6e9},
  chord:{A:1200,E:200000},web:{A:800,E:200000},
  longitudinalRail:{A:1500,E:200000},longitudinalBrace:{A:500,E:200000},
  longitudinalPurlin:{A:900,E:200000},longitudinalBottomTie:{A:700,E:200000}
 },
 roofLoads:{externalNormalPressureKPa:2,internalPressureKPa:1}
});
const netNormalSum=netNormalLoaded.model.loads.reduce((a,l)=>({fy:a.fy+l.fy,fz:a.fz+l.fz}),{fy:0,fz:0});
assert.ok(Math.abs(netNormalSum.fy)<1e-6);
assert.ok(Math.abs(netNormalSum.fz-normalSum.fz/2)<1e-6);
assert.ok(netNormalLoaded.model.loads.every(l=>l.loadAudit.components.every(component=>component.externalNormalPressureKPa===2&&component.internalPressureKPa===1)));
assert.throws(()=>buildGreenhouseSpatialModel({
 geometry:{lengthM:20,baySpacingM:5,widthM:12,eaveHeightM:5,ridgeHeightM:7.4,columnEmbedmentM:.65},
 sections:{
  column:{A:6000,E:200000,G:76923,Iy:8e8,Iz:8e8,J:1.6e9},
  chord:{A:1200,E:200000},web:{A:800,E:200000},
  longitudinalRail:{A:1500,E:200000},longitudinalBrace:{A:500,E:200000},
  longitudinalPurlin:{A:900,E:200000},longitudinalBottomTie:{A:700,E:200000}
 },
 roofLoads:{normalPressureKPa:2,internalPressureKPa:1}
}),/فشار نرمال قدیمی را با فشار خارجی\/داخلی/);

assert.throws(()=>buildGreenhouseSpatialModel({
 geometry:{lengthM:20,baySpacingM:5,widthM:12,eaveHeightM:5,ridgeHeightM:7.4,columnEmbedmentM:.65},
 sections:{
  column:{A:6000,E:200000,G:76923,Iy:8e8,Iz:8e8,J:1.6e9},
  chord:{A:1200,E:200000},web:{A:800,E:200000},
  longitudinalRail:{A:1500,E:200000},longitudinalBrace:{A:500,E:200000},
  longitudinalPurlin:{A:900,E:200000},longitudinalBottomTie:{A:700,E:200000}
 },
 roofLoads:{verticalPressureKPa:2}
}),/حالت بار G\/S\/Q را صریح/);


const windLoaded=buildGreenhouseSpatialModel({
 geometry:{lengthM:20,baySpacingM:5,widthM:12,eaveHeightM:5,ridgeHeightM:7.4,columnEmbedmentM:.65,transverseTrussPanels:4},
 sections:{
  column:{A:6000,E:200000,G:76923,Iy:8e8,Iz:8e8,J:1.6e9},
  chord:{A:1200,E:200000},web:{A:800,E:200000},
  longitudinalRail:{A:1500,E:200000},longitudinalBrace:{A:500,E:200000},
  longitudinalPurlin:{A:900,E:200000},longitudinalBottomTie:{A:700,E:200000}
 },
 wallWindLoads:{pressureKPa:1,wall:"left",directionY:1}
});
assert.equal(windLoaded.model.loads.length,0,"sidewall wind must not be duplicated as nodal loads");
assert.equal(windLoaded.model.memberLoads.length,5);
const windResultant=windLoaded.model.memberLoads.reduce((sum,load)=>sum+load.loadAudit.resultantN.fy,0);
assert.ok(Math.abs(windResultant-100000)<1e-7);
assert.ok(windLoaded.model.memberLoads.every(load=>load.caseKey==="W"&&load.qx===0&&load.qy===0));
assert.deepEqual(windLoaded.model.memberLoads.map(load=>load.qz),[2.5,5,5,5,2.5]);
assert.deepEqual(windLoaded.model.memberLoads.map(load=>load.loadAudit.tributaryWidthM),[2.5,5,5,5,2.5]);
assert.ok(windLoaded.model.memberLoads.every(load=>load.loadAudit.source==="sidewall-wind-distributed-frame-load"));
assert.equal(windLoaded.model.checks.roofAndWallLoadsTransferred,true);
const endWallLoaded=buildGreenhouseSpatialModel({
 geometry:{lengthM:20,baySpacingM:5,widthM:12,eaveHeightM:5,ridgeHeightM:7.4,columnEmbedmentM:.65,transverseTrussPanels:4},
 sections:{
  column:{A:6000,E:200000,G:76923,Iy:8e8,Iz:8e8,J:1.6e9},
  chord:{A:1200,E:200000},web:{A:800,E:200000},
  longitudinalRail:{A:1500,E:200000},longitudinalBrace:{A:500,E:200000},
  longitudinalPurlin:{A:900,E:200000},longitudinalBottomTie:{A:700,E:200000}
 },
 endWallWindLoads:{pressureKPa:1,end:"start",directionX:1}
});
const endWallLoads=endWallLoaded.model.loads;
assert.ok(endWallLoads.length>0);
assert.ok(endWallLoads.every(load=>load.caseKey==="W"&&load.fy===0&&load.fz===0));
assert.ok(endWallLoads.every(load=>Math.abs(endWallLoaded.model.nodes[load.node].x)<1e-8));
assert.ok(Math.abs(endWallLoads.reduce((sum,load)=>sum+load.fx,0)-74400)<1e-6);
assert.ok(Math.abs(endWallLoads.reduce((sum,load)=>sum+load.loadAudit.tributaryAreaM2,0)-74.4)<1e-8);
// The lumped boundary-node forces must preserve the polygon's global
// first moments, not merely its total resultant.
const endWallForce=endWallLoads.reduce((sum,load)=>sum+load.fx,0);
const endWallMomentY=endWallLoads.reduce((sum,load)=>sum+endWallLoaded.model.nodes[load.node].z*load.fx,0);
const endWallMomentZ=endWallLoads.reduce((sum,load)=>sum-endWallLoaded.model.nodes[load.node].y*load.fx,0);
const endWallCentroid=endWallLoads[0].loadAudit.centroidM;
assert.ok(Math.abs(endWallMomentY-endWallCentroid.z*1000*endWallForce)<1e-5);
assert.ok(Math.abs(endWallMomentZ+endWallCentroid.y*1000*endWallForce)<1e-5);
assert.equal(endWallLoaded.model.checks.roofAndWallLoadsTransferred,true);
const netWallLoaded=buildGreenhouseSpatialModel({
 geometry:{lengthM:20,baySpacingM:5,widthM:12,eaveHeightM:5,ridgeHeightM:7.4,columnEmbedmentM:.65,transverseTrussPanels:4},
 sections:{
  column:{A:6000,E:200000,G:76923,Iy:8e8,Iz:8e8,J:1.6e9},
  chord:{A:1200,E:200000},web:{A:800,E:200000},
  longitudinalRail:{A:1500,E:200000},longitudinalBrace:{A:500,E:200000},
  longitudinalPurlin:{A:900,E:200000},longitudinalBottomTie:{A:700,E:200000}
 },
 wallWindLoads:{externalPressureKPa:1,internalPressureKPa:.4,wall:"left",directionY:1}
});
const netWallResultant=netWallLoaded.model.memberLoads.reduce((sum,load)=>sum+load.loadAudit.resultantN.fy,0);
assert.ok(Math.abs(netWallResultant-60000)<1e-6);
assert.ok(netWallLoaded.model.memberLoads.every(load=>load.loadAudit.externalPressureKPa===1&&load.loadAudit.internalPressureKPa===.4));
assert.equal(netWallLoaded.model.loads.length,0,"net sidewall wind must remain member-only");
const netEndWallLoaded=buildGreenhouseSpatialModel({
 geometry:{lengthM:20,baySpacingM:5,widthM:12,eaveHeightM:5,ridgeHeightM:7.4,columnEmbedmentM:.65,transverseTrussPanels:4},
 sections:{
  column:{A:6000,E:200000,G:76923,Iy:8e8,Iz:8e8,J:1.6e9},
  chord:{A:1200,E:200000},web:{A:800,E:200000},
  longitudinalRail:{A:1500,E:200000},longitudinalBrace:{A:500,E:200000},
  longitudinalPurlin:{A:900,E:200000},longitudinalBottomTie:{A:700,E:200000}
 },
 endWallWindLoads:{externalPressureKPa:2,internalPressureKPa:.5,end:"start",directionX:1}
});
const netEndWallSum=netEndWallLoaded.model.loads.reduce((sum,load)=>sum+load.fx,0);
assert.ok(Math.abs(netEndWallSum-111600)<1e-6);
assert.ok(netEndWallLoaded.model.loads.every(load=>load.loadAudit.externalPressureKPa===2&&load.loadAudit.internalPressureKPa===.5));
const reverseEndWallLoaded=buildGreenhouseSpatialModel({
 geometry:{lengthM:20,baySpacingM:5,widthM:12,eaveHeightM:5,ridgeHeightM:7.4,columnEmbedmentM:.65,transverseTrussPanels:4},
 sections:{
  column:{A:6000,E:200000,G:76923,Iy:8e8,Iz:8e8,J:1.6e9},
  chord:{A:1200,E:200000},web:{A:800,E:200000},
  longitudinalRail:{A:1500,E:200000},longitudinalBrace:{A:500,E:200000},
  longitudinalPurlin:{A:900,E:200000},longitudinalBottomTie:{A:700,E:200000}
 },
 endWallWindLoads:{externalPressureKPa:1,internalPressureKPa:2,end:"end",directionX:-1}
});
const reverseEndWallSum=reverseEndWallLoaded.model.loads.reduce((sum,load)=>sum+load.fx,0);
assert.ok(Math.abs(reverseEndWallSum-74400)<1e-6);
assert.ok(reverseEndWallLoaded.model.loads.every(load=>Math.abs(reverseEndWallLoaded.model.nodes[load.node].x-20000)<1e-8));
assert.ok(reverseEndWallLoaded.model.loads.every(load=>load.loadAudit.pressureKPa===-1));

assert.throws(()=>buildGreenhouseSpatialModel({
 geometry:{lengthM:20,baySpacingM:5,widthM:12,eaveHeightM:5,ridgeHeightM:7.4,columnEmbedmentM:.65,transverseTrussPanels:4},
 sections:{
  column:{A:6000,E:200000,G:76923,Iy:8e8,Iz:8e8,J:1.6e9},
  chord:{A:1200,E:200000},web:{A:800,E:200000},
  longitudinalRail:{A:1500,E:200000},longitudinalBrace:{A:500,E:200000},
  longitudinalPurlin:{A:900,E:200000},longitudinalBottomTie:{A:700,E:200000}
 },
 endWallWindLoads:{pressureKPa:1,directionX:1}
}),/انتهای گلخانه باید به‌صورت مستقل/);

assert.throws(()=>buildGreenhouseSpatialModel({
 geometry:{lengthM:20,baySpacingM:5,widthM:12,eaveHeightM:5,ridgeHeightM:7.4,columnEmbedmentM:.65,transverseTrussPanels:4},
 sections:{
  column:{A:6000,E:200000,G:76923,Iy:8e8,Iz:8e8,J:1.6e9},
  chord:{A:1200,E:200000},web:{A:800,E:200000},
  longitudinalRail:{A:1500,E:200000},longitudinalBrace:{A:500,E:200000},
  longitudinalPurlin:{A:900,E:200000},longitudinalBottomTie:{A:700,E:200000}
 },
 wallWindLoads:{pressureKPa:1,directionY:1}
}),/سطح دیوار باید به‌صورت مستقل/);
assert.throws(()=>buildGreenhouseSpatialModel({
 geometry:{lengthM:20,baySpacingM:5,widthM:12,eaveHeightM:5,ridgeHeightM:7.4,columnEmbedmentM:.65,transverseTrussPanels:4},
 sections:{
  column:{A:6000,E:200000,G:76923,Iy:8e8,Iz:8e8,J:1.6e9},
  chord:{A:1200,E:200000},web:{A:800,E:200000},
  longitudinalRail:{A:1500,E:200000},longitudinalBrace:{A:500,E:200000},
  longitudinalPurlin:{A:900,E:200000},longitudinalBottomTie:{A:700,E:200000}
 },
 wallWindLoads:{pressureKPa:1,wall:"left",directionY:0}
}),/جهت باد در محور عرضی/);


const irregular=buildGreenhouseSpatialModel({
 geometry:{lengthM:20,baySpacingM:6,frameStationsM:[0,6,12,18,20],widthM:12,eaveHeightM:5,ridgeHeightM:7.4,columnEmbedmentM:.65,transverseTrussPanels:4},
 sections:{
  column:{A:6000,E:200000,G:76923,Iy:8e8,Iz:8e8,J:1.6e9},
  chord:{A:1200,E:200000},web:{A:800,E:200000},
  longitudinalRail:{A:1500,E:200000},longitudinalBrace:{A:500,E:200000},
  longitudinalPurlin:{A:900,E:200000},longitudinalBottomTie:{A:700,E:200000}
 },
 roofLoads:{verticalPressureKPa:2,verticalCaseKey:"S"},
 wallWindLoads:{pressureKPa:1,wall:"left",directionY:1}
});
assert.deepEqual(irregular.model.geometry.frameStationsM,[0,6,12,18,20]);
assert.equal(irregular.model.geometry.bays,4);
assert.ok(irregular.model.nodes.some(n=>Math.abs(n.x-20000)<1e-8));
assert.deepEqual(irregular.longitudinal.bracedBays,[0,3]);
assert.deepEqual(irregular.longitudinal.nodes.filter(n=>n.role==="ridge").map(n=>n.x),[0,6000,12000,18000,20000]);
assert.deepEqual(irregular.model.memberLoads.map(l=>l.loadAudit.tributaryWidthM),[3,6,6,4,1]);
const irregularRoofByStation=[0,6000,12000,18000,20000].map(x=>irregular.model.loads
 .filter(l=>Math.abs(irregular.model.nodes[l.node].x-x)<1e-8).reduce((sum,l)=>sum+l.fz,0));
assert.deepEqual(irregularRoofByStation,[-72000,-144000,-144000,-96000,-24000]);
assert.ok(Math.abs(irregular.model.loads.reduce((sum,l)=>sum+l.fz,0)+480000)<1e-6);
assert.throws(()=>buildGreenhouseSpatialModel({
 geometry:{lengthM:20,baySpacingM:6,frameStationsM:[0,6,6,20],widthM:12,eaveHeightM:5,ridgeHeightM:7.4,columnEmbedmentM:.65},
 sections:{column:{A:1,E:1,G:1,Iy:1,Iz:1,J:1},chord:{A:1,E:1},web:{A:1,E:1},longitudinalRail:{A:1,E:1},longitudinalBrace:{A:1,E:1},longitudinalPurlin:{A:1,E:1},longitudinalBottomTie:{A:1,E:1}}
}),/اکیداً صعودی/);
assert.throws(()=>buildGreenhouseSpatialModel({
 geometry:{lengthM:20,baySpacingM:6,frameStationsM:[0,6,12,18,21],widthM:12,eaveHeightM:5,ridgeHeightM:7.4,columnEmbedmentM:.65},
 sections:{column:{A:1,E:1,G:1,Iy:1,Iz:1,J:1},chord:{A:1,E:1},web:{A:1,E:1},longitudinalRail:{A:1,E:1},longitudinalBrace:{A:1,E:1},longitudinalPurlin:{A:1,E:1},longitudinalBottomTie:{A:1,E:1}}
}),/آخرین مختصات قاب/);
console.log("Greenhouse integrated 3D spatial model topology, uniform and irregular frame station load-transfer tests passed.");
