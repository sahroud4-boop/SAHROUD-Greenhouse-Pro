"use strict";
const assert=require("node:assert/strict");
const {analyzeMixedFrameTruss2D}=require("../js/mixed-frame-truss-2d-solver.js");
const {surfacePressureToMemberLoad}=require("../js/frame-load-distribution.js");

// Surface-pressure conversion must preserve the declared global direction and resultant.
const slopedMember={start:{x:0,y:0},end:{x:6000,y:2400},pressureKPa:2,tributaryWidthM:5};
const verticalLoad=surfacePressureToMemberLoad({...slopedMember,mode:"vertical-horizontal-projection"});
const normalLoad=surfacePressureToMemberLoad({...slopedMember,mode:"normal-inward"});
const globalXLoad=surfacePressureToMemberLoad({...slopedMember,mode:"global-x"});
for(const load of [verticalLoad,normalLoad,globalXLoad])assert.ok(load&&Number.isFinite(load.local.qx)&&Number.isFinite(load.local.qy));
const c=verticalLoad.direction.c,s=verticalLoad.direction.s;
const toGlobal=load=>({x:load.local.qx*c-load.local.qy*s,y:load.local.qx*s+load.local.qy*c});
const vg=toGlobal(verticalLoad),ng=toGlobal(normalLoad),xg=toGlobal(globalXLoad);
assert.ok(Math.abs(vg.x)<1e-10&&Math.abs(vg.y+10*c)<1e-10);
assert.ok(Math.abs(verticalLoad.resultantN.fy+60000)<1e-6);
assert.ok(Math.abs(ng.x+10*s)<1e-10&&Math.abs(ng.y+10*c)<1e-10);
assert.ok(Math.abs(Math.hypot(normalLoad.resultantN.fx,normalLoad.resultantN.fy)-10*normalLoad.lengthMm)<1e-6);
assert.ok(Math.abs(xg.x-10)<1e-10&&Math.abs(xg.y)<1e-10);
assert.ok(Math.abs(globalXLoad.resultantN.fx-10*globalXLoad.lengthMm)<1e-6);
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
const beamBase={
 nodes:[{x:0,y:0},{x:6000,y:0}],
 loads:[],
 elements:[{id:"B",type:"frame2d",i:0,j:1,A:5000,E:200000,I:8e8}],
};
const releasedBeam=analyzeMixedFrameTruss2D({
 ...beamBase,
 restraints:[{node:0,dofs:[true,true,false]},{node:1,dofs:[false,true,false]}],
 elements:[{...beamBase.elements[0],releases:{i:{rz:true},j:{rz:true}}}],
 elementLoads:[{element:0,qx:0,qy:-1}],
});
assert.equal(releasedBeam.equilibrium.passed,true);
assert.ok(Math.abs(releasedBeam.equilibrium.applied.fy+6000)<1e-8);
assert.ok(Math.abs(releasedBeam.equilibrium.support.fy-6000)<1e-5);
assert.ok(Math.abs(releasedBeam.equilibrium.residual.mz)<1e-5);
assert.ok(Math.abs(releasedBeam.members[0].local_end_forces_N_Nmm[2])<1e-5);
assert.ok(Math.abs(releasedBeam.members[0].local_end_forces_N_Nmm[5])<1e-5);
const fixedBeam=analyzeMixedFrameTruss2D({
 ...beamBase,
 restraints:[{node:0,dofs:[true,true,true]},{node:1,dofs:[true,true,true]}],
 elementLoads:[{element:0,qx:0,qy:-1}],
});
assert.ok(Math.abs(Math.abs(fixedBeam.members[0].local_end_forces_N_Nmm[2])-3000000)<1e-4);
assert.ok(Math.abs(Math.abs(fixedBeam.members[0].local_end_forces_N_Nmm[5])-3000000)<1e-4);
assert.equal(fixedBeam.equilibrium.passed,true);
assert.throws(()=>analyzeMixedFrameTruss2D({
 ...beamBase,
 elements:[{...beamBase.elements[0],type:"truss2d"}],
 restraints:[{node:0,dofs:[true,true,true]},{node:1,dofs:[true,true,true]}],
 elementLoads:[{element:0,qx:0,qy:-1}],
}),/بار گسترده مستقیم روی عضو truss2d/);
assert.throws(()=>analyzeMixedFrameTruss2D({...beamBase,restraints:[],elementLoads:[{element:3,qy:-1}]}),/شماره عضو بار گسترده نامعتبر/);
console.log("Mixed 2D frame-truss solver regression tests passed.");
