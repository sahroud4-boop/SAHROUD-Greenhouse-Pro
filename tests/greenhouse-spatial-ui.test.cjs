"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");

function element(tag){return {tag,style:{},children:[],attributes:{},classList:{toggle(){}},appendChild(child){this.children.push(child);return child},replaceChildren(...children){this.children=children;this.child=children[0]},setAttribute(k,v){this.attributes[k]=v},addEventListener(name,fn){this["on"+name]=fn},textContent:"",value:""}}
const elements={
 spatialAnalysisStatus:{textContent:"",classList:{toggle(){}}},
 spatialAnalysisOutput:{replaceChildren(...children){this.children=children;this.child=children[0]}},
 spatialSectionsJson:{value:"{}"},
 spatialLoadsJson:{value:"{}"}
};
const context={
 document:{
  getElementById(id){return elements[id]||null},
  createElement(tag){return element(tag)},
  createElementNS(ns,tag){return element(tag)}
 },
 calculateGeometry(){return {frameYs:[0,6,12,18,20]}},
 geometryParams(){return {length:20,spacing:6,bays:1,bayWidth:12,height:5,ridge:2.4,columnEmbedment:.65,transverseTrussPanels:4}},
 getSelectedBracingBays(){return []},
 SAHROUDGreenhouseSpatialIntegration:{
  buildAndAnalyze(input){
   assert.deepEqual(Array.from(input.geometry.frameStationsM),[0,6,12,18,20]);
   assert.equal(input.geometry.eaveHeightM,5);
   assert.equal(input.geometry.ridgeHeightM,7.4,"roof rise must be added to eaves to obtain absolute ridge elevation");
   return {
    model:{modelType:"fixture",elements:[{id:"COLUMN-1",type:"frame3d",role:"column",sectionKey:"column"},{id:"WEB-1",type:"truss3d",role:"transverse-web",sectionKey:"web"}],sectionCatalog:{column:{A:6000,E:200000},web:{A:800,E:200000}}},
    topology:{nodes:10,elements:12,frame3d:4,truss3d:8},
    checks:{designApproval:false},
    analysis:{
     displacements:[
      {dof:"ux_mm",value:1.5},
      {dof:"uy_mm",value:-3},
      {dof:"uz_mm",value:2},
      {dof:"rx_rad",value:0.25},
      {dof:"ry_rad",value:4.5},
      {dof:"rz_rad",value:-0.1}
     ],
     members:[
      {type:"frame3d",axial_N:900000},
      {type:"truss3d",axial_N:-4200}
     ],
     equilibrium:{passed:true}
    }
   };
  }
 }
};
context.globalThis=context;
context.SAHROUDGreenhouseSpatialTakeoff={buildSpatialModelTakeoff(model){assert.equal(model.elements.length,2);return {source:"spatial-model-elements",elementCount:2,totalLengthM:5,totalWeightKg:null,weightStatus:"incomplete-unit-mass-data",missingMassSections:["column"],members:[{sectionKey:"column",count:1,totalLengthM:5,massPerM:null,weightKg:null}]}}};
context.SAHROUDFrameMemberForceDiagrams={analyzeForceDiagrams(){return [{id:"COLUMN-1",length_mm:5000,points:[{N_N:0,Vy_N:1,Vz_N:2,My_Nmm:3,Mz_Nmm:4},{N_N:0,Vy_N:0,Vz_N:0,My_Nmm:0,Mz_Nmm:0}],extrema:Object.fromEntries(["N_N","Vy_N","Vz_N","My_Nmm","Mz_Nmm"].map(k=>[k,{min:{value:0,x_mm:0},max:{value:1,x_mm:0}}]))}]}};
vm.runInNewContext(fs.readFileSync("js/greenhouse-spatial-ui.js","utf8"),context);
context.runGreenhouseSpatialAnalysis();
const output=JSON.parse(elements.spatialAnalysisOutput.child.textContent);
assert.deepEqual(Array.from(context.validateSpatialFrameStations([0,5,10,15,20],5).intervals),[5,5,5,5]);
assert.deepEqual(Array.from(context.validateSpatialFrameStations([0,6,12,18,20],6).intervals),[6,6,6,2]);
assert.equal(context.validateSpatialFrameStations([0,6,12,18,20],6).hasIrregularBay,true);
assert.throws(()=>context.validateSpatialFrameStations([0,5,4],5),/صعودی/);
assert.equal(output.maxDisplacementComponent_mm,3,"rotations in radians must not be mixed with translations in mm");
assert.equal(output.maxTrussAxialForce_kN,4.2,"only axial truss-member forces belong in the truss force summary");
assert.equal(output.frameMemberForceDiagrams,1,"frame force diagrams must be included in the analysis summary");
assert.equal(output.quantityTakeoff.elementCount,2,"model-derived takeoff must be included in the spatial analysis report");
assert.equal(output.quantityTakeoff.totalWeightKg,null,"steel weight must remain unavailable without documented unit mass");
assert.equal(elements.spatialAnalysisOutput.children.length,2,"analysis summary and interactive diagram panel must both render");
assert.equal(elements.spatialAnalysisOutput.children[1].children[2].id,"spatialForceDiagramMember");
const sectionTable=elements.spatialAnalysisOutput.children[1].children[4];
assert.equal(sectionTable.id,"spatialSectionAssignments","section assignment audit must render");
assert.equal(sectionTable.children[1].children.length,2,"each model member must retain its section-family assignment");
assert.equal(sectionTable.children[1].children[0].children[2].textContent,"column");
assert.equal(sectionTable.children[1].children[0].children[5].textContent,"خواص پایه ثبت‌شده");
assert.equal(context.selectSpatialForceDiagramMember("COLUMN-1"),true,"picking a 3D frame member must select its force diagram");
assert.equal(context.SAHROUDSpatialSelectedMemberId,"COLUMN-1");
assert.equal(elements.spatialAnalysisOutput.children[1].children[2].value,"COLUMN-1");
const criticalTable=elements.spatialAnalysisOutput.children[1].children[6];
assert.equal(criticalTable.id,"spatialCriticalMembers","critical force envelope table must render beside the diagram selector");
assert.equal(criticalTable.children[1].children.length,5,"one governing member row must be shown for N, Vy, Vz, My and Mz");
criticalTable.children[1].children[0].children[4].children[0].onclick();
assert.equal(context.SAHROUDSpatialSelectedMemberId,"COLUMN-1","critical-member action must focus the selected member");
assert.equal(context.selectSpatialForceDiagramMember("UNKNOWN-MEMBER"),false,"unknown model members must not change the diagram selection");
assert.equal(elements.spatialAnalysisStatus.classList!==undefined,true);
context.SAHROUDGreenhouseSpatialModel={buildGreenhouseSpatialModel(input){return {model:{modelType:"fixture",nodes:[{x:0,y:0,z:0}],elements:[{id:"COLUMN-1",type:"frame3d",role:"column",sectionKey:"column"},{id:"WEB-1",type:"truss3d",role:"transverse-web",sectionKey:"web"}],loads:[],memberLoads:[],sectionCatalog:{column:{A:6000,E:200000},web:{A:800,E:200000}}},topology:{nodes:10,elements:12,frame3d:4,truss3d:8},longitudinal:{},checks:{designApproval:false}}}};
context.SAHROUDGreenhouseLoadCombinations={buildSpatialLoadCombinations(model,definitions){assert.equal(definitions.length,2);return definitions.map(def=>({id:def.id,title:def.title||def.id,factors:def.factors,model:{...model,loads:[],memberLoads:[]}}))}};
context.SAHROUDFrameTruss3D={analyzeFrameTruss3D(model){return {displacements:[{node:1,dof:"ux_mm",value:2},{node:1,dof:"rx_rad",value:9}],members:[{type:"truss3d",axial_N:5000}],equilibrium:{passed:true}}}};
elements.spatialCombinationsJson={value:JSON.stringify([{id:"ULS-A",factors:{G:1.2,W:1.0}},{id:"ULS-B",factors:{G:1.0,W:1.5}}])};
context.runGreenhouseSpatialAnalysis();
const comboOutput=JSON.parse(elements.spatialAnalysisOutput.children[0].textContent);
assert.equal(comboOutput.loadCombinationResults.length,2,"every explicit spatial load combination must be analyzed");
assert.equal(comboOutput.loadCombinationResults[0].id,"ULS-A");
assert.equal(comboOutput.checks.loadCombinationsCompleted,true);
assert.equal(comboOutput.maxDisplacementComponent_mm,2,"combined spatial output must keep translation units separate from rotations");
assert.equal(context.SAHROUDSpatialViewState?.lastResult?.loadCombinationResults?.length??context.SAHROUDGreenhouseSpatialViewState.lastResult.loadCombinationResults.length,2);
console.log("Greenhouse spatial UI load-combination and takeoff regression tests passed.");
