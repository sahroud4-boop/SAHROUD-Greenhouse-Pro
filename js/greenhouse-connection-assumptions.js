(function(root){
"use strict";
const CLEARANCE_M=0.15;
function deriveColumnEmbedment(foundationDepthM){
 const depth=Number(foundationDepthM);
 if(!Number.isFinite(depth)||depth<=CLEARANCE_M)return null;
 return Number((depth-CLEARANCE_M).toFixed(6));
}
function greenhouseConnectionDefaults(){
 return {
  structuralSystem:"simple-braced-frame",
  columnBase:{idealization:"fixed",rotationalDofsRestrained:true,translationDofsRestrained:true},
  beamColumn:{idealization:"pinned",momentTransfer:false},
  transverseTrussJoints:{idealization:"pinned",momentTransfer:false},
  longitudinalAndRoofBracing:{idealization:"pinned-axial",momentTransfer:false},
  semiRigid:{enabled:false,requiredEvidence:["rotational-stiffness","moment-rotation-curve"]},
  solverEnforcement:{status:"applied-in-generated-2d-model",fixedBaseAppliedInGenerated2DModel:true,rotationalEndReleaseSolverAvailable:true,pinnedJointReleasesAppliedToGeneratedPortalFrame:true},
  approval:false
 };
}
function buildConnectionAssumptionAudit(input={}){
 const defaults=greenhouseConnectionDefaults(),embed=deriveColumnEmbedment(input.foundationDepthM),errors=[];
 if(embed===null)errors.push("عمق فونداسیون باید بیش از ۰٫۱۵ متر باشد.");
 if(input.baseRestraintsApplied!==true)errors.push("قیود انتقالی و دورانی پای ستون در مدل حل‌گر احراز نشده‌اند.");
 return {status:errors.length?"missing":"review",structuralSystem:defaults.structuralSystem,columnEmbedmentM:embed,clearanceBelowColumnM:CLEARANCE_M,connections:defaults,errors,approval:false};
}
const api={deriveColumnEmbedment,greenhouseConnectionDefaults,buildConnectionAssumptionAudit};
root.SAHROUDGreenhouseConnectionAssumptions=api;
if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
