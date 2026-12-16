"use strict";
const assert=require("node:assert/strict"),api=require("../js/aisc-h1-interaction-screen.js");
const model={elements:[{id:"C1",section:{bendingAxis:"x"}}]};
const analysis={members:[{id:"C1",force_diagram_local:[{x_mm:0,N_N:-50000,M_Nmm:1e7},{x_mm:1000,N_N:-25000,M_Nmm:2e7},{x_mm:2000,N_N:0,M_Nmm:1e7}]}]};
const basis={reference:"Project load combinations",edition:"2026",clause:"Combination schedule 1",method:"LRFD",runAt:"2026-12-16T12:00:00.000Z",caseNames:["1.2G+1.0W"],approval:false};
const evidence={records:[{memberId:"C1",approval:false,designMethod:"LRFD",Pc_design_N:100000,Mc_design_Nmm:1e8,bendingAxis:"x",sectionSymmetry:"doubly-symmetric",memberScope:"compression-plus-major-axis-flexure",capacitySource:"Verified design calculation",capacitySourceUrl:"https://example.com/capacity.pdf",capacitySourceDate:"2026-12-01",designStandard:"AISC 360",designEdition:"2022",designClause:"H1-1a/H1-1b",designApplicability:"Doubly symmetric compression member under major-axis flexure",designSourceUrl:"https://example.com/design.pdf",designSourceDate:"2026-12-01",axisMapping:{framePlane:"global_XY",frameMomentComponent:"local_Mz",sectionBendingAxis:"x",orientationDescription:"Verified section orientation",source:"Issued drawing S-02",sourceUrl:"https://example.com/orientation.pdf",sourceDate:"2026-12-01"}}]};
let r=api.assessAiscH1Interaction({analysis,model,evidence,demandBasis:basis});
assert.equal(r.status,"review");assert.equal(r.summary.compressionMembers,1);assert.equal(r.members[0].governing.formula,"H1-1b");
assert.equal(r.members[0].governing.x_mm,1000);assert.ok(r.members[0].governing.interactionRatio>0);
assert.equal(api.assessAiscH1Interaction({analysis,model,evidence,demandBasis:{...basis,method:"ASD"}}).status,"missing");
assert.equal(api.assessAiscH1Interaction({analysis,model,evidence}).status,"missing");
const tension=api.assessAiscH1Interaction({analysis:{members:[{id:"C1",force_diagram_local:[{x_mm:0,N_N:-50000,M_Nmm:1e7},{x_mm:1000,N_N:2000,M_Nmm:2e7}]}]},model,evidence,demandBasis:basis});
assert.equal(tension.members[0].scopeComplete,false);assert.equal(tension.members[0].tensionStations,1);assert.equal(tension.status,"review");
const exceeded=api.assessAiscH1Interaction({analysis:{members:[{id:"C1",force_diagram_local:[{x_mm:0,N_N:-200000,M_Nmm:2e8}]}]},model,evidence,demandBasis:basis});
assert.equal(exceeded.members[0].exceeded,true);assert.ok(exceeded.members[0].governing.interactionRatio>1);
for(const patch of [{Pc_design_N:0},{Mc_design_Nmm:null},{capacitySourceUrl:"javascript:bad"},{capacitySourceDate:"2026-02-30"},{bendingAxis:"y"},{sectionSymmetry:"unsymmetric"},{axisMapping:{framePlane:"global_XY"}}]){
 const bad={records:[{...evidence.records[0],...patch}]};
 assert.equal(api.assessAiscH1Interaction({analysis,model,evidence:bad,demandBasis:basis}).status,"missing");
}
assert.equal(api.assessAiscH1Interaction({analysis,model,evidence:{records:[evidence.records[0],evidence.records[0]]},demandBasis:basis}).status,"missing");
assert.equal(api.assessAiscH1Interaction({analysis:{members:[{id:"C1",force_diagram_local:[{x_mm:0,N_N:50000,M_Nmm:1e7}]}]},model,evidence,demandBasis:basis}).status,"missing");
assert.equal(api.assessAiscH1Interaction({analysis:{members:[{id:"C1",force_diagram_local:[{x_mm:0,N_N:null,M_Nmm:1e7}]}]},model,evidence,demandBasis:basis}).status,"missing");
console.log("AISC H1 interaction screening tests passed");
