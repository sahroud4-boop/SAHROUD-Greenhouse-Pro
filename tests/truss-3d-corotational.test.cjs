"use strict";
const assert=require("node:assert/strict");
const {evaluateCorotationalTruss3D:evaluate}=require("../js/truss-3d-corotational.js");
const base={nodeI:[0,0,0],nodeJ:[3000,0,0],area_mm2:1200,elasticModulus_MPa:200000};
const zero=evaluate(base);
assert.equal(zero.axialForce_N,0);assert.equal(zero.currentLength_mm,3000);
assert.ok(zero.tangentStiffness_N_per_mm.every((row,i)=>row.every((v,j)=>Math.abs(v-zero.tangentStiffness_N_per_mm[j][i])<1e-9)));
const tension=evaluate({...base,displacementJ:[3,0,0]});
assert.ok(tension.axialForce_N>0);assert.ok(tension.internalForces_N[0]<0&&tension.internalForces_N[6]>0);
const compression=evaluate({...base,displacementJ:[-3,0,0]});
assert.ok(compression.axialForce_N<0);
const translated=evaluate({...base,displacementI:[100,-50,20],displacementJ:[100,-50,20]});
assert.ok(Math.abs(translated.axialForce_N)<1e-8);
const rotated=evaluate({...base,displacementJ:[-3000,3000,0]});
assert.ok(Math.abs(rotated.axialForce_N)<1e-7,"rigid 90-degree rotation must not create axial strain");
assert.ok(rotated.internalForces_N.every(v=>Math.abs(v)<1e-7));
// General 3D rigid-body rotation plus translation must preserve the original length.
const axis=[1/Math.sqrt(14),2/Math.sqrt(14),3/Math.sqrt(14)],angle=0.73,c=Math.cos(angle),s=Math.sin(angle),t=[125,-80,42];
const rotate=p=>{const d=axis[0]*p[0]+axis[1]*p[1]+axis[2]*p[2],cross=[axis[1]*p[2]-axis[2]*p[1],axis[2]*p[0]-axis[0]*p[2],axis[0]*p[1]-axis[1]*p[0]];return p.map((v,i)=>c*v+s*cross[i]+(1-c)*d*axis[i]);};
const rigidJ=rotate(base.nodeJ).map((v,i)=>v+t[i]),rigid=evaluate({...base,displacementI:t,displacementJ:rigidJ.map((v,i)=>v-base.nodeJ[i])});
assert.ok(Math.abs(rigid.currentLength_mm-3000)<1e-9,"arbitrary 3D rigid-body motion must preserve member length");
assert.ok(Math.abs(rigid.axialForce_N)<1e-7,"arbitrary 3D rigid-body motion must not create axial force");
assert.ok(rigid.internalForces_N.every(v=>Math.abs(v)<1e-7),"rigid-body motion must not create internal force");
const state={...base,displacementI:[4,-2,1],displacementJ:[7,15,-3]};
const result=evaluate(state),K=result.tangentStiffness_N_per_mm,eps=1e-4;
function forceAt(delta){return evaluate({...base,displacementI:delta.slice(0,3),displacementJ:delta.slice(3,6)}).internalForces_N}
const u=[...state.displacementI,...state.displacementJ],active=[0,1,2,6,7,8];
for(let col=0;col<6;col++){
 const up=u.slice(),um=u.slice(),dof=active[col];up[col]+=eps;um[col]-=eps;
 const fp=forceAt(up),fm=forceAt(um);
 for(let row=0;row<12;row++){const numeric=(fp[row]-fm[row])/(2*eps);assert.ok(Math.abs(numeric-K[row][dof])<1e-5*Math.max(1,Math.abs(numeric),Math.abs(K[row][dof])),"consistent tangent finite-difference check");}
}
const sum=[0,0,0];for(let i=0;i<3;i++)sum[i]=result.internalForces_N[i]+result.internalForces_N[i+6];
assert.ok(sum.every(v=>Math.abs(v)<1e-8));
const a=[0,0,0],b=[3000,0,0],fi=result.internalForces_N.slice(0,3),fj=result.internalForces_N.slice(6,9),xi=state.nodeI.map((v,i)=>v+state.displacementI[i]),xj=state.nodeJ.map((v,i)=>v+state.displacementJ[i]);
const cross=(p,f)=>[p[1]*f[2]-p[2]*f[1],p[2]*f[0]-p[0]*f[2],p[0]*f[1]-p[1]*f[0]],mi=cross(xi,fi),mj=cross(xj,fj);
assert.ok(mi.every((v,i)=>Math.abs(v+mj[i])<1e-7));
assert.throws(()=>evaluate({...base,area_mm2:0}),/positive/);
assert.throws(()=>evaluate({...base,nodeJ:[0,0,0]}),/length/);
console.log("3D corotational truss internal-force and consistent-tangent regression tests passed.");
