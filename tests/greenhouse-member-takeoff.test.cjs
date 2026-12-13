"use strict";
const assert=require("node:assert/strict");
const {buildGreenhouseMemberTakeoff}=require("../js/greenhouse-member-takeoff.js");
function base(overrides={}){return {geometry:{bays:1,bayWidth:12,ridge:2.4,length:20,height:5,columnEmbedment:.15,memberSpecs:{columns:{profile:"C100",massPerM:8},rafters:{profile:"R120",massPerM:10},eaves:{massPerM:6},ridges:{massPerM:6},purlins:{massPerM:5},braces:{profile:"L40x4",massPerM:7}},mass:0,bracingMass:4},frames:6,slopeLength:Math.hypot(6,2.4),braceIntervals:[{bay:1,y0:0,y1:4,span:4}],longitudinalBays:5,...overrides};}
{
 const r=buildGreenhouseMemberTakeoff(base());
 assert.equal(r.columnCutLength,5.15);
 assert.equal(r.members.find(x=>x.key==="columns").count,12);
 assert.ok(Math.abs(r.members.find(x=>x.key==="columns").totalLength-61.8)<1e-10);
 assert.equal(r.members.find(x=>x.key==="rafters").count,12);
 assert.equal(r.members.find(x=>x.key==="eaves").count,2);
 assert.equal(r.members.find(x=>x.key==="ridges").count,1);
 assert.equal(r.members.find(x=>x.key==="purlins").count,2);
 assert.equal(r.braceCount,8);\n assert.equal(r.members.find(x=>x.key==="braces").profile,"L40x4");\n assert.equal(r.members.find(x=>x.key==="braces").massPerM,7);\n assert.ok(Math.abs(r.members.find(x=>x.key==="braces").weight-r.braceTotalLength*7)<1e-10);
 assert.equal(r.braceMembers.length,8);
 assert.deepEqual(r.braceMembers[0].start,[0,0,0]);
 assert.deepEqual(r.braceMembers[0].end,[0,5,4]);
 assert.ok(Math.abs(r.braceMembers[0].length-Math.hypot(5,4))<1e-10);
 assert.deepEqual(r.braceMembers[4].start,[0,5,0]);
 assert.deepEqual(r.braceMembers[4].end,[6,7.4,4]);
 assert.ok(r.totalSteelLength>0);
 assert.ok(r.weight>0);
}
{
 const r=buildGreenhouseMemberTakeoff(base({geometry:{...base().geometry,bays:3,bayWidth:16,ridge:3},slopeLength:Math.hypot(8,3),braceIntervals:[{bay:1,y0:0,y1:4,span:4},{bay:3,y0:9,y1:13,span:4}]}));
 assert.equal(r.members.find(x=>x.key==="columns").count,24);
 assert.equal(r.members.find(x=>x.key==="rafters").count,36);
 assert.equal(r.members.find(x=>x.key==="eaves").count,4);
 assert.equal(r.members.find(x=>x.key==="ridges").count,3);
 assert.equal(r.braceCount,32);
}
{
 const r=buildGreenhouseMemberTakeoff(base({geometry:{...base().geometry,columnEmbedment:0,memberSpecs:{}},braceIntervals:[],longitudinalBays:5}));
 assert.equal(r.columnCutLength,5);
 assert.equal(r.members.find(x=>x.key==="braces").count,0);
 assert.equal(r.members.find(x=>x.key==="braces").totalLength,0);
 assert.equal(r.weight,null);
}
assert.throws(()=>buildGreenhouseMemberTakeoff(base({geometry:{...base().geometry,columnEmbedment:-.01}})),/نامعتبر/);
assert.throws(()=>buildGreenhouseMemberTakeoff(base({frames:0})),/نامعتبر/);
console.log("Greenhouse member takeoff regression tests passed.");
