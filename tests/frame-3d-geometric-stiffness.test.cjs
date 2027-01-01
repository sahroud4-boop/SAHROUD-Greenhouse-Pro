"use strict";
const assert=require("node:assert/strict");
const {frame3DGeometricStiffness:kg}=require("../js/frame-3d-geometric-stiffness.js");
const L=3000,N=120000;
const K=kg(L,N);
assert.equal(K.length,12);
assert.ok(K.every(r=>r.length===12&&r.every(Number.isFinite)));
for(let i=0;i<12;i++)for(let j=0;j<12;j++)assert.ok(Math.abs(K[i][j]-K[j][i])<1e-10,"geometric stiffness must be symmetric");
const c=N/(30*L);
assert.ok(Math.abs(K[1][1]-36*c)<1e-12);
assert.ok(Math.abs(K[1][5]-3*L*c)<1e-12);
assert.ok(Math.abs(K[5][5]-4*L*L*c)<1e-9);
assert.ok(Math.abs(K[2][4]+3*L*c)<1e-12,"local-z/ry sign convention must be opposite");
assert.ok(Math.abs(K[4][4]-4*L*L*c)<1e-9);
const vector=[0.7,-1.2,0.4,0.2,-0.5,0.9,-0.8,1.1,-0.3,-0.4,0.6,-0.2];
const energy=(M,v)=>v.reduce((sum,x,i)=>sum+x*M[i].reduce((s,a,j)=>s+a*v[j],0),0);
assert.ok(energy(K,vector)>0,"tension must add positive initial-stress stiffness");
const compression=kg(L,-N);
assert.ok(energy(compression,vector)<0,"compression must subtract initial-stress stiffness");
for(let i=0;i<12;i++)for(let j=0;j<12;j++)assert.ok(Math.abs(compression[i][j]+K[i][j])<1e-10);
const zero=kg(L,0);
assert.ok(zero.every(r=>r.every(v=>v===0)));
assert.throws(()=>kg(0,N),/طول عضو/);
assert.throws(()=>kg(L,Infinity),/نیروی محوری/);
assert.throws(()=>kg(-L,N),/طول عضو/);

function isPositiveDefinite(A){
 const n=A.length,L=Array.from({length:n},()=>Array(n).fill(0));
 let scale=0;for(let i=0;i<n;i++)scale=Math.max(scale,Math.abs(A[i][i]));
 for(let i=0;i<n;i++)for(let j=0;j<=i;j++){
  let s=A[i][j];for(let k=0;k<j;k++)s-=L[i][k]*L[j][k];
  if(i===j){if(!(s>1e-11*scale))return false;L[i][j]=Math.sqrt(s);}
  else L[i][j]=s/L[j][j];
 }
 return true;
}
function assemblePinnedColumn(elements){
 const nd=2*(elements+1),ke=Array.from({length:nd},()=>Array(nd).fill(0)),kgUnit=Array.from({length:nd},()=>Array(nd).fill(0)),le=1/elements;
 const e=1/le**3,kLocal=[[12,6*le,-12,6*le],[6*le,4*le*le,-6*le,2*le*le],[-12,-6*le,12,-6*le],[6*le,2*le*le,-6*le,4*le*le]].map(row=>row.map(v=>e*v));
 const gLocal=kg(le,1);
 for(let el=0;el<elements;el++){
  const ids=[2*el,2*el+1,2*el+2,2*el+3],gIds=[1,5,7,11];
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){
   ke[ids[i]][ids[j]]+=kLocal[i][j];
   kgUnit[ids[i]][ids[j]]+=gLocal[gIds[i]][gIds[j]];
  }
 }
 const free=Array.from({length:nd},(_,i)=>i).filter(i=>i!==0&&i!==2*elements);
 const reduce=M=>free.map(i=>free.map(j=>M[i][j]));
 return {K:reduce(ke),Kg:reduce(kgUnit)};
}
const column=assemblePinnedColumn(4),sub=(A,B,p)=>A.map((r,i)=>r.map((v,j)=>v-p*B[i][j]));
const euler=Math.PI*Math.PI;
let lo=0,hi=1.1*euler;
for(let i=0;i<70;i++){const mid=(lo+hi)/2;if(isPositiveDefinite(sub(column.K,column.Kg,mid)))lo=mid;else hi=mid;}
assert.ok(Math.abs(lo/euler-1)<0.001,"four-element pinned-column critical load must agree with Euler reference within 0.1%");
assert.ok(isPositiveDefinite(sub(column.K,column.Kg,0.99*euler)),"column tangent stiffness must remain positive below Euler load");
assert.ok(!isPositiveDefinite(sub(column.K,column.Kg,1.01*euler)),"column tangent stiffness must lose positive definiteness above Euler load");
console.log("3D frame geometric stiffness kernel and Euler-column benchmark tests passed.");


// Beam-column benchmark: a cantilever under constant axial compression and
// simultaneous lateral tip load. Compare the FE tangent response with the
// closed-form beam-column solution, not only the Euler eigenvalue.
function solveDense(A,b){
 const M=A.map((row,i)=>[...row,b[i]]),n=b.length;
 for(let k=0;k<n;k++){
  let p=k;for(let i=k+1;i<n;i++)if(Math.abs(M[i][k])>Math.abs(M[p][k]))p=i;
  if(Math.abs(M[p][k])<1e-12)throw new Error("beam-column tangent matrix is singular");
  [M[k],M[p]]=[M[p],M[k]];
  const d=M[k][k];for(let j=k;j<=n;j++)M[k][j]/=d;
  for(let i=0;i<n;i++)if(i!==k){const q=M[i][k];for(let j=k;j<=n;j++)M[i][j]-=q*M[k][j];}
 }
 return M.map(row=>row[n]);
}
function cantileverBeamColumn(elements,axialCompression,lateralLoad){
 const length=3000,EI=200000*1.2e9,le=length/elements,nd=2*(elements+1);
 const K=Array.from({length:nd},()=>Array(nd).fill(0));
 for(let e=0;e<elements;e++){
  const l=le,fac=EI/l**3;
  const km=[[12,6*l,-12,6*l],[6*l,4*l*l,-6*l,2*l*l],[-12,-6*l,12,-6*l],[6*l,2*l*l,-6*l,4*l*l]].map(row=>row.map(v=>fac*v));
  const kgLocal=kg(l,-axialCompression),gids=[1,5,7,11],ids=[2*e,2*e+1,2*e+2,2*e+3];
  for(let i=0;i<4;i++)for(let j=0;j<4;j++)K[ids[i]][ids[j]]+=km[i][j]+kgLocal[gids[i]][gids[j]];
 }
 const free=Array.from({length:nd},(_,i)=>i).filter(i=>i!==0&&i!==1);
 const reduced=free.map(i=>free.map(j=>K[i][j])),F=free.map(i=>i===nd-2?lateralLoad:0);
 const u=solveDense(reduced,F);
 return {tipDeflection:u[free.indexOf(nd-2)],length,EI};
}
const beamColumnLength=3000,beamColumnEI=200000*1.2e9;
const beamColumnPcr=Math.PI**2*beamColumnEI/(4*beamColumnLength**2);
const beamColumnP=0.25*beamColumnPcr,beamColumnH=1000;
const beamColumn=cantileverBeamColumn(4,beamColumnP,beamColumnH);
const theta=Math.sqrt(beamColumnP/beamColumnEI)*beamColumnLength;
const beamColumnExact=beamColumnH/(beamColumnP*Math.sqrt(beamColumnP/beamColumnEI))*(Math.tan(theta)-theta);
assert.ok(Math.abs(beamColumn.tipDeflection-beamColumnExact)/Math.abs(beamColumnExact)<1e-5,
 "four-element compression-plus-lateral beam-column deflection must match the exact beam-column solution");
const firstOrder=cantileverBeamColumn(4,0,beamColumnH);
assert.ok(beamColumn.tipDeflection>firstOrder.tipDeflection,
 "compression must amplify lateral deflection relative to first-order response");
assert.ok(Math.abs(beamColumn.tipDeflection/beamColumnExact-1)<1e-5);
