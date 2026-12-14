"use strict";
const assert=require("node:assert/strict");
const {buildTransversePrattTruss}=require("../js/greenhouse-transverse-truss.js");
const {buildTransversePrattTakeoff}=require("../js/greenhouse-transverse-truss-takeoff.js");
const truss=buildTransversePrattTruss({width:12,eaveHeight:5,rise:2.4,panels:4});
const result=buildTransversePrattTakeoff({truss,frames:11,bays:2,sections:{
 topChord:{profileName:"Rafter-X",manualMass:8},
 bottomChord:{profileName:"Tie-Y",catalogMass:6},
 verticals:{profileName:"",manualMass:null,catalogMass:null},
 diagonals:{profileName:"Brace-Z",manualMass:4}
}});
assert.equal(result.repetitions,22);
assert.equal(result.members.find(m=>m.key==="topChord").count,88);
assert.equal(result.members.find(m=>m.key==="bottomChord").count,88);
assert.equal(result.members.find(m=>m.key==="verticals").count,66);
assert.equal(result.members.find(m=>m.key==="diagonals").count,88);
assert.ok(result.members.find(m=>m.key==="topChord").totalLength>0);
assert.equal(result.members.find(m=>m.key==="bottomChord").massSource,"section-bank");
assert.equal(result.members.find(m=>m.key==="verticals").weight,null);
assert.equal(result.weight,null);
assert.throws(()=>buildTransversePrattTakeoff({truss,frames:1,bays:2}),/نامعتبر/);
console.log("Transverse Pratt takeoff tests passed.");
