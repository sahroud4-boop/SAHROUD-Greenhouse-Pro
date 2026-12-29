(function(root){
"use strict";
function buildAxialForceMap(model,analysis,options){
 const o=options||{},tol=o.relativeTolerance===undefined?1e-6:Number(o.relativeTolerance);
 if(!Number.isFinite(tol)||tol<0)throw new RangeError("Relative axial-force tolerance must be finite and non-negative.");
 if(!model||!Array.isArray(model.elements)||!analysis||!Array.isArray(analysis.members))throw new TypeError("Spatial model and completed first-order member results are required.");
 const results=new Map();for(const r of analysis.members){const id=String(r.id||"");if(!id||results.has(id))throw new Error("Analysis member results must have unique nonempty IDs.");results.set(id,r)}
 const forces={},accepted=[],rejected=[],seen=new Set();
 for(const el of model.elements){
  const id=String(el.id||"");if(!id||seen.has(id))throw new Error("Spatial model members must have unique nonempty IDs.");seen.add(id);
  const r=results.get(id);if(!r){rejected.push({id,reason:"missing-analysis-result"});continue}
  let N;
  if(el.type==="truss3d"){
   N=Number(r.axial_N);if(!Number.isFinite(N)){rejected.push({id,reason:"missing-or-invalid-truss-axial-force"});continue}
  }else if(el.type==="frame3d"){
   const f=r.localEndForces;if(!f){rejected.push({id,reason:"missing-frame-end-forces"});continue}
   const n1=Number(f.N1_N),n2=Number(f.N2_N);if(!Number.isFinite(n1)||!Number.isFinite(n2)){rejected.push({id,reason:"invalid-frame-end-axial-force"});continue}
   const mismatch=Math.abs(n2+n1),scale=Math.max(1,Math.abs(n1),Math.abs(n2));
   if(mismatch>tol*scale){rejected.push({id,reason:"nonuniform-axial-force-needs-member-load-profile",endForceMismatch_N:mismatch,relativeMismatch:mismatch/scale});continue}
   N=(n2-n1)/2;
  }else{rejected.push({id,reason:"unsupported-member-type"});continue}
  forces[id]=N;accepted.push({id,type:el.type,axialForce_N:N});
 }
 const modelIds=new Set(model.elements.map(e=>String(e.id||"")));
 for(const r of analysis.members)if(!modelIds.has(String(r.id)))rejected.push({id:String(r.id),reason:"analysis-result-not-in-model"});
 return {axialForcesByElementId:forces,accepted,rejected,complete:rejected.length===0,units:"N",convention:"positive tension, negative compression",checks:{allModelMembersMappedExactlyOnce:rejected.length===0,frameEndForcesBalanced:!rejected.some(x=>x.reason==="nonuniform-axial-force-needs-member-load-profile"),trussAxialForcesTakenFromSolver:model.elements.filter(e=>e.type==="truss3d").every(e=>accepted.some(x=>x.id===String(e.id))))}};
}
const api={buildAxialForceMap};root.SAHROUDAxialForceMap=api;if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
