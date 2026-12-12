"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const html=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const start=html.indexOf("function sectionProfileFrameReadiness("),end=html.indexOf("function frameEulerBucklingForAxis(",start);
assert.ok(start>=0&&end>start,"section readiness functions must remain present in the application");
const context={};vm.runInNewContext(html.slice(start,end),context);
const readiness=context.sectionProfileFrameReadiness,properties=context.frameSectionPropertiesForAxis;
assert.equal(typeof readiness,"function");assert.equal(typeof properties,"function");
const helperStart=html.indexOf("function frameMemberMatchesSection("),helperEnd=html.indexOf("function evaluateSectionCandidates(",helperStart);
assert.ok(helperStart>=0&&helperEnd>helperStart,"member-to-section audit helper must remain present");
const auditContext={};vm.runInNewContext(html.slice(helperStart,helperEnd),auditContext);
const matches=auditContext.frameMemberMatchesSection;
const expected={A:1200,E:200000,I:8e6,W:90000,Fy:240};
const member={A:1200,E:200000,I:8e6,section:{W:90000,Fy:240,profile:"TEST-I",bendingAxis:"x"}};
assert.equal(matches(member,expected,"TEST-I","x"),true,"all selected section properties must match");
for(const [field,value] of [["A",1100],["E",190000],["I",7e6]]){
 assert.equal(matches({...member,[field]:value},expected,"TEST-I","x"),false,field+" mismatch must be detected");
}
for(const [field,value] of [["W",80000],["Fy",235]]){
 assert.equal(matches({...member,section:{...member.section,[field]:value}},expected,"TEST-I","x"),false,field+" mismatch must be detected");
}
assert.equal(matches({...member,section:{...member.section,profile:"OTHER"}},expected,"TEST-I","x"),false,"profile identity mismatch must be detected");
assert.equal(matches({...member,section:{...member.section,bendingAxis:"y"}},expected,"TEST-I","x"),false,"bending axis mismatch must be detected");
assert.equal(matches({...member,section:{...member.section,W:null}},expected,"TEST-I","x"),false,"missing section modulus must be detected");
const base={name:"TEST-I",area:1200,E:200000,Ix:8e6,Iy:2e6,Wx:90000,Wy:45000,Fy:240};
assert.equal(readiness(base,"x").ready,true);
assert.equal(readiness(base,"y").ready,true);
assert.equal(readiness(base,null).ready,false);
assert.equal(properties(base,"x").I,8e6);
assert.equal(properties(base,"y").W,45000);
for(const [field,value] of [["area",null],["E",0],["Ix",""],["Wx",NaN],["Fy",-1]]){
 const bad={...base,[field]:value};
 assert.equal(readiness(bad,"x").ready,false,field+" must be required and positive");
 assert.equal(properties(bad,"x"),null,field+" must block frame property transfer");
}
assert.equal(properties({...base,Wy:null},"y"),null,"missing section modulus on selected axis blocks frame analysis");
assert.equal(properties({...base,Iy:null},"y"),null,"missing inertia on selected axis blocks frame analysis");
assert.equal(properties(null,"x"),null);
const oldProfile={name:"legacy",mass:20,area:1200,E:200000,Ix:8e6,Iy:2e6,Fy:240};
assert.equal(readiness(oldProfile,"x").ready,false,"legacy profiles missing W remain stored but are not frame-ready");
const traceable={...base,Av:500,source:"Manufacturer datasheet",sourceUrl:"https://example.com/section.pdf",sourceDate:"2025-03-15"};
assert.equal(properties(traceable,"x").Av,500);
assert.equal(properties({...traceable,sourceDate:"2025-02-30"},"x").Av,null,"invalid Av provenance must not transfer");
const optionsBlock=html.slice(html.indexOf("function renderFrameProfileOptions()"),html.indexOf("function sectionProfileFrameReadiness("));
assert.match(optionsBlock,/disabled title=/,"incomplete bank profiles must be visibly disabled in frame selectors");
assert.match(html,/مقطع ستون \(«"\+colProfile\.name/,"frame generation must explain why a selected column profile is unusable");
assert.match(html,/مقطع رفتر \(«"\+rafProfile\.name/,"frame generation must explain why a selected rafter profile is unusable");
assert.match(html,/قابل اعمال نیست: "\+readiness\.reason/,"profile application must expose the exact missing-property reason");
const ltStart=html.indexOf("function longTrussProfileData("),ltEnd=html.indexOf("function representativeBracedPanels(",ltStart);
assert.ok(ltStart>=0&&ltEnd>ltStart,"longitudinal truss section audit functions must exist");
const profiles=[{name:"LT-1",area:1000,E:200000,Fy:240,source:"Official datasheet",sourceUrl:"https://example.com/lt1.pdf",sourceDate:"2025-03-15"}];
const ltContext={findSectionProfile:name=>profiles.find(p=>p.name===name)};
vm.runInNewContext(html.slice(ltStart,ltEnd)+"\nglobalThis.__auditLongTrussMemberSections=auditLongTrussMemberSections;",ltContext);
const ltProfile=ltContext.longTrussProfileData("LT-1");
assert.equal(ltProfile.A,1000);assert.equal(ltProfile.Fy,240);
const ltSections=Object.fromEntries(["columns","rafters","longitudinal","braces","ties"].map(role=>[role,ltProfile]));
const ltElements=Object.entries(ltSections).map(([sectionRole,sec])=>({id:sectionRole,A:sec.A,E:sec.E,Fy:sec.Fy,profile:sec.profile,sourceUrl:sec.sourceUrl,sourceDate:sec.sourceDate,sectionRole}));
const audit=ltContext.__auditLongTrussMemberSections;
assert.equal(audit({elements:ltElements,sections:ltSections}).ok,true);
assert.equal(audit({elements:ltElements.map((m,i)=>i===2?{...m,A:999}:m),sections:ltSections}).ok,false,"area mismatch must block truss analysis");
assert.equal(audit({elements:ltElements.map((m,i)=>i===1?{...m,Fy:235}:m),sections:ltSections}).ok,false,"yield strength mismatch must block truss analysis");
assert.equal(audit({elements:ltElements.map((m,i)=>i===3?{...m,profile:"OTHER"}:m),sections:ltSections}).ok,false,"profile identity mismatch must block truss analysis");
profiles[0].sourceDate="2025-02-30";
assert.throws(()=>ltContext.longTrussProfileData("LT-1"),/تاریخ معتبر منبع/,"invalid datasheet date must block catalog section use");
console.log("Section profile frame-readiness regression tests passed.");
