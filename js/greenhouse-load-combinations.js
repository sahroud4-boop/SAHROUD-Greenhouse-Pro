/* Explicit user-supplied linear combinations for spatial greenhouse load cases.
 * Factors are deliberately not prescribed here: code-specific factors must be supplied
 * by a verified jurisdictional load-combination source. */
(function(root){
 "use strict";
 const DOFS=["fx","fy","fz","mx","my","mz"],MEMBER_DOFS=["qx","qy","qz"];
 function buildSpatialLoadCombinations(model,definitions){
  if(!model||!Array.isArray(model.nodes)||!Array.isArray(model.elements)||!Array.isArray(model.loads)||!Array.isArray(model.memberLoads||[]))throw new TypeError("مدل فضایی و فهرست بارهای گره‌ای/عضوی معتبر الزامی است.");
  if(!Array.isArray(definitions)||!definitions.length)throw new TypeError("حداقل یک ترکیب بار صریح لازم است.");
  const memberLoads=Array.isArray(model.memberLoads)?model.memberLoads:[],known=new Set();
  for(const row of model.loads){
   if(!Number.isInteger(row.node)||row.node<0||row.node>=model.nodes.length)throw new RangeError("شماره گره بار برای ترکیب بار نامعتبر است.");
   const key=String(row.caseKey||"");
   if(!key)throw new TypeError("هر بار گره‌ای باید caseKey مستقل و صریح داشته باشد.");
   known.add(key);
   for(const dof of DOFS){const value=Number(row[dof]??0);if(!Number.isFinite(value))throw new TypeError("مؤلفه "+dof+" در بار فضایی باید متناهی باشد.");}
  }
  for(const row of memberLoads){
   const elementId=String(row.elementId||"");
   if(!elementId||!model.elements.some(el=>String(el.id||"")===elementId))throw new RangeError("بار گسترده باید به شناسه عضو موجود در مدل ارجاع دهد.");
   const key=String(row.caseKey||"");
   if(!key)throw new TypeError("هر بار گسترده عضو باید caseKey مستقل و صریح داشته باشد.");
   known.add(key);
   for(const dof of MEMBER_DOFS){const value=Number(row[dof]??0);if(!Number.isFinite(value))throw new TypeError("مؤلفه "+dof+" در بار گسترده عضو باید متناهی باشد.");}
  }
  const ids=new Set();
  return definitions.map(def=>{
   const id=String(def&&def.id||"").trim(),title=String(def&&def.title||id).trim(),factors=def&&def.factors;
   if(!id||ids.has(id))throw new TypeError("شناسه ترکیب بار باید غیرخالی و یکتا باشد.");
   ids.add(id);
   if(!factors||typeof factors!=="object"||Array.isArray(factors))throw new TypeError("ضرایب هر ترکیب بار باید به‌صورت شیء صریح ارائه شوند.");
   const entries=Object.entries(factors);
   if(!entries.length)throw new TypeError("ترکیب بار بدون ضریب بار پذیرفته نیست.");
   for(const [key,value] of entries){
    if(!known.has(key))throw new RangeError("حالت بار "+key+" در مدل وجود ندارد.");
    if(!Number.isFinite(Number(value)))throw new TypeError("ضریب حالت بار "+key+" باید متناهی باشد.");
   }
   const nodalSums=new Map();
   for(const row of model.loads){
    if(!Object.prototype.hasOwnProperty.call(factors,row.caseKey))continue;
    const factor=Number(factors[row.caseKey]);if(factor===0)continue;
    if(!nodalSums.has(row.node))nodalSums.set(row.node,{node:row.node,fx:0,fy:0,fz:0,mx:0,my:0,mz:0,loadAudit:{source:"explicit-linear-load-combination",combinationId:id,components:[]}});
    const target=nodalSums.get(row.node);
    for(const dof of DOFS)target[dof]+=Number(row[dof]??0)*factor;
    target.loadAudit.components.push({caseKey:row.caseKey,factor,sourceAudit:row.loadAudit||null,sourceLoad:{...DOFS.reduce((o,k)=>(o[k]=Number(row[k]??0),o),{}),node:row.node}});
   }
   const loads=Array.from(nodalSums.values()).filter(row=>DOFS.some(k=>Math.abs(row[k])>1e-12));
   const memberSums=new Map();
   for(const row of memberLoads){
    if(!Object.prototype.hasOwnProperty.call(factors,row.caseKey))continue;
    const factor=Number(factors[row.caseKey]);if(factor===0)continue;
    const elementId=String(row.elementId);
    if(!memberSums.has(elementId))memberSums.set(elementId,{elementId,qx:0,qy:0,qz:0,caseKey:"COMBO:"+id,loadAudit:{source:"explicit-linear-member-load-combination",combinationId:id,components:[]}});
    const target=memberSums.get(elementId);
    for(const dof of MEMBER_DOFS)target[dof]+=Number(row[dof]??0)*factor;
    target.loadAudit.components.push({caseKey:row.caseKey,factor,sourceAudit:row.loadAudit||null,sourceLoad:{...MEMBER_DOFS.reduce((o,k)=>(o[k]=Number(row[k]??0),o),{}),elementId}});
   }
   const combinedMemberLoads=Array.from(memberSums.values()).filter(row=>MEMBER_DOFS.some(k=>Math.abs(row[k])>1e-12));
   if(!loads.length&&!combinedMemberLoads.length)throw new RangeError("ترکیب بار "+id+" هیچ بار گره‌ای یا گسترده غیرصفری تولید نکرد.");
   return {id,title,factors:{...factors},model:{...model,loads,memberLoads:combinedMemberLoads,loadCombination:{id,title,factors:{...factors},source:"user-defined-explicit-factors",codeComplianceVerified:false}}};
  });
 }
 const api={buildSpatialLoadCombinations};
 root.SAHROUDGreenhouseLoadCombinations=api;
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
