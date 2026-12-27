const assert=require("node:assert/strict");
const {buildTransversePrattTruss}=require("../js/greenhouse-transverse-truss.js");
const {buildRoofProfileGeometry}=require("../js/greenhouse-roof-profiles.js");
const {auditTransverseTrussRoofProfile}=require("../js/greenhouse-truss-roof-profile-audit.js");
for(const profile of ["gable","arched"]){
 const input={width:12,eaveHeight:5,rise:2.4,panels:8,profile};
 const truss=buildTransversePrattTruss(input);
 const roof=buildRoofProfileGeometry({type:profile,width:12,eaveHeight:5,rise:2.4,panels:8,length:20,bays:2});
 const result=auditTransverseTrussRoofProfile({truss,roof});
 assert.equal(result.ok,true,profile+" geometry should match");
 assert.equal(result.checked.groups.topChord,8);
 assert.equal(result.checked.groups.bottomChord,8);
 assert.equal(result.checked.groups.verticals,7);
 assert.equal(result.checked.groups.diagonals,6,"end panels intentionally have no diagonal web members");
}
{
 const truss=buildTransversePrattTruss({width:12,eaveHeight:5,rise:2.4,panels:8,profile:"gable"});
 const roof=buildRoofProfileGeometry({type:"arched",width:12,eaveHeight:5,rise:2.4,panels:8,length:20,bays:2});
 assert.equal(auditTransverseTrussRoofProfile({truss,roof}).ok,false,"profile mismatch must fail");
}
{
 const truss=buildTransversePrattTruss({width:12,eaveHeight:5,rise:2.4,panels:8,profile:"gable"});
 const roof=buildRoofProfileGeometry({type:"gable",width:12,eaveHeight:5,rise:2.4,panels:8,length:20,bays:2});
 roof.nodes.top[3][1]+=0.05;
 assert.equal(auditTransverseTrussRoofProfile({truss,roof}).ok,false,"node mismatch must fail");
}
assert.equal(auditTransverseTrussRoofProfile({}).ok,false,"missing models must fail safely");
console.log("Greenhouse transverse truss/roof profile consistency tests passed.");
