"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const source=fs.readFileSync(require.resolve("../js/greenhouse-3d.js"),"utf8");
const {buildGreenhouseMemberLayout}=require("../js/greenhouse-member-layout.js");
assert.ok(source.includes("host.SAHROUDGreenhouseMemberLayout"),"3D viewer must consume the shared member-layout engine");
assert.ok(source.includes("buildGreenhouseMemberLayout({geometry:p,frameYs:ys,braceIntervals})"),"3D viewer must build members from the exact frame stations and selected brace intervals");
assert.ok(source.includes("for(const member of layout.all)"),"all structural member roles must be rendered from shared member coordinates");
assert.ok(!source.includes("for(const bay of selected)"),"3D viewer must not retain an independent bracing geometry loop");
assert.ok(source.includes('function addMemberBeam(role,a,b,w,d,material,p){addSectionBeam(a,b,p.memberSpecs&&p.memberSpecs[role]&&p.memberSpecs[role].section,material,w,d)}'),
 "3D member renderer must resolve role-specific catalog section geometry");
assert.ok(source.includes("sectionRotationDeg"),
 "selected member section rotation must be passed into the local 3D section basis");
const layout=buildGreenhouseMemberLayout({geometry:{bays:2,bayWidth:12,length:20,height:5,ridge:2.4,columnEmbedment:.15},frameYs:[0,5,10,15,20],braceIntervals:[{bay:1,y0:0,y1:5},{bay:4,y0:15,y1:20}]});
assert.equal(layout.members.braces.length,24,"each selected bay must have four wall braces and eight roof braces for two spans");
assert.equal(layout.members.braces.filter(x=>x.kind==="side-wall").length,8);
assert.equal(layout.members.braces.filter(x=>x.kind==="roof").length,16);
console.log("Greenhouse 3D shared-layout and brace section-bank integration tests passed.");
