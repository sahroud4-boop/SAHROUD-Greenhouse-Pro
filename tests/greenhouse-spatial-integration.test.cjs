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
assert.equal(built.checks.secondOrderEffects,false,"linear integrated analysis must not claim P-Delta/P-delta coverage");
assert.equal(built.checks.bucklingChecks,false,"integrated analysis must not claim member buckling checks");
assert.equal(built.checks.connectionChecks,false);
assert.equal(built.checks.foundationChecks,false);
assert.ok(built.analysis.equilibrium&&built.analysis.equilibrium.passed,"unloaded integrated model must satisfy global equilibrium");
assert.equal(built.analysis.members.length,built.model.elements.length);
assert.equal(built.model.sectionCatalog.column.A,6000,"model must retain the selected column section properties");
assert.equal(built.model.elements.find(e=>e.role==="column").sectionKey,"column","column elements must identify their assigned section family");
assert.equal(built.model.elements.find(e=>e.role==="transverse-topChord").sectionKey,"chord","top chords must identify the chord section family");
assert.ok(built.model.elements.some(e=>(e.role==="transverse-verticals"||e.role==="transverse-diagonals")&&e.sectionKey==="web"),"transverse vertical and diagonal web members must identify the web section family");
assert.ok(built.model.elements.filter(e=>e.role==="longitudinal-roof-purlin").every(e=>e.sectionKey==="longitudinalPurlin"),"roof purlins must retain their section-family provenance");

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
assert.ok(Math.abs(irregular.analysis.equilibrium.support.fy+100000)<1e-5,"fixed-base reactions must balance the full distributed sidewall wind resultant");
assert.ok(Math.abs(irregular.analysis.equilibrium.support.fz-480000)<1e-5,"fixed-base reactions must balance the roof gravity resultant");
for(const component of ["fx","fy","fz","mx","my","mz"]){
 assert.ok(irregular.analysis.equilibrium.relative[component]<=irregular.analysis.equilibrium.tolerance,"relative global equilibrium residual must remain within solver tolerance for "+component);
}
assert.deepEqual(irregular.model.memberLoads.map(load=>load.loadAudit.tributaryWidthM),[3,6,6,4,1]);
for(const load of irregular.model.memberLoads){
 const result=irregular.analysis.members.find(member=>member.id===load.elementId);
 assert.ok(result&&result.memberLoad,"distributed sidewall wind must be applied to its exposed frame column");
 assert.ok(Math.abs(result.memberLoad.qz_N_per_mm-load.loadAudit.tributaryWidthM)<1e-10,"local distributed wind intensity must match each frame tributary width");
 assert.ok(Number.isFinite(result.localEndForces.Vz1_N)&&Number.isFinite(result.localEndForces.Vz2_N));
 assert.ok(Math.abs(result.localEndForces.Vz1_N)+Math.abs(result.localEndForces.Vz2_N)>0,"distributed wind must produce nonzero member-end shear");
 assert.ok(Math.abs(result.localEndForces.My1_Nmm)+Math.abs(result.localEndForces.My2_Nmm)>0,"distributed wind must produce member-end bending moments");
}
assert.ok(Math.abs(irregular.analysis.equilibrium.applied.fy-100000)<1e-5,"sidewall wind resultant must equal pressure times the 20x5 m wall area");
assert.ok(Math.abs(irregular.analysis.equilibrium.applied.fz+480000)<1e-5,"roof gravity resultant must equal pressure times the 20x12 m roof plan area");
const finalBayRails=irregular.longitudinal.members.filter(m=>m.bay===3&&m.role==="longitudinal-eave-rail");
assert.equal(finalBayRails.length,2);
assert.ok(finalBayRails.every(m=>Math.abs(m.lengthM-2)<1e-8),"the final longitudinal eave rails must be exactly 2 m long");
const finalBayPurlins=irregular.model.elements.filter(e=>e.role==="longitudinal-roof-purlin"&&Math.abs(irregular.model.nodes[e.i].x-18000)<1e-8&&Math.abs(irregular.model.nodes[e.j].x-20000)<1e-8);
assert.ok(finalBayPurlins.length>0&&finalBayPurlins.every(e=>Math.abs(Math.hypot(irregular.model.nodes[e.j].x-irregular.model.nodes[e.i].x,irregular.model.nodes[e.j].y-irregular.model.nodes[e.i].y,irregular.model.nodes[e.j].z-irregular.model.nodes[e.i].z)-2000)<1e-6),"roof purlins in the last bay must follow its actual 2 m span");
assert.equal(irregular.checks.designApproval,false);
const invalid=()=>buildAndAnalyze({...base,sections:{...base.sections,column:{A:6000,E:200000,G:76923,Iy:8e8,Iz:8e8}}});
assert.throws(invalid,/ثابت پیچشی J/);
console.log("Greenhouse spatial model-to-solver integration regression tests passed.");
