(function(root){
"use strict";
function solveLinear(A,b){
 const n=b.length;
 if(!n||A.length!==n||A.some(r=>r.length!==n)||!A.every(r=>r.every(Number.isFinite))||!b.every(Number.isFinite))throw new Error("دستگاه معادلات سه‌بعدی نامعتبر است.");
 const scale=A.map((r,i)=>{if(!(r[i]>0&&Number.isFinite(r[i])))throw new Error("ماتریس سختی سه‌بعدی تکین یا دارای DOF آزاد بدون سختی است.");return 1/Math.sqrt(r[i])});
 const M=A.map((r,i)=>[...r.map((v,j)=>v*scale[i]*scale[j]),b[i]*scale[i]]);
 let max=0;for(let i=0;i<n;i++)for(let j=0;j<n;j++)max=Math.max(max,Math.abs(M[i][j]));
 if(!(max>0&&Number.isFinite(max)))throw new Error("ماتریس سختی سه‌بعدی تهی است.");
 for(let k=0;k<n;k++){
  let pivot=k;for(let i=k+1;i<n;i++)if(Math.abs(M[i][k])>Math.abs(M[pivot][k]))pivot=i;
  if(Math.abs(M[pivot][k])<=1e-12*max)throw new Error("مدل خرپایی سه‌بعدی ناپایدار یا دارای مکانیزم است.");
  [M[k],M[pivot]]=[M[pivot],M[k]];const d=M[k][k];
  for(let j=k;j<=n;j++)M[k][j]/=d;
  for(let i=0;i<n;i++)if(i!==k){const f=M[i][k];for(let j=k;j<=n;j++)M[i][j]-=f*M[k][j]}
 }
 return M.map((r,i)=>r[n]*scale[i]);
}
function analyzeTruss3D(model){
 if(!model||!Array.isArray(model.nodes)||!Array.isArray(model.elements)||!Array.isArray(model.restraints)||!Array.isArray(model.loads))throw new TypeError("مدل خرپایی سه‌بعدی ناقص است.");
 const n=model.nodes.length,nd=3*n;
 if(n<2||n>250||!model.elements.length)throw new RangeError("تعداد گره یا عضو خرپای سه‌بعدی نامعتبر است.");
 const nodes=model.nodes.map(p=>({x:Number(p.x),y:Number(p.y),z:Number(p.z)}));
 if(nodes.some(p=>![p.x,p.y,p.z].every(Number.isFinite)))throw new TypeError("مختصات سه‌بعدی گره‌ها باید متناهی باشد.");
 const K=Array.from({length:nd},()=>Array(nd).fill(0)),F=Array(nd).fill(0),members=[];
 for(const load of model.loads){
  if(!Number.isInteger(load.node)||load.node<0||load.node>=n)throw new RangeError("شماره گره بار سه‌بعدی نامعتبر است.");
  const values=[load.fx??0,load.fy??0,load.fz??0].map(Number);
  if(!values.every(Number.isFinite))throw new TypeError("بار گره‌ای سه‌بعدی باید متناهی باشد.");
  values.forEach((v,k)=>F[3*load.node+k]+=v);
 }
 for(let index=0;index<model.elements.length;index++){
  const el=model.elements[index];
  if(el.type&&el.type!=="truss3d")throw new TypeError("این حل‌گر فقط عضو truss3d محوری را می‌پذیرد.");
  if(!Number.isInteger(el.i)||!Number.isInteger(el.j)||el.i<0||el.j<0||el.i>=n||el.j>=n||el.i===el.j)throw new RangeError("اتصال عضو سه‌بعدی نامعتبر است.");
  const a=nodes[el.i],b=nodes[el.j],d=[b.x-a.x,b.y-a.y,b.z-a.z],L=Math.hypot(...d);
  if(!(L>1e-9))throw new RangeError("طول عضو سه‌بعدی باید مثبت باشد.");
  const A=Number(el.A),E=Number(el.E);
  if(!(A>0&&E>0&&Number.isFinite(A)&&Number.isFinite(E)))throw new RangeError("A و E عضو سه‌بعدی باید مثبت و متناهی باشند.");
  const direction=d.map(v=>v/L),k=A*E/L,dofs=[3*el.i,3*el.i+1,3*el.i+2,3*el.j,3*el.j+1,3*el.j+2],v=[...direction.map(x=>-x),...direction];
  for(let r=0;r<6;r++)for(let c=0;c<6;c++)K[dofs[r]][dofs[c]]+=k*v[r]*v[c];
  members.push({id:String(el.id||"T"+(index+1)),i:el.i,j:el.j,L,A,E,direction,dofs,stiffness:k});
 }
 const restrained=new Set();
 for(const r of model.restraints){
  if(!Number.isInteger(r.node)||r.node<0||r.node>=n||!Array.isArray(r.dofs)||r.dofs.length!==3||r.dofs.some(v=>typeof v!=="boolean"))throw new TypeError("تکیه‌گاه سه‌بعدی باید سه مقدار بولی برای انتقال داشته باشد.");
  r.dofs.forEach((v,k)=>{if(v)restrained.add(3*r.node+k)});
 }
 const free=Array.from({length:nd},(_,i)=>i).filter(i=>!restrained.has(i)),u=Array(nd).fill(0);
 if(free.length){const uf=solveLinear(free.map(i=>free.map(j=>K[i][j])),free.map(i=>F[i]));free.forEach((d,i)=>u[d]=uf[i]);}
 const Ku=K.map(r=>r.reduce((sum,v,i)=>sum+v*u[i],0)),reaction=Ku.map((v,i)=>v-F[i]);
 const memberResults=members.map(m=>{
  const extension=m.direction.reduce((sum,c,k)=>sum+c*(u[m.dofs[k+3]]-u[m.dofs[k]]),0),N=m.stiffness*extension;
  return {id:m.id,i:m.i,j:m.j,length_mm:m.L,axial_N:N,stress_MPa:N/m.A,extension_mm:extension,behavior:"axial-only"};
 });
 const resultant=vector=>{
  const force={fx:0,fy:0,fz:0,mx:0,my:0,mz:0};
  for(let i=0;i<n;i++){
   const p=nodes[i],fx=vector[3*i],fy=vector[3*i+1],fz=vector[3*i+2];
   force.fx+=fx;force.fy+=fy;force.fz+=fz;
   force.mx+=p.y*fz-p.z*fy;force.my+=p.z*fx-p.x*fz;force.mz+=p.x*fy-p.y*fx;
  }
  return force;
 };
 const supportVector=Array(nd).fill(0);restrained.forEach(i=>supportVector[i]=reaction[i]);
 const applied=resultant(F),support=resultant(supportVector),residual={};
 for(const key of ["fx","fy","fz","mx","my","mz"])residual[key]=applied[key]+support[key];
 const relative={};for(const key of Object.keys(residual))relative[key]=Math.abs(residual[key])/Math.max(1,Math.abs(applied[key]),Math.abs(support[key]));
 const maxRelativeError=Math.max(...Object.values(relative)),equilibrium={applied,support,residual,relative,maxRelativeError,tolerance:1e-6,passed:maxRelativeError<=1e-6};
 return {modelType:"axial-truss-3d",units:"N, mm, MPa, mm2",displacements:u.map((value,i)=>({node:Math.floor(i/3),dof:["ux_mm","uy_mm","uz_mm"][i%3],value})),reactions:reaction.map((value,i)=>({node:Math.floor(i/3),dof:["Fx_N","Fy_N","Fz_N"][i%3],value})).filter(v=>restrained.has(3*v.node+["Fx_N","Fy_N","Fz_N"].indexOf(v.dof))),members:memberResults,equilibrium,checks:{allMembersAxialOnly:true,threeTranslationalDofsPerNode:true,rotationalDofsNotModeled:true,stabilityCheckedByLinearSolve:true,designApproval:false}};
}
const api={analyzeTruss3D};root.SAHROUDTruss3D=api;if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
