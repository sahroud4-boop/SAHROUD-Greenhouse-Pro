"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const source=fs.readFileSync(require.resolve("../js/greenhouse-3d.js"),"utf8");
const start=source.indexOf("for(const bay of selected)");
const end=source.indexOf("\n  addBeam([0,.015,0]",start);
assert.ok(start>=0&&end>start,"3D bracing construction block must exist");
const block=source.slice(start,end);
assert.equal((block.match(/addMemberBeam\("braces"/g)||[]).length,6,
 "both side-wall diagonals and all four roof diagonals per bay must use the selected braces section");
assert.ok(!/\baddBeam\s*\(/.test(block),
 "braces must not silently fall back to generic rectangular beams when a catalog section is selected");
assert.ok(source.includes('function addMemberBeam(role,a,b,w,d,material,p){addSectionBeam(a,b,p.memberSpecs&&p.memberSpecs[role]&&p.memberSpecs[role].section,material,w,d)}'),
 "3D member renderer must resolve role-specific catalog section geometry");
assert.ok(source.includes("sectionRotationDeg"),
 "selected member section rotation must be passed into the local 3D section basis");
console.log("Greenhouse 3D bracing section-bank integration tests passed.");
