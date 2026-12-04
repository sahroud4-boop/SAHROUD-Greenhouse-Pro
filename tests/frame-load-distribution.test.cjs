"use strict";
const assert=require("node:assert/strict");
const {surfacePressureToMemberLoad:convert}=require("../js/frame-load-distribution.js");
const near=(a,b,t=1e-10)=>assert.ok(Math.abs(a-b)<=t*Math.max(1,Math.abs(a),Math.abs(b)),a+" != "+b);
const vertical=convert({pressureKPa:1,tributaryWidthM:5,start:{x:0,y:0},end:{x:3000,y:4000},mode:"vertical-horizontal-projection"});
assert.ok(vertical);
near(vertical.lengthMm,5000);
near(vertical.global.qy,-3);
near(vertical.local.qx,-2.4);
near(vertical.local.qy,-1.8);
near(vertical.resultantN.fy,-15000);
const left=convert({pressureKPa:2,tributaryWidthM:4,start:{x:0,y:0},end:{x:3000,y:4000},mode:"normal-inward"});
const right=convert({pressureKPa:2,tributaryWidthM:4,start:{x:3000,y:4000},end:{x:6000,y:0},mode:"normal-inward"});
near(Math.hypot(left.global.qx,left.global.qy),8);
near(Math.hypot(right.global.qx,right.global.qy),8);
near(left.local.qy,-8);near(right.local.qy,-8);
const wall=convert({pressureKPa:1.5,tributaryWidthM:5,start:{x:0,y:0},end:{x:0,y:5000},mode:"global-x"});
near(wall.local.qx,0);near(wall.local.qy,-7.5);near(wall.resultantN.fx,37500);
const suction=convert({pressureKPa:-1,tributaryWidthM:5,start:{x:0,y:0},end:{x:3000,y:4000},mode:"normal-inward"});
near(suction.local.qy,5);
for(const bad of [null,{}, {pressureKPa:1,tributaryWidthM:0,start:{x:0,y:0},end:{x:1,y:0},mode:"global-x"},{pressureKPa:1,tributaryWidthM:1,start:{x:0,y:0},end:{x:0,y:0},mode:"global-x"},{pressureKPa:1,tributaryWidthM:1,start:{x:0,y:0},end:{x:1,y:0},mode:"unknown"}]) assert.equal(convert(bad),null);
for(const bad of [
 {pressureKPa:"",tributaryWidthM:2,start:{x:0,y:0},end:{x:1,y:0},mode:"global-x"},
 {pressureKPa:null,tributaryWidthM:2,start:{x:0,y:0},end:{x:1,y:0},mode:"global-x"},
 {pressureKPa:1,tributaryWidthM:"",start:{x:0,y:0},end:{x:1,y:0},mode:"global-x"},
 {pressureKPa:1,tributaryWidthM:2,start:{x:"",y:0},end:{x:1,y:0},mode:"global-x"},
 {pressureKPa:1,tributaryWidthM:2,start:{x:0,y:0},end:{x:1,y:null},mode:"global-x"}
]) assert.equal(convert(bad),null);
for (const badValue of [true,false,[],[1],{},null,"   "]) {
 assert.equal(convert({pressureKPa:badValue,tributaryWidthM:2,start:{x:0,y:0},end:{x:1000,y:0},mode:"global-x"}),null,"invalid pressure rejected");
 assert.equal(convert({pressureKPa:1,tributaryWidthM:badValue,start:{x:0,y:0},end:{x:1000,y:0},mode:"global-x"}),null,"invalid tributary width rejected");
 assert.equal(convert({pressureKPa:1,tributaryWidthM:2,start:{x:badValue,y:0},end:{x:1000,y:0},mode:"global-x"}),null,"invalid node coordinate rejected");
 assert.equal(convert({pressureKPa:1,tributaryWidthM:2,start:{x:0,y:0},end:{x:1000,y:badValue},mode:"global-x"}),null,"invalid node coordinate rejected");
}
const numericStrings=convert({pressureKPa:"1.5",tributaryWidthM:"2",start:{x:"0",y:"0"},end:{x:"1000",y:"0"},mode:"global-x"});
assert.ok(numericStrings,"non-empty numeric strings remain supported");
console.log("PASS: area pressure conversion, load projections, inward normal, suction, resultant, and strict numeric validation");
