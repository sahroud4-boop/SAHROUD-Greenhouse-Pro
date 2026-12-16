"use strict";
const assert=require("node:assert/strict"),api=require("../js/aisc-h1-interaction-screen.js");
const model={nodes:[{x:0,y:0},{x:2000,y:0}],elements:[{id:"C1",i:0,j:1,section:{bendingAxis:"x"}}]};
function member(q0,q1,q2,qx=0,qy=0){
 const row={factor:1,member:{local_end_forces_N_Nmm:[q0,q1,q2,0,0,0],uniform_load_local_N_per_mm:{qx,qy}}};
 const N=x=>-q0-qx*x,M=x=>-q2+q1*x+qy*x*x/2;
 const xs=[0,1000,2000];
 return {id:"C1",length_mm:2000,combinationRows:[row],rows:[{case:"G",factor:1}],force_diagram_local:xs.map(x=>({x_mm:x,N_N:N(x),M_Nmm:M(x)}))};
}
const analysis={members:[member(50000,20000,-1e7,0,-20)]};
const basis={reference:"Project load combinations",edition:"2026",clause:"Combination schedule 1",method:"LRFD",runAt:"2026-12-16T12:00:00.000Z",caseNames:["1.2G+1.0W"],approval:false};
const evidence={records:[{memberId:"C1",approval:false,designMethod:"LRFD",Pc_design_N:100000,Mc_design_Nmm:1e8,bendingAxis:"x",sectionSymmetry:"doubly-symmetric",memberScope:"compression-plus-single-axis-flexure",capacitySource:"Verified design calculation",capacitySourceUrl:"https://example.com/capacity.pdf",capacitySourceDate:"2026-12-01",designStandard:"AISC 360",designEdition:"2022",designClause:"H1-1a/H1-1b",designApplicability:"Doubly symmetric compression member under major-axis flexure",designSourceUrl:"https://example.com/design.pdf",designSourceDate:"2026-12-01",axisMapping:{framePlane:"global_XY",frameMomentComponent:"local_Mz",sectionBendingAxis:"x",orientationDescription:"Verified section orientation",source:"Issued drawing S-02",sourceUrl:"https://example.com/orientation.pdf",sourceDate:"2026-12-01"}}]};
let r=api.assessAiscH1Interaction({analysis,model,evidence,demandBasis:basis});
assert.equal(r.status,"review");assert.equal(r.summary.compressionMembers,1);assert.equal(r.members[0].governing.formula,"H1-1a");
assert.ok(Math.abs(r.members[0].governing.x_mm-1000)<1e-6,"the continuous maximum between sampled solver stations must be located analytically");assert.ok(r.members[0].governing.interactionRatio>0);
assert.equal(api.assessAiscH1Interaction({analysis,model,evidence,demandBasis:{...basis,method:"ASD"}}).status,"missing");
assert.equal(api.assessAiscH1Interaction({analysis,model,evidence}).status,"missing");
const tension=api.assessAiscH1Interaction({analysis:{members:[member(50000,20000,-1e7,-60,-20)]},model,evidence,demandBasis:basis});
assert.equal(tension.members[0].scopeComplete,false);assert.equal(tension.members[0].tensionSegments,2);assert.equal(tension.status,"review");
const lowAxial=api.assessAiscH1Interaction({analysis:{members:[member(10000,0,-2e7)]},model,evidence,demandBasis:basis});
assert.equal(lowAxial.members[0].governing.formula,"H1-1b");
assert.ok(Math.abs(lowAxial.members[0].governing.interactionRatio-0.25)<1e-12);
const exceeded=api.assessAiscH1Interaction({analysis:{members:[member(200000,0,-2e8)]},model,evidence,demandBasis:basis});
assert.equal(exceeded.members[0].exceeded,true);assert.ok(exceeded.members[0].governing.interactionRatio>1);
for(const patch of [{Pc_design_N:0},{Mc_design_Nmm:null},{capacitySourceUrl:"javascript:bad"},{capacitySourceDate:"2026-02-30"},{bendingAxis:"y"},{sectionSymmetry:"unsymmetric"},{axisMapping:{framePlane:"global_XY"}}]){
 const bad={records:[{...evidence.records[0],...patch}]};
 assert.equal(api.assessAiscH1Interaction({analysis,model,evidence:bad,demandBasis:basis}).status,"missing");
}
assert.equal(api.assessAiscH1Interaction({analysis,model,evidence:{records:[evidence.records[0],evidence.records[0]]},demandBasis:basis}).status,"missing");
assert.equal(api.assessAiscH1Interaction({analysis:{members:[{...member(-50000,0,-1e7),force_diagram_local:[{x_mm:0,N_N:50000,M_Nmm:1e7},{x_mm:1000,N_N:50000,M_Nmm:1e7},{x_mm:2000,N_N:50000,M_Nmm:1e7}],combinationRows:[{factor:1,member:{local_end_forces_N_Nmm:[-50000,0,-1e7,0,0,0],uniform_load_local_N_per_mm:{qx:0,qy:0}}}]}]},model,evidence,demandBasis:basis}).status,"missing");
assert.equal(api.assessAiscH1Interaction({analysis:{members:[{...member(50000,0,-1e7),force_diagram_local:[{x_mm:0,N_N:null,M_Nmm:1e7},{x_mm:1000,N_N:-50000,M_Nmm:1e7},{x_mm:2000,N_N:-50000,M_Nmm:1e7}]}]},model,evidence,demandBasis:basis}).status,"missing");
console.log("AISC H1 interaction screening tests passed");
