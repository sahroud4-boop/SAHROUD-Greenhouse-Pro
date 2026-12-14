"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {buildGreenhouse3DRoofLayout}=require("../js/greenhouse-3d-roof-layout.js");
const base={bays:1,bayWidth:12,length:20,height:5,ridge:2.4,panels:4,frameYs:[0,5,10,15,20]};
{
 const g=buildGreenhouse3DRoofLayout({...base,profile:"gable"});
 assert.equal(g.counts.rafters,20);
 assert.equal(g.counts.ridges,1);
 assert.equal(g.counts.purlins,2);
 assert.deepEqual(g.topNodes.map(n=>n.y),[5,6.2,7.4,6.2,5]);
 assert.deepEqual(g.rafters[0].start,[0,5,0]);
 assert.deepEqual(g.rafters[3].end,[12,5,0]);
}
{
 const g=buildGreenhouse3DRoofLayout({...base,profile:"arched",panels:8});
 assert.equal(g.counts.rafters,40);
 assert.ok(Math.abs(g.topNodes[2].y-6.8)<1e-10);
 assert.equal(g.topNodes[4].y,7.4);
 assert.ok(Math.abs(g.purlins[0].start[1]-6.8)<1e-10);
 assert.equal(g.profile,"arched");
}
{
 const g=buildGreenhouse3DRoofLayout({...base,bays:3,profile:"arched"});
 assert.equal(g.counts.rafters,60);
 assert.equal(g.counts.ridges,3);
 assert.equal(g.counts.purlins,6);
}
assert.throws(()=>buildGreenhouse3DRoofLayout({...base,panels:5}),/نامعتبر/);
assert.throws(()=>buildGreenhouse3DRoofLayout({...base,frameYs:[0,5,5,20]}),/مختصات قاب‌ها/);
const viewer=fs.readFileSync(path.join(__dirname,"../js/greenhouse-3d.js"),"utf8");
assert.match(viewer,/SAHROUDGreenhouse3DRoofLayout/);
assert.match(viewer,/roofLayout\.topNodes/);
console.log("Greenhouse 3D roof-profile integration tests passed.");
