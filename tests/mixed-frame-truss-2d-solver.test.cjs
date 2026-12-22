"use strict";
const assert=require("node:assert/strict");
const {analyzeMixedFrameTruss2D}=require("../js/mixed-frame-truss-2d-solver.js");
const model={
 nodes:[{x:0,y:0},{x:0,y:5000},{x:6000,y:7400},{x:12000,y:5000},{x:12000,y:0}],
 restraints:[{node:0,dofs:[true,true,true]},{node:4,dofs:[true,true,true]}],
 loads:[{node:2,fy:-10000}],
 elements:[
  {id:"C-L",type:"frame2d",i:0,j:1,A:6000,E:200000,I:8e8,releases:{j:{rz:true}}},
  {id:"C-R",type:"frame2d",i:4,j:3,A:6000,E:200000,I:8e8,releases:{j:{rz:true}}},
  {id:"TC-L",type:"truss2d",i:1,j:2,A:1200,E:200000},
  {id:"TC-R",type:"truss2d",i:2,j:3,A:1200,E:200000},
  {id:"BC",type:"truss2d",i:1,j:3,A:1200,E:200000}
 ]
};
const out=analyzeMixedFrameTruss2D(model);
assert.equal(out.modelType,"mixed-frame-truss-2d");
assert.equal(out.members.length,5);
assert.equal(out.equilibrium.passed,true);
assert.ok(Math.abs(out.equilibrium.applied.fy+out.equilibrium.support.fy)<1e-5);
const trusses=out.members.filter(m=>m.memberType==="truss2d");
assert.equal(trusses.length,3);
assert.ok(trusses.every(m=>m.V_N===0&&m.M_Nmm===0));
assert.ok(trusses.some(m=>Math.abs(m.axial_N)>1));
const columns=out.members.filter(m=>m.memberType==="frame2d");
assert.equal(columns.length,2);
assert.ok(columns.every(m=>Math.abs(m.local_end_forces_N_Nmm[5])<1e-5));
assert.ok(out.displacements.every(d=>Number.isFinite(d.value)));
assert.throws(()=>analyzeMixedFrameTruss2D({...model,elements:[{...model.elements[0],type:"unknown"}]}),/نوع عضو/);
assert.throws(()=>analyzeMixedFrameTruss2D({...model,elementLoads:[{element:0,qx:0,qy:-1}]}),/بارهای گسترده\/عضوی را پشتیبانی نمی‌کند/,"distributed member loads must never be silently ignored");
console.log("Mixed 2D frame-truss solver regression tests passed.");
