(function(root){
"use strict";
/** Initial-stress stiffness for a straight 3D Euler-Bernoulli frame member.
 * Axial force N>0 is tension; compression is negative.
 * Returns a 12x12 LOCAL matrix in [u,v,w,rx,ry,rz] order at i then j.
 * Member kernel only: not yet assembled into the global solver.
 */
function frame3DGeometricStiffness(length_mm,axialForce_N){
 const L=Number(length_mm),N=Number(axialForce_N);
 if(!(Number.isFinite(L)&&L>0))throw new RangeError("طول عضو برای سختی هندسی باید مثبت و متناهی باشد.");
 if(!Number.isFinite(N))throw new TypeError("نیروی محوری عضو برای سختی هندسی باید متناهی باشد.");
 const K=Array.from({length:12},()=>Array(12).fill(0));
 if(N===0)return K;
 const c=N/(30*L),m=[
  [36,3*L,-36,3*L],
  [3*L,4*L*L,-3*L,-L*L],
  [-36,-3*L,36,-3*L],
  [3*L,-L*L,-3*L,4*L*L]
 ];
 function add(ids,signs){
  for(let i=0;i<4;i++)for(let j=0;j<4;j++)K[ids[i]][ids[j]]+=c*signs[i]*m[i][j]*signs[j];
 }
 add([1,5,7,11],[1,1,1,1]);
 add([2,4,8,10],[1,-1,1,-1]);
 return K;
}
const api={frame3DGeometricStiffness};
root.SAHROUDFrame3DGeometricStiffness=api;
if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
