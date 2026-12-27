(function(root){
"use strict";
function buildAndAnalyze(input){
 const modelApi=root.SAHROUDGreenhouseSpatialModel;
 const solverApi=root.SAHROUDFrameTruss3D;
 if(!modelApi||typeof modelApi.buildGreenhouseSpatialModel!=="function")throw new Error("سازنده مدل فضایی گلخانه بارگذاری نشده است.");
 if(!solverApi||typeof solverApi.analyzeFrameTruss3D!=="function")throw new Error("حل‌گر قاب و خرپای سه‌بعدی بارگذاری نشده است.");
 const built=modelApi.buildGreenhouseSpatialModel(input);
 if(built.model.nodes.length>150)throw new RangeError("مدل از حد ۱۵۰ گره حل‌گر متراکم عبور کرده است؛ هندسه یا تعداد ایستگاه‌ها باید بازبینی شود.");
 const analysis=solverApi.analyzeFrameTruss3D(built.model);
 return {
  model:built.model,
  topology:built.topology,
  longitudinal:built.longitudinal,
  topologyChecks:built.checks,
  analysis,
  checks:{
   modelBuilt:true,
   analysisCompleted:true,
   equilibriumPassed:!!analysis.equilibrium&&analysis.equilibrium.passed===true,
   equilibrium:analysis.equilibrium||null,
   codeComplianceVerified:false,
   secondOrderEffects:false,
   bucklingChecks:false,
   connectionChecks:false,
   foundationChecks:false,
   designApproval:false
  }
 };
}
const api={buildAndAnalyze};
root.SAHROUDGreenhouseSpatialIntegration=api;
if(typeof module!=="undefined"&&module.exports){
 const modelApi=require("./greenhouse-spatial-model.js");
 const solverApi=require("./mixed-frame-truss-3d-solver.js");
 module.exports={...api,_modelApi:modelApi,_solverApi:solverApi};
}
})(typeof globalThis!=="undefined"?globalThis:this);
