"use strict";
const assert=require("node:assert/strict");
const {buildGreenhouseMemberTakeoff}=require("../js/greenhouse-member-takeoff.js");
function base(overrides={}){return {geometry:{bays:1,length:20,height:5,columnEmbedment:.15,memberSpecs:{columns:{profile:"C100",massPerM:8},rafters:{profile:"R120",massPerM:10},eaves:{massPerM:6},ridges:{massPerM:6},purlins:{massPerM:5}},mass:0,bracingMass:4},frames:6,slopeLength:Math.hypot(6,2.4),braceIntervals:[{bay:1,span:4}],...overrides};}
{
 const r=buildGreenhouseMemberTakeoff(base());
 assert.equal(r.columnCutLength,5.15);
 assert.equal(r.members.find(x=>x.key==="columns").count,12);
 assert.ok(Math.abs(r.members.find(x=>x.key==="columns").totalLength-61.8)<1e-10);
 assert.equal(r.members.find(x=>x.key==="rafters").count,12);
 assert.equal(r.members.find(x=>x.key==="eaves").count,2);
 assert.equal(r.members.find(x=>x.key==="ridges").count,1);
 assert.equal(r.members.find(x=>x.key==="purlins").count,2);
 assert.equal(r.braceCount,8);
 assert.ok(r.totalSteelLength>0);
 assert.ok(r.weight>0);
}
{
 const r=buildGreenhouseMemberTakeoff(base({geometry:{...base().geometry,bays:3},slopeLength:Math.hypot(8,3),braceIntervals:[{bay:1,span:4},{bay:3,span:4}]}));
 assert.equal(r.members.find(x=>x.key==="columns").count,24);
 assert.equal(r.members.find(x=>x.key==="rafters").count,36);
 assert.equal(r.members.find(x=>x.key==="eaves").count,4);
 assert.equal(r.members.find(x=>x.key==="ridges").count,3);
 assert.equal(r.braceCount,32);
}
{
 const r=buildGreenhouseMemberTakeoff(base({geometry:{...base().geometry,columnEmbedment:0,memberSpecs:{}},braceIntervals:[]}));
 assert.equal(r.columnCutLength,5);
 assert.equal(r.members.find(x=>x.key==="braces").count,0);
 assert.equal(r.members.find(x=>x.key==="braces").totalLength,0);
 assert.equal(r.weight,null);
}
assert.throws(()=>buildGreenhouseMemberTakeoff(base({geometry:{...base().geometry,columnEmbedment:-.01}})),/نامعتبر/);
assert.throws(()=>buildGreenhouseMemberTakeoff(base({frames:0})),/نامعتبر/);
console.log("Greenhouse member takeoff regression tests passed.");
