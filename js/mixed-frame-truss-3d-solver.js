(function(root){
"use strict";
const endReleaseApi=(typeof module!=="undefined"&&module.exports)?require("./frame-3d-end-release.js"):root.SAHROUDFrame3DEndRelease;
if(!endReleaseApi||typeof endReleaseApi.condenseFrame3DEndReleases!=="function")throw new Error("ماژول آزادسازی انتهایی قاب سه‌بعدی بارگذاری نشده است.");
function solveLinear(A,b){
 const n=b.length;if(!n||A.length!==n||A.some(r=>r.length!==n)||!A.every(r=>r.every(Number.isFinite))||!b.every(Number.isFinite))throw new Error("دستگاه معادلات قاب فضایی نامعتبر است.");
 const scale=A.map((r,i)=>{if(!(r[i]>0&&Number.isFinite(r[i])))throw new Error("ماتریس سختی قاب فضایی تکین یا دارای مکانیزم است.");return 1/Math.sqrt(r[i])});
 const M=A.map((r,i)=>[...r.map((v,j)=>v*scale[i]*scale[j]),b[i]*scale[i]]);
 let max=0;for(let i=0;i<n;i++)for(let j=0;j<n;j++)max=Math.max(max,Math.abs(M[i][j]));
 if(!(max>0&&Number.isFinite(max)))throw new Error("ماتریس سختی قاب فضایی تهی است.");
 for(let k=0;k<n;k++){let p=k;for(let i=k+1;i<n;i++)if(Math.abs(M[i][k])>Math.abs(M[p][k]))p=i;if(Math.abs(M[p][k])<=1e-12*max){const error=new Error("مدل فضایی ناپایدار یا دارای مکانیزم است.");error.pivotIndex=k;throw error;}[M[k],M[p]]=[M[p],M[k]];const d=M[k][k];for(let j=k;j<=n;j++)M[k][j]/=d;for(let i=0;i<n;i++)if(i!==k){const f=M[i][k];for(let j=k;j<=n;j++)M[i][j]-=f*M[k][j]}}
 return M.map((r,i)=>r[n]*scale[i]);
}
function zeros(n){return Array.from({length:n},()=>Array(n).fill(0))}
function transpose(A){return A[0].map((_,j)=>A.map(r=>r[j]))}
function multiply(A,B){return A.map(r=>B[0].map((_,j)=>r.reduce((s,v,k)=>s+v*B[k][j],0)))}
function vectorMultiply(A,x){return A.map(r=>r.reduce((s,v,i)=>s+v*x[i],0))}
function dot(a,b){return a.reduce((s,v,i)=>s+v*b[i],0)}
function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
function norm(a){return Math.hypot(...a)}
function unit(a){const n=norm(a);if(!(n>1e-12))throw new RangeError("بردار جهت محلی عضو صفر است.");return a.map(v=>v/n)}
function frameLocalAxes(a,b,orientation){
 const ex=unit([b.x-a.x,b.y-a.y,b.z-a.z]),axisHint=orientation&&(orientation.localZ||orientation.localY),hint=axisHint?[Number(axisHint.x),Number(axisHint.y),Number(axisHint.z)]:[0,0,1];
 if(!hint.every(Number.isFinite))throw new TypeError("بردار جهت محلی عضو باید متناهی باشد.");
 let ez0=hint.map((v,i)=>v-dot(hint,ex)*ex[i]);
 if(norm(ez0)<1e-8){const alt=Math.abs(ex[2])<0.9?[0,0,1]:[0,1,0];ez0=alt.map((v,i)=>v-dot(alt,ex)*ex[i]);}
 const ez=unit(ez0),ey=unit(cross(ez,ex)),z=unit(cross(ex,ey));
 return [ex,ey,z];
}
function frameLocalStiffness(L,p){
 const {E,G,A,Iy,Iz,J}=p,k=zeros(12),ax=E*A/L,t=G*J/L;
 k[0][0]=k[6][6]=ax;k[0][6]=k[6][0]=-ax;
 k[3][3]=k[9][9]=t;k[3][9]=k[9][3]=-t;
 function put(ids,m){ids.forEach((r,i)=>ids.forEach((c,j)=>k[r][c]=m[i][j]))}
 const bz=[[12*E*Iz/L**3,6*E*Iz/L**2,-12*E*Iz/L**3,6*E*Iz/L**2],
 [6*E*Iz/L**2,4*E*Iz/L,-6*E*Iz/L**2,2*E*Iz/L],
 [-12*E*Iz/L**3,-6*E*Iz/L**2,12*E*Iz/L**3,-6*E*Iz/L**2],
 [6*E*Iz/L**2,2*E*Iz/L,-6*E*Iz/L**2,4*E*Iz/L]];
 put([1,5,7,11],bz);
 const by=[[12*E*Iy/L**3,-6*E*Iy/L**2,-12*E*Iy/L**3,-6*E*Iy/L**2],
 [-6*E*Iy/L**2,4*E*Iy/L,6*E*Iy/L**2,2*E*Iy/L],
 [-12*E*Iy/L**3,6*E*Iy/L**2,12*E*Iy/L**3,6*E*Iy/L**2],
 [-6*E*Iy/L**2,2*E*Iy/L,6*E*Iy/L**2,4*E*Iy/L]];
 put([2,4,8,10],by);
 return k;
}
function transformation(axes){
 const T=zeros(12);
 for(let end=0;end<2;end++)for(let block=0;block<2;block++)for(let i=0;i<3;i++)for(let j=0;j<3;j++)T[end*6+block*3+i][end*6+block*3+j]=axes[i][j];
 return T;
}
function analyzeFrameTruss3D(model){
 if(!model||!Array.isArray(model.nodes)||!Array.isArray(model.elements)||!Array.isArray(model.restraints)||!Array.isArray(model.loads))throw new TypeError("مدل قاب و خرپای سه‌بعدی ناقص است.");
 const n=model.nodes.length,nd=6*n;if(n<2||n>150||!model.elements.length)throw new RangeError("تعداد گره یا عضو مدل فضایی نامعتبر است.");
 const nodes=model.nodes.map(p=>({x:Number(p.x),y:Number(p.y),z:Number(p.z)}));if(nodes.some(p=>![p.x,p.y,p.z].every(Number.isFinite)))throw new TypeError("مختصات گره‌ها باید متناهی باشد.");
 const K=zeros(nd),F=Array(nd).fill(0),data=[],frameNodes=new Set();
 for(const l of model.loads){if(!Number.isInteger(l.node)||l.node<0||l.node>=n)throw new RangeError("شماره گره بار فضایی نامعتبر است.");const vals=[l.fx??0,l.fy??0,l.fz??0,l.mx??0,l.my??0,l.mz??0].map(Number);if(!vals.every(Number.isFinite))throw new TypeError("بار گره‌ای فضایی باید متناهی باشد.");vals.forEach((v,k)=>F[6*l.node+k]+=v)}
 for(let index=0;index<model.elements.length;index++){
  const el=model.elements[index];if(!Number.isInteger(el.i)||!Number.isInteger(el.j)||el.i<0||el.j<0||el.i>=n||el.j>=n||el.i===el.j)throw new RangeError("اتصال عضو فضایی نامعتبر است.");
  const a=nodes[el.i],b=nodes[el.j],L=norm([b.x-a.x,b.y-a.y,b.z-a.z]);if(!(L>1e-9))throw new RangeError("طول عضو فضایی باید مثبت باشد.");
  const type=el.type||"frame3d",A=Number(el.A),E=Number(el.E);if(!(A>0&&E>0&&Number.isFinite(A)&&Number.isFinite(E)))throw new RangeError("A و E عضو فضایی باید مثبت باشند.");
  const dofs=Array.from({length:6},(_,k)=>6*el.i+k).concat(Array.from({length:6},(_,k)=>6*el.j+k));
  if(type==="truss3d"){
   const dir=[(b.x-a.x)/L,(b.y-a.y)/L,(b.z-a.z)/L],v=[...dir.map(x=>-x),...dir],k=A*E/L;
   for(let r=0;r<6;r++)for(let c=0;c<6;c++)K[dofs[[0,1,2,6,7,8][r]]][dofs[[0,1,2,6,7,8][c]]]+=k*v[r]*v[c];
   data.push({id:String(el.id||"T"+(index+1)),type,L,A,E,dofs,dir,k});continue;
  }
  if(type!=="frame3d")throw new TypeError("نوع عضو باید frame3d یا truss3d باشد.");
  const G=Number(el.G),Iy=Number(el.Iy),Iz=Number(el.Iz),J=Number(el.J);if(![G,Iy,Iz,J].every(v=>Number.isFinite(v)&&v>0))throw new RangeError("برای frame3d مقادیر مثبت G، Iy، Iz و J الزامی است.");
  const axes=frameLocalAxes(a,b,el.orientation),T=transformation(axes),kl=frameLocalStiffness(L,{E,G,A,Iy,Iz,J}),releaseData=endReleaseApi.condenseFrame3DEndReleases(kl,el.releases||{},Array(12).fill(0));
  const R=releaseData.active.map(localDof=>T[localDof]),kg=multiply(transpose(R),multiply(releaseData.K,R));
  for(let r=0;r<12;r++)for(let c=0;c<12;c++)K[dofs[r]][dofs[c]]+=kg[r][c];
  frameNodes.add(el.i);frameNodes.add(el.j);data.push({id:String(el.id||"F"+(index+1)),type,L,A,E,G,Iy,Iz,J,dofs,axes,T,kl,releases:el.releases||{},releaseData,memberLoadVector:Array(12).fill(0)});
 }
 const memberById=new Map(data.map(member=>[member.id,member]));
 const seenMemberLoads=new Set();
 for(const load of (model.memberLoads||[])){
  const id=String(load.elementId||"");
  const member=memberById.get(id);
  if(!member)throw new RangeError("بار گسترده باید به عضو frame3d موجود ارجاع دهد.");
  if(seenMemberLoads.has(id))throw new Error("برای هر عضو فقط یک بردار بار گسترده تجمیع‌شده مجاز است.");
  seenMemberLoads.add(id);
  const q=[load.qx??0,load.qy??0,load.qz??0].map(Number);
  if(!q.every(Number.isFinite))throw new TypeError("بار گسترده محلی qx، qy و qz باید متناهی باشد.");
  const [qx,qy,qz]=q,L=member.L,v=member.memberLoadVector;
  v[0]+=qx*L/2;v[6]+=qx*L/2;
  v[1]+=qy*L/2;v[5]+=qy*L*L/12;v[7]+=qy*L/2;v[11]-=qy*L*L/12;
  v[2]+=qz*L/2;v[4]-=qz*L*L/12;v[8]+=qz*L/2;v[10]+=qz*L*L/12;
  const condensed=endReleaseApi.condenseFrame3DEndReleases(member.kl,member.releases,v),R=condensed.active.map(localDof=>member.T[localDof]),globalEquivalent=vectorMultiply(transpose(R),condensed.load);
  globalEquivalent.forEach((value,k)=>F[member.dofs[k]]+=value);
  member.releaseData=condensed;
  member.memberLoadVector=v.slice();
  member.memberLoad={qx_N_per_mm:qx,qy_N_per_mm:qy,qz_N_per_mm:qz,localEquivalentN_Nmm:v.slice()};
 }
 const geometricById=new Map(),geometric=model.geometricStiffness||null;
 if(geometric){
  if(!Array.isArray(geometric.K)||geometric.K.length!==nd||geometric.K.some(row=>!Array.isArray(row)||row.length!==nd||row.some(v=>!Number.isFinite(v))))throw new TypeError("ماتریس سختی هندسی سراسری باید ابعاد و مقادیر معتبر داشته باشد.");
  for(let i=0;i<nd;i++)for(let j=0;j<nd;j++){if(Math.abs(geometric.K[i][j]-geometric.K[j][i])>1e-8*Math.max(1,Math.abs(geometric.K[i][j]),Math.abs(geometric.K[j][i])))throw new Error("ماتریس سختی هندسی باید متقارن باشد.");K[i][j]+=geometric.K[i][j];}
  if(!Array.isArray(geometric.members))throw new TypeError("ماتریس‌های هندسی تک‌عضوی الزامی هستند.");
  const memberData=new Map(data.map(e=>[e.id,e])),assembledMemberGeometric=zeros(nd);
  for(const gm of geometric.members){
   const id=String(gm.id||""),member=memberData.get(id);if(!member||geometricById.has(id))throw new Error("عضو سختی هندسی باید دقیقاً با یک عضو حل‌گر متناظر باشد: "+id);
   if(!Array.isArray(gm.globalGeometricStiffness)||gm.globalGeometricStiffness.length!==12||gm.globalGeometricStiffness.some(row=>!Array.isArray(row)||row.length!==12||row.some(v=>!Number.isFinite(v))))throw new TypeError("ماتریس هندسی عضو باید ۱۲ در ۱۲ و متناهی باشد: "+id);
   if(!Array.isArray(gm.globalDofs)||gm.globalDofs.length!==12||gm.globalDofs.some((dof,k)=>dof!==member.dofs[k]))throw new Error("نگاشت DOF ماتریس هندسی با عضو حل‌گر سازگار نیست: "+id);
   for(let i=0;i<12;i++)for(let j=0;j<12;j++){
    const value=gm.globalGeometricStiffness[i][j],transposeValue=gm.globalGeometricStiffness[j][i];
    if(Math.abs(value-transposeValue)>1e-8*Math.max(1,Math.abs(value),Math.abs(transposeValue)))throw new Error("ماتریس هندسی عضو باید متقارن باشد: "+id);
    assembledMemberGeometric[member.dofs[i]][member.dofs[j]]+=value;
   }
   if(member.type==="frame3d"){
    const local=gm.localGeometricStiffness,activeCount=member.releaseData.active.length;
    if(!Array.isArray(local)||local.length!==activeCount||local.some(row=>!Array.isArray(row)||row.length!==activeCount||row.some(v=>!Number.isFinite(v))))throw new TypeError("ماتریس هندسی محلی قاب با DOFهای فعال سازگار نیست: "+id);
    for(let i=0;i<activeCount;i++)for(let j=0;j<activeCount;j++)if(Math.abs(local[i][j]-local[j][i])>1e-8*Math.max(1,Math.abs(local[i][j]),Math.abs(local[j][i])))throw new Error("ماتریس هندسی محلی قاب باید متقارن باشد: "+id);
   }
   geometricById.set(id,gm);member.geometricStiffness=gm;
  }
  if(geometricById.size!==data.length)throw new Error("برای تمام اعضای مدل باید ماتریس سختی هندسی تک‌عضوی ارائه شود.");
  for(let i=0;i<nd;i++)for(let j=0;j<nd;j++)if(Math.abs(assembledMemberGeometric[i][j]-geometric.K[i][j])>1e-8*Math.max(1,Math.abs(assembledMemberGeometric[i][j]),Math.abs(geometric.K[i][j])))throw new Error("ماتریس هندسی سراسری با جمع ماتریس‌های اعضا سازگار نیست.");
 }
 const restrained=new Set();for(const r of model.restraints){if(!Number.isInteger(r.node)||r.node<0||r.node>=n||!Array.isArray(r.dofs)||r.dofs.length!==6||r.dofs.some(v=>typeof v!=="boolean"))throw new TypeError("تکیه‌گاه فضایی باید شش مقدار بولی داشته باشد.");r.dofs.forEach((v,k)=>{if(v)restrained.add(6*r.node+k)})}
 const free=[];for(let node=0;node<n;node++)for(let d=0;d<6;d++){const id=6*node+d;if(!restrained.has(id)&&(d<3||frameNodes.has(node)))free.push(id)}
 const u=Array(nd).fill(0);if(free.length){let uf;try{uf=solveLinear(free.map(i=>free.map(j=>K[i][j])),free.map(i=>F[i]))}catch(error){if(Number.isInteger(error.pivotIndex)){const globalDof=free[error.pivotIndex],nodeId=Math.floor(globalDof/6),dofNames=["ux","uy","uz","rx","ry","rz"],attached=data.filter(member=>member.dofs.includes(globalDof)).map(member=>member.id);error.message+=" [diagnostic: node="+nodeId+", dof="+dofNames[globalDof%6]+", xyz_mm="+JSON.stringify(nodes[nodeId])+", connected_members="+JSON.stringify(attached)+"]"}throw error}free.forEach((d,i)=>u[d]=uf[i])}
 const Ku=vectorMultiply(K,u),reaction=Ku.map((v,i)=>v-F[i]);
 const results=data.map(e=>{
  if(e.type==="truss3d"){const extension=dot(e.dir,[u[e.dofs[6]]-u[e.dofs[0]],u[e.dofs[7]]-u[e.dofs[1]],u[e.dofs[8]]-u[e.dofs[2]]]),N=e.k*extension,localU=e.dofs.map(dof=>u[dof]),geometricEndForces=e.geometricStiffness?vectorMultiply(e.geometricStiffness.globalGeometricStiffness,localU):null;return {id:e.id,type:e.type,length_mm:e.L,axial_N:N,stress_MPa:N/e.A,geometricTangentForceContribution_N:geometricEndForces,behavior:"axial-only"}}
  const ug=e.dofs.map(i=>u[i]),localActive=e.releaseData.active.map(localDof=>dot(e.T[localDof],ug)),ul=e.releaseData.recover(localActive),q=vectorMultiply(e.kl,ul).map((value,k)=>value-e.memberLoadVector[k]);
  let geometricEndForces=null;if(e.geometricStiffness){const activeGeometricForces=vectorMultiply(e.geometricStiffness.localGeometricStiffness,localActive);geometricEndForces=Array(12).fill(0);e.releaseData.active.forEach((dof,k)=>{q[dof]+=activeGeometricForces[k];geometricEndForces[dof]=activeGeometricForces[k]});}
  return {id:e.id,type:e.type,length_mm:e.L,geometricTangentForceContribution_N:geometricEndForces,localEndForces:{N1_N:q[0],Vy1_N:q[1],Vz1_N:q[2],T1_Nmm:q[3],My1_Nmm:q[4],Mz1_Nmm:q[5],N2_N:q[6],Vy2_N:q[7],Vz2_N:q[8],T2_Nmm:q[9],My2_Nmm:q[10],Mz2_Nmm:q[11]},memberLoad:e.memberLoad||null,behavior:"space-frame"};
 });
 const resultant=v=>{const r={fx:0,fy:0,fz:0,mx:0,my:0,mz:0};for(let i=0;i<n;i++){const p=nodes[i],fx=v[6*i],fy=v[6*i+1],fz=v[6*i+2];r.fx+=fx;r.fy+=fy;r.fz+=fz;r.mx+=p.y*fz-p.z*fy+v[6*i+3];r.my+=p.z*fx-p.x*fz+v[6*i+4];r.mz+=p.x*fy-p.y*fx+v[6*i+5]}return r};
 const sv=Array(nd).fill(0);restrained.forEach(i=>sv[i]=reaction[i]);const applied=resultant(F),support=resultant(sv),residual={},relative={};for(const key of Object.keys(applied)){residual[key]=applied[key]+support[key];relative[key]=Math.abs(residual[key])/Math.max(1,Math.abs(applied[key]),Math.abs(support[key]))}
 const maxRelativeError=Math.max(...Object.values(relative)),maxFreeResidual=free.length?Math.max(...free.map(i=>Math.abs(reaction[i]))):0,freeLoadScale=Math.max(1,...free.map(i=>Math.abs(F[i]))),algebraicTangentResidualRatio=maxFreeResidual/freeLoadScale,equilibrium={applied,support,residual,relative,maxRelativeError,tolerance:1e-6,passed:!geometric&&maxRelativeError<=1e-6,status:geometric?"not-verified":"first-order-equilibrium-checked",scope:geometric?"linearized-tangent-only; physical second-order equilibrium is not solved":"first-order-linear-elastic",reactionMeaning:geometric?"linearized tangent-system reaction; not a physical support reaction":"first-order elastic support reaction",algebraicTangentResidualRatio};
 return {modelType:"mixed-frame-truss-3d",units:"N, mm, MPa, mm2, mm4",displacements:u.map((value,i)=>({node:Math.floor(i/6),dof:["ux_mm","uy_mm","uz_mm","rx_rad","ry_rad","rz_rad"][i%6],value})),reactions:reaction.map((value,i)=>({node:Math.floor(i/6),dof:["Fx_N","Fy_N","Fz_N","Mx_Nmm","My_Nmm","Mz_Nmm"][i%6],value})).filter(v=>restrained.has(6*v.node+["Fx_N","Fy_N","Fz_N","Mx_Nmm","My_Nmm","Mz_Nmm"].indexOf(v.dof))),members:results,equilibrium,checks:{sixDofsPerFrameNode:true,frameBendingAndTorsionIncluded:true,trussMembersAxialOnly:true,endReleasesSupported:true,geometricStiffnessIncluded:!!geometric,tangentSystemSolved:true,physicalEquilibriumVerified:!geometric,secondOrderEffects:false,bucklingChecks:false,designApproval:false}};
}
const api={analyzeFrameTruss3D};root.SAHROUDFrameTruss3D=api;if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
