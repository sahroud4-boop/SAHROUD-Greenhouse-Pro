(function(root){
"use strict";
const tangentApi=(typeof module!=="undefined"&&module.exports)?require("./frame-3d-geometric-tangent.js"):root.SAHROUDFrame3DGeometricTangent;
const releaseApi=(typeof module!=="undefined"&&module.exports)?require("./frame-3d-end-release.js"):root.SAHROUDFrame3DEndRelease;
if(!tangentApi||!releaseApi)throw new Error("3D geometric tangent and end-release helpers must be loaded first.");
function zeros(n){return Array.from({length:n},()=>Array(n).fill(0))}
function transpose(A){return A[0].map((_,j)=>A.map(r=>r[j]))}
function multiply(A,B){return A.map(r=>B[0].map((_,j)=>r.reduce((s,v,k)=>s+v*B[k][j],0)))}
function norm(v){return Math.hypot(...v)}
function dot(a,b){return a.reduce((s,v,i)=>s+v*b[i],0)}
function unit(v){const n=norm(v);if(!(n>1e-12))throw new RangeError("Member direction must be nonzero.");return v.map(x=>x/n)}
function axes(a,b,orientation){
 const ex=unit([b.x-a.x,b.y-a.y,b.z-a.z]),hintVector=orientation&&(orientation.localZ||orientation.localY),hint=hintVector?[Number(hintVector.x),Number(hintVector.y),Number(hintVector.z)]:[0,0,1];
 if(!hint.every(Number.isFinite))throw new TypeError("Member orientation vector must be finite.");
 let z0=hint.map((v,i)=>v-dot(hint,ex)*ex[i]);if(norm(z0)<1e-8){const alt=Math.abs(ex[2])<0.9?[0,0,1]:[0,1,0];z0=alt.map((v,i)=>v-dot(alt,ex)*ex[i]);}
 const ez=unit(z0),cross=(u,v)=>[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],ey=unit(cross(ez,ex)),z=unit(cross(ex,ey));
 return [ex,ey,z];
}
function transformation(A){const T=zeros(12);for(let end=0;end<2;end++)for(let block=0;block<2;block++)for(let i=0;i<3;i++)for(let j=0;j<3;j++)T[end*6+block*3+i][end*6+block*3+j]=A[i][j];return T}
function materialStiffness(L,p){
 const {E,G,A,Iy,Iz,J}=p,k=zeros(12),ax=E*A/L,t=G*J/L;
 k[0][0]=k[6][6]=ax;k[0][6]=k[6][0]=-ax;k[3][3]=k[9][9]=t;k[3][9]=k[9][3]=-t;
 function put(ids,m){ids.forEach((r,i)=>ids.forEach((c,j)=>k[r][c]=m[i][j]))}
 const bz=[[12*E*Iz/L**3,6*E*Iz/L**2,-12*E*Iz/L**3,6*E*Iz/L**2],[6*E*Iz/L**2,4*E*Iz/L,-6*E*Iz/L**2,2*E*Iz/L],[-12*E*Iz/L**3,-6*E*Iz/L**2,12*E*Iz/L**3,-6*E*Iz/L**2],[6*E*Iz/L**2,2*E*Iz/L,-6*E*Iz/L**2,4*E*Iz/L]];
 put([1,5,7,11],bz);
 const by=[[12*E*Iy/L**3,-6*E*Iy/L**2,-12*E*Iy/L**3,-6*E*Iy/L**2],[-6*E*Iy/L**2,4*E*Iy/L,6*E*Iy/L**2,2*E*Iy/L],[-12*E*Iy/L**3,6*E*Iy/L**2,12*E*Iy/L**3,6*E*Iy/L**2],[-6*E*Iy/L**2,2*E*Iy/L,6*E*Iy/L**2,4*E*Iy/L]];
 put([2,4,8,10],by);return k;
}
function assembleFrame3DGeometricStiffness(model,axialForcesByElementId){
 if(!model||!Array.isArray(model.nodes)||!Array.isArray(model.elements))throw new TypeError("A spatial frame model is required.");
 if(!axialForcesByElementId||typeof axialForcesByElementId!=="object"||Array.isArray(axialForcesByElementId))throw new TypeError("Axial forces must be supplied by element ID.");
 const n=model.nodes.length;if(n<2||n>150)throw new RangeError("Spatial model node count is outside solver limits.");
 const nodes=model.nodes.map(p=>({x:Number(p.x),y:Number(p.y),z:Number(p.z)}));if(nodes.some(p=>![p.x,p.y,p.z].every(Number.isFinite)))throw new TypeError("Node coordinates must be finite.");
 const K=zeros(6*n),seen=new Set(),members=[],unsupportedElementIds=[];
 for(const el of model.elements){
  const id=String(el.id||"");if(!id||seen.has(id))throw new Error("Every spatial member must have a unique nonempty ID.");seen.add(id);
  if(el.type!=="frame3d"&&el.type!=="truss3d"){unsupportedElementIds.push(id);continue;}
  if(!Number.isInteger(el.i)||!Number.isInteger(el.j)||el.i<0||el.j<0||el.i>=n||el.j>=n||el.i===el.j)throw new RangeError("Invalid spatial member connectivity.");
  const a=nodes[el.i],b=nodes[el.j],delta=[b.x-a.x,b.y-a.y,b.z-a.z],L=norm(delta),A=Number(el.A),N=Number(axialForcesByElementId[id]);
  if(!(L>1e-9&&Number.isFinite(A)&&A>0))throw new RangeError("Member geometry and area must be positive and finite.");
  if(!Number.isFinite(N))throw new TypeError("A finite axial force is required for member "+id+".");
  const dofs=Array.from({length:6},(_,k)=>6*el.i+k).concat(Array.from({length:6},(_,k)=>6*el.j+k));
  if(el.type==="truss3d"){
   const direction=delta.map(v=>v/L),H=zeros(3);for(let i=0;i<3;i++)for(let j=0;j<3;j++)H[i][j]=(i===j?1:0)-direction[i]*direction[j];
   const Kg=zeros(12),trans=[0,1,2,6,7,8];for(let i=0;i<3;i++)for(let j=0;j<3;j++){const v=N/L*H[i][j];Kg[trans[i]][trans[j]]+=v;Kg[trans[i]][trans[j+3]]-=v;Kg[trans[i+3]][trans[j]]-=v;Kg[trans[i+3]][trans[j+3]]+=v;}
   for(let i=0;i<12;i++)for(let j=0;j<12;j++)K[dofs[i]][dofs[j]]+=Kg[i][j];
   members.push({id,type:el.type,length_mm:L,axialForce_N:N,globalDofs:dofs,globalGeometricStiffness:Kg});continue;
  }
  const E=Number(el.E),G=Number(el.G),Iy=Number(el.Iy),Iz=Number(el.Iz),J=Number(el.J);
  if(![E,G,Iy,Iz,J].every(v=>Number.isFinite(v)&&v>0))throw new RangeError("Frame material and section properties must be positive and finite.");
  const T=transformation(axes(a,b,el.orientation)),kl=materialStiffness(L,{E,G,A,Iy,Iz,J}),releases=el.releases||{},tangent=tangentApi.buildFrame3DGeometricTangent({materialStiffness:kl,length_mm:L,axialForce_N:N,releases}),materialCondensed=releaseApi.condenseFrame3DEndReleases(kl,releases);
  const geometricIncrement=tangent.K.map((row,i)=>row.map((v,j)=>v-materialCondensed.K[i][j])),R=tangent.active.map(dof=>T[dof]),kg=multiply(transpose(R),multiply(geometricIncrement,R));
  for(let i=0;i<12;i++)for(let j=0;j<12;j++)K[dofs[i]][dofs[j]]+=kg[i][j];
  members.push({id,type:el.type,length_mm:L,axialForce_N:N,activeLocalDofs:tangent.active,releasedLocalDofs:tangent.released,localGeometricStiffness:geometricIncrement,globalDofs:dofs,globalGeometricStiffness:kg});
 }
 return {K,units:"N, mm",members,unsupportedTrussElementIds:[],unsupportedElementIds,completeForMixedFrameTrussModel:unsupportedElementIds.length===0,checks:{frameGeometricStiffnessAssembled:true,endReleasesCondensedAfterMaterialPlusGeometricTangent:true,trussGeometricStiffnessIncluded:true,nonlinearEquilibriumSolved:false}};
}
const api={assembleFrame3DGeometricStiffness};root.SAHROUDFrame3DGeometricAssembly=api;if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
