"use strict";
const assert=require("node:assert/strict");
const u=require("../js/structural-units.js");
assert.equal(u.parse("kN/m²").dimension,"area-load");
assert.equal(u.parse("kN/m^2"),null,"caret notation is deliberately not silently interpreted");
assert.equal(u.parse("kg/m²").dimension,"mass-area","mass per area is not force per area");
assert.equal(u.parse("unknown"),null);
assert.ok(Math.abs(u.convert(1,"kN/m²","Pa")-1000)<1e-12);
assert.ok(Math.abs(u.convert("1","kN/m²","Pa")-1000)<1e-12,"nonempty numeric strings remain supported");
assert.equal(u.parse("MPa").dimension,"stress");
assert.ok(Math.abs(u.convert(1,"MPa","N/mm2")-1)<1e-12);
assert.equal(u.convert(1,"MPa","kN/m²"),null,"stress and surface pressure categories are not interchanged");
assert.ok(Math.abs(u.convert(1,"kgf/m²","Pa")-9.80665)<1e-12);
assert.ok(Math.abs(u.convert(1,"kN","N")-1000)<1e-12);
assert.ok(Math.abs(u.convert(1,"kN/m","N/m")-1000)<1e-12);
assert.equal(u.convert(1,"kg/m²","kN/m²"),null,"mass-area must not be converted to force-area without gravity assumptions");
assert.equal(u.convert(1,"kN","kN/m²"),null,"different dimensions cannot be converted");
assert.equal(u.validateLoadRecord({value:2,unit:"kN/m²"},"area-load").ok,true);
assert.equal(u.validateLoadRecord({value:"2",unit:"kN/m²"},"area-load").ok,true,"numeric strings remain supported");
assert.equal(u.validateLoadRecord({value:2,unit:"kg/m²"},"area-load").ok,false);
assert.equal(u.validateLoadRecord({value:2,unit:"kN"},"area-load").ok,false);
assert.equal(u.validateLoadRecord({value:"x",unit:"kN/m²"},"area-load").ok,false);
for(const invalid of [null,undefined,true,false,[],{}, "","   ","\t",NaN,Infinity,-Infinity]){
 assert.equal(u.convert(invalid,"kN","N"),null,`conversion rejects invalid numeric input: ${String(invalid)}`);
 assert.equal(u.validateLoadRecord({value:invalid,unit:"kN/m²"},"area-load").ok,false,`load record rejects invalid numeric input: ${String(invalid)}`);
}
console.log("PASS: structural unit parsing, dimensional compatibility, explicit SI conversions and strict numeric inputs");

// Keep this regression suite independent of browser globals.
