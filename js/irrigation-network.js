/* Loop-capable steady-state irrigation network solver.
 * SI core: q in m3/s, head in m, pressure drop in m of fluid.
 * Uses Darcy-Weisbach plus user-supplied aggregate K for each pipe.
 */
(function(root){
"use strict";
const G=9.80665, EPS_HEAD=1e-8, FLOW_TOL=1e-8;
function solveLinearSystem(matrix,vector){
 const n=vector.length,a=matrix.map((row,i)=>row.slice().concat(vector[i]));
 for(let col=0;col<n;col++){
  let pivot=col;
  for(let r=col+1;r<n;r++)if(Math.abs(a[r][col])>Math.abs(a[pivot][col]))pivot=r;
  if(!Number.isFinite(a[pivot][col])||Math.abs(a[pivot][col])<1e-18)return null;
  [a[col],a[pivot]]=[a[pivot],a[col]];
  const d=a[col][col];for(let j=col;j<=n;j++)a[col][j]/=d;
  for(let r=0;r<n;r++)if(r!==col){const factor=a[r][col];if(factor!==0)for(let j=col;j<=n;j++)a[r][j]-=factor*a[col][j];}
 }
 const x=a.map(row=>row[n]);return x.every(Number.isFinite)?x:null;
}
function validateLoopNetwork(model){
 if(!model||typeof model!=="object"||!Array.isArray(model.nodes)||!Array.isArray(model.pipes)||!Array.isArray(model.terminals)||!model.nodes.length||!model.pipes.length||!model.terminals.length)return {ok:false,error:"گره‌ها، لوله‌ها و مصرف‌کننده‌ها باید به‌صورت آرایه و غیرخالی تعریف شوند."};
 const source=String(model.sourceNodeId??"").trim(),sourceHead=Number(model.sourceHydraulicGradeHeadM??model.availableSourceHeadM);
 if(!source||!Number.isFinite(sourceHead))return {ok:false,error:"شناسه منبع و هد هیدرولیکی تراز منبع باید معتبر باشند."};
 const nodes=new Map();
 for(const n of model.nodes){
  const id=String(n?.id??"").trim(),z=n?.elevationM==null?0:Number(n.elevationM);
  if(!id||nodes.has(id)||!Number.isFinite(z))return {ok:false,error:"شناسه گره‌ها باید یکتا و تراز ارتفاعی هر گره عددی باشد."};
  nodes.set(id,{id,elevationM:z});
 }
 if(!nodes.has(source))return {ok:false,error:"گره منبع در فهرست nodes تعریف نشده است."};
 const pipes=[],pipeIds=new Set(),adj=new Map([...nodes.keys()].map(id=>[id,[]]));
 for(const p of model.pipes){
  const id=String(p?.id??"").trim(),from=String(p?.from??"").trim(),to=String(p?.to??"").trim();
  const length=Number(p?.lengthM),diameter=Number(p?.diameterMm),friction=Number(p?.frictionFactor),K=Number(p?.minorLossK??0);
  if(!id||pipeIds.has(id)||!nodes.has(from)||!nodes.has(to)||from===to||![length,diameter,friction,K].every(Number.isFinite)||length<0||diameter<=0||friction<0||K<0)
   return {ok:false,error:"شناسه/اتصال/ابعاد لوله نامعتبر است؛ طول و f و K نامنفی و قطر داخلی مثبت باشند."};
  const d=diameter/1000,A=Math.PI*d*d/4,coefficient=friction*(length/d)+K,R=coefficient/(2*G*A*A);
  if(!(Number.isFinite(R)&&R>0))return {ok:false,error:"مقاومت هیدرولیکی لوله "+id+" صفر یا نامعتبر است؛ طول، f و K را از داده واقعی بررسی کنید."};
  const edge={id,from,to,lengthM:length,diameterMm:diameter,frictionFactor:friction,minorLossK:K,R,areaM2:A};
  pipes.push(edge);pipeIds.add(id);adj.get(from).push(to);adj.get(to).push(from);
 }
 const terminals=new Map();
 for(const t of model.terminals){
  const node=String(t?.nodeId??"").trim(),flow=Number(t?.flowLMin),required=Number(t?.requiredPressureHeadM);
  if(!nodes.has(node)||node===source||terminals.has(node)||!Number.isFinite(flow)||flow<=0||!Number.isFinite(required)||required<0)
   return {ok:false,error:"گره مصرف‌کننده باید یکتا و غیرمنبع باشد؛ دبی مثبت و هد فشار موردنیاز نامنفی وارد شود."};
  terminals.set(node,{nodeId:node,flowLMin:flow,flowM3s:flow/60000,requiredPressureHeadM:required});
 }
 const visited=new Set([source]),stack=[source];
 while(stack.length){const id=stack.pop();for(const next of adj.get(id)||[])if(!visited.has(next)){visited.add(next);stack.push(next);}}
 if(visited.size!==nodes.size)return {ok:false,error:"شبکه گسسته است؛ همه گره‌ها باید از منبع قابل دسترسی باشند."};
 return {ok:true,source,sourceHead,nodes,pipes,terminals};
}
function evaluate(heads,unknownIds,idx,validated,withJacobian){
 const {source,sourceHead,pipes,terminals}=validated,n=unknownIds.length;
 const residual=new Array(n).fill(0),J=withJacobian?Array.from({length:n},()=>new Array(n).fill(0)):null,flows=[];
 for(const p of pipes){
  const hu=p.from===source?sourceHead:heads[idx.get(p.from)],hv=p.to===source?sourceHead:heads[idx.get(p.to)],delta=hu-hv,ad=Math.abs(delta);
  const q=ad<=EPS_HEAD?delta/Math.sqrt(p.R*EPS_HEAD):Math.sign(delta)*Math.sqrt(ad/p.R);
  const conductance=ad<=EPS_HEAD?1/Math.sqrt(p.R*EPS_HEAD):1/(2*Math.sqrt(p.R*ad));
  flows.push({pipe:p,q,delta,conductance});
  const i=idx.get(p.from),j=idx.get(p.to);
  if(i!==undefined)residual[i]+=q;
  if(j!==undefined)residual[j]-=q;
  if(J){
   if(i!==undefined){J[i][i]+=conductance;if(j!==undefined)J[i][j]-=conductance;}
   if(j!==undefined){J[j][j]+=conductance;if(i!==undefined)J[j][i]-=conductance;}
  }
 }
 for(const [node,t] of terminals){const i=idx.get(node);residual[i]+=t.flowM3s;}
 const norm=residual.reduce((s,x)=>s+x*x,0);
 return {residual,J,flows,norm,maxResidual:Math.max(0,...residual.map(Math.abs))};
}
function solveLoopedIrrigationNetwork(model,options={}){
 const v=validateLoopNetwork(model);if(!v.ok)return v;
 const unknownIds=[...v.nodes.keys()].filter(id=>id!==v.source),idx=new Map(unknownIds.map((id,i)=>[id,i]));
 let heads=unknownIds.map(()=>v.sourceHead-1),iterations=0,converged=false,current;
 const maxIterations=Number.isInteger(options.maxIterations)&&options.maxIterations>0?Math.min(options.maxIterations,500):120;
 const tolerance=Number.isFinite(options.flowToleranceM3s)&&options.flowToleranceM3s>0?options.flowToleranceM3s:FLOW_TOL;
 for(iterations=0;iterations<maxIterations;iterations++){
  current=evaluate(heads,unknownIds,idx,v,true);
  if(current.maxResidual<=tolerance){converged=true;break;}
  const delta=solveLinearSystem(current.J,current.residual.map(x=>-x));
  if(!delta)return {ok:false,error:"ماتریس شبکه تکین است؛ توپولوژی، مقاومت لوله‌ها و اتصال گره‌ها را بررسی کنید.",iterations};
  let alpha=1,accepted=false,nextHeads,nextEval;
  while(alpha>=1/2048){
   nextHeads=heads.map((h,i)=>h+alpha*delta[i]);
   if(nextHeads.every(Number.isFinite)){
    nextEval=evaluate(nextHeads,unknownIds,idx,v,false);
    if(nextEval.norm<current.norm){accepted=true;break;}
   }
   alpha*=.5;
  }
  if(!accepted)break;
  heads=nextHeads;
 }
 current=evaluate(heads,unknownIds,idx,v,false);
 if(current.maxResidual<=tolerance)converged=true;
 if(!converged)return {ok:false,error:"حل شبکه همگرا نشد؛ مقاومت‌ها، قطرها، توپولوژی و دبی‌های مصرف را بررسی یا تعداد تکرار را افزایش دهید.",iterations:iterations+1,maxMassBalanceResidualLMin:current.maxResidual*60000};
 const headByNode=new Map([[v.source,v.sourceHead]]);
 unknownIds.forEach((id,i)=>headByNode.set(id,heads[i]));
 const pipeResults=current.flows.map(({pipe:p,q,delta})=>{
  const velocity=Math.abs(q)/p.areaM2,vh=velocity*velocity/(2*G),major=p.frictionFactor*(p.lengthM/(p.diameterMm/1000))*vh,minor=p.minorLossK*vh;
  return {id:p.id,from:p.from,to:p.to,flowLMin:q*60000,flowDirection:q>=0?p.from+" → "+p.to:p.to+" → "+p.from,velocityMs:velocity,majorLossM:major,minorLossM:minor,totalLossM:major+minor,headDifferenceM:delta,energyResidualM:delta-p.R*q*Math.abs(q),lengthM:p.lengthM,diameterMm:p.diameterMm};
 }).sort((a,b)=>a.id.localeCompare(b.id));
 const terminalResults=[...v.terminals.values()].map(t=>{
  const hgl=headByNode.get(t.nodeId),z=v.nodes.get(t.nodeId).elevationM,pressureHead=hgl-z;
  return {...t,hydraulicGradeHeadM:hgl,elevationM:z,pressureHeadM:pressureHead,pressureKPa:pressureHead*1000*9.80665/1000,pressureMarginM:pressureHead-t.requiredPressureHeadM,meetsRequiredHead:pressureHead+1e-8>=t.requiredPressureHeadM};
 });
 let sourceFlowLMin=0;
 for(const p of pipeResults){if(p.from===v.source)sourceFlowLMin+=p.flowLMin;if(p.to===v.source)sourceFlowLMin-=p.flowLMin;}
 const totalDemandLMin=terminalResults.reduce((s,t)=>s+t.flowLMin,0);
 const critical=[...terminalResults].sort((a,b)=>a.pressureMarginM-b.pressureMarginM)[0];
 return {ok:true,sourceNodeId:v.source,sourceHydraulicGradeHeadM:v.sourceHead,totalDemandLMin,sourceFlowLMin,massBalanceErrorLMin:sourceFlowLMin-totalDemandLMin,iterations:iterations+1,maxMassBalanceResidualLMin:current.maxResidual*60000,converged:true,nodeResults:[...v.nodes.values()].map(n=>({id:n.id,elevationM:n.elevationM,hydraulicGradeHeadM:headByNode.get(n.id),pressureHeadM:headByNode.get(n.id)-n.elevationM})),pipeResults,terminals:terminalResults,criticalTerminalNodeId:critical.nodeId,allTerminalsMeetRequiredHead:terminalResults.every(t=>t.meetsRequiredHead)};
}
root.SAHROUDLoopNetwork={solveLoopedIrrigationNetwork,validateLoopNetwork};
})(typeof window!=="undefined"?window:globalThis);
