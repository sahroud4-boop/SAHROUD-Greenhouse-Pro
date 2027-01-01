"use strict";
const assert=require("node:assert/strict");
const {auditGeneratedFrameGeometry,auditGeneratedFrameConnections}=require("../js/greenhouse-frame-geometry-audit.js");
function fixture(bays=1,width=12000,height=5000,ridge=2400,embed=150){
 const nodes=[],elements=[];
 for(let j=0;j<=bays;j++){const x=j*width;const base=nodes.length;nodes.push({x,y:-embed});const eave=nodes.length;nodes.push({x,y:height});elements.push({id:"ستون-"+(j+1),i:base,j:eave,releases:{j:{rz:true}}});}
 for(let j=0;j<bays;j++){const ri=nodes.length;nodes.push({x:(j+.5)*width,y:height+ridge});elements.push({id:"رفتر چپ دهانه "+(j+1),i:2*j+1,j:ri,releases:{i:{rz:true}}},{id:"رفتر راست دهانه "+(j+1),i:ri,j:2*(j+1),releases:{j:{rz:true}}});}
 return {modelType:"greenhouse-generated-2D-frame",nodes,elements};
}
const geometry={bays:1,bayWidth:12,height:5,ridge:2.4,columnEmbedment:.15};
assert.equal(auditGeneratedFrameGeometry(fixture(),geometry).ok,true,"default 20×12×5 geometry and 150 mm embedment should pass");
assert.equal(auditGeneratedFrameGeometry(fixture(3),{...geometry,bays:3}).ok,true,"multi-span topology should pass");
const shifted=fixture();shifted.nodes[0].y=0;
assert.equal(auditGeneratedFrameGeometry(shifted,geometry).ok,false,"buried column length mismatch must fail");
const wrongRidge=fixture();wrongRidge.nodes[4].y+=25;
assert.equal(auditGeneratedFrameGeometry(wrongRidge,geometry).ok,false,"ridge elevation mismatch must fail");
const wrongConnectivity=fixture();wrongConnectivity.elements[2].j=3;
assert.equal(auditGeneratedFrameGeometry(wrongConnectivity,geometry).ok,false,"rafter connectivity mismatch must fail");
const connectionFixture=fixture();
assert.equal(auditGeneratedFrameConnections(connectionFixture).ok,true,"pinned eaves with continuous ridge must pass connection audit");
const missingColumnRelease=fixture();delete missingColumnRelease.elements[0].releases;
assert.equal(auditGeneratedFrameConnections(missingColumnRelease).ok,false,"column head without rotational release must fail");
const missingRafterRelease=fixture();delete missingRafterRelease.elements.find(e=>e.id==="رفتر چپ دهانه 1").releases;
assert.equal(auditGeneratedFrameConnections(missingRafterRelease).ok,false,"left rafter without eave release must fail");
const releasedRidge=fixture();releasedRidge.elements.find(e=>e.id==="رفتر چپ دهانه 1").releases.j={rz:true};
assert.equal(auditGeneratedFrameConnections(releasedRidge).ok,false,"ridge moment continuity must not be released");
const wrongRightRelease=fixture();wrongRightRelease.elements.find(e=>e.id==="رفتر راست دهانه 1").releases={i:{rz:true}};
assert.equal(auditGeneratedFrameConnections(wrongRightRelease).ok,false,"right rafter must release at the eave, not the ridge");
console.log("Greenhouse frame geometry and connection audit tests passed (10 assertions).");
