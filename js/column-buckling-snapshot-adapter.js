(function(root){
 "use strict";
 function extractColumnBucklingMembers(snapshot){
  const model=snapshot&&snapshot.model,analysis=snapshot&&snapshot.analysis;
  if(!model||!Array.isArray(model.elements))throw new Error("مدل تحلیل قاب فاقد آرایه اعضاست.");
  if(!analysis||!Array.isArray(analysis.members))throw new Error("خروجی تحلیل قاب فاقد آرایه نتایج اعضاست.");
  const byId=new Map(analysis.members.map(m=>[String(m&&m.id||""),m]));
  return model.elements.filter(e=>String(e&&e.id||"").startsWith("ستون-")).map(e=>{
   const id=String(e.id),result=byId.get(id),section=e.section||{};
   return {
    memberId:id,
    length_mm:result&&Number.isFinite(Number(result.length_mm))?Number(result.length_mm):null,
    section:{
     E:Number.isFinite(Number(e.E))&&Number(e.E)>0?Number(e.E):null,
     Ix:Number.isFinite(Number(section.Ix??section.I_x))&&Number(section.Ix??section.I_x)>0?Number(section.Ix??section.I_x):null,
     Iy:Number.isFinite(Number(section.Iy??section.I_y))&&Number(section.Iy??section.I_y)>0?Number(section.Iy??section.I_y):null
    }
   };
  });
 }
 const api={extractColumnBucklingMembers};
 root.SAHROUDColumnBucklingSnapshotAdapter=api;
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
