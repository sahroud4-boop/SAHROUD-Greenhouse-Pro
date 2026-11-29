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
assert.ok(indexHtml.includes('<script src="js/irrigation-network.js"></script>'),"looped network solver module is loaded");
console.log("PASS: looped irrigation network mass balance, energy balance, pressure and validation tests");
