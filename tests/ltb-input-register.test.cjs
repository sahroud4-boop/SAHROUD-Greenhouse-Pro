const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const context={};vm.runInNewContext(fs.readFileSync(path.join(__dirname,"..","js","ltb-input-register.js"),"utf8"),context);
const api=context.SAHROUDLtbInputRegister;assert.ok(api);
const record={memberId:"رفتر چپ دهانه 1",memberLength_mm:Math.hypot(3000,1000),bendingAxis:"x",sectionShape:"i",axisMapping:{framePlane:"global_XY",frameMomentComponent:"local_Mz",sectionBendingAxis:"x",orientationDescription:"محور X مقطع مطابق دیتیل نصب با خمش در صفحه قاب متناظر است",source:"دیتیل جهت‌گذاری مقطع",sourceUrl:"https://example.com/orientation.pdf",sourceDate:"2026-12-01"},
 cb:{value:1.15,source:"محاسبه طبق بند مستند",date:"2026-12-01"},
 momentDiagram:[{x_mm:0,M_Nmm:0},{x_mm:Math.hypot(3000,1000)/2, M_Nmm:12000000},{x_mm:Math.hypot(3000,1000),M_Nmm:0}],
 loadHeight:{value_mm:75,reference:"فاصله از مرکز برش طبق دیتاشیت"},
 restraintEvidence:[{position_mm:0,restraintMode:"twist",connectionDetail:"مهار پیچشی متصل به دیافراگم سقف با دیتیل محاسباتی",lateralStiffness_N_per_mm:1200,torsionalStiffness_Nmm_per_rad:8e6,lateralCapacity_N:15000,torsionalCapacity_Nmm:900000,source:"جزئیات مهار S-04",sourceUrl:"https://example.com/restraint.pdf",sourceDate:"2026-11-30"},{position_mm:Math.hypot(3000,1000)/2,restraintMode:"twist",connectionDetail:"مهار پیچشی متصل به دیافراگم سقف با دیتیل محاسباتی",lateralStiffness_N_per_mm:1200,torsionalStiffness_Nmm_per_rad:8e6,lateralCapacity_N:15000,torsionalCapacity_Nmm:900000,source:"جزئیات مهار S-04",sourceUrl:"https://example.com/restraint.pdf",sourceDate:"2026-11-30"},{position_mm:Math.hypot(3000,1000),restraintMode:"twist",connectionDetail:"مهار پیچشی متصل به دیافراگم سقف با دیتیل محاسباتی",lateralStiffness_N_per_mm:1200,torsionalStiffness_Nmm_per_rad:8e6,lateralCapacity_N:15000,torsionalCapacity_Nmm:900000,source:"جزئیات مهار S-04",sourceUrl:"https://example.com/restraint.pdf",sourceDate:"2026-11-30"}],
 designBasis:{standard:"AISC 360",edition:"2022",clause:"F2",applicability:"فقط پس از تأیید دامنه کاربرد برای گلخانه",sourceUrl:"https://example.com/standard.pdf",sourceDate:"2026-12-01"}};
let v=api.validateLtbDesignInputs({records:[record]});assert.equal(v.ok,true);
const spacing=api.summarizeLtbBraceSpacing(record);assert.equal(spacing.ok,true);assert.ok(Math.abs(spacing.maxCandidateSpacing_mm-Math.hypot(3000,1000)/2)<1e-8);
const unclassified={...record,restraintEvidence:record.restraintEvidence.map(x=>({...x,restraintMode:"unknown"}))};assert.equal(api.validateLtbDesignInputs({records:[unclassified]}).ok,false);
const noAxisMapping={...record};delete noAxisMapping.axisMapping;assert.equal(api.validateLtbDesignInputs({records:[noAxisMapping]}).ok,false);
const mismatchedAxisMapping={...record,axisMapping:{...record.axisMapping,sectionBendingAxis:"y"}};assert.equal(api.validateLtbDesignInputs({records:[mismatchedAxisMapping]}).ok,false);
const model={nodes:[{x:0,y:0},{x:3000,y:1000}],elements:[{id:record.memberId,i:0,j:1}]};
let a=api.assessLtbDesignInputs({model,ltbInputs:{records:[record]}});assert.equal(a.status,"review");assert.match(a.detail,/هیچ ظرفیت|هیچ ظرفیت/);
a=api.assessLtbDesignInputs({model,ltbInputs:{records:[]}});assert.equal(a.status,"missing");
v=api.validateLtbDesignInputs({records:[{...record,cb:{value:1,source:"",date:"2026-02-31"}}]});assert.equal(v.ok,false);assert.ok(v.errors.some(x=>x.includes("منبع و تاریخ تعیین Cb")));
v=api.validateLtbDesignInputs({records:[{...record,momentDiagram:[{x_mm:0,M_Nmm:1},{x_mm:2000,M_Nmm:2}]}]});assert.equal(v.ok,false);assert.ok(v.errors.some(x=>x.includes("باید از x=0 تا انتهای طول عضو")));

const draft=api.buildLtbMomentDiagramDraft({model,analysis:{members:[{id:record.memberId,length_mm:record.memberLength_mm,force_diagram_local:record.momentDiagram.map(p=>({...p,N_N:0}))}]},demandBasis:{reference:"test",edition:"2026",clause:"1",method:"LRFD",runAt:"2026-12-16T12:00:00.000Z",caseNames:["test"],approval:false},existingInputs:{records:[{...record,cb:{value:1.2,source:"existing",date:"2026-12-01"}}]}});
assert.equal(draft.ok,true);assert.equal(draft.records[0].cb.value,1.2);assert.equal(draft.records[0].momentDiagram.length,3);assert.equal(draft.records[0].momentDiagram[0].N_N,0,"combined axial demand ordinates must be preserved in the draft");
assert.equal(draft.records[0].loadHeight.value_mm,75);
const noDraft=api.buildLtbMomentDiagramDraft({model,analysis:{members:[]},demandBasis:{reference:"test",edition:"2026",clause:"1",method:"LRFD",runAt:"2026-12-16T12:00:00.000Z",caseNames:["test"],approval:false}});assert.equal(noDraft.ok,false);assert.ok(noDraft.errors.length>0);


// Values that only become numeric through JavaScript coercion must be rejected.
for (const bad of [true,false,[],[1],{},null,"   "]) {
 const invalid={...record,memberLength_mm:bad};
 assert.equal(api.validateLtbDesignInputs({records:[invalid]}).ok,false,"invalid member length rejected");
}
for (const bad of [true,false,[],[1],{},null,"   "]) {
 const invalid={...record,cb:{...record.cb,value:bad}};
 assert.equal(api.validateLtbDesignInputs({records:[invalid]}).ok,false,"invalid Cb rejected");
}
for (const bad of [true,false,[],[1],{},null,"   "]) {
 const invalid={...record,momentDiagram:[{x_mm:0,M_Nmm:0},{x_mm:bad,M_Nmm:100}]};
 assert.equal(api.validateLtbDesignInputs({records:[invalid]}).ok,false,"invalid moment station coordinate rejected");
}
for (const bad of [true,false,[],[1],{},null,"   "]) {
 const invalid={...record,momentDiagram:[{x_mm:0,M_Nmm:0},{x_mm:record.memberLength_mm,M_Nmm:bad}]};
 assert.equal(api.validateLtbDesignInputs({records:[invalid]}).ok,false,"invalid moment value rejected");
}
for (const bad of [true,false,[],[1],{},null,"   "]) {
 const invalid={...record,loadHeight:{...record.loadHeight,value_mm:bad}};
 assert.equal(api.validateLtbDesignInputs({records:[invalid]}).ok,false,"invalid load height rejected");
}
for (const bad of [true,false,[],[1],{},null,"   "]) {
 const invalid={...record,restraintEvidence:[{...record.restraintEvidence[0],position_mm:bad}]};
 assert.equal(api.validateLtbDesignInputs({records:[invalid]}).ok,false,"invalid restraint coordinate rejected");
}
for (const bad of [true,false,[],[1],{},null,"   "]) {
 const invalid={...record,restraintEvidence:[{...record.restraintEvidence[0],lateralCapacity_N:bad}]};
 assert.equal(api.validateLtbDesignInputs({records:[invalid]}).ok,false,"invalid restraint capacity rejected");
}
const booleanNodeModel={nodes:[{x:true,y:0},{x:3000,y:1000}],elements:model.elements};
assert.equal(api.assessLtbDesignInputs({model:booleanNodeModel,ltbInputs:{records:[record]}}).status,"missing","boolean model coordinate rejected");
const numericStringRecord={...record,memberLength_mm:String(record.memberLength_mm),cb:{...record.cb,value:"1.15"}};
assert.equal(api.validateLtbDesignInputs({records:[numericStringRecord]}).ok,true,"non-empty numeric strings remain supported");

const readiness=api.assessLtbBraceAdequacyReadiness(record);
assert.equal(readiness.status,"not_assessed","positive brace stiffness and strength alone must not be treated as adequate");
assert.ok(readiness.missing.some(x=>x.includes("ترکیب بار")));
const readyBasis={method:"AISC360-22-APP6-3-2-POINT-TORSIONAL",designMethod:"LRFD",memberScope:"flexure_only_zero_axial",sectionSymmetry:"doubly",bracingRole:"member_stability_only",providedStiffnessIncludesConnectionFlexibility:true,providedStrengthIncludesConnectionCapacity:true,loadCaseId:"LC-ULS-01",spanLength_mm:record.memberLength_mm,numberOfBracedPoints:1,E_MPa:200000,Iyeff_mm4:2.5e6,ho_mm:150,Mr_Nmm:12e6,maxMrOverCb_Nmm:10e6,maxAxialForce_N:0,betaSecIsInfinite:true,betaSecEvidence:"دیتیل قاب تمام‌عمق بین دو بال",source:"ورودی نمونه",sourceUrl:"https://example.com/brace-design",sourceDate:"2026-12-01"};
const readyRecord={...record,braceDesignBasis:readyBasis};
readyBasis.braceDemandByStation=record.restraintEvidence.map((x,i)=>({position_mm:x.position_mm,adjacentSegments:(i===1?[{Lbr_mm:record.memberLength_mm/2,MrOverCb_Nmm:100000},{Lbr_mm:record.memberLength_mm/2,MrOverCb_Nmm:100000}]:[{Lbr_mm:record.memberLength_mm/2,MrOverCb_Nmm:100000}])}));
readyBasis.numberOfBracedPoints=1;readyBasis.spanLength_mm=record.memberLength_mm;
const strongBraces=record.restraintEvidence.map(x=>({...x,torsionalCapacity_Nmm:1e12,torsionalStiffness_Nmm_per_rad:1e12}));
const calculationRecord={...record,restraintEvidence:strongBraces,braceDesignBasis:readyBasis};
const calculated=api.assessLtbBraceAdequacyReadiness(calculationRecord);
assert.equal(calculated.status,"pass","documented strong point braces pass both calculated stiffness and strength checks");
assert.equal(calculated.results.length,3,"each point brace receives its own adjacent-segment demand check");
assert.ok(calculated.results.every(x=>x.requiredStrength_Nmm>0&&x.requiredStiffness_Nmm_per_rad>0));
const omittedAdjacent={...calculationRecord,braceDesignBasis:{...readyBasis,braceDemandByStation:readyBasis.braceDemandByStation.map((x,i)=>i===1?{...x,adjacentSegments:x.adjacentSegments.slice(0,1)}:x)}};
assert.equal(api.assessLtbBraceAdequacyReadiness(omittedAdjacent).status,"not_assessed","interior brace must include both adjacent unbraced segments");
const mismatchedAdjacent={...calculationRecord,braceDesignBasis:{...readyBasis,braceDemandByStation:readyBasis.braceDemandByStation.map((x,i)=>i===0?{...x,adjacentSegments:[{Lbr_mm:record.memberLength_mm/3,MrOverCb_Nmm:100000}]}:x)}};
assert.equal(api.assessLtbBraceAdequacyReadiness(mismatchedAdjacent).status,"not_assessed","reported adjacent segment length must match actual brace spacing");
const missingEndBrace={...calculationRecord,restraintEvidence:strongBraces.slice(1)};
assert.equal(api.assessLtbBraceAdequacyReadiness(missingEndBrace).status,"not_assessed","both member-end restraint stations are required");
const weakBraceRecord={...calculationRecord,restraintEvidence:strongBraces.map(x=>({...x,torsionalCapacity_Nmm:1,torsionalStiffness_Nmm_per_rad:1}))};
assert.equal(api.assessLtbBraceAdequacyReadiness(weakBraceRecord).status,"fail","weak brace stiffness and strength must fail");
assert.equal(api.assessLtbBraceAdequacyReadiness({...calculationRecord,braceDesignBasis:{...readyBasis,betaSecIsInfinite:false,betaSec_Nmm_per_rad:1}}).status,"not_assessed","betaSec below betaT cannot be accepted");
assert.equal(api.assessLtbBraceAdequacyReadiness({...calculationRecord,braceDesignBasis:{...readyBasis,numberOfBracedPoints:2}}).status,"not_assessed","brace count mismatch must block calculation");
assert.equal(api.assessLtbBraceAdequacyReadiness({...calculationRecord,sectionShape:"rhs"}).status,"not_assessed","non-I sections are outside AISC 6.3.2 beam torsional bracing scope");
assert.equal(api.assessLtbBraceAdequacyReadiness({...calculationRecord,braceDesignBasis:{...readyBasis,braceDemandByStation:[readyBasis.braceDemandByStation[0],readyBasis.braceDemandByStation[0],readyBasis.braceDemandByStation[2]]}}).status,"not_assessed","duplicate brace demand stations must block calculation");
assert.equal(api.assessLtbBraceAdequacyReadiness({...readyRecord,braceDesignBasis:{...readyBasis,maxAxialForce_N:100}}).status,"not_assessed","nonzero axial force is outside this beam-only screening scope");


// Narrow AISC 360-22 F2 calculator: only verified doubly-symmetric compact I sections,
// major-axis flexure, traceable Lb/Cb and a named load case are in scope.
const f2Input={designMethod:"LRFD",section:{shape:"i",symmetry:"doubly",symmetryVerified:true,bendingAxis:"x",area_mm2:10000,E_MPa:200000,Fy_MPa:345,Ix_mm4:5e8,Iy_mm4:5e7,J_mm4:1e5,Cw_mm6:1e12,depth_mm:500,flangeWidth_mm:200,webThickness_mm:10,flangeThickness_mm:16},member:{Lb_mm:3000,memberLength_mm:6000,Cb:1.15,requiredMoment_Nmm:1e8,maxAbsAxialForce_N:0},evidence:{sectionSource:"آزمون هندسی مقطع",sectionSourceUrl:"https://example.com/section",sectionSourceDate:"2026-12-01",lbSource:"مدرک مهار آزمون",lbSourceUrl:"https://example.com/lb",lbSourceDate:"2026-12-01",cbSource:"Cb آزمون",cbSourceUrl:"https://example.com/cb",cbSourceDate:"2026-12-01",loadCaseId:"LC-TEST-01"}};
const f2=api.assessAiscF2Ltb(f2Input);
assert.equal(f2.status,"pass","verified compact I-section should pass a modest test demand");
assert.ok(f2.strength.designStrength_Nmm>0&&f2.limits.Lp_mm>0&&f2.limits.Lr_mm>f2.limits.Lp_mm);
assert.equal(api.assessAiscF2Ltb({...f2Input,section:{...f2Input.section,flangeThickness_mm:2}}).status,"not_assessed","noncompact flange must be rejected from F2 compact-only scope");
assert.equal(api.assessAiscF2Ltb({...f2Input,section:{...f2Input.section,symmetryVerified:false}}).status,"not_assessed","unverified symmetry must block F2 calculation");
assert.equal(api.assessAiscF2Ltb({...f2Input,section:{...f2Input.section,Ix_mm4:4e7}}).status,"not_assessed","weak-axis orientation must block this major-axis F2 calculator");
assert.equal(api.assessAiscF2Ltb({...f2Input,member:{...f2Input.member,Lb_mm:0}}).status,"not_assessed","missing unbraced length must block calculation");
assert.equal(api.assessAiscF2Ltb({...f2Input,member:{...f2Input.member,requiredMoment_Nmm:1e12}}).status,"fail","demand above design strength must fail");
const integratedF2=api.assessLtbDesignInputs({model,ltbInputs:{records:[{...record,momentDiagram:record.momentDiagram.map(p=>({...p,N_N:0})),momentDemandBasis:{reference:"test",edition:"2026",clause:"1",method:"LRFD",runAt:"2026-12-16T12:00:00.000Z",caseNames:["test"],approval:false},f2Design:{...f2Input,member:{Lb_mm:3000}}}]}});
assert.equal(integratedF2.rafters[0].f2Design.status,"pass","member F2 result is surfaced by the per-rafter LTB audit using recorded Cb and moment diagram");
const invalidMomentF2=api.assessLtbDesignInputs({model,ltbInputs:{records:[{...record,momentDiagram:[{x_mm:0,M_Nmm:0,N_N:0},{x_mm:record.memberLength_mm/2,M_Nmm:"invalid",N_N:0},{x_mm:record.memberLength_mm,M_Nmm:0,N_N:0}],momentDemandBasis:{reference:"test",edition:"2026",clause:"1",method:"LRFD",runAt:"2026-12-16T12:00:00.000Z",caseNames:["test"],approval:false},f2Design:{...f2Input,member:{Lb_mm:3000}}}]}});
assert.equal(invalidMomentF2.rafters[0].f2Design.status,"not_assessed","invalid moment values must not be coerced to zero for an F2 pass");


const comboDiagram=record.momentDiagram.map(p=>({...p,N_N:0}));
const comboF2Record={...record,momentDiagram:comboDiagram,momentDemandBasis:{reference:"test",edition:"2026",clause:"1",method:"LRFD",runAt:"2026-12-16T12:00:00.000Z",caseNames:["test"],approval:false},f2Design:{...f2Input,member:{Lb_mm:3000}}};
assert.equal(api.assessLtbDesignInputs({model,ltbInputs:{records:[comboF2Record]}}).rafters[0].f2Design.status,"pass");
const axialF2Record={...comboF2Record,momentDiagram:comboDiagram.map(p=>({...p,N_N:-1000}))};
assert.equal(api.assessLtbDesignInputs({model,ltbInputs:{records:[axialF2Record]}}).rafters[0].f2Design.status,"not_assessed","nonzero combined axial force blocks pure-flexure F2");
const unbasedF2Record={...comboF2Record};delete unbasedF2Record.momentDemandBasis;
assert.equal(api.assessLtbDesignInputs({model,ltbInputs:{records:[unbasedF2Record]}}).rafters[0].f2Design.status,"not_assessed","untraceable combination demand blocks F2");
const noBasisDraft=api.buildLtbMomentDiagramDraft({model,analysis:{members:[{id:record.memberId,length_mm:record.memberLength_mm,force_diagram_local:comboDiagram}]},existingInputs:{records:[record]}});
assert.equal(noBasisDraft.ok,false,"combination basis required for demand draft");

console.log("LTB input register tests passed");

const twoRafterModel={nodes:[{x:0,y:0},{x:3000,y:1000},{x:6000,y:2000}],elements:[
 {id:record.memberId,i:0,j:1},{id:"رفتر راست دهانه 1",i:1,j:2}
]};
const isolated=api.assessLtbDesignInputs({model:twoRafterModel,ltbInputs:{records:[record]}});
assert.equal(isolated.rafters[0].status,"review","complete rafter evidence remains independently reviewable");
assert.equal(isolated.rafters[1].status,"missing","missing evidence is isolated to its own rafter");
assert.equal(isolated.status,"missing","overall audit remains incomplete when one rafter is missing");
const orphan=api.assessLtbDesignInputs({model,ltbInputs:{records:[record,{...record,memberId:"رفتر حذف‌شده"}]}});
assert.deepEqual(Array.from(orphan.orphanRecords),["رفتر حذف‌شده"],"orphan LTB records are explicitly surfaced");
assert.equal(orphan.status,"missing","orphan evidence blocks a complete audit");
const duplicateAudit=api.assessLtbDesignInputs({model,ltbInputs:{records:[record,{...record}]}});
assert.ok(duplicateAudit.rafters[0].issues.some(x=>x.includes("بیش از یک رکورد")),"duplicate evidence is attached to the affected member");

// A draft is withheld unless its moment diagram is clean and spans the exact model geometry.
const analysisForDraft={id:record.memberId,length_mm:record.memberLength_mm,force_diagram_local:record.momentDiagram};
const mismatch=api.buildLtbMomentDiagramDraft({model,analysis:{members:[{...analysisForDraft,length_mm:analysisForDraft.length_mm+25}]},existingInputs:{records:[record]}});
assert.equal(mismatch.records.length,0,"geometry/analysis length mismatch must not produce an LTB draft");
assert.ok(mismatch.errors.some(x=>x.includes("با طول هندسی مدل تطابق ندارد")));
const duplicateStations=api.buildLtbMomentDiagramDraft({model,analysis:{members:[{...analysisForDraft,force_diagram_local:[{x_mm:0,M_Nmm:0},{x_mm:500,M_Nmm:10},{x_mm:500,M_Nmm:20},{x_mm:record.memberLength_mm,M_Nmm:0}]}]}});
assert.equal(duplicateStations.records.length,0,"duplicate moment stations must not produce an LTB draft");
const outsideStation=api.buildLtbMomentDiagramDraft({model,analysis:{members:[{...analysisForDraft,force_diagram_local:[{x_mm:0,M_Nmm:0},{x_mm:record.memberLength_mm+20,M_Nmm:0}]}]}});
assert.equal(outsideStation.records.length,0,"out-of-range moment stations must not produce an LTB draft");
const partialDiagram=api.buildLtbMomentDiagramDraft({model,analysis:{members:[{...analysisForDraft,force_diagram_local:[{x_mm:10,M_Nmm:0},{x_mm:record.memberLength_mm-10,M_Nmm:0}]}]}});
assert.equal(partialDiagram.records.length,0,"partial-length moment diagrams must not produce an LTB draft");
const malformedDiagram=api.buildLtbMomentDiagramDraft({model,analysis:{members:[{...analysisForDraft,force_diagram_local:[{x_mm:0,M_Nmm:0},{x_mm:record.memberLength_mm,M_Nmm:""}]}]}});
assert.equal(malformedDiagram.records.length,0,"malformed moment stations must not produce an LTB draft");

// Signed local moments, including a point of contraflexure, are preserved as-is.
const signedMomentRecord={...record,momentDiagram:[
 {x_mm:0,M_Nmm:-4200000},
 {x_mm:record.memberLength_mm/2,M_Nmm:0},
 {x_mm:record.memberLength_mm,M_Nmm:6100000}
]};
const signedValidation=api.validateLtbDesignInputs({records:[signedMomentRecord]});
assert.equal(signedValidation.ok,true,"negative and positive local moments are valid signed input");
const signedAudit=api.assessLtbDesignInputs({model,ltbInputs:{records:[signedMomentRecord]}});
assert.equal(signedAudit.status,"review","signed moment diagram remains reviewable, not interpreted as a capacity result");
assert.deepEqual(Array.from(signedAudit.validation.errors),[],"signed local moments must not be discarded or absolutized");
