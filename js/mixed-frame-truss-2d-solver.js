(function(root){
"use strict";
function solve(A,b){
 const n=b.length;if(!n||A.length!==n||A.some(r=>r.length!==n)||!A.every(r=>r.every(Number.isFinite))||!b.every(Number.isFinite))throw new Error("دستگاه معادلات مختلط نامعتبر است.");
 const s=A.map((r,i)=>{if(!(r[i]>0&&Number.isFinite(r[i])))throw new Error("ماتریس سختی مختلط تکین یا دارای DOF آزاد بدون سختی است.");return 1/Math.sqrt(r[i])});
 const M=A.map((r,i)=>[...r.map((v,j)=>v*s[i]*s[j]),b[i]*s[i]]);
 let max=0;for(let i=0;i<n;i++)for(let j=0;j<n;j++)max=Math.max(max,Math.abs(M[i][j]));
 if(!(max>0&&Number.isFinite(max)))throw new Error("ماتریس سختی مختلط تهی است.");
 for(let k=0;k<n;k++){let p=k;for(let i=k+1;i<n;i++)if(Math.abs(M[i][k])>Math.abs(M[p][k]))p=i;if(Math.abs(M[p][k])<=1e-12*max)throw new Error("مدل مختلط ناپایدار، مکانیزمی یا دارای تکیه‌گاه ناکافی است.");[M[k],M[p]]=[M[p],M[k]];const d=M[k][k];for(let j=k;j<=n;j++)M[k][j]/=d;for(let i=0;i<n;i++)if(i!==k){const f=M[i][k];for(let j=k;j<=n;j++)M[i][j]-=f*M[k][j]}}
 return M.map((r,i)=>r[n]*s[i]);
}
function frameK(L,A,E,I){
 const a=E*A/L,b=12*E*I/(L**3),c=6*E*I/(L*L),d=4*E*I/L,e=2*E*I/L;
 return [[a,0,0,-a,0,0],[0,b,c,0,-b,c],[0,c,d,0,-c,e],[-a,0,0,a,0,0],[0,-b,-c,0,b,-c],[0,c,e,0,-c,d]];
}
function transform(c,s){return [[c,s,0,0,0,0],[-s,c,0,0,0,0],[0,0,1,0,0,0],[0,0,0,c,s,0],[0,0,0,-s,c,0],[0,0,0,0,0,1]]}
function mul(A,B){return A.map(r=>B[0].map((_,j)=>r.reduce((v,x,k)=>v+x*B[k][j],0)))}
function tr(A){return A[0].map((_,j)=>A.map(r=>r[j]))}
function mv(A,x){return A.map(r=>r.reduce((v,a,i)=>v+a*x[i],0))}
function condense(K,releases,load){
 const rel=[...(releases&&releases.i&&releases.i.rz?[2]:[]),...(releases&&releases.j&&releases.j.rz?[5]:[])],act=[0,1,2,3,4,5].filter(i=>!rel.includes(i)),f=load||Array(6).fill(0);
 if(!rel.length)return {active:act,released:rel,K,load:f.slice()};
 const aa=act.map(i=>act.map(j=>K[i][j])),ar=act.map(i=>rel.map(j=>K[i][j])),ra=rel.map(i=>act.map(j=>K[i][j])),rr=rel.map(i=>rel.map(j=>K[i][j]));
 const inv=act.map((_,j)=>solve(rr,ra.map(r=>r[j]))),fr=rel.map(i=>f[i]),fa=act.map(i=>f[i]),releasedLoad=solve(rr,fr);
 const reducedLoad=fa.map((v,i)=>v-ar[i].reduce((z,x,k)=>z+x*releasedLoad[k],0));
 return {active:act,released:rel,K:aa.map((r,i)=>r.map((v,j)=>v-ar[i].reduce((z,x,k)=>z+x*inv[j][k],0))),load:reducedLoad,Krr:rr,Kra:ra,loadReleased:fr};
}
function consistentFrameLoad(L,qx,qy){
 return [qx*L/2,qy*L/2,qy*L*L/12,qx*L/2,qy*L/2,-qy*L*L/12];
}
function analyzeMixedFrameTruss2D(model){
 if(!model||!Array.isArray(model.nodes)||!Array.isArray(model.elements)||!Array.isArray(model.restraints)||!Array.isArray(model.loads))throw new TypeError("مدل تحلیل ترکیبی ناقص است.");
 const memberLoads=new Map();
 if(model.elementLoads!==undefined&&!Array.isArray(model.elementLoads))throw new TypeError("فهرست بارهای عضوی باید آرایه باشد.");
 for(const load of (model.elementLoads||[])){
  if(!Number.isInteger(load.element)||load.element<0||load.element>=model.elements.length)throw new RangeError("شماره عضو بار گسترده نامعتبر است.");
  const qx=Number(load.qx??0),qy=Number(load.qy??0);
  if(!Number.isFinite(qx)||!Number.isFinite(qy))throw new TypeError("بار گسترده محلی باید عددی و متناهی باشد.");
  if(Math.abs(qx)>0||Math.abs(qy)>0){const prev=memberLoads.get(load.element)||{qx:0,qy:0};memberLoads.set(load.element,{qx:prev.qx+qx,qy:prev.qy+qy});}
 }
 const n=model.nodes.length,nd=3*n;if(n<2||n>150||!model.elements.length)throw new RangeError("تعداد گره یا عضو مدل ترکیبی نامعتبر است.");
 const nodes=model.nodes.map(p=>({x:Number(p.x),y:Number(p.y)}));if(nodes.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)))throw new TypeError("مختصات گره‌ها باید متناهی باشند.");
 const K=Array.from({length:nd},()=>Array(nd).fill(0)),F=Array(nd).fill(0),data=[];
 for(const l of model.loads){if(!Number.isInteger(l.node)||l.node<0||l.node>=n)throw new RangeError("شماره گره بار نامعتبر است.");const v=[l.fx??0,l.fy??0,l.mz??0].map(Number);if(!v.every(Number.isFinite))throw new TypeError("بار گره‌ای باید عددی باشد.");v.forEach((x,k)=>F[3*l.node+k]+=x)}
 for(let index=0;index<model.elements.length;index++){
  const el=model.elements[index];if(!Number.isInteger(el.i)||!Number.isInteger(el.j)||el.i<0||el.j<0||el.i>=n||el.j>=n||el.i===el.j)throw new RangeError("اتصال عضو نامعتبر است.");
  const a=nodes[el.i],b=nodes[el.j],dx=b.x-a.x,dy=b.y-a.y,L=Math.hypot(dx,dy);if(!(L>1e-9))throw new RangeError("طول عضو باید مثبت باشد.");
  const A=Number(el.A),E=Number(el.E);if(!(A>0&&E>0&&Number.isFinite(A)&&Number.isFinite(E)))throw new RangeError("A و E عضو باید مثبت و متناهی باشند.");
  const id=String(el.id||"M"+(index+1)),type=el.type||"frame2d";
  const memberLoad=memberLoads.get(index)||{qx:0,qy:0};
  if(type==="truss2d"){
   if(memberLoad.qx!==0||memberLoad.qy!==0)throw new Error("بار گسترده مستقیم روی عضو truss2d پشتیبانی نمی‌شود؛ بار پوشش باید با روش بارگیر به گره‌های خرپا منتقل شود.");
   const c=dx/L,s=dy/L,k=A*E/L,g=[[c*c,c*s,-c*c,-c*s],[c*s,s*s,-c*s,-s*s],[-c*c,-c*s,c*c,c*s],[-c*s,-s*s,c*s,s*s]].map(row=>row.map(v=>k*v));
   const dofs=[3*el.i,3*el.i+1,3*el.j,3*el.j+1];
   for(let i=0;i<4;i++)for(let j=0;j<4;j++)K[dofs[i]][dofs[j]]+=g[i][j];
   data.push({id,type,L,A,E,c,s,dofs,section:el.section||null});continue;
  }
  if(type!=="frame2d")throw new TypeError("نوع عضو باید frame2d یا truss2d باشد.");
  const I=Number(el.I);if(!(I>0&&Number.isFinite(I)))throw new RangeError("ممان اینرسی عضو خمشی باید مثبت باشد.");
  const c=dx/L,s=dy/L,kl=frameK(L,A,E,I),T=transform(c,s),dofs=[3*el.i,3*el.i+1,3*el.i+2,3*el.j,3*el.j+1,3*el.j+2],flocal=consistentFrameLoad(L,memberLoad.qx,memberLoad.qy),cond=condense(kl,el.releases||null,flocal),Ta=cond.active.map(i=>T[i]),kg=mul(tr(Ta),mul(cond.K,Ta)),fg=mv(tr(Ta),cond.load);
  for(let i=0;i<6;i++){F[dofs[i]]+=fg[i];for(let j=0;j<6;j++)K[dofs[i]][dofs[j]]+=kg[i][j];}
  data.push({id,type,L,A,E,I,c,s,kl,T,dofs,active:cond.active,released:cond.released,Krr:cond.Krr||null,Kra:cond.Kra||null,loadReleased:cond.loadReleased||null,flocal,section:el.section||null});
 }
 const restrained=new Set();for(const r of model.restraints){if(!Number.isInteger(r.node)||r.node<0||r.node>=n||!Array.isArray(r.dofs)||r.dofs.length!==3||r.dofs.some(v=>typeof v!=="boolean"))throw new TypeError("تکیه‌گاه باید سه مقدار بولی داشته باشد.");r.dofs.forEach((v,k)=>{if(v)restrained.add(3*r.node+k)})}
 const activeRot=new Set();for(const e of data)if(e.type==="frame2d"){if(e.active.includes(2))activeRot.add(e.dofs[2]);if(e.active.includes(5))activeRot.add(e.dofs[5])}
 const free=Array.from({length:nd},(_,i)=>i).filter(i=>!restrained.has(i)&&(i%3!==2||activeRot.has(i))),uf=free.length?solve(free.map(i=>free.map(j=>K[i][j])),free.map(i=>F[i])):[],u=Array(nd).fill(0);free.forEach((d,i)=>u[d]=uf[i]);
 const reactions=mv(K,u).map((v,i)=>v-F[i]);
 const members=data.map(e=>{
  if(e.type==="truss2d"){const ext=e.c*(u[e.dofs[2]]-u[e.dofs[0]])+e.s*(u[e.dofs[3]]-u[e.dofs[1]]),N=e.A*e.E/e.L*ext;return {id:e.id,memberType:"truss2d",section:e.section,length_mm:e.L,axial_N:N,V_N:0,M_Nmm:0,local_end_forces_N_Nmm:[-N,0,0,N,0,0],max_internal:{N_N:Math.abs(N),V_N:0,M_Nmm:0}}}
  const ug=e.dofs.map(i=>u[i]),ul=mv(e.T,ug);if(e.released.length){const rr=e.released,aa=e.active,fr=e.loadReleased||Array(rr.length).fill(0),released=solve(e.Krr,fr.map((v,r)=>v-e.Kra[r].reduce((z,x,k)=>z+x*ul[aa[k]],0)));rr.forEach((d,i)=>ul[d]=released[i])}
  const q=mv(e.kl,ul).map((v,i)=>v-e.flocal[i]),max=(i,j)=>Math.max(Math.abs(q[i]),Math.abs(q[j]));
  return {id:e.id,memberType:"frame2d",section:e.section,length_mm:e.L,local_end_forces_N_Nmm:q,max_internal:{N_N:max(0,3),V_N:max(1,4),M_Nmm:max(2,5)}};
 });
 const resultant=v=>{let fx=0,fy=0,mz=0;for(let i=0;i<n;i++){const x=nodes[i].x,y=nodes[i].y,px=v[3*i],py=v[3*i+1],pm=v[3*i+2];fx+=px;fy+=py;mz+=x*py-y*px+pm}return {fx,fy,mz}};
 const applied=resultant(F),supportVector=Array(nd).fill(0);restrained.forEach(i=>supportVector[i]=reactions[i]);const support=resultant(supportVector),residual={fx:applied.fx+support.fx,fy:applied.fy+support.fy,mz:applied.mz+support.mz},relative={fx:Math.abs(residual.fx)/Math.max(1,Math.abs(applied.fx),Math.abs(support.fx)),fy:Math.abs(residual.fy)/Math.max(1,Math.abs(applied.fy),Math.abs(support.fy)),mz:Math.abs(residual.mz)/Math.max(1,Math.abs(applied.mz),Math.abs(support.mz))};
 const equilibrium={applied,support,residual,relative,maxRelativeError:Math.max(relative.fx,relative.fy,relative.mz),tolerance:1e-6,passed:Math.max(relative.fx,relative.fy,relative.mz)<=1e-6};
 return {modelType:"mixed-frame-truss-2d",units:"N, mm, MPa",displacements:u.map((value,i)=>({node:Math.floor(i/3),dof:["ux_mm","uy_mm","rz_rad"][i%3],value})),reactions:reactions.map((value,i)=>({node:Math.floor(i/3),dof:["Fx_N","Fy_N","Mz_Nmm"][i%3],value})).filter(x=>restrained.has(3*x.node+["Fx_N","Fy_N","Mz_Nmm"].indexOf(x.dof))),members,equilibrium};
}
const api={analyzeMixedFrameTruss2D};root.SAHROUDMixedFrameTruss2D=api;if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
