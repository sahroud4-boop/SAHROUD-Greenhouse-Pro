"use strict";
const assert=require("node:assert/strict");
const {assembleFrame3DGeometricStiffness}=require("../js/frame-3d-geometric-assembly.js");
const {frame3DGeometricStiffness}=require("../js/frame-3d-geometric-stiffness.js");
const {buildAxialForceMap}=require("../js/frame-3d-axial-force-map.js");
const base={nodes:[{x:0,y:0,z:0},{x:3000,y:0,z:0}],elements:[{id:"F1",type:"frame3d",i:0,j:1,A:6000,E:200000,G:76923,Iy:8e8,Iz:1.2e9,J:1.6e9}]};
const tension=assembleFrame3DGeometricStiffness(base,{F1:100000}),compression=assembleFrame3DGeometricStiffness(base,{F1:-100000}),zero=assembleFrame3DGeometricStiffness(base,{F1:0});
assert.equal(tension.K.length,12);assert.ok(tension.K.flat().every(Number.isFinite));
assert.ok(tension.K.every((r,i)=>r.every((v,j)=>Math.abs(v-tension.K[j][i])<1e-7)));
assert.ok(tension.K[1][1]>zero.K[1][1]);assert.ok(compression.K[1][1]<zero.K[1][1]);
assert.ok(zero.K.flat().every(v=>v===0));
const local=frame3DGeometricStiffness(3000,-100000);
for(let i=0;i<12;i++)for(let j=0;j<12;j++)assert.ok(Math.abs(compression.K[i][j]-local[i][j])<1e-7,"axis-aligned global assembly must equal local geometric stiffness");
const releasedModel={...base,elements:[{...base.elements[0],releases:{i:{rz:true},j:{ry:true}}}]};
const released=assembleFrame3DGeometricStiffness(releasedModel,{F1:-100000});
assert.deepEqual(released.members[0].releasedLocalDofs,[5,10]);
assert.ok(released.K.flat().every(Number.isFinite));
const oblique={nodes:[{x:0,y:0,z:0},{x:2000,y:1500,z:1000}],elements:[{...base.elements[0],orientation:{localZ:{x:0,y:0,z:1}}}]};
const rotated=assembleFrame3DGeometricStiffness(oblique,{F1:-50000});
assert.ok(rotated.K.flat().every(Number.isFinite));
assert.ok(rotated.K.every((r,i)=>r.every((v,j)=>Math.abs(v-rotated.K[j][i])<1e-7)));

function transposeForTest(A){return A[0].map((_,j)=>A.map(r=>r[j]));}
function multiplyForTest(A,B){return A.map(r=>B[0].map((_,j)=>r.reduce((s,v,k)=>s+v*B[k][j],0)));}

function rotateVector(v,axis,angle){
 const n=Math.hypot(...axis),u=axis.map(x=>x/n),co=Math.cos(angle),si=Math.sin(angle),d=u.reduce((s,x,i)=>s+x*v[i],0);
 const cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];
 return v.map((x,i)=>co*x+si*cross[i]+(1-co)*d*u[i]);
}
const rotationAxis=[1,2,3],rotationAngle=0.83;
const q=[0,1,2].map(i=>[0,1,2].map(j=>rotateVector([j===0?1:0,j===1?1:0,j===2?1:0],rotationAxis,rotationAngle)[i]));
const rotatePoint=p=>rotateVector(p,rotationAxis,rotationAngle);
const rotatedNodes=base.nodes.map(p=>{const v=rotatePoint([p.x,p.y,p.z]);return {x:v[0],y:v[1],z:v[2]};});
const rotatedHint=rotatePoint([0,0,1]);
const rotatedFrame=assembleFrame3DGeometricStiffness({nodes:rotatedNodes,elements:[{...base.elements[0],orientation:{localZ:{x:rotatedHint[0],y:rotatedHint[1],z:rotatedHint[2]}}}]},{F1:-100000});
const D=Array.from({length:12},()=>Array(12).fill(0));
for(let end=0;end<2;end++)for(let block=0;block<2;block++)for(let i=0;i<3;i++)for(let j=0;j<3;j++)D[end*6+block*3+i][end*6+block*3+j]=q[i][j];
const expected=multiplyForTest(multiplyForTest(D,compression.K),transposeForTest(D));
for(let i=0;i<12;i++)for(let j=0;j<12;j++)assert.ok(Math.abs(rotatedFrame.K[i][j]-expected[i][j])<1e-6*Math.max(1,Math.abs(expected[i][j])),"geometric stiffness must be rotationally covariant in global coordinates");
// Reversing a member's i/j connectivity must not change its assembled global stiffness.
const reversedFrame=assembleFrame3DGeometricStiffness({nodes:base.nodes,elements:[{...base.elements[0],i:1,j:0}]},{F1:-100000});
for(let i=0;i<12;i++)for(let j=0;j<12;j++)assert.ok(Math.abs(reversedFrame.K[i][j]-compression.K[i][j])<1e-7*Math.max(1,Math.abs(compression.K[i][j])),"frame geometric stiffness must be invariant to member end reversal in fixed global node order");
const trussForward=assembleFrame3DGeometricStiffness({nodes:base.nodes,elements:[{id:"TR",type:"truss3d",i:0,j:1,A:1000}]},{TR:-20000});
const trussReverse=assembleFrame3DGeometricStiffness({nodes:base.nodes,elements:[{id:"TR",type:"truss3d",i:1,j:0,A:1000}]},{TR:-20000});
for(let i=0;i<12;i++)for(let j=0;j<12;j++)assert.ok(Math.abs(trussReverse.K[i][j]-trussForward.K[i][j])<1e-10,"truss geometric stiffness must be invariant to member end reversal in fixed global node order");

// Oblique 3D truss: verify the exact projector (I - n*n^T), coupling,
// axial null mode, and rigid-translation null mode in global coordinates.
const diagonalNodes=[{x:0,y:0,z:0},{x:3000,y:4000,z:0}],diagonalLength=5000,diagonalN=-25000;
const diagonalModel={nodes:diagonalNodes,elements:[{id:"D1",type:"truss3d",i:0,j:1,A:1200}]};
const diagonal=assembleFrame3DGeometricStiffness(diagonalModel,{D1:diagonalN});
const nvec=[0.6,0.8,0],projector=Array.from({length:3},(_,i)=>Array.from({length:3},(_,j)=>(i===j?1:0)-nvec[i]*nvec[j]));
const factor=diagonalN/diagonalLength,translationDofs=[0,1,2,6,7,8];
for(let i=0;i<3;i++)for(let j=0;j<3;j++){
 const expected=factor*projector[i][j];
 assert.ok(Math.abs(diagonal.K[i][j]-expected)<1e-12,"diagonal truss i-i block must equal N/L*(I-n*nT)");
 assert.ok(Math.abs(diagonal.K[i][j+6]+expected)<1e-12,"diagonal truss i-j block must be negative projector");
 assert.ok(Math.abs(diagonal.K[i+6][j]+expected)<1e-12,"diagonal truss j-i block must be negative projector");
 assert.ok(Math.abs(diagonal.K[i+6][j+6]-expected)<1e-12,"diagonal truss j-j block must equal projector");
}
const rigidTranslation=Array(12).fill(0);rigidTranslation[0]=rigidTranslation[6]=2;rigidTranslation[1]=rigidTranslation[7]=-3;rigidTranslation[2]=rigidTranslation[8]=4;
const axialExtension=Array(12).fill(0);axialExtension[6]=nvec[0];axialExtension[7]=nvec[1];
const quadratic=(M,v)=>v.reduce((sum,x,i)=>sum+x*M[i].reduce((s,a,j)=>s+a*v[j],0),0);
const matVec=(M,v)=>M.map(row=>row.reduce((s,a,j)=>s+a*v[j],0));
assert.ok(Math.max(...matVec(diagonal.K,rigidTranslation).map(Math.abs))<1e-12,"diagonal truss must have zero geometric force under rigid translation");
assert.ok(Math.abs(quadratic(diagonal.K,axialExtension))<1e-12,"diagonal truss geometric stiffness must have zero axial-extension mode");
const transverseMotion=Array(12).fill(0);transverseMotion[8]=1;
assert.ok(quadratic(diagonal.K,transverseMotion)<0,"compressive diagonal truss must reduce transverse tangent stiffness");
const diagonalTension=assembleFrame3DGeometricStiffness(diagonalModel,{D1:-diagonalN});
assert.ok(quadratic(diagonalTension.K,transverseMotion)>0,"tensile diagonal truss must increase transverse tangent stiffness");
assert.ok(diagonal.K.every((row,i)=>row.every((v,j)=>Math.abs(v-diagonal.K[j][i])<1e-12)),"diagonal truss global matrix must be symmetric");
assert.ok(diagonal.members[0].globalGeometricStiffness.flat().every(Number.isFinite));

const mixed={...base,elements:[...base.elements,{id:"T1",type:"truss3d",i:0,j:1,A:1000,E:200000}]};
const axial=buildAxialForceMap(mixed,{members:[{id:"F1",localEndForces:{N1_N:100000,N2_N:-100000}},{id:"T1",axial_N:-20000}]});
assert.equal(axial.complete,true);assert.deepEqual(axial.axialForcesByElementId,{F1:-100000,T1:-20000});
const complete=assembleFrame3DGeometricStiffness(mixed,axial.axialForcesByElementId);
assert.deepEqual(complete.unsupportedTrussElementIds,[]);assert.equal(complete.completeForMixedFrameTrussModel,true);assert.equal(complete.checks.trussGeometricStiffnessIncluded,true);
assert.ok(Math.abs((complete.K[1][1]-compression.K[1][1])-(-20000/3000))<1e-10,"truss compression geometric stiffness must be assembled in transverse direction");
assert.ok(Math.abs(complete.K[0][0]-compression.K[0][0])<1e-10,"axial-direction truss geometric stiffness must be zero for an axis-aligned member");
assert.throws(()=>assembleFrame3DGeometricStiffness(base,{}),/finite axial force/);
assert.throws(()=>assembleFrame3DGeometricStiffness(base,{F1:Infinity}),/finite axial force/);
assert.throws(()=>assembleFrame3DGeometricStiffness({...base,elements:[base.elements[0],base.elements[0]]},{F1:-100}),/unique/);
console.log("3D global geometric stiffness assembly regression tests passed.");
