"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const vm=require("node:vm");
const context=vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname,"..","js","irrigation-network.js"),"utf8"),context);
const solver=context.SAHROUDLoopNetwork;
const model={
 sourceNodeId:"S",
 sourceHydraulicGradeHeadM:40,
 nodes:[{id:"S",elevationM:0},{id:"A",elevationM:1},{id:"B",elevationM:2}],
 pipes:[
  {id:"SA",from:"S",to:"A",lengthM:30,diameterMm:50,frictionFactor:.025,minorLossK:1},
  {id:"SB",from:"S",to:"B",lengthM:30,diameterMm:50,frictionFactor:.025,minorLossK:1},
  {id:"AB",from:"A",to:"B",lengthM:12,diameterMm:50,frictionFactor:.025,minorLossK:.5}
 ],
 terminals:[{nodeId:"A",flowLMin:8,requiredPressureHeadM:10},{nodeId:"B",flowLMin:12,requiredPressureHeadM:10}]
};
const result=solver.solveLoopedIrrigationNetwork(model);
assert.equal(result.ok,true,result.error);
assert.equal(result.converged,true);
assert.ok(result.iterations>0);
assert.ok(Math.abs(result.totalDemandLMin-20)<1e-9);
assert.ok(Math.abs(result.sourceFlowLMin-20)<1e-5,"source inflow equals total terminal demand");
assert.ok(Math.abs(result.massBalanceErrorLMin)<1e-5);
assert.ok(result.pipeResults.some(p=>p.id==="AB"&&p.flowLMin>0),"loop transfer flows from the lower-demand branch toward the higher-demand branch");
assert.ok(result.pipeResults.every(p=>Math.abs(p.energyResidualM)<1e-6),"each pipe satisfies Darcy-Weisbach headloss relation");
assert.ok(result.terminals.every(t=>Number.isFinite(t.pressureHeadM)&&Number.isFinite(t.pressureMarginM)));
assert.equal(result.allTerminalsMeetRequiredHead,result.terminals.every(t=>t.pressureHeadM+1e-8>=t.requiredPressureHeadM));
const disconnected={...model,nodes:[...model.nodes,{id:"X",elevationM:0}]};
assert.equal(solver.solveLoopedIrrigationNetwork(disconnected).ok,false,"disconnected nodes are rejected");
const duplicate={...model,pipes:[...model.pipes,{...model.pipes[0]}]};
assert.equal(solver.solveLoopedIrrigationNetwork(duplicate).ok,false,"duplicate pipe IDs are rejected");
const invalidK={...model,pipes:model.pipes.map((p,i)=>i===0?{...p,minorLossK:-1}:p)};
assert.equal(solver.solveLoopedIrrigationNetwork(invalidK).ok,false,"negative K is rejected");
const missingNode={...model,pipes:model.pipes.map((p,i)=>i===0?{...p,to:"MISSING"}:p)};
assert.equal(solver.solveLoopedIrrigationNetwork(missingNode).ok,false,"unknown pipe nodes are rejected");
const duplicateTerminal={...model,terminals:[...model.terminals,{nodeId:"A",flowLMin:1,requiredPressureHeadM:1}]};
assert.equal(solver.solveLoopedIrrigationNetwork(duplicateTerminal).ok,false,"duplicate terminal nodes are rejected");
const noResistance={...model,pipes:model.pipes.map(p=>({...p,frictionFactor:0,minorLossK:0,lengthM:0}))};
assert.equal(solver.solveLoopedIrrigationNetwork(noResistance).ok,false,"zero-resistance pipes are rejected");
const indexHtml=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
assert.ok(indexHtml.includes('id="loopNetworkJson"'),"looped network editor is present");
assert.ok(indexHtml.includes('loopNetworkJson:$("loopNetworkJson")?.value??""'),"looped network JSON is stored in project input");
assert.ok(indexHtml.includes('function calculateLoopNetwork()'),"looped network calculation action is wired");
assert.ok(indexHtml.includes("loadLoopNetworkEmitterExample"),"pressure-dependent emitter example is available in the UI");
assert.ok(indexHtml.includes('<script src="js/irrigation-network.js"></script>'),"looped network solver module is loaded");
// Pressure-dependent emitter model: q = q_nom * (P/P_nom)^x for each emitter.
const pressureModel={
 sourceNodeId:"S",sourceHydraulicGradeHeadM:25,
 nodes:[{id:"S",elevationM:0},{id:"T",elevationM:0}],
 pipes:[{id:"ST",from:"S",to:"T",lengthM:20,diameterMm:25,frictionFactor:.03,minorLossK:1}],
 terminals:[{nodeId:"T",emitterCount:10,nominalFlowLph:10,nominalPressureHeadM:10,pressureExponent:.5,requiredPressureHeadM:8}]
};
const terminalLaw=solver.terminalDemandAtHead({mode:"pressure-dependent",emitterCount:10,nominalFlowLph:10,nominalPressureHeadM:10,pressureExponent:.5},10);
const derivativeStep=1e-4;
const lawPlus=solver.terminalDemandAtHead({mode:"pressure-dependent",emitterCount:10,nominalFlowLph:10,nominalPressureHeadM:10,pressureExponent:.5},10+derivativeStep);
const lawMinus=solver.terminalDemandAtHead({mode:"pressure-dependent",emitterCount:10,nominalFlowLph:10,nominalPressureHeadM:10,pressureExponent:.5},10-derivativeStep);
assert.ok(Math.abs(terminalLaw.derivativeM3sPerM-(lawPlus.flowM3s-lawMinus.flowM3s)/(2*derivativeStep))<1e-10,"emitter Jacobian derivative matches finite-difference derivative in m3/s per metre");
const pressureResult=solver.solveLoopedIrrigationNetwork(pressureModel);
assert.equal(pressureResult.ok,true,pressureResult.error);
const emitterTerminal=pressureResult.terminals[0];
const expectedLph=10*10*Math.pow(emitterTerminal.pressureHeadM/10,.5);
assert.ok(Math.abs(emitterTerminal.flowLMin*60-expectedLph)<1e-7,"emitter flow follows catalog pressure law at solved pressure");
assert.ok(emitterTerminal.flowLMin>0);
assert.ok(Math.abs(pressureResult.sourceFlowLMin-emitterTerminal.flowLMin)<1e-3,"source mass balance includes pressure-dependent emitter flow");
const higherPressureModel={...pressureModel,sourceHydraulicGradeHeadM:35};
const higherPressure=solver.solveLoopedIrrigationNetwork(higherPressureModel);
assert.equal(higherPressure.ok,true,higherPressure.error);
assert.ok(higherPressure.terminals[0].flowLMin>emitterTerminal.flowLMin,"emitter flow increases when available pressure increases");
const fixedFlowModel={...pressureModel,terminals:[{nodeId:"T",flowLMin:1.5,requiredPressureHeadM:8}]};
const fixedFlow=solver.solveLoopedIrrigationNetwork(fixedFlowModel);
assert.equal(fixedFlow.ok,true,fixedFlow.error);
assert.ok(Math.abs(fixedFlow.terminals[0].flowLMin-1.5)<1e-8,"legacy fixed-flow terminals remain supported");
const partialEmitter={...pressureModel,terminals:[{nodeId:"T",emitterCount:10,nominalFlowLph:10,requiredPressureHeadM:8}]};
assert.equal(solver.solveLoopedIrrigationNetwork(partialEmitter).ok,false,"partial emitter specification is rejected");
const invalidExponent={...pressureModel,terminals:[{...pressureModel.terminals[0],pressureExponent:0}]};
assert.equal(solver.solveLoopedIrrigationNetwork(invalidExponent).ok,false,"nonpositive emitter pressure exponent is rejected");
// Edge-local catalog equipment losses use each pipe's own absolute flow.
const edgeEquipment=[{name:"Branch filter",count:1,source:"Manufacturer datasheet, page 4",curve:[{qM3h:0,pressureDropKPa:0},{qM3h:1,pressureDropKPa:5},{qM3h:3,pressureDropKPa:20}]}];
const edgeModel={sourceNodeId:"S",sourceHydraulicGradeHeadM:40,waterDensityKgM3:1000,nodes:[{id:"S",elevationM:0},{id:"A",elevationM:0},{id:"B",elevationM:0}],pipes:[{id:"SA",from:"S",to:"A",lengthM:30,diameterMm:50,frictionFactor:.025,minorLossK:1,equipment:edgeEquipment},{id:"SB",from:"S",to:"B",lengthM:30,diameterMm:50,frictionFactor:.025,minorLossK:1}],terminals:[{nodeId:"A",flowLMin:12,requiredPressureHeadM:5},{nodeId:"B",flowLMin:4,requiredPressureHeadM:5}]};
const edgeSolved=solver.solveLoopedIrrigationNetwork(edgeModel);assert.equal(edgeSolved.ok,true,edgeSolved.error);
const sa=edgeSolved.pipeResults.find(p=>p.id==="SA"),sb=edgeSolved.pipeResults.find(p=>p.id==="SB");
assert.ok(sa.equipmentLossM>0&&sa.equipment.length===1);assert.equal(sb.equipmentLossM,0);
assert.ok(Math.abs(sa.equipment[0].flowM3h-Math.abs(sa.flowLMin)*.06)<1e-9,"equipment uses local edge flow");
assert.ok(Math.abs(sa.energyResidualM)<1e-6,"edge energy includes equipment loss");
const reverseModel={sourceNodeId:"S",sourceHydraulicGradeHeadM:20,waterDensityKgM3:1000,nodes:[{id:"S",elevationM:0},{id:"A",elevationM:0}],pipes:[{id:"AS",from:"A",to:"S",lengthM:20,diameterMm:40,frictionFactor:.025,minorLossK:1,equipment:edgeEquipment}],terminals:[{nodeId:"A",flowLMin:3,requiredPressureHeadM:5}]};
const reverse=solver.solveLoopedIrrigationNetwork(reverseModel);assert.equal(reverse.ok,true,reverse.error);
assert.ok(reverse.pipeResults[0].flowLMin<0,"reverse flow supported");assert.ok(Math.abs(reverse.pipeResults[0].energyResidualM)<1e-6);
assert.equal(solver.solveLoopedIrrigationNetwork({...edgeModel,pipes:edgeModel.pipes.map(p=>p.id==="SA"?{...p,equipment:[{...edgeEquipment[0],curve:[{qM3h:0,pressureDropKPa:0},{qM3h:.001,pressureDropKPa:1}]}]}:p)}).ok,false,"out of range rejected");
assert.equal(solver.solveLoopedIrrigationNetwork({...edgeModel,pipes:edgeModel.pipes.map(p=>p.id==="SA"?{...p,equipment:[{...edgeEquipment[0],source:""}]}:p)}).ok,false,"source required");
assert.equal(solver.solveLoopedIrrigationNetwork({...edgeModel,waterDensityKgM3:undefined}).ok,false,"equipment conversion requires explicit water density");
assert.equal(solver.solveLoopedIrrigationNetwork({...edgeModel,pipes:edgeModel.pipes.map(p=>p.id==="SA"?{...p,equipment:[{...edgeEquipment[0],curve:[{qM3h:0,pressureDropKPa:0},{qM3h:0,pressureDropKPa:2}]}]}:p)}).ok,false,"duplicate q rejected");
assert.equal(solver.solveLoopedIrrigationNetwork({...edgeModel,pipes:edgeModel.pipes.map(p=>p.id==="SA"?{...p,equipment:[{...edgeEquipment[0],curve:[{qM3h:0,pressureDropKPa:0},{qM3h:1,pressureDropKPa:5},{qM3h:2,pressureDropKPa:4}]}]}:p)}).ok,false,"decreasing pressure-drop curve rejected");
assert.equal(solver.solveLoopedIrrigationNetwork({...model,pipes:model.pipes.map(p=>({...p,equipment:undefined}))}).ok,true,"legacy network remains supported");
console.log("PASS: looped irrigation network mass balance, energy balance, pressure and validation tests");
