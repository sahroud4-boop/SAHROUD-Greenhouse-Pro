"use strict";
const assert=require("node:assert/strict");
const {buildRepresentativeStations,mapSelectedBracingBays}=require("../js/greenhouse-longitudinal-stations.js");
{
 const frames=[0,2.5,5,7.5,10,12.5,15,17.5,20];
 const stations=buildRepresentativeStations(frames,[1,8],5);
 assert.deepEqual(stations.map(x=>x.frameIndex),[0,1,4,7,8]);
 const mapped=mapSelectedBracingBays(frames,stations.map(x=>x.y),[1,8]);
 assert.deepEqual(mapped.panels,[0,3]);
 assert.deepEqual(mapped.panelMap.map(x=>[x.bay,x.representativePanel]),[[1,0],[8,3]]);
}
{
 const frames=[0,2,4,6,8,10,12,14,16];
 const stations=buildRepresentativeStations(frames,[2,8],5);
 assert.deepEqual(stations.map(x=>x.frameIndex),[0,1,2,7,8]);
 assert.deepEqual(mapSelectedBracingBays(frames,stations.map(x=>x.y),[2,8]).panels,[1,3]);
}
{
 const frames=Array.from({length:13},(_,i)=>i*2);
 assert.throws(()=>buildRepresentativeStations(frames,[1,3,5,7,9,11],5),/ظرفیت مدل طولی/);
}
{
 const frames=[0,5,10,15,20];
 const stations=buildRepresentativeStations(frames,[1,4],5);
 assert.deepEqual(stations.map(x=>x.frameIndex),[0,1,2,3,4]);
 assert.deepEqual(mapSelectedBracingBays(frames,stations.map(x=>x.y),[1,4]).panels,[0,3]);
}
assert.throws(()=>mapSelectedBracingBays([0,2,4,6],[0,4,6],[1]),/ایستگاه‌های نماینده/);
console.log("Longitudinal exact bracing-bay station regression tests passed (5 scenarios).");
