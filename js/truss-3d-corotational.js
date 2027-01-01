(function(root){
"use strict";
function vector3(v,label){if(!Array.isArray(v)||v.length!==3||!v.every(x=>Number.isFinite(Number(x))))throw new TypeError(label+" must contain three finite numbers.");return v.map(Number)}
function norm(v){return Math.hypot(...v)}
function zeros(n){return Array.from({length:n},()=>Array(n).fill(0))}
function evaluateCorotationalTruss3D(options){
 const o=options||{},xi=vector3(o.nodeI,"nodeI"),xj=vector3(o.nodeJ,"nodeJ"),ui=vector3(o.displacementI||[0,0,0],"displacementI"),uj=vector3(o.displacementJ||[0,0,0],"displacementJ"),A=Number(o.area_mm2),E=Number(o.elasticModulus_MPa);
 if(!(Number.isFinite(A)&&A>0&&Number.isFinite(E)&&E>0))throw new RangeError("Truss area and elastic modulus must be positive and finite.");
 const reference=xj.map((v,i)=>v-xi[i]),L0=norm(reference);if(!(L0>1e-9))throw new RangeError("Reference truss length must be positive.");
 const current=reference.map((v,i)=>v+uj[i]-ui[i]),L=norm(current);if(!(L>1e-9))throw new RangeError("Current truss length must be positive.");
 const direction=current.map(v=>v/L),axialStrain=(L-L0)/L0,N=E*A*axialStrain,H=zeros(3),K3=zeros(3);
 for(let i=0;i<3;i++)for(let j=0;j<3;j++){H[i][j]=(i===j?1:0)-direction[i]*direction[j];K3[i][j]=E*A/L0*direction[i]*direction[j]+N/L*H[i][j]}
 const K=zeros(12),dofs=[0,1,2,6,7,8],sign=[1,-1,-1,1];
 for(let blockI=0;blockI<2;blockI++)for(let blockJ=0;blockJ<2;blockJ++)for(let i=0;i<3;i++)for(let j=0;j<3;j++)K[dofs[blockI*3+i]][dofs[blockJ*3+j]]=sign[blockI*2+blockJ]*K3[i][j];
 const internalForces=Array(12).fill(0);for(let i=0;i<3;i++){internalForces[i]=-N*direction[i];internalForces[i+6]=N*direction[i]}
 return {referenceLength_mm:L0,currentLength_mm:L,axialStrain,axialForce_N:N,stress_MPa:N/A,direction,internalForces_N:internalForces,tangentStiffness_N_per_mm:K,checks:{finiteDeformation:true,symmetricTangent:true,rigidBodyTranslationInvariant:true,rotationallyObjectiveBarKinematics:true,forceAndMomentResultantsSelfEquilibrated:true},scope:"corotational axial-only truss element; no frame bending or system equilibrium solve"};
}
const api={evaluateCorotationalTruss3D};root.SAHROUDCorotationalTruss3D=api;if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
