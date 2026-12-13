"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const html=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const start=html.indexOf("function analyzeFrame2D(");
const end=html.indexOf("\nfunction analyzeTruss3D(",start);
assert.ok(start>=0&&end>start,"2D frame solver must remain present");
const solver=html.slice(start,end);
assert.match(solver,/frame2DTransform\(c,ss\)/,"frame solver must transform member DOFs to local axes");
assert.match(solver,/M_Nmm:-q\[2\]\+q\[1\]\*x/,"in-plane bending is reported through the local Mz end moment");
assert.match(solver,/local_end_forces_N_Nmm:q/,"solver must expose local end forces");
assert.doesNotMatch(solver,/sectionRotationDeg/,"section roll is not currently applied by the 2D frame solver");
assert.doesNotMatch(solver,/sectionBendingAxis/,"solver does not yet convert profile principal axes to local Mz");
const registerSource=fs.readFileSync(path.join(__dirname,"..","js","structural-check-register.js"),"utf8");
const context={};
vm.runInNewContext(registerSource,context);
const result=context.SAHROUDStructuralCheckRegister.assessStructuralChecks({
 model:{nodes:[{x:0,y:0},{x:0,y:3000}],elements:[{id:"ستون-1",i:0,j:1,A:1200,E:200000,I:8e7,section:{A:1200,W:4e5,Fy:250,profile:"TEST-I",bendingAxis:"x"}}]},
 analysis:{members:[{id:"ستون-1",section:{A:1200,W:4e5,Fy:250,bendingAxis:"x"}}],equilibrium:{passed:true}},
 sectionBank:[{name:"TEST-I",area:1200,E:200000,Ix:8e7,Iy:2e7,Wx:4e5,Wy:1e5,Fy:250,J:1e6,Cw:1e9,source:"Test",standard:"Test",grade:"Test",sourceUrl:"https://example.com/section.pdf",sourceDate:"2026-01-15"}],
 Kx:1,Ky:1
});
const check=result.checks.find(x=>x.id==="frame-axis-mapping");
assert.ok(check,"axis mapping check must appear in structural register");
assert.equal(check.status,"review","unverified section-to-frame-axis mapping must never be shown as passed");
assert.match(check.detail,/Mz/);
assert.match(check.detail,/چرخش مقطع/);
assert.equal(result.summary.designApproval,false);
console.log("Frame-plane section-axis mapping limitation regression tests passed.");
