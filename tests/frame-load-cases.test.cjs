"use strict";
const assert=require("node:assert/strict");
const {splitFrameLoadCases}=require("../js/frame-load-cases.js");
const model={nodes:[{x:0,y:0},{x:1000,y:0}],elements:[{i:0,j:1,A:10,E:200000,I:100}],restraints:[{node:0,dofs:[true,true,true]}],loads:[],elementLoads:[
 {element:0,qx:0,qy:-2,loadAudit:{components:[{caseKey:"G",qx:0,qy:-2},{caseKey:"W",qx:0,qy:0.5}]}},
 {element:0,qx:1,qy:0,loadAudit:{components:[{caseKey:"S",qx:1,qy:0}]}}
]};
const out=splitFrameLoadCases(model);
assert.equal(out.ok,true);assert.deepEqual(out.keys,["G","S","W"]);
assert.equal(out.cases.G.elementLoads.length,1);assert.equal(out.cases.G.elementLoads[0].qy,-2);
assert.equal(out.cases.S.elementLoads[0].qx,1);assert.equal(out.cases.W.elementLoads[0].qy,0.5);
assert.equal(out.cases.G.elements,model.elements);
assert.equal(out.cases.G.loadCase.key,"G");
assert.equal(splitFrameLoadCases({...model,loads:[{node:1,fy:-1}]}).ok,false);
assert.equal(splitFrameLoadCases({...model,elementLoads:[{element:0,qx:1,qy:0}]}).ok,false);
assert.equal(splitFrameLoadCases({...model,elementLoads:[{element:5,loadAudit:{components:[{caseKey:"G",qx:0,qy:-1}]}}]}).ok,false);
assert.equal(splitFrameLoadCases({...model,elementLoads:[{element:0,loadAudit:{components:[{caseKey:"X",qx:0,qy:-1}]}}]}).ok,false);
assert.equal(splitFrameLoadCases({...model,elementLoads:[{element:0,loadAudit:{components:[{caseKey:"G",qx:NaN,qy:-1}]}}]}).ok,false);\nassert.equal(splitFrameLoadCases({...model,elementLoads:[{element:0,loadAudit:{components:[{caseKey:"G",qx:"",qy:-1}]}}]}).ok,false);\nassert.equal(splitFrameLoadCases({...model,elementLoads:[{element:0,loadAudit:{components:[{caseKey:"G",qx:null,qy:-1}]}}]}).ok,false);
assert.equal(splitFrameLoadCases({...model,elementLoads:[]}).ok,false);
console.log("PASS: explicit independent frame load cases, preservation of topology, and rejection of unclassified or invalid loads");
