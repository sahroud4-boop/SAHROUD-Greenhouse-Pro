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

const cutback=runPDeltaLoadSteps({
 targetLoadFactor:0.6,initialLoadStep:0.6,maximumLoadStep:0.6,minimumLoadStep:0.0375,
 initialDisplacements:[0],initialAxialForces:[0],stepGrowth:1.4,maxCutbacks:8,
 solveIteration({stepSize}){return {displacements:[0],axialForces:[0],forceResidualNorm:stepSize>0.3?1:0,forceReferenceNorm:1,momentResidualNorm:stepSize>0.3?1:0,momentReferenceNorm:1};}
});
assert.ok(cutback.cutbacksTotal>=1,"oversized load increments must be cut back");
assert.ok(Math.abs(cutback.loadFactor-0.6)<1e-12);
assert.ok(cutback.history.every(s=>s.stepSize<=0.3+1e-12));

assert.throws(()=>runPDeltaLoadSteps({}),/solveIteration callback/);
assert.throws(()=>runPDeltaLoadSteps({initialLoadStep:0,solveIteration(){}}),/controls are invalid/);
assert.throws(()=>runPDeltaLoadSteps({
 targetLoadFactor:0.25,initialLoadStep:0.25,minimumLoadStep:0.125,maxCutbacks:4,
 initialDisplacements:[0],initialAxialForces:[0],
 solveIteration(){return {displacements:[0],axialForces:[0],forceResidualNorm:1,forceReferenceNorm:1,momentResidualNorm:1,momentReferenceNorm:1};}
}),/failed to converge/);
assert.throws(()=>runPDeltaLoadSteps({
 targetLoadFactor:0.1,initialLoadStep:0.1,initialDisplacements:[0],initialAxialForces:[0],
 solveIteration(){return {displacements:[NaN],axialForces:[0],forceResidualNorm:0,forceReferenceNorm:1,momentResidualNorm:0,momentReferenceNorm:1};}
}),/finite vector/);

function assertResidualGateBlocked(overrides,message){
 assert.throws(()=>runPDeltaLoadSteps({
  targetLoadFactor:0.1,initialLoadStep:0.1,minimumLoadStep:0.1,maxCutbacks:0,maxIterations:2,
  initialDisplacements:[0],initialAxialForces:[0],displacementTolerance:1,axialForceTolerance:1,
  forceResidualTolerance:1e-8,momentResidualTolerance:1e-8,
  solveIteration(){return {displacements:[0],axialForces:[0],forceResidualNorm:0,forceReferenceNorm:1,momentResidualNorm:0,momentReferenceNorm:1,...overrides};}
 }),/failed to converge/,message);
}
assertResidualGateBlocked({forceResidualNorm:1e-3},"force equilibrium residual alone must prevent convergence");
assertResidualGateBlocked({momentResidualNorm:1e-3},"moment equilibrium residual alone must prevent convergence");
assert.throws(()=>runPDeltaLoadSteps({
 targetLoadFactor:0.1,initialLoadStep:0.1,initialDisplacements:[0],initialAxialForces:[0],
 solveIteration(){return {displacements:[0],axialForces:[0],forceResidualNorm:NaN,forceReferenceNorm:1,momentResidualNorm:0,momentReferenceNorm:1};}
}),/Force and moment residual/);


assert.throws(()=>runPDeltaLoadSteps({maximumLoadStep:Infinity,solveIteration(){}}),/controls are invalid/);
assert.throws(()=>runPDeltaLoadSteps({initialDisplacements:[],initialAxialForces:[0],solveIteration(){}}),/non-empty and finite/);

console.log("P-Delta load-step iteration controller regression tests passed, including independent force and moment equilibrium gates.");
