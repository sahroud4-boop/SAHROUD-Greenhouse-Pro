"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {buildGreenhouseMemberLayout}=require("../js/greenhouse-member-layout.js");
const {buildGreenhouseMemberTakeoff}=require("../js/greenhouse-member-takeoff.js");
function base(overrides={}){return {geometry:{bays:1,bayWidth:12,ridge:2.4,length:20,height:5,columnEmbedment:.15,memberSpecs:{columns:{profile:"C100",massPerM:8},rafters:{profile:"R120",massPerM:10},eaves:{massPerM:6},ridges:{massPerM:6},purlins:{massPerM:5},braces:{profile:"L40x4",massPerM:7}},mass:0,bracingMass:4},frames:6,frameYs:[0,4,8,12,16,20],braceIntervals:[{bay:1,y0:0,y1:4,span:4}],longitudinalBays:5,...overrides};}
{
 const input=base(),layout=buildGreenhouseMemberLayout({geometry:input.geometry,frameYs:input.frameYs,braceIntervals:input.braceIntervals}),r=buildGreenhouseMemberTakeoff(input);
 assert.equal(layout.frames,6);
 assert.deepEqual(layout.counts,{columns:12,rafters:12,eaves:2,ridges:1,purlins:2,braces:8});
 assert.equal(r.columnCutLength,5.15);
 assert.equal(r.members.find(x=>x.key==="columns").count,12);
 assert.ok(Math.abs(r.members.find(x=>x.key==="columns").totalLength-61.8)<1e-10);
 assert.equal(r.members.find(x=>x.key==="rafters").count,12);
 assert.equal(r.members.find(x=>x.key==="eaves").count,2);
 assert.equal(r.members.find(x=>x.key==="ridges").count,1);
 assert.equal(r.members.find(x=>x.key==="purlins").count,2);
 assert.equal(r.braceCount,8);
 assert.equal(r.members.find(x=>x.key==="braces").profile,"L40x4");
 assert.equal(r.members.find(x=>x.key==="braces").massPerM,7);
 assert.ok(Math.abs(r.members.find(x=>x.key==="braces").weight-r.braceTotalLength*7)<1e-10);
 assert.deepEqual(r.braceMembers[0].start,[0,0,0]);
 assert.deepEqual(r.braceMembers[0].end,[0,5,4]);
 assert.ok(Math.abs(r.braceMembers[0].length-Math.hypot(5,4))<1e-10);
 assert.deepEqual(r.braceMembers[4].start,[0,5,0]);
 assert.deepEqual(r.braceMembers[4].end,[6,7.4,4]);
 for(const m of r.members)assert.ok(Math.abs(m.totalLength-layout.totalLengths[m.key])<1e-10,m.key+" total length must come from shared layout");
 assert.ok(r.totalSteelLength>0);
 assert.ok(r.weight>0);
}
{
 const input=base({geometry:{...base().geometry,bays:3,bayWidth:16,ridge:3},braceIntervals:[{bay:1,y0:0,y1:4,span:4},{bay:3,y0:8,y1:12,span:4}]});
 const r=buildGreenhouseMemberTakeoff(input);
 assert.equal(r.members.find(x=>x.key==="columns").count,24);
 assert.equal(r.members.find(x=>x.key==="rafters").count,36);
 assert.equal(r.members.find(x=>x.key==="eaves").count,4);
 assert.equal(r.members.find(x=>x.key==="ridges").count,3);
 assert.equal(r.braceCount,32);
}
{
 const input=base({geometry:{...base().geometry,columnEmbedment:0,memberSpecs:{}},braceIntervals:[]});
 const r=buildGreenhouseMemberTakeoff(input);
 assert.equal(r.columnCutLength,5);
 assert.equal(r.members.find(x=>x.key==="braces").count,0);
 assert.equal(r.members.find(x=>x.key==="braces").totalLength,0);
 assert.equal(r.weight,null);
}
{
 const input=base({frameYs:[0,6,12,18,20],frames:5,braceIntervals:[{bay:4,y0:18,y1:20,span:2}]});
 const layout=buildGreenhouseMemberLayout({geometry:input.geometry,frameYs:input.frameYs,braceIntervals:input.braceIntervals});
 const r=buildGreenhouseMemberTakeoff(input);
 assert.equal(layout.counts.columns,10);
 assert.equal(layout.counts.rafters,10);
 assert.equal(layout.counts.braces,8);
 assert.ok(Math.abs(r.members.find(x=>x.key==="braces").totalLength-layout.totalLengths.braces)<1e-10);
}
const viewer=fs.readFileSync(path.join(__dirname,"../js/greenhouse-3d.js"),"utf8");
assert.match(viewer,/buildGreenhouseMemberLayout/);
assert.match(viewer,/for\s*\(const member of layout\.all\)/);
assert.doesNotMatch(viewer,/ys\.forEach\(z=>\{for\(let j=0;j<=bays;j\+\+\)\{const x=j\*bw;addMemberBeam\("columns"/);
assert.throws(()=>buildGreenhouseMemberLayout({geometry:base().geometry,frameYs:[0,4,4,20],braceIntervals:[]}),/مختصات قاب‌ها/);
assert.throws(()=>buildGreenhouseMemberTakeoff(base({frames:0})),/نامعتبر/);
console.log("Shared greenhouse member layout / 3D / takeoff regression tests passed.");
