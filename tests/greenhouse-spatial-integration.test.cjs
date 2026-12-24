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
const invalid=()=>buildAndAnalyze({...base,sections:{...base.sections,column:{A:6000,E:200000,G:76923,Iy:8e8,Iz:8e8}}});
assert.throws(invalid,/ثابت پیچشی J/);
console.log("Greenhouse spatial model-to-solver integration regression tests passed.");
