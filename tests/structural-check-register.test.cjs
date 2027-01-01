"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const context={};vm.runInNewContext(fs.readFileSync(path.join(__dirname,"..","js","aisc-g2-1-shear-capacity.js"),"utf8"),context);vm.runInNewContext(fs.readFileSync(path.join(__dirname,"..","js","aisc-d2-tension-strength.js"),"utf8"),context);vm.runInNewContext(fs.readFileSync(path.join(__dirname,"..","js","structural-check-register.js"),"utf8"),context);
const api=context.SAHROUDStructuralCheckRegister;assert.ok(api&&typeof api.assessStructuralChecks==="function");
let r=api.assessStructuralChecks({});
assert.equal(r.summary.designApproval,false);assert.equal(r.checks.find(x=>x.id==="frame").status,"missing");
assert.equal(r.checks.find(x=>x.id==="second-order").status,"not_assessed","P-Delta/P-delta must remain unassessed until a nonlinear solver exists");
assert.match(r.checks.find(x=>x.id==="second-order").detail,/خطی الاستیک/);assert.equal(r.checks.find(x=>x.id==="code-scope").status,"review");assert.equal(r.checks.find(x=>x.id==="ltb").status,"missing","missing LTB inputs are not reported as unimplemented");
assert.match(r.checks.find(x=>x.id==="ltb").detail,/ماژول دفتر شواهد LTB بارگذاری نشده است/);
context.SAHROUDLtbInputRegister={assessLtbDesignInputs:()=>({status:"review",detail:"F2 scope ready",rafters:[
 {memberId:"رفتر A",f2Design:{status:"pass",strength:{designStrength_Nmm:100,utilization:0.8}}},
 {memberId:"رفتر B",f2Design:{status:"fail",strength:{designStrength_Nmm:80,utilization:1.2}}},
 {memberId:"رفتر C",f2Design:{status:"not_assessed",missing:["Cb"]}}
]})};
const f2Register=api.assessStructuralChecks({model:{elements:[{id:"رفتر A"},{id:"رفتر B"},{id:"رفتر C"}]}});
const f2Check=f2Register.checks.find(x=>x.id==="ltb");
assert.equal(f2Check.status,"review");
assert.match(f2Check.detail,/محاسبه F2: 2/);
assert.match(f2Check.detail,/بیش از ظرفیت: 1/);
assert.equal(f2Register.ltbEvidence.rafters.length,3);
context.SAHROUDLtbInputRegister=null;
const shearAnalysis={members:[
 {id:"beam-1",section:{Av:500,AvSource:"Manufacturer datasheet",AvSourceUrl:"https://manufacturer.example/beam.pdf",AvSourceDate:"2025-03-15"},force_diagram_local:[{V_N:10000},{V_N:-20000}]},
 {id:"beam-2",section:{Av:400,AvSource:"Manufacturer datasheet",AvSourceUrl:"https://manufacturer.example/beam.pdf",AvSourceDate:"2025-03-15"},force_diagram_local:[{V_N:8000},{V_N:12000}]}
]};
const shear=api.assessShearDemandScreen({analysis:shearAnalysis});
assert.equal(shear.status,"review");
assert.equal(shear.governingMember,"beam-1");
assert.equal(shear.maxAverageShearStress_MPa,40);
assert.equal(shear.members[0].maxV_N,20000);
assert.match(shear.detail,/ظرفیت برشی یا نسبت بهره‌برداری آیین‌نامه‌ای نیست/);
assert.equal(api.assessShearDemandScreen({analysis:{members:[{id:"missing-av-source",section:{Av:500},force_diagram_local:[{V_N:1000}]}]}}).status,"missing","Av without explicit datasheet provenance is rejected");
assert.match(api.assessShearDemandScreen({analysis:{members:[{id:"missing-av-source",section:{Av:500},force_diagram_local:[{V_N:1000}]}]}}).members[0].issues.join(" "),/منبع اختصاصی Av/);
for (const badDate of ["2025-02-30","2025/03/15",null]) {
 const invalid=api.assessShearDemandScreen({analysis:{members:[{id:"bad-av-date",section:{Av:500,AvSource:"datasheet",AvSourceUrl:"https://manufacturer.example/beam.pdf",AvSourceDate:badDate},force_diagram_local:[{V_N:1000}]}]}});
 assert.equal(invalid.status,"missing","invalid Av source date must be rejected");
}
const badAvUrl=api.assessShearDemandScreen({analysis:{members:[{id:"bad-av-url",section:{Av:500,AvSource:"datasheet",AvSourceUrl:"javascript:alert(1)",AvSourceDate:"2025-03-15"},force_diagram_local:[{V_N:1000}]}]}});
assert.equal(badAvUrl.status,"missing","non-HTTP Av source URL must be rejected");
assert.equal(api.assessShearDemandScreen({analysis:{members:[]}}).status,"missing");
assert.equal(api.assessShearDemandScreen({analysis:{members:[{id:"bad",section:{Av:0},force_diagram_local:[{V_N:100}]}]}}).status,"missing");
assert.equal(api.assessShearDemandScreen({analysis:{members:[{id:"bad",section:{Av:100},force_diagram_local:[{V_N:null}]}]}}).status,"missing");
r=api.assessStructuralChecks({analysis:shearAnalysis});
assert.equal(r.checks.find(x=>x.id==="shear-demand").status,"review");
assert.equal(r.checks.find(x=>x.id==="shear-capacity").status,"missing","missing shear evidence is distinguished from an unimplemented check");

const validDemandEnvelope={status:"demand_only",approval:false,members:[{memberId:"column-1"}],leaders:{
 N:[{memberId:"column-1",value:-25000,x_mm:1200}],
 V:[{memberId:"rafter-1",value:9000,x_mm:800}],
 M:[{memberId:"rafter-1",value:1800000,x_mm:1600}]
}};
r=api.assessStructuralChecks({analysis:shearAnalysis,demandEnvelope:validDemandEnvelope});
const demandCheck=r.checks.find(x=>x.id==="combined-demand-envelope");
assert.equal(demandCheck.status,"review","a valid combined demand envelope is registered for engineering review");
assert.match(demandCheck.detail,/فقط گزارش تقاضا/);
assert.match(demandCheck.detail,/column-1/);
assert.equal(api.assessStructuralChecks({analysis:shearAnalysis}).checks.find(x=>x.id==="combined-demand-envelope").status,"missing","the combined demand check requires an executed combination envelope");
assert.equal(api.assessStructuralChecks({analysis:shearAnalysis,demandEnvelope:{...validDemandEnvelope,approval:true}}).checks.find(x=>x.id==="combined-demand-envelope").status,"missing","an approval-marked envelope is rejected by the demand-only register");

const rafter={id:"رفتر چپ دهانه 1",i:0,j:1,section:{profile:"RAF-1"}};
const ltbModel={nodes:[{x:0,y:0},{x:3000,y:1000}],elements:[rafter]};
const ltbProfile={name:"RAF-1",area:1200,E:200000,Ix:8e6,Iy:2e6,Fy:240,Wx:90000,Wy:45000,J:2.4e5,Cw:8.2e10,source:"Manufacturer datasheet PDF",sourceUrl:"https://manufacturer.example/raf.pdf",sourceDate:"2025-03-15",standard:"EN 10210-2",grade:"S235"};
const ltbRecord={memberId:rafter.id,memberType:"rafter",unbracedLengthX_mm:1500,unbracedLengthY_mm:1500,lateralTorsionalUnbracedLength_mm:1500,lateralRestraint:"مهار جانبی مستند",torsionalRestraint:"مهار پیچشی مستند",endCondition:"شرایط انتهایی طبق نقشه",source:"نقشه S-04",date:"2026-12-01",restraints:[{position_mm:1500,type:"مهار جانبی-پیچشی طبق نقشه"}]};
const blankCoordinateModel={nodes:[{x:"   ",y:0},{x:3000,y:1000}],elements:[rafter]};
let ltb=api.assessLtbInputReadiness({model:blankCoordinateModel,sectionBank:[ltbProfile],memberRestraints:{records:[ltbRecord]}});
assert.equal(ltb.status,"missing","whitespace-only model node coordinates must not coerce to zero");assert.match(ltb.rafters[0].issues.join(" "),/طول هندسی عضو/);

ltb=api.assessLtbInputReadiness({model:ltbModel,sectionBank:[ltbProfile],memberRestraints:{records:[{...ltbRecord,restraints:[{position_mm:0,type:"end restraint"}]}]}});
assert.equal(ltb.status,"review","zero coordinate at member end is valid");
ltb=api.assessLtbInputReadiness({model:ltbModel,sectionBank:[ltbProfile],memberRestraints:{records:[{...ltbRecord,restraints:[null]}]}});
assert.equal(ltb.status,"missing","null restraint point is safely rejected");
ltb=api.assessLtbInputReadiness({model:ltbModel,sectionBank:[ltbProfile],memberRestraints:{records:[{...ltbRecord,restraints:[{position_mm:"   ",type:"blank coordinate"}]}]}});
assert.equal(ltb.status,"missing","whitespace-only restraint coordinate is safely rejected");
ltb=api.assessLtbInputReadiness({model:ltbModel,sectionBank:[ltbProfile],memberRestraints:{records:[{...ltbRecord,restraints:[{position_mm:null,type:"null coordinate"}]}]}});
assert.equal(ltb.status,"missing","null restraint coordinate must not coerce to zero");
ltb=api.assessLtbInputReadiness({model:ltbModel,sectionBank:[ltbProfile],memberRestraints:{records:[{...ltbRecord,restraints:[{type:"undefined coordinate"}]}]}});
assert.equal(ltb.status,"missing","undefined restraint coordinate is rejected");
ltb=api.assessLtbInputReadiness({model:ltbModel,sectionBank:[ltbProfile],memberRestraints:{records:[ltbRecord, {...ltbRecord}]}});
assert.equal(ltb.status,"missing","duplicate restraint records for one rafter are rejected");assert.match(ltb.rafters[0].issues.join(" "),/بیش از یک رکورد/);
ltb=api.assessLtbInputReadiness({model:ltbModel,sectionBank:[ltbProfile],memberRestraints:{records:[ltbRecord]}});
assert.equal(ltb.status,"review");assert.equal(ltb.rafters[0].Lb_mm,1500);assert.match(ltb.detail,/هیچ ظرفیت LTB محاسبه نشده/);
const impossibleDate=api.assessLtbInputReadiness({model:ltbModel,sectionBank:[ltbProfile],memberRestraints:{records:[{...ltbRecord,date:"2026-02-30"}]}});assert.equal(impossibleDate.status,"missing","impossible calendar date is rejected in LTB readiness");assert.match(impossibleDate.detail,/روز تقویمی معتبر/);
const nonLeapDate=api.assessLtbInputReadiness({model:ltbModel,sectionBank:[ltbProfile],memberRestraints:{records:[{...ltbRecord,date:"2025-02-29"}]}});assert.equal(nonLeapDate.status,"missing","non-leap February 29 is rejected");
const leapDate=api.assessLtbInputReadiness({model:ltbModel,sectionBank:[ltbProfile],memberRestraints:{records:[{...ltbRecord,date:"2024-02-29"}]}});assert.equal(leapDate.status,"review","valid leap-day date is accepted");
ltb=api.assessLtbInputReadiness({model:ltbModel,sectionBank:[ltbProfile],memberRestraints:{records:[]}});
assert.equal(ltb.status,"missing");assert.match(ltb.detail,/رکورد مهار عضو ثبت نشده/);
ltb=api.assessLtbInputReadiness({model:ltbModel,sectionBank:[{...ltbProfile,J:null}],memberRestraints:{records:[ltbRecord]}});
assert.equal(ltb.status,"missing");assert.match(ltb.detail,/خاصیت معتبر J/);
ltb=api.assessLtbInputReadiness({model:ltbModel,sectionBank:[ltbProfile],memberRestraints:{records:[{...ltbRecord,lateralTorsionalUnbracedLength_mm:4000}]}});
assert.equal(ltb.status,"missing");assert.match(ltb.detail,/بیشتر است/);
assert.equal(r.checks.find(x=>x.id==="section-data").status,"missing");
const p={name:"COL-1",area:1200,E:200000,Ix:8e6,Iy:2e6},m={nodes:[{x:0,y:0},{x:0,y:3000}],elements:[{id:"ستون-چپ",i:0,j:1,section:{profile:"COL-1"}}]},a={members:[{id:"ستون-چپ",section:{A:1200,W:90000,Fy:240,bendingAxis:"x"},force_diagram_local:[{N_N:-50000},{N_N:-60000},{N_N:-45000}]}],equilibrium:{passed:true}};
r=api.assessStructuralChecks({analysis:a,model:m,sectionBank:[p],Kx:1,Ky:1});
assert.equal(r.checks.find(x=>x.id==="frame").status,"calculated");assert.equal(r.checks.find(x=>x.id==="equilibrium").status,"calculated");assert.equal(r.checks.find(x=>x.id==="elastic-demand").status,"calculated");assert.equal(r.checks.find(x=>x.id==="euler").status,"review");const euler=api.assessEulerDemandScreen({analysis:a,model:m,sectionBank:[p],Kx:1,Ky:1});assert.equal(euler.status,"review");assert.equal(euler.columns[0].compression_N,60000,"use the maximum compressive axial sample");assert.equal(euler.columns[0].length_mm,3000);assert.ok(euler.columns[0].pcrMin_N>0);assert.equal(euler.columns[0].ratio,euler.columns[0].compression_N/euler.columns[0].pcrMin_N);
const overflowProfile={...p,E:1e308,Ix:1e308,Iy:1e308};const overflow=api.assessEulerDemandScreen({analysis:a,model:m,sectionBank:[overflowProfile],Kx:1,Ky:1});assert.equal(overflow.status,"missing","overflowed Euler critical-load calculations must be marked missing");assert.match(overflow.columns[0].issues.join(" "),/از نظر عددی نامعتبر/);
const tinyProfile={...p,E:1e-300,Ix:1e-300,Iy:1e-300};const underflow=api.assessEulerDemandScreen({analysis:a,model:m,sectionBank:[tinyProfile],Kx:1,Ky:1});assert.equal(underflow.status,"missing","underflowed Euler critical-load calculations must be marked missing");
const blankCoordModel={nodes:[{x:"   ",y:0},{x:0,y:3000}],elements:m.elements};const blankCoord=api.assessEulerDemandScreen({analysis:a,model:blankCoordModel,sectionBank:[p],Kx:1,Ky:1});assert.equal(blankCoord.status,"missing","whitespace-only model coordinates must not coerce to zero in Euler screening");assert.match(blankCoord.columns[0].issues.join(" "),/طول هندسی ستون/);
const nullCoordModel={nodes:[{x:null,y:0},{x:0,y:3000}],elements:m.elements};assert.equal(api.assessEulerDemandScreen({analysis:a,model:nullCoordModel,sectionBank:[p],Kx:1,Ky:1}).status,"missing","null model coordinates must not coerce to zero in Euler screening");
for(const invalidAxial of [null,undefined,"   "]){const bad={...a,members:[{...a.members[0],force_diagram_local:[{N_N:invalidAxial}]}]};const invalid=api.assessEulerDemandScreen({analysis:bad,model:m,sectionBank:[p],Kx:1,Ky:1});assert.equal(invalid.status,"missing","null/undefined/blank axial force sample must not coerce to zero");assert.equal(invalid.columns[0].status,"missing");}
const nullSample={...a,members:[{...a.members[0],force_diagram_local:[null]}]};assert.equal(api.assessEulerDemandScreen({analysis:nullSample,model:m,sectionBank:[p],Kx:1,Ky:1}).status,"missing","null force sample object is rejected");
assert.equal(r.checks.find(x=>x.id==="section-data").status,"missing");
assert.equal(r.checks.find(x=>x.id==="torsional-properties").status,"missing");
const traceable={...p,Fy:240,Wx:90000,Wy:45000,source:"Manufacturer datasheet PDF",sourceUrl:"https://manufacturer.example/datasheet.pdf",sourceDate:"2025-03-15",standard:"EN 10210-2",grade:"S235"};
r=api.assessStructuralChecks({analysis:a,model:m,sectionBank:[traceable],Kx:1,Ky:1});
assert.equal(r.checks.find(x=>x.id==="section-data").status,"review");
const torsionReady={...traceable,J:2.4e5,Cw:8.2e10};
r=api.assessStructuralChecks({analysis:a,model:m,sectionBank:[torsionReady],Kx:1,Ky:1});
assert.equal(r.checks.find(x=>x.id==="torsional-properties").status,"review");
assert.match(r.checks.find(x=>x.id==="torsional-properties").detail,/کنترل LTB نیست/);
const missingJ={...torsionReady,J:null};
r=api.assessStructuralChecks({analysis:a,model:m,sectionBank:[missingJ],Kx:1,Ky:1});
assert.equal(r.checks.find(x=>x.id==="torsional-properties").status,"missing");
const plateGeometry={summary:{total:1,review:1,missing:0}};
r=api.assessStructuralChecks({analysis:a,model:m,sectionBank:[traceable],Kx:1,Ky:1,plateGeometry});
assert.equal(r.checks.find(x=>x.id==="local-buckling").status,"review");
assert.match(r.checks.find(x=>x.id==="local-buckling").detail,/طبقه‌بندی/);
const plateDetailed={results:[{status:"review",profile:"I1",geometry:"idealized-symmetric-I",flangeOutstandToThickness:7.2,webClearHeightToThickness:28}],summary:{total:1,review:1,missing:0}};
r=api.assessStructuralChecks({analysis:a,model:m,sectionBank:[traceable],Kx:1,Ky:1,plateGeometry:plateDetailed});
const plateDetail=r.checks.find(x=>x.id==="local-buckling").detail;
assert.match(plateDetail,/I1/);assert.ok(plateDetail.includes("7.20"));assert.ok(plateDetail.includes("28.00"));assert.match(plateDetail,/فقط نسبت هندسی/);

assert.match(r.checks.find(x=>x.id==="section-data").detail,/اصالت دیتاشیت/);
const missingSource={...traceable,source:"",sourceUrl:"",sourceDate:null};
r=api.assessStructuralChecks({analysis:a,model:m,sectionBank:[missingSource],Kx:1,Ky:1});
assert.equal(r.checks.find(x=>x.id==="section-data").status,"missing");
const impossibleSourceDate={...traceable,sourceDate:"2025-02-30"};
r=api.assessStructuralChecks({analysis:a,model:m,sectionBank:[impossibleSourceDate],Kx:1,Ky:1});
assert.equal(r.checks.find(x=>x.id==="section-data").status,"missing","impossible calendar date is rejected for section provenance");
const validLeapSourceDate={...traceable,sourceDate:"2024-02-29"};
r=api.assessStructuralChecks({analysis:a,model:m,sectionBank:[validLeapSourceDate],Kx:1,Ky:1});
assert.equal(r.checks.find(x=>x.id==="section-data").status,"review","valid leap-day date is accepted for section provenance");
const missingUrl={...traceable,sourceUrl:"javascript:alert(1)"};
r=api.assessStructuralChecks({analysis:a,model:m,sectionBank:[missingUrl],Kx:1,Ky:1});
assert.equal(r.checks.find(x=>x.id==="section-data").status,"missing");
const missingDate={...traceable,sourceDate:"2025/03/15"};
r=api.assessStructuralChecks({analysis:a,model:m,sectionBank:[missingDate],Kx:1,Ky:1});
assert.equal(r.checks.find(x=>x.id==="section-data").status,"missing");
const scopeCheck=r.checks.find(x=>x.id==="code-scope");assert.equal(scopeCheck.status,"review");assert.match(scopeCheck.detail,/۱۵۵۶۵-۱/);assert.match(scopeCheck.detail,/نباید بدون احراز دامنه کاربرد/);assert.match(scopeCheck.detail,/مرجع حاکم پروژه/);
assert.equal(r.summary.notAssessed,8,"unimplemented checks must use the not_assessed status");
assert.equal(r.summary.notImplemented,8,"legacy count remains available for compatibility");
r=api.assessStructuralChecks({analysis:{...a,equilibrium:{passed:false}},model:m,sectionBank:[p],Kx:1,Ky:1});assert.equal(r.checks.find(x=>x.id==="equilibrium").status,"review");
r=api.assessStructuralChecks({analysis:a,model:m,sectionBank:[p],Kx:null,Ky:1});assert.equal(r.checks.find(x=>x.id==="euler").status,"missing");

// Reject JavaScript values that only become numbers through coercion.
for (const bad of [true,false,[],[1],{},null,"   "]) {
  const badProfile={...ltbProfile,E:bad};
  const check=api.assessLtbInputReadiness({model:ltbModel,sectionBank:[badProfile],memberRestraints:{records:[ltbRecord]}});
  assert.equal(check.status,"missing","invalid profile properties must not coerce to numbers");
}
for (const bad of [true,false,[],[1],{},null,"   "]) {
  const check=api.assessEulerDemandScreen({analysis:a,model:m,sectionBank:[{...p,Ix:bad}],Kx:1,Ky:1});
  assert.equal(check.status,"missing","invalid section stiffness must not coerce to numbers");
}
for (const bad of [true,false,[],[1],{},null,"   "]) {
  const check=api.assessEulerDemandScreen({analysis:a,model:m,sectionBank:[p],Kx:bad,Ky:1});
  assert.equal(check.status,"missing","invalid effective length factors must not coerce to numbers");
}
for (const bad of [true,false,[],[1],{},null,"   "]) {
  const badAnalysis={...a,members:[{...a.members[0],force_diagram_local:[{N_N:bad}]}]};
  const check=api.assessEulerDemandScreen({analysis:badAnalysis,model:m,sectionBank:[p],Kx:1,Ky:1});
  assert.equal(check.status,"missing","invalid axial force samples must not coerce to numbers");
}
for (const bad of [true,false,[],[1],{},null,"   "]) {
  const check=api.assessLtbInputReadiness({model:ltbModel,sectionBank:[ltbProfile],memberRestraints:{records:[{...ltbRecord,lateralTorsionalUnbracedLength_mm:bad}]}});
  assert.equal(check.status,"missing","invalid Lb values must not coerce to numbers");
}
const booleanNode={nodes:[{x:true,y:0},{x:0,y:3000}],elements:m.elements};
assert.equal(api.assessEulerDemandScreen({analysis:a,model:booleanNode,sectionBank:[p],Kx:1,Ky:1}).status,"missing","boolean coordinates must not coerce to numbers");
const booleanRestraint=api.assessLtbInputReadiness({model:ltbModel,sectionBank:[ltbProfile],memberRestraints:{records:[{...ltbRecord,restraints:[{position_mm:true}]}]}});
assert.equal(booleanRestraint.status,"missing","boolean restraint coordinates must not coerce to numbers");
console.log("Structural check register tests passed");

const dm={memberId:"column-1",N:{value:-25000,abs:25000,x_mm:1200},V:{value:9000,abs:9000,x_mm:800},M:{value:1800000,abs:1800000,x_mm:1600}};
const dmodel={elements:[{id:"column-1",section:{profile:"COL-1"}}]};
const dp={name:"COL-1",area:1200,E:200000,Fy:240,Ix:8e6,Iy:2e6,Wx:90000,Wy:45000,source:"datasheet",standard:"EN 10210-2",grade:"S235",sourceUrl:"https://manufacturer.example/col.pdf",sourceDate:"2025-03-15"};
const da=api.assessMemberDemandReadiness({demandEnvelope:{status:"demand_only",approval:false,members:[dm]},model:dmodel,sectionBank:[dp]});
assert.equal(da.status,"review");assert.equal(da.members[0].status,"review");
const di=api.assessMemberDemandReadiness({demandEnvelope:{status:"demand_only",approval:false,members:[dm]},model:dmodel,sectionBank:[{...dp,Iy:null,sourceUrl:"javascript:bad",sourceDate:"2025-02-30"}]});
assert.equal(di.status,"missing");assert.match(di.members[0].issues.join(" "),/Iy/);assert.match(di.members[0].issues.join(" "),/پیوند HTTP/);
assert.equal(api.assessMemberDemandReadiness({demandEnvelope:{status:"demand_only",approval:true,members:[dm]}}).status,"missing");
r=api.assessStructuralChecks({analysis:shearAnalysis,demandEnvelope:{status:"demand_only",approval:false,members:[dm]},model:dmodel,sectionBank:[dp]});
assert.equal(r.checks.find(x=>x.id==="member-demand-readiness").status,"review");assert.equal(r.memberDemandReadiness.members.length,1);


// AISC E3 calculated compression resistance must override manually entered Pc in H1 evidence.
let capturedH1Input=null;
context.SAHROUDAiscCompressionStrength={assessAiscE3E4Compression:()=>({status:"calculated_limited_scope",members:[{memberId:"column-H1",status:"calculated_limited_scope",Pc_design_N:420000,method:"LRFD",capacitySource:"Calculated AISC E3",capacitySourceUrl:"https://www.aisc.org/aisc/publications/current-standards",capacitySourceDate:"2022-08-01",governingMode:"flexural-Y"}],summary:{compressionMembers:1,calculated:1,missing:0,notAssessed:0,designApproval:false},designApproval:false})};
context.SAHROUDAiscH1Interaction={assessAiscH1Interaction:input=>{capturedH1Input=input;return {status:"review",members:[],summary:{compressionMembers:0,missing:0,exceeded:0,tensionUnassessed:0}};}};
const e3H1Result=api.assessStructuralChecks({analysis:{members:[]},model:{elements:[]},evidence:{records:[{memberId:"column-H1",Pc_design_N:100000,Mc_design_Nmm:9000000,designMethod:"LRFD"}]}});
assert.equal(capturedH1Input.evidence.records[0].Pc_design_N,420000,"calculated E3 capacity overrides stale/manual Pc in H1 evidence");
assert.equal(capturedH1Input.evidence.records[0].compressionGoverningMode,"flexural-Y");
assert.equal(capturedH1Input.evidence.records[0].Mc_design_Nmm,9000000,"manual, separately sourced bending capacity remains intact");
assert.equal(e3H1Result.compressionDesign.summary.calculated,1,"E3 capacity calculation remains available in the structural register output");


// AISC 360-22 G2.1 limited shear-capacity calculation and register integration.
const g21=context.SAHROUDAiscG21Shear;
assert.ok(g21&&typeof g21.assessAiscG21Shear==="function");
const g21Self=g21.selfTest();
assert.equal(g21Self.passed,g21Self.total,"AISC G2.1 shear module self-tests: "+JSON.stringify(g21Self.tests));
const g21Profile={name:"W-shear-test",shape:"i",depth:300,clearWebHeight_mm:260,webThickness:6,E:200000,Fy:345,source:"test datasheet",standard:"ASTM A6",grade:"A992",sourceUrl:"https://example.com/section.pdf",sourceDate:"2025-01-15"};
const g21Member={id:"beam-shear",section:{profile:"W-shear-test"},force_diagram_local:[{V_N:90000},{V_N:-110000}]};
const g21Evidence={records:[{memberId:"beam-shear",approval:false,shearInWebPlane:true,shearOrientationSource:"verified local axes",shearOrientationSourceUrl:"https://example.com/orientation.pdf",shearOrientationSourceDate:"2025-01-15",transverseStiffeners:false,stiffenerArrangementSource:"verified drawings",stiffenerArrangementSourceUrl:"https://example.com/stiffeners.pdf",stiffenerArrangementSourceDate:"2025-01-15",sectionFabricationType:"rolled"}]};
const g21Input={analysis:{members:[g21Member]},model:{elements:[{id:"beam-shear",section:{profile:"W-shear-test"}}]},sectionBank:[g21Profile],combinedAnalysis:{combinationBasis:{method:"LRFD"},members:[g21Member]},shearInputs:g21Evidence};
const g21Integrated=api.assessStructuralChecks(g21Input);
assert.equal(g21Integrated.shearCapacityDesign.members[0].status,"calculated_limited_scope");
assert.equal(g21Integrated.checks.find(x=>x.id==="shear-capacity").status,"calculated_limited_scope");
assert.equal(g21Integrated.summary.designApproval,false);
assert.equal(g21Integrated.shearCapacityDesign.members[0].maxShearDemand_N,110000);


// AISC 360-22 D2/D3 axial-tension capacity and structural-register integration.
const d2=context.SAHROUDAiscD2Tension;
assert.ok(d2&&typeof d2.assessAiscD2Tension==="function");
const d2Self=d2.selfTest();
assert.equal(d2Self.passed,d2Self.total,"AISC D2/D3 tension self-tests: "+JSON.stringify(d2Self.tests));
const d2Profile={name:"Tension-test",area:2000,Fy:345,Fu:450,source:"datasheet",standard:"ASTM A36",grade:"A36",sourceUrl:"https://example.com/steel.pdf",sourceDate:"2025-01-15"};
const d2Member={id:"truss-tension",force_diagram_local:[{N_N:-1000},{N_N:150000},{N_N:180000}]};
const d2Evidence={records:[{memberId:"truss-tension",approval:false,netArea_An_mm2:1800,shearLag_U:0.9,connectionType:"welded gusset",netAreaSource:"detail drawing",netAreaSourceUrl:"https://example.com/net.pdf",netAreaSourceDate:"2025-01-15",shearLagSource:"AISC D3 engineering check",shearLagSourceUrl:"https://example.com/shearlag.pdf",shearLagSourceDate:"2025-01-15"}]};
const d2Input={analysis:{members:[d2Member]},model:{elements:[{id:"truss-tension",section:{profile:"Tension-test"}}]},sectionBank:[d2Profile],combinedAnalysis:{combinationBasis:{method:"LRFD"},members:[d2Member]},tensionInputs:d2Evidence};
const d2Integrated=api.assessStructuralChecks(d2Input);
assert.equal(d2Integrated.tensionDesign.members[0].status,"calculated_limited_scope");
assert.equal(d2Integrated.checks.find(x=>x.id==="tension-capacity").status,"calculated_limited_scope");
assert.equal(d2Integrated.summary.designApproval,false);
assert.equal(d2Integrated.tensionDesign.members[0].maxTensionDemand_N,180000);
