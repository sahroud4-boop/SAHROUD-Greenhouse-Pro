const assert=require("node:assert/strict");
const view=require("../js/greenhouse-spatial-view.js");
const p={length:20,bays:1,bayWidth:12,height:5,ridge:2.4,spacing:5,frameYs:[0,5,10,15,20]};
const model={geometry:{lengthM:20,widthM:12,eaveHeightM:5,ridgeHeightM:7.4,baySpacingM:5,frameStationsM:[0,5,10,15,20]},nodes:[{x:0,y:0,z:-650},{x:0,y:0,z:5000}],elements:[{id:"COL-1",i:0,j:1,type:"frame3d",role:"column"}]};
assert.equal(view.matchesGeometry(model,p),true);
assert.equal(view.matchesGeometry(model,{...p,length:25}),false);
assert.equal(view.matchesGeometry(model,{...p,frameYs:[0,6,12,18,20]}),false);
const segments=view.buildSegments(model,(x,y,z)=>({x,y,z,depth:0}));
assert.equal(segments.length,1);
assert.deepEqual(segments[0].a,{x:0,y:0,z:-0.65,depth:0});
// Spatial builder stores longitudinal station in X and transverse width in Y;
// the existing viewer expects width in X and longitudinal station in Y.
const mapped=view.buildSegments({...model,nodes:[{x:5000,y:12000,z:3000},{x:10000,y:6000,z:4000}]},(x,y,z)=>({x,y,z}));
assert.deepEqual(mapped[0].a,{x:12,y:5,z:3});
assert.deepEqual(mapped[0].b,{x:6,y:10,z:4});
assert.equal(segments[0].width,3.4);
assert.throws(()=>view.buildSegments({...model,elements:[{id:"bad",i:0,j:9}]},()=>({})),/گره ناموجود/);
console.log("greenhouse spatial view overlay tests passed");
