"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {buildMemberSpecs}=require("../js/greenhouse-member-specs.js");
const {buildGreenhouseMemberTakeoff}=require("../js/greenhouse-member-takeoff.js");
const bank={
 columns:{name:"C-200",shape:"i",depth:200,flangeWidth:100,webThickness:6,flangeThickness:8,area:2800,Fy:235,E:200000,Ix:18e6,Iy:4e6,Wx:180e3,Wy:80e3,sectionRotationDeg:0,mass:22.0},
 rafters:{name:"R-160",shape:"rhs",depth:160,flangeWidth:80,webThickness:4,flangeThickness:4,area:1800,Fy:275,E:200000,Ix:8e6,Iy:3e6,Wx:100e3,Wy:55e3,sectionRotationDeg:90,mass:14.2},
 eaves:{name:"E-120",shape:"rhs",depth:120,flangeWidth:60,webThickness:3,flangeThickness:3,area:1000,Fy:235,E:200000,Ix:2e6,Iy:1e6,Wx:35e3,Wy:20e3,sectionRotationDeg:0,mass:7.8},
 ridges:{name:"G-100",shape:"chs",depth:100,webThickness:4,area:1200,Fy:235,E:200000,Ix:1.2e6,Iy:1.2e6,Wx:24e3,Wy:24e3,sectionRotationDeg:0,mass:9.4},
 purlins:{name:"P-80",shape:"channel",depth:80,flangeWidth:40,webThickness:2.5,flangeThickness:3,area:650,Fy:235,E:200000,Ix:0.6e6,Iy:0.2e6,Wx:15e3,Wy:8e3,sectionRotationDeg:0,mass:5.1},
 braces:{name:"B-40",shape:"angle",depth:40,flangeWidth:40,webThickness:4,flangeThickness:4,area:300,Fy:235,E:200000,Ix:0.08e6,Iy:0.08e6,Wx:4e3,Wy:4e3,sectionRotationDeg:0,mass:2.4}
};
const input={};
for(const [key,item] of Object.entries(bank))input[key]={profileName:item.name,profile:item,enteredMass:null};
input.columns.enteredMass="24.5";
input.braces={profileName:"",profile:null,enteredMass:""};
const specs=buildMemberSpecs(input);
assert.equal(specs.columns.massPerM,24.5);
assert.equal(specs.columns.massSource,"manual");
assert.equal(specs.columns.section.shape,"i");
assert.equal(specs.columns.section.depth,200);
assert.equal(specs.columns.section.Ix,18e6);
assert.equal(specs.columns.section.Iy,4e6);
assert.equal(specs.columns.section.sectionRotationDeg,0);
assert.equal(specs.rafters.massPerM,14.2);
assert.equal(specs.rafters.massSource,"section-bank");
assert.equal(specs.rafters.section.sectionRotationDeg,90);
assert.equal(specs.rafters.section.shape,"rhs");
assert.equal(specs.eaves.massPerM,7.8);
assert.equal(specs.ridges.massPerM,9.4);
assert.equal(specs.purlins.massPerM,5.1);
assert.equal(specs.braces.massPerM,null);
assert.equal(specs.braces.section,null);
assert.throws(()=>buildMemberSpecs({...input,columns:{...input.columns,profileName:"wrong"}}),/یکسان نیست/);
const takeoff=buildGreenhouseMemberTakeoff({
 geometry:{bays:1,bayWidth:12,ridge:2.4,length:20,height:5,columnEmbedment:.15,memberSpecs:specs,mass:0,bracingMass:0},
 frames:2,slopeLength:Math.hypot(6,2.4),braceIntervals:[],longitudinalBays:1
});
const weightByRole=Object.fromEntries(takeoff.members.map(row=>[row.key,row.weight]));
assert.equal(weightByRole.columns,takeoff.members.find(x=>x.key==="columns").totalLength*24.5);
assert.equal(weightByRole.rafters,takeoff.members.find(x=>x.key==="rafters").totalLength*14.2);
assert.equal(weightByRole.eaves,takeoff.members.find(x=>x.key==="eaves").totalLength*7.8);
assert.equal(weightByRole.ridges,takeoff.members.find(x=>x.key==="ridges").totalLength*9.4);
assert.equal(weightByRole.purlins,takeoff.members.find(x=>x.key==="purlins").totalLength*5.1);
assert.equal(takeoff.members.find(x=>x.key==="braces").totalLength,0);
assert.equal(weightByRole.braces,null);

// Runtime wiring regression: the browser page must load the member-specs global before the app script executes.
const appHtml=fs.readFileSync(path.join(__dirname,"..","index.html"),"utf8");
const specsTag=appHtml.indexOf('<script src="js/greenhouse-member-specs.js"></script>');
const appScriptMatch=/<script>\s*"use strict";/.exec(appHtml);
const appScript=appScriptMatch?.index??-1;
assert.ok(specsTag>=0,"index.html must load greenhouse-member-specs.js");
assert.ok(appScript>specsTag,"member specs module must load before the inline app script");
const showPageStart=appHtml.indexOf("function showPage(id){");
const showPageEnd=appHtml.indexOf("\n",showPageStart);
const showPageSource=appHtml.slice(showPageStart,showPageEnd);
assert.ok(showPageSource.includes('if(id==="geometry")')&&showPageSource.includes("drawModel(geomResult)"),"returning to geometry page must redraw the hidden model canvas");
assert.ok(showPageSource.includes('drawGreenhouseTrussSchematic($("trussSchematic")'),"returning to geometry page must redraw the greenhouse truss schematic");

console.log("Greenhouse member bank-to-geometry/takeoff synchronization tests passed.");
