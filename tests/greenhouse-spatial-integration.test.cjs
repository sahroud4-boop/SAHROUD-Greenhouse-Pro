"use strict";
const assert=require("node:assert/strict");
const {buildAndAnalyze}=require("../js/greenhouse-spatial-integration.js");
const base={
 geometry:{lengthM:20,baySpacingM:5,widthM:12,eaveHeightM:5,ridgeHeightM:7.4,columnEmbedmentM:.65,transverseTrussPanels:4,bracedBays:[0,3]},
 sections:{
  column:{A:6000,E:200000,G:76923,Iy:8e8,Iz:8e8,J:1.6e9},
  chord:{A:1200,E:200000},web:{A:800,E:200000},
  longitudinalRail:{A:1500,E:200000},longitudinalBrace:{A:500,E:200000},
  longitudinalPurlin:{A:900,E:200000},longitudinalBottomTie:{A:700,E:200000}
 }
};
const built=buildAndAnalyze(base);
assert.equal(built.model.modelType,"sahroud-greenhouse-spatial-frame-truss-3d");
assert.ok(built.topology.nodes>0&&built.topology.elements>0);
assert.ok(built.topology.frame3d>0&&built.topology.truss3d>0);
assert.equal(built.checks.modelBuilt,true);
assert.equal(built.checks.analysisCompleted,true);
assert.equal(built.checks.codeComplianceVerified,false);
assert.equal(built.checks.designApproval,false);
assert.ok(built.analysis.equilibrium&&built.analysis.equilibrium.passed,"unloaded integrated model must satisfy global equilibrium");
assert.equal(built.analysis.members.length,built.model.elements.length);
const ridgeNode=built.model.nodes.findIndex(p=>Math.abs(p.x)<1e-8&&Math.abs(p.y-6000)<1e-8&&Math.abs(p.z-7400)<1e-8);
assert.ok(ridgeNode>=0,"the expected ridge node must exist in the shared spatial topology");
const loaded=buildAndAnalyze({...base,loads:[{node:ridgeNode,fx:0,fy:0,fz:-1000,caseKey:"G"}]});
assert.equal(loaded.model.loads.length,1);
assert.ok(loaded.analysis.displacements.some(d=>Math.abs(d.value)>1e-12),"the applied nodal load must produce a nonzero response");
assert.ok(loaded.analysis.equilibrium.passed,"loaded integrated model must satisfy six-component global equilibrium");
const irregular=buildAndAnalyze({
 ...base,
 geometry:{...base.geometry,baySpacingM:6,frameStationsM:[0,6,12,18,20]},
 roofLoads:{verticalPressureKPa:2,verticalCaseKey:"S"},
 wallWindLoads:{pressureKPa:1,wall:"left",directionY:1}
});
assert.deepEqual(Array.from(irregular.model.geometry.frameStationsM),[0,6,12,18,20]);
assert.equal(irregular.topology.nodes>0,true);
assert.equal(irregular.model.memberLoads.length,5,"sidewall wind must be distributed to the five actual frame stations");
assert.deepEqual(irregular.model.memberLoads.map(l=>l.loadAudit.tributaryWidthM),[3,6,6,4,1]);
assert.ok(Math.abs(irregular.model.loads.reduce((sum,l)=>sum+l.fz,0)+480000)<1e-6,"irregular frame stations must preserve the total roof gravity resultant");
assert.ok(irregular.analysis.displacements.some(d=>Math.abs(d.value)>1e-12),"irregular loaded model must produce a structural response");
assert.ok(irregular.analysis.equilibrium.passed,"irregular loaded model must satisfy global six-component equilibrium");
assert.equal(irregular.checks.designApproval,false);
const invalid=()=>buildAndAnalyze({...base,sections:{...base.sections,column:{A:6000,E:200000,G:76923,Iy:8e8,Iz:8e8}}});
assert.throws(invalid,/ثابت پیچشی J/);
console.log("Greenhouse spatial model-to-solver integration regression tests passed.");
