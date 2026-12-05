"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const context={};vm.runInNewContext(fs.readFileSync(path.join(__dirname,"..","js","section-plate-geometry.js"),"utf8"),context);
const api=context.SAHROUDSectionPlateGeometry;assert.ok(api);
let r=api.auditISectionPlateGeometry({name:"I1",shape:"i",depth:300,flangeWidth:150,webThickness:6,flangeThickness:10});
assert.equal(r.status,"review");assert.equal(r.flangeOutstand_mm,72);assert.equal(r.webClearHeight_mm,280);assert.equal(r.flangeOutstandToThickness,7.2);assert.equal(r.webClearHeightToThickness,280/6);assert.equal(r.designApproval,undefined);assert.match(r.limitation,/طبقه‌بندی/);
r=api.auditISectionPlateGeometry({name:"RHS1",shape:"rhs",depth:100,flangeWidth:50,webThickness:3,flangeThickness:3});assert.equal(r.status,"review");assert.equal(r.flatWidth_mm,44);assert.equal(r.flatHeight_mm,94);assert.match(r.limitation,/طبقه‌بندی آیین‌نامه‌ای/);
r=api.auditISectionPlateGeometry({name:"Ibad",shape:"i",depth:20,flangeWidth:100,webThickness:4,flangeThickness:11});assert.equal(r.status,"missing");
r=api.auditReferencedProfiles({memberProfiles:["I1","missing"],sectionBank:[{name:"I1",shape:"i",depth:300,flangeWidth:150,webThickness:6,flangeThickness:10}]});assert.equal(r.summary.review,1);assert.equal(r.summary.missing,1);assert.equal(r.summary.designApproval,false);
for(const bad of [true,false,[],[300],{},null,"   "]) { const invalid=api.auditISectionPlateGeometry({name:"invalid",shape:"i",depth:bad,flangeWidth:150,webThickness:6,flangeThickness:10}); assert.equal(invalid.status,"missing","invalid depth representation rejected"); }
for(const key of ["depth","flangeWidth","webThickness","flangeThickness"]) { const p={name:"invalid",shape:"rhs",depth:200,flangeWidth:100,webThickness:4,flangeThickness:4}; p[key]=true; assert.equal(api.auditISectionPlateGeometry(p).status,"missing","boolean dimension rejected"); }
for(const shape of ["i","rhs"]) { const overflow=api.auditISectionPlateGeometry({name:"overflow",shape,depth:1e308,flangeWidth:1e308,webThickness:1e-300,flangeThickness:1e-300}); assert.equal(overflow.status,"missing","overflowed plate ratios must be rejected"); assert.match(overflow.reason,/سرریز/); }
console.log("Section plate geometry audit tests passed");
