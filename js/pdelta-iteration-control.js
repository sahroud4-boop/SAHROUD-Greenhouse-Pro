(function(root){
"use strict";
function vectorNorm(v){return Math.hypot(...v)}
function validateVector(value,name,expectedLength){
 if(!Array.isArray(value)||value.length!==expectedLength||!value.every(Number.isFinite))throw new TypeError(name+" must be a finite vector of length "+expectedLength+".");
}
function relativeChange(next,previous){
 if(next.length!==previous.length)return Infinity;
 const delta=next.map((v,i)=>v-previous[i]);
 return vectorNorm(delta)/Math.max(1,vectorNorm(next));
}
function runPDeltaLoadSteps(options){
 const o=options||{};
 if(typeof o.solveIteration!=="function")throw new TypeError("solveIteration callback is required.");
 if(typeof o.evaluateResidual!=="function")throw new TypeError("evaluateResidual callback is required for candidate-state equilibrium verification.");
 const target=Number(o.targetLoadFactor??1),initialStep=Number(o.initialLoadStep??0.25),minStep=Number(o.minimumLoadStep??0.015625),maxStep=Number(o.maximumLoadStep??initialStep),growth=Number(o.stepGrowth??1.5);
 const maxIterations=Number(o.maxIterations??30),maxCutbacks=Number(o.maxCutbacks??8),relaxation=Number(o.relaxation??1);
 const displacementTolerance=Number(o.displacementTolerance??1e-7),axialForceTolerance=Number(o.axialForceTolerance??1e-7);
 const forceResidualTolerance=Number(o.forceResidualTolerance??o.residualTolerance??1e-7),momentResidualTolerance=Number(o.momentResidualTolerance??o.residualTolerance??1e-7);
 if(!(target>0&&Number.isFinite(target))||!(initialStep>0&&Number.isFinite(initialStep))||!(minStep>0&&Number.isFinite(minStep)&&minStep<=initialStep)||!(maxStep>=initialStep&&Number.isFinite(maxStep))||!(growth>1&&Number.isFinite(growth))||!(relaxation>0&&relaxation<=1)||![maxIterations,maxCutbacks].every(Number.isInteger)||maxIterations<1||maxCutbacks<0||![displacementTolerance,axialForceTolerance,forceResidualTolerance,momentResidualTolerance].every(v=>Number.isFinite(v)&&v>0))throw new RangeError("P-Delta iteration controls are invalid.");
 let displacements=(o.initialDisplacements||[]).slice(),axialForces=(o.initialAxialForces||[]).slice();
 if(!displacements.length||!axialForces.length||!displacements.every(Number.isFinite)||!axialForces.every(Number.isFinite))throw new TypeError("Initial P-Delta displacement and axial-force state vectors must be non-empty and finite.");
 let factor=0,step=Math.min(initialStep,maxStep),iterationsTotal=0,cutbacksTotal=0;
 const history=[];
 while(factor<target-1e-14){
  const stepSize=Math.min(step,target-factor),trialFactor=Math.min(target,factor+stepSize);
  let trialU=displacements.slice(),trialN=axialForces.slice(),converged=false,metrics=null,iterationsAtStep=0;
  for(let iteration=1;iteration<=maxIterations;iteration++){
   const result=o.solveIteration({loadFactor:trialFactor,stepSize,iteration,displacements:trialU.slice(),axialForces:trialN.slice()});
   if(!result||typeof result!=="object")throw new TypeError("solveIteration must return an iteration result.");
   validateVector(result.displacements,"Candidate displacement vector",displacements.length);
   validateVector(result.axialForces,"Candidate axial-force vector",axialForces.length);
   const forceResidual=Number(result.forceResidualNorm),forceReference=Number(result.forceReferenceNorm),momentResidual=Number(result.momentResidualNorm),momentReference=Number(result.momentReferenceNorm);
   if(![forceResidual,forceReference,momentResidual,momentReference].every(v=>Number.isFinite(v)&&v>=0))throw new TypeError("Force and moment residual/reference norms must be finite and non-negative.");
   const previousU=trialU.slice(),previousN=trialN.slice();
   const relaxedU=trialU.map((v,i)=>v+relaxation*(result.displacements[i]-v)),relaxedN=trialN.map((v,i)=>v+relaxation*(result.axialForces[i]-v));
   trialU=relaxedU;trialN=relaxedN;
   let acceptedForceResidual=forceResidual,acceptedForceReference=forceReference,acceptedMomentResidual=momentResidual,acceptedMomentReference=momentReference;
   if(typeof o.evaluateResidual==="function"){
    const evaluated=o.evaluateResidual({loadFactor:trialFactor,stepSize,iteration,displacements:trialU.slice(),axialForces:trialN.slice()});
    if(!evaluated||typeof evaluated!=="object")throw new TypeError("evaluateResidual must return an equilibrium residual result.");
    acceptedForceResidual=Number(evaluated.forceResidualNorm);acceptedForceReference=Number(evaluated.forceReferenceNorm);
    acceptedMomentResidual=Number(evaluated.momentResidualNorm);acceptedMomentReference=Number(evaluated.momentReferenceNorm);
    if(![acceptedForceResidual,acceptedForceReference,acceptedMomentResidual,acceptedMomentReference].every(v=>Number.isFinite(v)&&v>=0))throw new TypeError("Re-evaluated force and moment residual/reference norms must be finite and non-negative.");
   }
   metrics={displacementChange:relativeChange(trialU,previousU),axialForceChange:relativeChange(trialN,previousN),forceResidualRatio:acceptedForceResidual/Math.max(1,acceptedForceReference),momentResidualRatio:acceptedMomentResidual/Math.max(1,acceptedMomentReference),residualsReevaluated:typeof o.evaluateResidual==="function"};
   iterationsTotal++;iterationsAtStep++;
   if(typeof o.evaluateResidual==="function"&&metrics.residualsReevaluated&&metrics.displacementChange<=displacementTolerance&&metrics.axialForceChange<=axialForceTolerance&&metrics.forceResidualRatio<=forceResidualTolerance&&metrics.momentResidualRatio<=momentResidualTolerance){converged=true;break;}
  }
  if(converged){
   factor=trialFactor;displacements=trialU;axialForces=trialN;
   history.push({loadFactor:factor,stepSize,iterations:iterationsAtStep,...metrics,converged:true});
   step=Math.min(maxStep,stepSize*growth);
   continue;
  }
  cutbacksTotal++;
  if(cutbacksTotal>maxCutbacks||stepSize/2<minStep-1e-14)throw new Error("P-Delta iteration failed to converge at load factor "+trialFactor+"; minimum load step or cutback limit reached.");
  step=stepSize/2;
 }
 return {converged:true,status:"iteration-controller-converged",analysisScope:"iteration-control-only",physicalEquilibriumVerified:false,secondOrderEffects:false,designApproval:false,loadFactor:factor,displacements,axialForces,history,iterationsTotal,cutbacksTotal,checks:{loadStepping:true,displacementConvergence:true,axialForceConvergence:true,forceResidualConvergence:true,momentResidualConvergence:true,postUpdateResidualReevaluation:true,physicalEquilibriumVerified:false,secondOrderEffects:false,designApproval:false}};
}
const api={runPDeltaLoadSteps};root.SAHROUDPDeltaIteration=api;if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
