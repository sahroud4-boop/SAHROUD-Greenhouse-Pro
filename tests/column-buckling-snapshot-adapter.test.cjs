const assert=require("node:assert/strict");
const {extractColumnBucklingMembers}=require("../js/column-buckling-snapshot-adapter.js");
const snapshot={
 model:{elements:[
  {id:"ستون-1",E:200000,section:{Ix:8e7,Iy:2e7}},
  {id:"رفتر چپ دهانه 1",E:200000,section:{Ix:5e7,Iy:1e7}},
  {id:"ستون-2",E:200000,section:{I_x:7e7,I_y:1.8e7}}
 ]},
 analysis:{members:[
  {id:"ستون-1",length_mm:5150},
  {id:"رفتر چپ دهانه 1",length_mm:6500}
 ]}
};
const members=extractColumnBucklingMembers(snapshot);
assert.equal(members.length,2,"only column members are extracted");
assert.equal(members[0].memberId,"ستون-1");
assert.equal(members[0].length_mm,5150,"actual solved length includes the model's embedment geometry");
assert.equal(members[0].section.E,200000);
assert.equal(members[0].section.Ix,8e7);
assert.equal(members[0].section.Iy,2e7);
assert.equal(members[1].length_mm,null,"missing solved length remains missing; no assumed length is invented");
assert.equal(members[1].section.Ix,7e7,"catalog axis aliases are supported");
assert.equal(members[1].section.Iy,1.8e7);
assert.throws(()=>extractColumnBucklingMembers({model:{elements:[]},analysis:{}}),/نتایج اعضا/);
assert.throws(()=>extractColumnBucklingMembers({analysis:{members:[]}}),/آرایه اعضا/);
console.log("Column buckling live snapshot adapter tests passed");
