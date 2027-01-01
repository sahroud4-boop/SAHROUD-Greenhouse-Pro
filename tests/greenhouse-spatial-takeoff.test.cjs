"use strict";
const assert=require("node:assert/strict");
const {buildGreenhouseSpatialModel}=require("../js/greenhouse-spatial-model.js");
const {buildSpatialModelTakeoff}=require("../js/greenhouse-spatial-takeoff.js");
const input={
 geometry:{lengthM:20,baySpacingM:5,widthM:12,eaveHeightM:5,ridgeHeightM:7.4,columnEmbedmentM:.65,transverseTrussPanels:4,bracedBays:[0,3]},
 sections:{
  column:{A:6000,E:200000,G:76923,Iy:8e8,Iz:8e8,J:1.6e9,section:"COL"},
  chord:{A:1200,E:200000,section:"CHORD"},
  web:{A:800,E:200000,section:"WEB"},
  longitudinalRail:{A:1500,E:200000,section:"RAIL"},
  longitudinalBrace:{A:500,E:200000,section:"BRACE"},
  longitudinalPurlin:{A:900,E:200000,section:"PURLIN"},
  longitudinalBottomTie:{A:700,E:200000,section:"TIE"}
 }
};
const {model}=buildGreenhouseSpatialModel(input);
const unknown=buildSpatialModelTakeoff(model);
assert.equal(unknown.source,"spatial-model-elements");
assert.equal(unknown.elementCount,model.elements.length);
assert.equal(unknown.groupedMemberCount,model.elements.length);
assert.equal(unknown.duplicateCountingCheck.passed,true);
assert.equal(unknown.duplicateCountingCheck.uniqueElementIds,model.elements.length);
assert.equal(unknown.totalWeightKg,null,"weight must remain unavailable without explicit unit mass");
assert.ok(unknown.missingMassSections.length>0);
assert.ok(unknown.totalLengthM>0);
const columnEmbedded=unknown.members.find(m=>m.sectionKey==="column"&&m.segment==="embedded");
const columnExposed=unknown.members.find(m=>m.sectionKey==="column"&&m.segment==="exposed");
assert.ok(columnEmbedded&&columnExposed,"embedded and exposed column segments must remain separately traceable");
assert.equal(columnEmbedded.count,10);
assert.equal(columnExposed.count,10);
assert.ok(Math.abs(columnEmbedded.totalLengthM-6.5)<1e-9);
assert.ok(Math.abs(columnExposed.totalLengthM-50)<1e-9);
const masses={column:40,chord:25,web:12,longitudinalRail:18,longitudinalBrace:8,longitudinalPurlin:14,longitudinalBottomTie:10};
const calculated=buildSpatialModelTakeoff(model,{massPerMBySectionKey:masses});
assert.equal(calculated.missingMassSections.length,0);
assert.equal(calculated.weightStatus,"calculated-from-explicit-unit-mass");
assert.ok(calculated.totalWeightKg>0);
assert.ok(Math.abs(calculated.totalWeightKg-calculated.members.reduce((s,m)=>s+m.totalLengthM*m.massPerM,0))<1e-9);
assert.equal(calculated.members.reduce((s,m)=>s+m.memberIds.length,0),model.elements.length);
assert.ok(calculated.members.some(m=>m.role==="transverse-topChord"&&m.sectionKey==="chord"));
assert.ok(calculated.members.some(m=>m.role==="transverse-diagonals"&&m.sectionKey==="web"));
assert.ok(calculated.members.some(m=>m.role==="roof-plane-panel-brace-left"&&m.sectionKey==="longitudinalBrace")||calculated.members.some(m=>m.role.startsWith("roof-plane-panel-brace-")));
assert.ok(calculated.members.some(m=>m.role==="longitudinal-roof-purlin"&&m.sectionKey==="longitudinalPurlin"));
assert.throws(()=>buildSpatialModelTakeoff(model,{massPerMBySectionKey:{column:0}}),/مثبت/);
assert.throws(()=>buildSpatialModelTakeoff({...model,elements:[...model.elements,model.elements[0]]}),/شناسه عضو تکراری/);
assert.throws(()=>buildSpatialModelTakeoff({...model,elements:[{...model.elements[0],sectionKey:""}]}),/کلید مقطع/);
console.log("Spatial model-derived member takeoff tests passed.");
