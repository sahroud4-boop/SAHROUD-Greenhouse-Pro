"use strict";
const assert=require("node:assert/strict");
const {analyzeFrameTruss3D}=require("../js/mixed-frame-truss-3d-solver.js");
const {analyzeMemberForceDiagram,analyzeForceDiagrams}=require("../js/frame-member-force-diagrams.js");
const base={nodes:[{x:0,y:0,z:0},{x:3000,y:0,z:0}],elements:[{id:"UDL",type:"frame3d",i:0,j:1,A:6000,E:200000,G:76923,Iy:4e8,Iz:1.2e9,J:1.6e9}],restraints:[{node:0,dofs:[true,true,true,true,true,true]}],loads:[],memberLoads:[{elementId:"UDL",qy:-1}]};
function assertEndEquilibrium(member,diagram,label){
 const e=member.localEndForces,first=diagram.points[0],last=diagram.points[diagram.points.length-1];
 for(const [key,field] of [["N_N","N"],["Vy_N","Vy"],["Vz_N","Vz"],["T_Nmm","T"],["My_Nmm","My"],["Mz_Nmm","Mz"]]){
  assert.ok(Math.abs(first[key]-e[field+"1_"+(key.endsWith("Nmm")?"Nmm":"N")])<1e-7*Math.max(1,Math.abs(first[key])),label+" start action "+key+" must match solver end i");
  assert.ok(Math.abs(last[key]+e[field+"2_"+(key.endsWith("Nmm")?"Nmm":"N")])<1e-7*Math.max(1,Math.abs(last[key])),label+" end action "+key+" must balance solver end j");
 }
}
const out=analyzeFrameTruss3D(base),diagram=analyzeMemberForceDiagram(out.members[0],10);\nassertEndEquilibrium(out.members[0],diagram,"cantilever UDL");
assert.equal(diagram.points.length,11);
assert.ok(Math.abs(diagram.points[0].Vy_N-3000)<1e-6);
assert.ok(Math.abs(diagram.points[10].Vy_N)<1e-6);
assert.ok(Math.abs(diagram.points[0].Mz_Nmm-4500000)<1e-5);
assert.ok(Math.abs(diagram.points[10].Mz_Nmm)<1e-5);
assert.ok(Math.abs(diagram.extrema.Mz_Nmm.max.value-4500000)<1e-5);
assert.equal(diagram.extrema.Mz_Nmm.max.x_mm,0);
assert.ok(Math.abs(diagram.extrema.Vy_N.min.value)<1e-6);
const zOut=analyzeFrameTruss3D({...base,memberLoads:[{elementId:"UDL",qz:-0.75}]});
const zDiagram=analyzeMemberForceDiagram(zOut.members[0],8);\nassertEndEquilibrium(zOut.members[0],zDiagram,"orthogonal UDL");
assert.ok(Math.abs(zDiagram.points[0].My_Nmm+3375000)<1e-5);
assert.ok(Math.abs(zDiagram.points[8].My_Nmm)<1e-5);
const pointLoad=analyzeFrameTruss3D({...base,memberLoads:[],loads:[{node:1,fy:-1000}]});
const pointDiagram=analyzeMemberForceDiagram(pointLoad.members[0],4);\nassertEndEquilibrium(pointLoad.members[0],pointDiagram,"nodal point load");
assert.ok(Math.abs(pointDiagram.points[0].Vy_N-1000)<1e-6);
assert.ok(Math.abs(pointDiagram.points[4].Vy_N-1000)<1e-6);
assert.ok(Math.abs(pointDiagram.points[0].Mz_Nmm-3000000)<1e-5);
assert.ok(Math.abs(pointDiagram.points[4].Mz_Nmm)<1e-5);
assert.equal(analyzeForceDiagrams(out).length,1);
assert.throws(()=>analyzeMemberForceDiagram({...out.members[0],type:"truss3d"}),/فقط برای عضو frame3d/);
assert.throws(()=>analyzeMemberForceDiagram(out.members[0],1),/بین ۲ و ۵۰۰/);
console.log("Frame member force diagram tests passed.");
