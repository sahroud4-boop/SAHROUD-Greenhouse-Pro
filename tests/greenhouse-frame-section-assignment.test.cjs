const assert=require("node:assert/strict");
const {resolveRoles}=require("../js/greenhouse-frame-section-assignment.js");
const col={A:1200,E:200000,I:8e7,W:1.6e5,Fy:235,profile:"COL-1",bendingAxis:"x"};
const raf={A:700,E:200000,I:3e7,W:8e4,Fy:275,profile:"RAF-2",bendingAxis:"y"};
{
 const r=resolveRoles({columnProfile:col,rafterProfile:raf,columnManual:{A:1,E:1,I:1},rafterManual:{A:2,E:2,I:2}});
 assert.equal(r.columns.A,1200);assert.equal(r.columns.section.profile,"COL-1");
 assert.equal(r.rafters.A,700);assert.equal(r.rafters.section.profile,"RAF-2");
}
{
 const r=resolveRoles({columnProfile:col,rafterProfile:null,columnManual:{},rafterManual:{A:450,E:200000,I:2e7}});
 assert.equal(r.columns.A,1200);assert.equal(r.rafters.A,450);assert.equal(r.rafters.section,null);
}
{
 const r=resolveRoles({columnProfile:null,rafterProfile:raf,columnManual:{A:900,E:200000,I:5e7},rafterManual:{}});
 assert.equal(r.columns.A,900);assert.equal(r.rafters.A,700);
}
assert.throws(()=>resolveRoles({columnProfile:col,rafterProfile:null,columnManual:{},rafterManual:{}}),/رفتر/);
assert.throws(()=>resolveRoles({columnProfile:{...col,W:null},rafterProfile:raf,columnManual:{},rafterManual:{}}),/مقطع ستون ناقص/);
console.log("Greenhouse frame role-specific section assignment tests passed.");
