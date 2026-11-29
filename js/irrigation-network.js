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
function validatePipeEquipment(raw,pipeId,waterDensityKgM3){
 if(raw===undefined||raw===null)return {ok:true,items:[]};
 if(!Array.isArray(raw))return {ok:false,error:"آرایه equipment در لوله "+pipeId+" باید آرایه JSON باشد."};
 const density=Number(waterDensityKgM3);
 if(raw.length&&(!Number.isFinite(density)||density<=0))return {ok:false,error:"برای تبدیل افت فشار تجهیزات لوله "+pipeId+" به هد، waterDensityKgM3 مثبت و معتبر را در مدل شبکه وارد کنید."};
 const items=[];
 for(let i=0;i<raw.length;i++){
  const item=raw[i]||{},name=String(item.name??"").trim(),source=String(item.source??"").trim(),count=Number(item.count);
  if(!name||!source||!Number.isInteger(count)||count<1||!Array.isArray(item.curve)||item.curve.length<2)return {ok:false,error:"تجهیز "+(i+1)+" در لوله "+pipeId+": نام، مرجع کاتالوگ، تعداد صحیح مثبت و دست‌کم دو نقطه منحنی لازم است."};
  const curve=item.curve.map(p=>({qM3h:Number(p?.qM3h),pressureDropKPa:Number(p?.pressureDropKPa)}));
  for(let j=0;j<curve.length;j++){
   const p=curve[j];
   if(!Number.isFinite(p.qM3h)||p.qM3h<0||!Number.isFinite(p.pressureDropKPa)||p.pressureDropKPa<0)return {ok:false,error:"دبی و افت فشار منحنی تجهیز "+name+" باید عددی و نامنفی باشند."};
   if(j&&p.qM3h<=curve[j-1].qM3h)return {ok:false,error:"دبی نقاط منحنی تجهیز "+name+" باید صعودی و یکتا باشد."};
   if(j&&p.pressureDropKPa<curve[j-1].pressureDropKPa)return {ok:false,error:"افت فشار منحنی تجهیز "+name+" نباید با افزایش دبی کاهش یابد."};
  }
  if(curve[0].qM3h!==0||curve[0].pressureDropKPa!==0)return {ok:false,error:"منحنی تجهیز "+name+" باید از نقطه صفر دبی و صفر افت فشار آغاز شود."};
  items.push({name,count,source,curve});
 }
 return {ok:true,items,waterDensityKgM3:raw.length?density:null};
}
function edgeLossAtFlow(pipe,qAbs){
 const velocity=qAbs/pipe.areaM2,vh=velocity*velocity/(2*G),major=pipe.frictionFactor*(pipe.lengthM/(pipe.diameterMm/1000))*vh,minor=pipe.minorLossK*vh;
 let equipmentHead=0,derivative=2*pipe.R*qAbs;const details=[];
 for(const item of pipe.equipment){
  const qM3h=qAbs*3600,curve=item.curve,last=curve[curve.length-1];
  if(qM3h>last.qM3h+1e-10)return {ok:false,error:"دبی موضعی لوله "+pipe.id+" از انتهای منحنی کاتالوگ تجهیز «"+item.name+"» بیشتر است؛ برون‌یابی انجام نشد."};
  let dp=0,slope=0;
  for(let j=1;j<curve.length;j++)if(qM3h<=curve[j].qM3h+1e-12){const a=curve[j-1],b=curve[j],m=(b.pressureDropKPa-a.pressureDropKPa)/(b.qM3h-a.qM3h);dp=a.pressureDropKPa+m*(qM3h-a.qM3h);slope=m;break;}
  const unitHead=dp*1000/(pipe.waterDensityKgM3*G),totalHead=unitHead*item.count;
  equipmentHead+=totalHead;derivative+=slope*1000/(pipe.waterDensityKgM3*G)*3600*item.count;
  details.push({name:item.name,count:item.count,source:item.source,flowM3h:qM3h,unitPressureDropKPa:dp,totalPressureDropKPa:dp*item.count,lossHeadM:totalHead});
 }
 return {ok:true,totalHeadM:major+minor+equipmentHead,majorLossM:major,minorLossM:minor,equipmentLossM:equipmentHead,derivativeHeadPerM3s:derivative,details};
}
function solvePipeFlow(pipe,headDifferenceM){
 const sign=Math.sign(headDifferenceM),target=Math.abs(headDifferenceM);
 if(!pipe.equipment.length){const q=target<=EPS_HEAD?headDifferenceM/Math.sqrt(pipe.R*EPS_HEAD):sign*Math.sqrt(target/pipe.R);const conductance=target<=EPS_HEAD?1/Math.sqrt(pipe.R*EPS_HEAD):1/(2*pipe.R*Math.abs(q));return {ok:true,q,conductance};}
 const maxQ=Math.min(...pipe.equipment.map(x=>x.curve[x.curve.length-1].qM3h))/3600,atMax=edgeLossAtFlow(pipe,maxQ);
 if(!atMax.ok)return atMax;
 if(target>atMax.totalHeadM+1e-8)return {ok:false,error:"اختلاف هد دو سر لوله "+pipe.id+" از افت متناظر انتهای منحنی تجهیزات بیشتر است؛ دامنه کاتالوگ کافی نیست."};
 let lo=0,hi=maxQ,q=0;
 for(let i=0;i<90;i++){q=(lo+hi)/2;const loss=edgeLossAtFlow(pipe,q);if(!loss.ok)return loss;const err=loss.totalHeadM-target;if(Math.abs(err)<1e-10||hi-lo<1e-12)break;if(err>0)hi=q;else lo=q;}
 const loss=edgeLossAtFlow(pipe,q),conductance=1/Math.max(loss.derivativeHeadPerM3s,1e-12);
 return {ok:true,q:sign*q,conductance};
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
  const equipmentResult=validatePipeEquipment(p.equipment,id,model.waterDensityKgM3);if(!equipmentResult.ok)return equipmentResult;
  const edge={id,from,to,lengthM:length,diameterMm:diameter,frictionFactor:friction,minorLossK:K,R,areaM2:A,equipment:equipmentResult.items,waterDensityKgM3:equipmentResult.waterDensityKgM3};
  pipes.push(edge);pipeIds.add(id);adj.get(from).push(to);adj.get(to).push(from);
 }
 const terminals=new Map();
 for(const t of model.terminals){
  const node=String(t?.nodeId??"").trim(),required=Number(t?.requiredPressureHeadM);
  const pressureKeys=["emitterCount","nominalFlowLph","nominalPressureHeadM","pressureExponent"],present=pressureKeys.filter(k=>t?.[k]!==undefined&&t?.[k]!==null&&t?.[k]!=="").length;
  const pressureDependent=present===pressureKeys.length;
  const fixedFlow=Number(t?.flowLMin);
  if(!nodes.has(node)||node===source||terminals.has(node)||!Number.isFinite(required)||required<0||(present!==0&&present!==4))
   return {ok:false,error:"گره مصرف‌کننده باید یکتا باشد؛ هد لازم نامنفی و مشخصات قطره‌چکان یا دبی ثابت کامل وارد شود."};
  if(pressureDependent){
   const count=Number(t.emitterCount),nominal=Number(t.nominalFlowLph),nominalHead=Number(t.nominalPressureHeadM),exponent=Number(t.pressureExponent);
   if(!Number.isInteger(count)||count<1||count>100000||!Number.isFinite(nominal)||nominal<=0||!Number.isFinite(nominalHead)||nominalHead<=0||!Number.isFinite(exponent)||exponent<=0||exponent>2)
    return {ok:false,error:"تعداد قطره‌چکان، دبی نامی، فشار نامی و نمای فشار-دبی باید معتبر و مثبت باشند."};
   terminals.set(node,{nodeId:node,mode:"pressure-dependent",emitterCount:count,nominalFlowLph:nominal,nominalPressureHeadM:nominalHead,pressureExponent:exponent,requiredPressureHeadM:required});
  }else{
   if(!Number.isFinite(fixedFlow)||fixedFlow<=0)return {ok:false,error:"برای مصرف‌کننده دبی ثابت، flowLMin مثبت لازم است."};
   terminals.set(node,{nodeId:node,mode:"fixed",flowLMin:fixedFlow,flowM3s:fixedFlow/60000,requiredPressureHeadM:required});
  }
 }
 const visited=new Set([source]),stack=[source];
 while(stack.length){const id=stack.pop();for(const next of adj.get(id)||[])if(!visited.has(next)){visited.add(next);stack.push(next);}}
 if(visited.size!==nodes.size)return {ok:false,error:"شبکه گسسته است؛ همه گره‌ها باید از منبع قابل دسترسی باشند."};
 return {ok:true,source,sourceHead,nodes,pipes,terminals};
}
function terminalDemandAtHead(t,pressureHeadM){
 if(t.mode==="fixed")return {flowM3s:t.flowM3s,derivativeM3sPerM:0,flowLMin:t.flowLMin};
 const p=Math.max(0,pressureHeadM),ratio=p/t.nominalPressureHeadM;
 const flowLph=t.emitterCount*t.nominalFlowLph*Math.pow(ratio,t.pressureExponent);
 const derivative=p>0?t.emitterCount*t.nominalFlowLph*t.pressureExponent*Math.pow(ratio,t.pressureExponent-1)/t.nominalPressureHeadM/3600000:0;
 return {flowM3s:flowLph/3600000,derivativeM3sPerM:derivative,flowLMin:flowLph/60};
}
function evaluate(heads,unknownIds,idx,validated,withJacobian){
 const {source,sourceHead,pipes,terminals,nodes}=validated,n=unknownIds.length;
 const residual=new Array(n).fill(0),J=withJacobian?Array.from({length:n},()=>new Array(n).fill(0)):null,flows=[],terminalFlows=[];
 for(const p of pipes){
  const hu=p.from===source?sourceHead:heads[idx.get(p.from)],hv=p.to===source?sourceHead:heads[idx.get(p.to)],delta=hu-hv;
  const solved=solvePipeFlow(p,delta);if(!solved.ok)return {error:solved.error};
  const q=solved.q,conductance=solved.conductance;
  flows.push({pipe:p,q,delta,conductance});
  const i=idx.get(p.from),j=idx.get(p.to);
  if(i!==undefined)residual[i]+=q;
  if(j!==undefined)residual[j]-=q;
  if(J){
   if(i!==undefined){J[i][i]+=conductance;if(j!==undefined)J[i][j]-=conductance;}
   if(j!==undefined){J[j][j]+=conductance;if(i!==undefined)J[j][i]-=conductance;}
  }
 }
 for(const [node,t] of terminals){
  const i=idx.get(node),head=(node===source?sourceHead:heads[i])-nodes.get(node).elevationM,demand=terminalDemandAtHead(t,head);
  residual[i]+=demand.flowM3s;terminalFlows.push({nodeId:node,...demand,pressureHeadM:head});
  if(J&&demand.derivativeM3sPerM>0)J[i][i]+=demand.derivativeM3sPerM;
 }
 const norm=residual.reduce((s,x)=>s+x*x,0);
 return {residual,J,flows,terminalFlows,norm,maxResidual:Math.max(0,...residual.map(Math.abs))};
}
function solveLoopedIrrigationNetwork(model,options={}){
 const v=validateLoopNetwork(model);if(!v.ok)return v;
 const unknownIds=[...v.nodes.keys()].filter(id=>id!==v.source),idx=new Map(unknownIds.map((id,i)=>[id,i]));
 let heads=unknownIds.map(()=>v.sourceHead-1),iterations=0,converged=false,current;
 const maxIterations=Number.isInteger(options.maxIterations)&&options.maxIterations>0?Math.min(options.maxIterations,500):120;
 const tolerance=Number.isFinite(options.flowToleranceM3s)&&options.flowToleranceM3s>0?options.flowToleranceM3s:FLOW_TOL;
 for(iterations=0;iterations<maxIterations;iterations++){
  current=evaluate(heads,unknownIds,idx,v,true);
  if(current.error)return {ok:false,error:current.error,iterations};
  if(current.maxResidual<=tolerance){converged=true;break;}
  const delta=solveLinearSystem(current.J,current.residual.map(x=>-x));
  if(!delta)return {ok:false,error:"ماتریس شبکه تکین است؛ توپولوژی، مقاومت لوله‌ها و اتصال گره‌ها را بررسی کنید.",iterations};
  let alpha=1,accepted=false,nextHeads,nextEval;
  while(alpha>=1/2048){
   nextHeads=heads.map((h,i)=>h+alpha*delta[i]);
   if(nextHeads.every(Number.isFinite)){
    nextEval=evaluate(nextHeads,unknownIds,idx,v,false);
    if(!nextEval.error&&nextEval.norm<current.norm){accepted=true;break;}
   }
   alpha*=.5;
  }
  if(!accepted)break;
  heads=nextHeads;
 }
 current=evaluate(heads,unknownIds,idx,v,false);
 if(current.error)return {ok:false,error:current.error,iterations:iterations+1};
 if(current.maxResidual<=tolerance)converged=true;
 if(!converged)return {ok:false,error:"حل شبکه همگرا نشد؛ مقاومت‌ها، قطرها، توپولوژی و دبی‌های مصرف را بررسی یا تعداد تکرار را افزایش دهید.",iterations:iterations+1,maxMassBalanceResidualLMin:current.maxResidual*60000};
 const headByNode=new Map([[v.source,v.sourceHead]]);
 unknownIds.forEach((id,i)=>headByNode.set(id,heads[i]));
 const pipeResults=current.flows.map(({pipe:p,q,delta})=>{
  const velocity=Math.abs(q)/p.areaM2,loss=edgeLossAtFlow(p,Math.abs(q));
  return {id:p.id,from:p.from,to:p.to,flowLMin:q*60000,flowDirection:q>=0?p.from+" → "+p.to:p.to+" → "+p.from,velocityMs:velocity,majorLossM:loss.majorLossM,minorLossM:loss.minorLossM,equipmentLossM:loss.equipmentLossM,equipment:loss.details,totalLossM:loss.totalHeadM,headDifferenceM:delta,energyResidualM:delta-Math.sign(q)*loss.totalHeadM,lengthM:p.lengthM,diameterMm:p.diameterMm};
 }).sort((a,b)=>a.id.localeCompare(b.id));
 const terminalResults=[...v.terminals.values()].map(t=>{
  const hgl=headByNode.get(t.nodeId),z=v.nodes.get(t.nodeId).elevationM,pressureHead=hgl-z,demand=terminalDemandAtHead(t,pressureHead);
  return {...t,flowLMin:demand.flowLMin,flowM3s:demand.flowM3s,hydraulicGradeHeadM:hgl,elevationM:z,pressureHeadM:pressureHead,pressureMarginM:pressureHead-t.requiredPressureHeadM,meetsRequiredHead:pressureHead+1e-8>=t.requiredPressureHeadM};
 });
 let sourceFlowLMin=0;
 for(const p of pipeResults){if(p.from===v.source)sourceFlowLMin+=p.flowLMin;if(p.to===v.source)sourceFlowLMin-=p.flowLMin;}
 const totalDemandLMin=terminalResults.reduce((s,t)=>s+t.flowLMin,0);
 const critical=[...terminalResults].sort((a,b)=>a.pressureMarginM-b.pressureMarginM)[0];
 return {ok:true,sourceNodeId:v.source,sourceHydraulicGradeHeadM:v.sourceHead,totalDemandLMin,sourceFlowLMin,massBalanceErrorLMin:sourceFlowLMin-totalDemandLMin,iterations:iterations+1,maxMassBalanceResidualLMin:current.maxResidual*60000,converged:true,nodeResults:[...v.nodes.values()].map(n=>({id:n.id,elevationM:n.elevationM,hydraulicGradeHeadM:headByNode.get(n.id),pressureHeadM:headByNode.get(n.id)-n.elevationM})),pipeResults,terminals:terminalResults,criticalTerminalNodeId:critical.nodeId,allTerminalsMeetRequiredHead:terminalResults.every(t=>t.meetsRequiredHead)};
}
root.SAHROUDLoopNetwork={solveLoopedIrrigationNetwork,validateLoopNetwork,terminalDemandAtHead,validatePipeEquipment,edgeLossAtFlow};
})(typeof window!=="undefined"?window:globalThis);
