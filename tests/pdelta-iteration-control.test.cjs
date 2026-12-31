"use strict";
const assert=require("node:assert/strict");
const {runPDeltaLoadSteps}=require("../js/pdelta-iteration-control.js");
const result=runPDeltaLoadSteps({
 targetLoadFactor:1,initialLoadStep:0.25,maximumLoadStep:0.4,minimumLoadStep:0.01,
 initialDisplacements:[0],initialAxialForces:[0],relaxation:0.7,
 displacementTolerance:1e-8,axialForceTolerance:1e-8,forceResidualTolerance:1e-9,momentResidualTolerance:1e-9,
 solveIteration({loadFactor,displacements,axialForces}){
  const nextU=[loadFactor*(1+0.2*axialForces[0])];
  const nextN=[0.1*nextU[0]];
  return {displacements:nextU,axialForces:nextN,forceResidualNorm:0,forceReferenceNorm:100,momentResidualNorm:0,momentReferenceNorm:100};
 },
 evaluateResidual({loadFactor,displacements,axialForces}){
  const u=displacements[0],n=axialForces[0];
  return {forceResidualNorm:Math.abs(u-loadFactor*(1+0.2*n)),forceReferenceNorm:Math.max(1,loadFactor),momentResidualNorm:Math.abs(n-0.1*u),momentReferenceNorm:1};
 }
});
assert.equal(result.converged,true);
assert.ok(Math.abs(result.loadFactor-1)<1e-12);
assert.ok(result.history.length>=3);
assert.ok(result.history.every(s=>s.converged&&s.iterations>1));
assert.ok(result.history.every(s=>s.displacementChange<=1e-8&&s.axialForceChange<=1e-8&&s.forceResidualRatio<=1e-9&&s.momentResidualRatio<=1e-9));
assert.ok(result.iterationsTotal>=result.history.length);
assert.equal(result.checks.loadStepping,true);
assert.equal(result.checks.forceResidualConvergence,true);
assert.equal(result.checks.momentResidualConvergence,true);
assert.equal(result.status,"iteration-controller-converged");
assert.equal(result.analysisScope,"iteration-control-only");
assert.equal(result.physicalEquilibriumVerified,false,"controller convergence must not be presented as structural equilibrium verification");
assert.equal(result.secondOrderEffects,false,"iteration control alone is not a completed second-order analysis");
assert.equal(result.designApproval,false);
assert.equal(result.checks.physicalEquilibriumVerified,false);
assert.equal(result.checks.secondOrderEffects,false);
assert.equal(result.checks.designApproval,false);

const cutback=runPDeltaLoadSteps({
 targetLoadFactor:0.6,initialLoadStep:0.6,maximumLoadStep:0.6,minimumLoadStep:0.0375,
 initialDisplacements:[0],initialAxialForces:[0],stepGrowth:1.4,maxCutbacks:8,
 solveIteration({stepSize}){return {displacements:[0],axialForces:[0],forceResidualNorm:stepSize>0.3?1:0,forceReferenceNorm:1,momentResidualNorm:stepSize>0.3?1:0,momentReferenceNorm:1};},
 evaluateResidual({stepSize}){return {forceResidualNorm:stepSize>0.3?1:0,forceReferenceNorm:1,momentResidualNorm:stepSize>0.3?1:0,momentReferenceNorm:1};}
});
assert.ok(cutback.cutbacksTotal>=1,"oversized load increments must be cut back");
assert.ok(Math.abs(cutback.loadFactor-0.6)<1e-12);
assert.ok(cutback.history.every(s=>s.stepSize<=0.3+1e-12));

assert.throws(()=>runPDeltaLoadSteps({}),/solveIteration callback/);
assert.throws(()=>runPDeltaLoadSteps({targetLoadFactor:0.1,initialLoadStep:0.1,minimumLoadStep:0.1,maxCutbacks:0,maxIterations:1,initialDisplacements:[0],initialAxialForces:[0],displacementTolerance:1,axialForceTolerance:1,solveIteration(){return {displacements:[0],axialForces:[0],forceResidualNorm:0,forceReferenceNorm:1,momentResidualNorm:0,momentReferenceNorm:1};}}),/evaluateResidual callback is required/,"candidate-state residual evaluation must be mandatory before starting P-Delta load stepping");
assert.throws(()=>runPDeltaLoadSteps({initialLoadStep:0,solveIteration(){},evaluateResidual(){return {forceResidualNorm:0,forceReferenceNorm:1,momentResidualNorm:0,momentReferenceNorm:1};}}),/controls are invalid/);
assert.throws(()=>runPDeltaLoadSteps({
 targetLoadFactor:0.25,initialLoadStep:0.25,minimumLoadStep:0.125,maxCutbacks:4,
 initialDisplacements:[0],initialAxialForces:[0],
 solveIteration(){return {displacements:[0],axialForces:[0],forceResidualNorm:1,forceReferenceNorm:1,momentResidualNorm:1,momentReferenceNorm:1};},
 evaluateResidual(){return {forceResidualNorm:1,forceReferenceNorm:1,momentResidualNorm:1,momentReferenceNorm:1};}
}),/failed to converge/);
assert.throws(()=>runPDeltaLoadSteps({
 targetLoadFactor:0.1,initialLoadStep:0.1,initialDisplacements:[0],initialAxialForces:[0],
 solveIteration(){return {displacements:[NaN],axialForces:[0],forceResidualNorm:0,forceReferenceNorm:1,momentResidualNorm:0,momentReferenceNorm:1};},
 evaluateResidual(){return {forceResidualNorm:0,forceReferenceNorm:1,momentResidualNorm:0,momentReferenceNorm:1};}
}),/finite vector/);

function assertResidualGateBlocked(overrides,message){
 assert.throws(()=>runPDeltaLoadSteps({
  targetLoadFactor:0.1,initialLoadStep:0.1,minimumLoadStep:0.1,maxCutbacks:0,maxIterations:2,
  initialDisplacements:[0],initialAxialForces:[0],displacementTolerance:1,axialForceTolerance:1,
  forceResidualTolerance:1e-8,momentResidualTolerance:1e-8,
  solveIteration(){return {displacements:[0],axialForces:[0],forceResidualNorm:0,forceReferenceNorm:1,momentResidualNorm:0,momentReferenceNorm:1,...overrides};},
  evaluateResidual(){return {forceResidualNorm:overrides.forceResidualNorm??0,forceReferenceNorm:1,momentResidualNorm:overrides.momentResidualNorm??0,momentReferenceNorm:1};}
 }),/failed to converge/,message);
}
assertResidualGateBlocked({forceResidualNorm:1e-3},"force equilibrium residual alone must prevent convergence");
assertResidualGateBlocked({momentResidualNorm:1e-3},"moment equilibrium residual alone must prevent convergence");
assert.throws(()=>runPDeltaLoadSteps({
 targetLoadFactor:0.1,initialLoadStep:0.1,initialDisplacements:[0],initialAxialForces:[0],
 solveIteration(){return {displacements:[0],axialForces:[0],forceResidualNorm:NaN,forceReferenceNorm:1,momentResidualNorm:0,momentReferenceNorm:1};},
 evaluateResidual(){return {forceResidualNorm:0,forceReferenceNorm:1,momentResidualNorm:0,momentReferenceNorm:1};}
}),/Force and moment residual/);


assert.throws(()=>runPDeltaLoadSteps({maximumLoadStep:Infinity,solveIteration(){},evaluateResidual(){return {forceResidualNorm:0,forceReferenceNorm:1,momentResidualNorm:0,momentReferenceNorm:1};}}),/controls are invalid/);
assert.throws(()=>runPDeltaLoadSteps({initialDisplacements:[],initialAxialForces:[0],solveIteration(){},evaluateResidual(){return {forceResidualNorm:0,forceReferenceNorm:1,momentResidualNorm:0,momentReferenceNorm:1};}}),/non-empty and finite/);

// Independent nonlinear equilibrium benchmark. The controller must converge
// a coupled displacement/axial-force system at each load increment, with
// residuals computed from the actual nonlinear equations (not forced to zero).
const nonlinear=runPDeltaLoadSteps({
 targetLoadFactor:1,initialLoadStep:0.25,maximumLoadStep:0.25,minimumLoadStep:0.015625,
 initialDisplacements:[0],initialAxialForces:[0],relaxation:1,maxIterations:20,
 displacementTolerance:1e-10,axialForceTolerance:1e-10,
 forceResidualTolerance:1e-10,momentResidualTolerance:1e-10,
 solveIteration({loadFactor,displacements,axialForces}){
  const u=displacements[0],n=axialForces[0];
  const f1=u+0.2*u*u*u-0.1*n-loadFactor,f2=n-0.05*u;
  const a=1+0.6*u*u,b=-0.1,c=-0.05,d=1,det=a*d-b*c;
  const du=(-f1*d+b*f2)/det,dn=(c*f1-a*f2)/det;
  return {
   displacements:[u+du],axialForces:[n+dn],
   forceResidualNorm:Math.abs(f1),forceReferenceNorm:Math.max(1,loadFactor),
   momentResidualNorm:Math.abs(f2),momentReferenceNorm:1
  };
 },
 evaluateResidual({loadFactor,displacements,axialForces}){
  const u=displacements[0],n=axialForces[0];
  return {
   forceResidualNorm:Math.abs(u+0.2*u*u*u-0.1*n-loadFactor),
   forceReferenceNorm:Math.max(1,loadFactor),
   momentResidualNorm:Math.abs(n-0.05*u),momentReferenceNorm:1
  };
 }
});
let referenceU=0.8;
for(let i=0;i<30;i++)referenceU-=(0.995*referenceU+0.2*referenceU**3-1)/(0.995+0.6*referenceU**2);
assert.ok(Math.abs(nonlinear.displacements[0]-referenceU)<1e-9,
 "nonlinear load stepping must recover the independent scalar equilibrium root");
assert.ok(Math.abs(nonlinear.axialForces[0]-0.05*referenceU)<1e-9,
 "coupled axial-force state must satisfy its equilibrium equation");
assert.ok(nonlinear.history.every(s=>s.forceResidualRatio<=1e-10&&s.momentResidualRatio<=1e-10),
 "every accepted load increment must satisfy both independently evaluated equilibrium residuals");
assert.equal(nonlinear.loadFactor,1);
assert.ok(nonlinear.history.every(s=>s.residualsReevaluated),"nonlinear benchmark must re-evaluate equilibrium residuals at the returned candidate state");
assert.equal(nonlinear.checks.postUpdateResidualReevaluation,true);

// A stale near-zero residual from the pre-update state must not override
// a nonzero residual evaluated at the candidate displacement/force state.
assert.throws(()=>runPDeltaLoadSteps({
 targetLoadFactor:0.1,initialLoadStep:0.1,minimumLoadStep:0.1,maxCutbacks:0,maxIterations:1,
 initialDisplacements:[0],initialAxialForces:[0],displacementTolerance:2,axialForceTolerance:2,
 forceResidualTolerance:1e-8,momentResidualTolerance:1e-8,
 solveIteration(){return {displacements:[1],axialForces:[0],forceResidualNorm:0,forceReferenceNorm:1,momentResidualNorm:0,momentReferenceNorm:1};},
 evaluateResidual({displacements}){return {forceResidualNorm:Math.abs(displacements[0]),forceReferenceNorm:1,momentResidualNorm:0,momentReferenceNorm:1};}
}),/failed to converge/,"post-update residual evaluation must block false convergence");
console.log("P-Delta load-step iteration controller regression tests passed, including independent force and moment equilibrium gates.");
