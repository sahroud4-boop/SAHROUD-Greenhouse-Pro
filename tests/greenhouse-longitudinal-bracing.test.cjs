"use strict";
const assert=require("node:assert/strict");
const {buildGreenhouseLongitudinalBracing}=require("../js/greenhouse-longitudinal-bracing.js");
const model=buildGreenhouseLongitudinalBracing({
 lengthM:20,baySpacingM:5,widthM:12,eaveHeightM:5,ridgeHeightM:7.4
});
assert.equal(model.modelType,"greenhouse-longitudinal-bracing-topology-3d");
assert.deepEqual(model.units,{nodeCoordinates:"mm",memberLength:"m",geometry:"m"});
assert.equal(model.nodes.find(n=>n.role==="sidewall-base-right").y,12000);
assert.equal(model.geometry.bays,4);
assert.deepEqual(model.bracedBays,[0,3],"default bracing must be placed in the first and last bays");
assert.equal(model.counts["longitudinal-eave-rail"],8);
assert.equal(model.counts["longitudinal-ridge-rail"],4);
assert.equal(model.counts["sidewall-brace-left"],4);
assert.equal(model.counts["sidewall-brace-right"],4);
assert.equal(model.counts["roof-plane-brace-left"],4);
assert.equal(model.counts["roof-plane-brace-right"],4);
assert.equal(model.members.length,28);
assert.equal(model.nodes.length,25);
assert.equal(model.checks.uniqueMemberEdges,true);
assert.equal(model.checks.allMembersHavePositiveLength,true);
assert.equal(model.checks.endBaysBraced,true);
assert.equal(model.checks.threeDimensionalCoordinates,true);
assert.equal(model.checks.analysisReady,false);
assert.equal(model.checks.designApproval,false);
for(const member of model.members){
 const a=model.nodes[member.i],b=model.nodes[member.j];
 assert.ok(Math.abs(member.lengthM-Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)/1000)<1e-10);
 assert.equal(member.type,"truss3d");
}
const expanded=buildGreenhouseLongitudinalBracing({
 lengthM:20,baySpacingM:5,widthM:12,eaveHeightM:5,ridgeHeightM:7.4,bracedBays:[0,1,2,3]
});
assert.equal(expanded.members.length,44,"bracing every bay must add eight braces per bay");
assert.equal(expanded.bracedBays.length,4);
const one=buildGreenhouseLongitudinalBracing({
 lengthM:5,baySpacingM:5,widthM:12,eaveHeightM:5,ridgeHeightM:7.4
});
assert.deepEqual(one.bracedBays,[0]);
assert.equal(one.checks.endBaysBraced,true);
assert.throws(()=>buildGreenhouseLongitudinalBracing({
 lengthM:21,baySpacingM:5,widthM:12,eaveHeightM:5,ridgeHeightM:7.4
}),/مضرب صحیح/);
assert.throws(()=>buildGreenhouseLongitudinalBracing({
 lengthM:20,baySpacingM:5,widthM:12,eaveHeightM:5,ridgeHeightM:7.4,bracedBays:[4]
}),/خارج از محدوده/);
assert.throws(()=>buildGreenhouseLongitudinalBracing({
 lengthM:20,baySpacingM:5,widthM:12,eaveHeightM:7.4,ridgeHeightM:5
}),/تاج/);
console.log("Greenhouse longitudinal bracing topology tests passed.");
