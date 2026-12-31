const assert = require("node:assert/strict");
const { sectionFrameBasis } = require("../js/greenhouse-3d.js");

function dot(a,b){return a.reduce((s,v,i)=>s+v*b[i],0)}
function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]}
function near(actual,expected,tol=1e-10){assert.ok(Math.abs(actual-expected)<=tol, `expected ${actual} ≈ ${expected}`)}
function checkFrame(start,end,rotation=0){
 const f=sectionFrameBasis(start,end,rotation);assert.ok(f);
 near(dot(f.width,f.depth),0);near(dot(f.width,f.tangent),0);near(dot(f.depth,f.tangent),0);
 near(dot(f.width,f.width),1);near(dot(f.depth,f.depth),1);near(dot(f.tangent,f.tangent),1);
 const handed=cross(f.width,f.depth);for(let i=0;i<3;i++)near(handed[i],f.tangent[i]);
 return f;
}
{
 const f=checkFrame([0,0,0],[0,5,0]);
 assert.deepEqual(f.width.map(v=>Math.round(v)),[0,0,1]);
 assert.deepEqual(f.depth.map(v=>Math.round(v)),[1,0,0]);
}
{
 const f=checkFrame([0,0,0],[5,0,0]);
 assert.deepEqual(f.width.map(v=>Math.round(v)),[0,0,1]);
 assert.deepEqual(f.depth.map(v=>Math.round(v)),[0,-1,0]);
}
{
 const f=checkFrame([0,0,0],[0,0,5]);
 assert.deepEqual(f.width.map(v=>Math.round(v)),[1,0,0]);
 assert.deepEqual(f.depth.map(v=>Math.round(v)),[0,1,0]);
}
{
 const zero=checkFrame([0,0,0],[0,5,0],0),quarter=checkFrame([0,0,0],[0,5,0],90);
 near(dot(zero.width,quarter.width),0);
 near(dot(zero.depth,quarter.depth),0);
}
{
 assert.equal(sectionFrameBasis([0,0,0],[0,0,0],0),null);
 assert.equal(sectionFrameBasis([0,0,0],[1,0,0],NaN),null);
 assert.equal(sectionFrameBasis([0,0],[1,0,0],0),null);
}

{
 const start=[-3.25,2.5,7.75],end=[4.5,11.25,-1.5];
 const base=checkFrame(start,end,0);
 for(const angle of [-135,-45,30,90,180,271]){
  const rotated=checkFrame(start,end,angle);
  near(dot(rotated.tangent,base.tangent),1);
  near(dot(rotated.width,rotated.depth),0);
  near(dot(rotated.width,base.width)**2+dot(rotated.width,base.depth)**2,1);
  near(dot(rotated.depth,base.width)**2+dot(rotated.depth,base.depth)**2,1);
  const expectedWidth=base.width.map((v,i)=>v*Math.cos(angle*Math.PI/180)+base.depth[i]*Math.sin(angle*Math.PI/180));
  for(let i=0;i<3;i++)near(rotated.width[i],expectedWidth[i]);
 }
}

{
 const start=[-3.25,2.5,7.75],end=[4.5,11.25,-1.5];
 const zero=checkFrame(start,end,0),fullTurn=checkFrame(start,end,360);
 for(let i=0;i<3;i++){near(zero.width[i],fullTurn.width[i]);near(zero.depth[i],fullTurn.depth[i]);}
}
console.log("Greenhouse 3D local section orientation tests passed.");
