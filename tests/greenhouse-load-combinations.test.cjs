"use strict";
const assert=require("node:assert/strict");
const {buildSpatialLoadCombinations}=require("../js/greenhouse-load-combinations.js");
const model={
 nodes:[{x:0,y:0,z:0},{x:1000,y:0,z:0}],
 elements:[{id:"E1",type:"truss3d",i:0,j:1,A:1000,E:200000}],
 restraints:[{node:0,dofs:[true,true,true,true,true,true]}],
 loads:[
  {node:1,fx:0,fy:0,fz:-1000,mx:0,my:0,mz:0,caseKey:"G",loadAudit:{source:"dead"}},
  {node:1,fx:0,fy:0,fz:-2000,mx:0,my:0,mz:0,caseKey:"S",loadAudit:{source:"snow"}},
  {node:1,fx:500,fy:0,fz:0,mx:0,my:0,mz:0,caseKey:"W",loadAudit:{source:"wind"}}
 ]
};
const combos=buildSpatialLoadCombinations(model,[
 {id:"ULS-USER-1",title:"User-defined test combination",factors:{G:1.2,S:1.5,W:0.8}},
 {id:"REVERSAL",factors:{G:1,S:0,W:-1}}
]);
assert.equal(combos.length,2);
assert.equal(combos[0].model.loads.length,1);
assert.equal(combos[0].model.loads[0].fz,-4200);
assert.equal(combos[0].model.loads[0].fx,400);
assert.equal(combos[0].model.loads[0].loadAudit.components.length,3);
assert.equal(combos[0].model.loadCombination.codeComplianceVerified,false);
assert.equal(combos[1].model.loads[0].fx,-500);
assert.equal(combos[1].model.loads[0].fz,-1000);
assert.throws(()=>buildSpatialLoadCombinations(model,[{id:"BAD",factors:{G:1,UNKNOWN:1}}]),/در مدل وجود ندارد/);
assert.throws(()=>buildSpatialLoadCombinations(model,[{id:"BAD",factors:{G:"NaN"}}]),/باید متناهی باشد/);
assert.throws(()=>buildSpatialLoadCombinations(model,[{id:"BAD",factors:{G:0,S:0,W:0}}]),/بار گره‌ای غیرصفری/);
assert.throws(()=>buildSpatialLoadCombinations(model,[{id:"DUP",factors:{G:1}},{id:"DUP",factors:{S:1}}]),/یکتا باشد/);
assert.throws(()=>buildSpatialLoadCombinations({...model,loads:[{node:1,fz:1}]},[{id:"MISSING-CASE",factors:{G:1}}]),/caseKey مستقل و صریح/);
console.log("greenhouse-load-combinations: explicit factor and equilibrium-vector aggregation fixtures registered");
