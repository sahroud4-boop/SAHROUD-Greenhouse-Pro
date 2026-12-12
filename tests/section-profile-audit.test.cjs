"use strict";
const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const html=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const start=html.indexOf("function sectionProfileFrameReadiness("),end=html.indexOf("function frameEulerBucklingForAxis(",start);
assert.ok(start>=0&&end>start,"section readiness functions must remain present in the application");
const context={};vm.runInNewContext(html.slice(start,end),context);
const readiness=context.sectionProfileFrameReadiness,properties=context.frameSectionPropertiesForAxis;
assert.equal(typeof readiness,"function");assert.equal(typeof properties,"function");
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
console.log("Section profile frame-readiness regression tests passed.");
