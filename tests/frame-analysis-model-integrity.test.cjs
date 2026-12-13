"use strict";
const assert=require("node:assert/strict");
const {auditFrameAnalysisAgainstModel}=require("../js/greenhouse-frame-geometry-audit.js");
function fixture(){
 const model={nodes:[{x:0,y:0},{x:0,y:5000}],elements:[{id:"ستون-1",i:0,j:1,A:1000,E:200000,I:1e8}],restraints:[],loads:[]};
 const output={members:[{id:"ستون-1",length_mm:5000,local_end_forces_N_Nmm:[0,0,0,0,0,0]}],displacements:Array.from({length:6},(_,i)=>({value:0,dof:i})),equilibrium:{applied:{fx:0,fy:0,mz:0},support:{fx:0,fy:0,mz:0},residual:{fx:0,fy:0,mz:0},relative:{fx:0,fy:0,mz:0},passed:true}};
 return {model,output};
}
{
 const f=fixture(),r=auditFrameAnalysisAgainstModel(f.model,f.output);
 assert.equal(r.ok,true,r.errors.join("; "));
 assert.equal(r.checked.analysisMembers,1);
 assert.equal(r.checked.displacementDofs,6);
}
{
 const f=fixture();f.output.members[0].length_mm=4900;
 const r=auditFrameAnalysisAgainstModel(f.model,f.output);
 assert.equal(r.ok,false);
 assert.ok(r.errors.some(x=>x.includes("طول عضو")));
}
{
 const f=fixture();f.output.members[0].id="رفتر-1";
 const r=auditFrameAnalysisAgainstModel(f.model,f.output);
 assert.equal(r.ok,false);
 assert.ok(r.errors.some(x=>x.includes("شناسه عضو")));
}
{
 const f=fixture();f.output.members[0].local_end_forces_N_Nmm=[0,0,NaN];
 const r=auditFrameAnalysisAgainstModel(f.model,f.output);
 assert.equal(r.ok,false);
 assert.ok(r.errors.some(x=>x.includes("بردار نیروهای انتهایی")));
}
{
 const f=fixture();f.output.displacements.pop();
 const r=auditFrameAnalysisAgainstModel(f.model,f.output);
 assert.equal(r.ok,false);
 assert.ok(r.errors.some(x=>x.includes("درجات آزادی جابه‌جایی")));
}
{
 const f=fixture();f.output.equilibrium.relative.mz=Infinity;
 const r=auditFrameAnalysisAgainstModel(f.model,f.output);
 assert.equal(r.ok,false);
 assert.ok(r.errors.some(x=>x.includes("تعادل relative")));
}
console.log("Frame analysis/model integrity regression tests passed (6 scenarios).");
