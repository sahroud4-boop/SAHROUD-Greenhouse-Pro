"use strict";
const assert=require("node:assert/strict");
const {auditLongitudinalTrussModel}=require("../js/greenhouse-longitudinal-truss-audit.js");
function fixture(frameYs=[0,5,10,15,20],stationY=[0,5000,10000,15000,20000],selected=[1,4],force=100){
 const g={bays:1,bayWidth:12,length:20,height:5,ridge:2.4,columnEmbedment:.15};
 const bays=g.bays,nps=2*(bays+1)+bays,nodes=[],elements=[],restraints=[],loads=[];
 const base=[],eave=[],ridge=[];
 const addNode=(x,y,z)=>{const id=nodes.length;nodes.push({x,y,z});return id};
 for(let si=0;si<stationY.length;si++){base[si]=[];eave[si]=[];ridge[si]=[];for(let j=0;j<=bays;j++){base[si][j]=addNode(j*g.bayWidth*1000,stationY[si],-g.columnEmbedment*1000);eave[si][j]=addNode(j*g.bayWidth*1000,stationY[si],g.height*1000)}for(let j=0;j<bays;j++)ridge[si][j]=addNode((j+.5)*g.bayWidth*1000,stationY[si],(g.height+g.ridge)*1000)}
 const add=(i,j,id,kind,role)=>elements.push({id,i,j,kind,sectionRole:role,A:1000,E:200000,Fy:250,profile:"TEST"});
 for(let si=0;si<stationY.length;si++){
  for(let j=0;j<=bays;j++){add(base[si][j],eave[si][j],"ستون محیطی "+(j+1)+" - مقطع "+(si+1),"ستون/تکیه‌گاه محیطی","columns");if(j<bays)add(base[si][j],base[si][j+1],"کلاف پای عرضی "+(j+1)+" - مقطع "+(si+1),"کلاف عرضی مفهومی","ties")}
  for(let j=0;j<bays;j++){add(eave[si][j],ridge[si][j],"رفتر چپ دهانه "+(j+1)+" - مقطع "+(si+1),"رفتر عرضی محوری","rafters");add(ridge[si][j],eave[si][j+1],"رفتر راست دهانه "+(j+1)+" - مقطع "+(si+1),"رفتر عرضی محوری","rafters");add(base[si][j],ridge[si][j],"قطری عرضی معادل چپ دهانه "+(j+1)+" - مقطع "+(si+1),"قطری عرضی معادل","ties");add(base[si][j+1],ridge[si][j],"قطری عرضی معادل راست دهانه "+(j+1)+" - مقطع "+(si+1),"قطری عرضی معادل","ties")}
 }
 for(let si=0;si<stationY.length-1;si++){for(let j=0;j<=bays;j++){add(base[si][j],base[si+1][j],"ریل پای طولی "+(j+1)+" - پنل "+(si+1),"ریل طولی","longitudinal");add(eave[si][j],eave[si+1][j],"تیر لبه طولی "+(j+1)+" - پنل "+(si+1),"تیر لبه طولی","longitudinal")}for(let j=0;j<bays;j++)add(ridge[si][j],ridge[si+1][j],"تیر تاج طولی "+(j+1)+" - پنل "+(si+1),"تیر تاج طولی","longitudinal")}
 const mapping=selected.map(bay=>{const mid=(frameYs[bay-1]+frameYs[bay])/2;let panel=0,best=Infinity;for(let i=0;i<stationY.length-1;i++){const d=Math.abs(mid-(stationY[i]+stationY[i+1])/2/1000);if(d<best){best=d;panel=i}}return {bay,y0:frameYs[bay-1],y1:frameYs[bay],representativePanel:panel}});
 const panels=[...new Set(mapping.map(x=>x.representativePanel))].sort((a,b)=>a-b);
 for(const si of panels){for(const j of [0,bays]){add(base[si][j],eave[si+1][j],"مهاربند X دیوار جانبی A "+j+" پنل "+(si+1),"مهاربند دیوار جانبی","braces");add(eave[si][j],base[si+1][j],"مهاربند X دیوار جانبی B "+j+" پنل "+(si+1),"مهاربند دیوار جانبی","braces")}for(let j=0;j<bays;j++){add(eave[si][j],ridge[si+1][j],"مهاربند سقف چپ A دهانه "+(j+1)+" پنل "+(si+1),"مهاربند سقفی","braces");add(ridge[si][j],eave[si+1][j],"مهاربند سقف چپ B دهانه "+(j+1)+" پنل "+(si+1),"مهاربند سقفی","braces");add(ridge[si][j],eave[si+1][j+1],"مهاربند سقف راست A دهانه "+(j+1)+" پنل "+(si+1),"مهاربند سقفی","braces");add(eave[si][j+1],ridge[si+1][j],"مهاربند سقف راست B دهانه "+(j+1)+" پنل "+(si+1),"مهاربند سقفی","braces")}}
 for(let si=0;si<stationY.length;si++)for(let j=0;j<=bays;j++)restraints.push({node:base[si][j],dofs:[true,si===0||si===stationY.length-1,true]});
 const top=[...eave[0],...ridge[0]],totalN=force*1000,per=totalN/top.length;for(const node of top)loads.push({node,fx:0,fy:per,fz:0});
 const model={modelType:"idealized-3D-axial-longitudinal-bracing",nodes,elements,restraints,loads,stationY_mm:stationY,bracedPanels:panels,generationInputs:{bracingBays:selected,bracingPanelMap:mapping},loadDistribution:{totalN,perNodeN:per,resultantN:totalN,nodeCount:top.length,distribution:"equal"}};
 return {model,input:{geometry:g,frameYs,selectedBracingBays:selected,forceKN:force}};
}
{
 const f=fixture(),r=auditLongitudinalTrussModel(f.model,f.input);
 assert.equal(r.ok,true,r.errors.join("; "));
 assert.equal(r.checked.braceMembers,16);
 assert.equal(r.checked.sharedLayoutBraceMembers,16);
 assert.equal(r.checked.appliedResultant.fy,100000);
}
{
 const f=fixture();f.model.nodes[0].z=0;
 const r=auditLongitudinalTrussModel(f.model,f.input);
 assert.equal(r.ok,false);assert.ok(r.errors.some(x=>x.includes("پای ستون")));
}
{
 const f=fixture();f.model.elements.find(x=>x.sectionRole==="braces").j=0;
 const r=auditLongitudinalTrussModel(f.model,f.input);
 assert.equal(r.ok,false);assert.ok(r.errors.some(x=>x.includes("اتصال گره")));
}
{
 const f=fixture();f.model.loads[0].fy+=10;
 const r=auditLongitudinalTrussModel(f.model,f.input);
 assert.equal(r.ok,false);assert.ok(r.errors.some(x=>x.includes("بار گره‌ای")||x.includes("برآیند")));
}
{
 const f=fixture();f.model.restraints[0].dofs=[false,true,false];
 const r=auditLongitudinalTrussModel(f.model,f.input);
 assert.equal(r.ok,false);assert.ok(r.errors.some(x=>x.includes("قیود پایه")));
}
{
 const f=fixture([0,2.5,5,7.5,10,12.5,15,17.5,20],[0,5000,10000,15000,20000],[1,8]);
 const r=auditLongitudinalTrussModel(f.model,f.input);
 assert.equal(r.ok,true,r.errors.join("; "));
 assert.ok(r.warnings.some(x=>x.includes("تقریب هندسی")));
}
console.log("Longitudinal 3D truss/load-path integrity regression tests passed (6 scenarios).");
