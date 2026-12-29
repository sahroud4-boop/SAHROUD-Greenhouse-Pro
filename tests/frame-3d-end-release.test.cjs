"use strict";
const assert=require("node:assert/strict");
const {condenseFrame3DEndReleases}=require("../js/frame-3d-end-release.js");
function zeros(n){return Array.from({length:n},()=>Array(n).fill(0))}
function localFrameK(L=3000,E=200000,G=76923,A=6000,Iy=4e8,Iz=1.2e9,J=1.6e9){
 const k=zeros(12),ax=E*A/L,t=G*J/L;
 k[0][0]=k[6][6]=ax;k[0][6]=k[6][0]=-ax;
 k[3][3]=k[9][9]=t;k[3][9]=k[9][3]=-t;
 const put=(ids,m)=>ids.forEach((r,i)=>ids.forEach((c,j)=>k[r][c]=m[i][j]));
 put([1,5,7,11],[[12*E*Iz/L**3,6*E*Iz/L**2,-12*E*Iz/L**3,6*E*Iz/L**2],[6*E*Iz/L**2,4*E*Iz/L,-6*E*Iz/L**2,2*E*Iz/L],[-12*E*Iz/L**3,-6*E*Iz/L**2,12*E*Iz/L**3,-6*E*Iz/L**2],[6*E*Iz/L**2,2*E*Iz/L,-6*E*Iz/L**2,4*E*Iz/L]]);
 put([2,4,8,10],[[12*E*Iy/L**3,-6*E*Iy/L**2,-12*E*Iy/L**3,-6*E*Iy/L**2],[-6*E*Iy/L**2,4*E*Iy/L,6*E*Iy/L**2,2*E*Iy/L],[-12*E*Iy/L**3,6*E*Iy/L**2,12*E*Iy/L**3,6*E*Iy/L**2],[-6*E*Iy/L**2,2*E*Iy/L,6*E*Iy/L**2,4*E*Iy/L]]);
 return k;
}
const K=localFrameK(),f=Array(12).fill(0);f[1]=-1500;f[5]=-450000;f[7]=-1500;f[11]=450000;
const fixed=condenseFrame3DEndReleases(K,null,f);
assert.equal(fixed.active.length,12);assert.equal(fixed.released.length,0);
const pinnedJ=condenseFrame3DEndReleases(K,{j:{ry:true,rz:true}},f);
assert.deepEqual(pinnedJ.released,[10,11]);
assert.equal(pinnedJ.active.length,10);
const ua=Array(10).fill(0);ua[1]=0.8;ua[5]=0.0002;ua[7]=1.4;ua[8]=-0.3;
const full=pinnedJ.recover(ua);
const q=K.map((row,i)=>row.reduce((s,v,j)=>s+v*full[j],0)-f[i]);
assert.ok(Math.abs(q[10])<1e-5,"released j-ry moment must be zero");
assert.ok(Math.abs(q[11])<1e-5,"released j-rz moment must be zero");
assert.ok(full.every(Number.isFinite));
const pinBoth=condenseFrame3DEndReleases(K,{i:{ry:true,rz:true},j:{ry:true,rz:true}},f);
assert.equal(pinBoth.released.length,4);
const fullBoth=pinBoth.recover(Array(8).fill(0));
const qBoth=K.map((row,i)=>row.reduce((s,v,j)=>s+v*fullBoth[j],0)-f[i]);
for(const d of pinBoth.released)assert.ok(Math.abs(qBoth[d])<1e-5,"released end moment must be zero at DOF "+d);
// Releasing torsion at both ends creates a decoupled zero-energy rigid mode.
// The pseudo-inverse must safely discard it rather than report a false mechanism.
const torsionFree=condenseFrame3DEndReleases(K,{i:{rx:true},j:{rx:true}},Array(12).fill(0));
assert.deepEqual(torsionFree.released,[3,9]);
assert.ok(torsionFree.K.every(row=>row.every(Number.isFinite)));
assert.throws(()=>condenseFrame3DEndReleases(K,{i:{rx:true},j:{rx:true}},[0,0,0,1,0,0,0,0,0,1,0,0]),/incompatible with a zero-stiffness/);
assert.throws(()=>condenseFrame3DEndReleases(K,{i:{ux:true}},f),/only use boolean rx/);
assert.throws(()=>condenseFrame3DEndReleases(K,{j:{rz:1}},f),/only use boolean rx/);
assert.throws(()=>condenseFrame3DEndReleases(K,{j:{rz:true}},Array(11).fill(0)),/12-component/);
console.log("3D frame end-release condensation regression tests passed.");
