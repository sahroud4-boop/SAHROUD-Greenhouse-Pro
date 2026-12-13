"use strict";
const assert=require("node:assert/strict");
const {auditGeneratedFrameAgainstSharedLayout}=require("../js/greenhouse-frame-geometry-audit.js");
function fixture(bays=1){
 const g={bays,bayWidth:12,length:20,height:5,ridge:2.4,columnEmbedment:.15};
 const nodes=[],elements=[];
 for(let j=0;j<=bays;j++){const x=j*g.bayWidth*1000,base=nodes.length;nodes.push({x,y:-150},{x,y:5000});elements.push({id:"ستون-"+(j+1),i:base,j:base+1})}
 for(let j=0;j<bays;j++){const x=(j+.5)*g.bayWidth*1000,ridge=nodes.length;nodes.push({x,y:7400});elements.push({id:"رفتر چپ دهانه "+(j+1),i:2*j+1,j:ridge},{id:"رفتر راست دهانه "+(j+1),i:ridge,j:2*(j+1)+1})}
 return {model:{modelType:"greenhouse-generated-2D-frame",nodes,elements},input:{geometry:g,frameYs:[0,4,8,12,16,20]}};
}
{
 const f=fixture(),r=auditGeneratedFrameAgainstSharedLayout(f.model,f.input);
 assert.equal(r.ok,true,r.errors.join("; "));
 assert.deepEqual(r.checked,{frames:6,firstFrameColumns:2,firstFrameRafters:2,frameElements:4,units:"mm",source:"SAHROUDGreenhouseMemberLayout"});
}
{
 const f=fixture(3),r=auditGeneratedFrameAgainstSharedLayout(f.model,{...f.input,frameYs:[0,5,10,15,20]});
 assert.equal(r.ok,true,r.errors.join("; "));
 assert.equal(r.checked.firstFrameColumns,4);
 assert.equal(r.checked.firstFrameRafters,6);
 assert.equal(r.checked.frameElements,10);
}
{
 const f=fixture();f.model.nodes[0].y=0;
 const r=auditGeneratedFrameAgainstSharedLayout(f.model,f.input);
 assert.equal(r.ok,false);
 assert.ok(r.errors.some(x=>x.includes("پای ستون")));
}
{
 const f=fixture();f.model.elements.find(x=>x.id==="رفتر راست دهانه 1").j=0;
 const r=auditGeneratedFrameAgainstSharedLayout(f.model,f.input);
 assert.equal(r.ok,false);
 assert.ok(r.errors.some(x=>x.includes("طول عضو")));
}
{
 const f=fixture();const r=auditGeneratedFrameAgainstSharedLayout(f.model,{geometry:f.input.geometry,frameYs:[0,4,4,20]});
 assert.equal(r.ok,false);
 assert.ok(r.errors.some(x=>x.includes("ساخت مرجع مشترک")));
}
console.log("Greenhouse 2D frame/shared-layout audit regression tests passed (5 scenarios).");
