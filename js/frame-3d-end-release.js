(function(root){
"use strict";
function zeros(r,c){return Array.from({length:r},()=>Array(c).fill(0))}
function transpose(A){return A[0].map((_,j)=>A.map(r=>r[j]))}
function multiply(A,B){return A.map(r=>B[0].map((_,j)=>r.reduce((s,v,k)=>s+v*B[k][j],0)))}
function vectorMultiply(A,x){return A.map(r=>r.reduce((s,v,i)=>s+v*x[i],0))}
function norm(v){return Math.hypot(...v)}
function solveSymmetricPseudo(A,b){
 const n=b.length;if(!n)return [];
 if(A.length!==n||A.some(r=>r.length!==n))throw new TypeError("Release submatrix must be square.");
 const M=A.map(r=>r.slice()),V=zeros(n,n);
 for(let i=0;i<n;i++){V[i][i]=1;for(let j=0;j<n;j++)if(!Number.isFinite(M[i][j])||Math.abs(M[i][j]-M[j][i])>1e-8*Math.max(1,Math.abs(M[i][j]),Math.abs(M[j][i])))throw new TypeError("Release submatrix must be finite and symmetric.");}
 for(let iter=0;iter<100*n*n;iter++){
  let p=0,q=0,largest=0;
  for(let i=0;i<n;i++)for(let j=i+1;j<n;j++)if(Math.abs(M[i][j])>largest){largest=Math.abs(M[i][j]);p=i;q=j;}
  const scale=Math.max(1,...M.map((r,i)=>Math.abs(r[i])));
  if(largest<=1e-13*scale)break;
  const tau=(M[q][q]-M[p][p])/(2*M[p][q]),t=(tau>=0?1:-1)/(Math.abs(tau)+Math.sqrt(1+tau*tau)),c=1/Math.sqrt(1+t*t),s=t*c;
  const app=M[p][p],aqq=M[q][q],apq=M[p][q];
  M[p][p]=app-t*apq;M[q][q]=aqq+t*apq;M[p][q]=M[q][p]=0;
  for(let k=0;k<n;k++)if(k!==p&&k!==q){const mkp=M[k][p],mkq=M[k][q];M[k][p]=M[p][k]=c*mkp-s*mkq;M[k][q]=M[q][k]=s*mkp+c*mkq;}
  for(let k=0;k<n;k++){const vkp=V[k][p],vkq=V[k][q];V[k][p]=c*vkp-s*vkq;V[k][q]=s*vkp+c*vkq;}
 }
 const eig=M.map((r,i)=>r[i]),maxEig=Math.max(0,...eig.map(Math.abs)),tol=Math.max(1,maxEig)*1e-10,projected=transpose(V).map(r=>r.reduce((s,v,i)=>s+v*b[i],0));
 for(let i=0;i<n;i++)if(eig[i]<-tol)throw new Error("Released stiffness block is not positive semidefinite.");
 for(let i=0;i<n;i++)if(Math.abs(eig[i])<=tol&&Math.abs(projected[i])>1e-8*Math.max(1,norm(b)))throw new Error("Applied member load is incompatible with a zero-stiffness released mode.");
 const coeff=projected.map((v,i)=>Math.abs(eig[i])<=tol?0:v/eig[i]);
 return V.map(r=>r.reduce((s,v,i)=>s+v*coeff[i],0));
}
function solveColumns(A,B){return B[0].map((_,j)=>solveSymmetricPseudo(A,B.map(r=>r[j]))).map((_,i)=>B.map((__,j)=>solveSymmetricPseudo(A,B.map(r=>r[j]))[i]));}
function condenseFrame3DEndReleases(localStiffness,releases,localLoad){
 if(!Array.isArray(localStiffness)||localStiffness.length!==12||localStiffness.some(r=>!Array.isArray(r)||r.length!==12||r.some(v=>!Number.isFinite(v))))throw new TypeError("A finite 12x12 local frame stiffness matrix is required.");
 const f=localLoad===undefined?Array(12).fill(0):localLoad.slice();if(!Array.isArray(f)||f.length!==12||!f.every(Number.isFinite))throw new TypeError("A finite 12-component local member load is required.");
 const release=releases||{},map={rx:3,ry:4,rz:5},released=[];
 for(const end of ["i","j"]){const spec=release[end]||{};for(const axis of Object.keys(spec)){if(!(axis in map)||typeof spec[axis]!=="boolean")throw new TypeError("End releases may only use boolean rx, ry and rz flags.");if(spec[axis])released.push(map[axis]+(end==="j"?6:0));}}
 const active=Array.from({length:12},(_,i)=>i).filter(i=>!released.includes(i));
 if(!released.length)return {active,released,K:localStiffness.map(r=>r.slice()),load:f,originalK:localStiffness.map(r=>r.slice()),originalLoad:f.slice(),recover(activeDisplacements){if(!Array.isArray(activeDisplacements)||activeDisplacements.length!==12)throw new TypeError("Expected 12 active local displacements.");return activeDisplacements.slice();}};
 const Kaa=active.map(i=>active.map(j=>localStiffness[i][j])),Kar=active.map(i=>released.map(j=>localStiffness[i][j])),Kra=released.map(i=>active.map(j=>localStiffness[i][j])),Krr=released.map(i=>released.map(j=>localStiffness[i][j]));
 const X=solveColumns(Krr,Kra),fr=released.map(i=>f[i]),y=solveSymmetricPseudo(Krr,fr),fa=active.map(i=>f[i]);
 const K=Kaa.map((r,i)=>r.map((v,j)=>v-Kar[i].reduce((s,x,k)=>s+x*X[k][j],0)));
 const load=fa.map((v,i)=>v-Kar[i].reduce((s,x,k)=>s+x*y[k],0));
 return {active,released,K,load,Krr,Kra,originalK:localStiffness.map(r=>r.slice()),originalLoad:f.slice(),
  recover(activeDisplacements){
   if(!Array.isArray(activeDisplacements)||activeDisplacements.length!==active.length||!activeDisplacements.every(Number.isFinite))throw new TypeError("Active local displacement vector has the wrong size or non-finite values.");
   const rhs=fr.map((v,i)=>v-Kra[i].reduce((s,x,k)=>s+x*activeDisplacements[k],0)),ur=solveSymmetricPseudo(Krr,rhs),full=Array(12).fill(0);
   active.forEach((d,i)=>full[d]=activeDisplacements[i]);released.forEach((d,i)=>full[d]=ur[i]);return full;
  }
 };
}
const api={condenseFrame3DEndReleases};root.SAHROUDFrame3DEndRelease=api;if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
