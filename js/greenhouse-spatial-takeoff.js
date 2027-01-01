(function(root){
"use strict";
function positive(value,label){
 const n=Number(value);
 if(!Number.isFinite(n)||n<=0)throw new RangeError(label+" باید مثبت و متناهی باشد.");
 return n;
}
function buildSpatialModelTakeoff(model,options){
 if(!model||!Array.isArray(model.nodes)||!Array.isArray(model.elements)||!model.sectionCatalog)throw new TypeError("مدل فضایی معتبر برای متره الزامی است.");
 const opts=options||{},massMap=opts.massPerMBySectionKey||{};
 if(!massMap||typeof massMap!=="object"||Array.isArray(massMap))throw new TypeError("جدول وزن واحد طول مقاطع نامعتبر است.");
 const nodes=model.nodes,elements=model.elements,ids=new Set(),groups=new Map();
 let totalLengthM=0;
 for(let index=0;index<elements.length;index++){
  const el=elements[index],id=String(el&&el.id||"");
  if(!id)throw new TypeError("هر عضو مدل فضایی باید شناسه پایدار داشته باشد.");
  if(ids.has(id))throw new Error("شناسه عضو تکراری در متره فضایی: "+id);
  ids.add(id);
  if(!Number.isInteger(el.i)||!Number.isInteger(el.j)||el.i<0||el.j<0||el.i>=nodes.length||el.j>=nodes.length||el.i===el.j)throw new RangeError("اتصال عضو برای متره فضایی نامعتبر است: "+id);
  const a=nodes[el.i],b=nodes[el.j],coords=[a.x,a.y,a.z,b.x,b.y,b.z].map(Number);
  if(!coords.every(Number.isFinite))throw new TypeError("مختصات عضو برای متره باید متناهی باشد: "+id);
  const lengthM=Math.hypot(b.x-a.x,b.y-a.y,b.z-a.z)/1000;
  if(!(lengthM>0&&Number.isFinite(lengthM)))throw new RangeError("طول عضو برای متره باید مثبت باشد: "+id);
  const sectionKey=String(el.sectionKey||"");
  if(!sectionKey)throw new TypeError("کلید مقطع عضو برای ردیابی متره الزامی است: "+id);
  const role=String(el.role||el.type||"unspecified"),type=String(el.type||"unspecified"),segment=String(el.segment||"");
  const key=[sectionKey,role,type,segment].join("|");
  if(!groups.has(key)){
   const catalog=model.sectionCatalog[sectionKey]||{};
   const rawMass=massMap[sectionKey]??catalog.massPerM??catalog.unitMassKgPerM;
   const massPerM=rawMass===undefined||rawMass===null||rawMass===""?null:positive(rawMass,"وزن واحد طول "+sectionKey);
   groups.set(key,{key,sectionKey,role,type,segment,profile:el.section||catalog.section||null,massPerM,count:0,totalLengthM:0,memberIds:[]});
  }
  const group=groups.get(key);
  group.count++;group.totalLengthM+=lengthM;group.memberIds.push(id);totalLengthM+=lengthM;
 }
 const members=Array.from(groups.values()).map(group=>({...group,unitLengthM:group.count?group.totalLengthM/group.count:0,weightKg:group.massPerM===null?null:group.totalLengthM*group.massPerM}));
 const missingMassSections=Array.from(new Set(members.filter(m=>m.massPerM===null).map(m=>m.sectionKey)));
 const totalWeightKg=missingMassSections.length?null:members.reduce((sum,m)=>sum+m.weightKg,0);
 return {
  source:"spatial-model-elements",
  units:{coordinates:"mm",length:"m",massPerLength:"kg/m",weight:"kg"},
  elementCount:elements.length,
  groupedMemberCount:members.reduce((sum,m)=>sum+m.count,0),
  totalLengthM,
  members,
  missingMassSections,
  totalWeightKg,
  weightStatus:totalWeightKg===null?"incomplete-unit-mass-data":"calculated-from-explicit-unit-mass",
  duplicateCountingCheck:{passed:ids.size===elements.length&&members.reduce((sum,m)=>sum+m.memberIds.length,0)===elements.length,uniqueElementIds:ids.size,groupedElementIds:members.reduce((sum,m)=>sum+m.memberIds.length,0)},
  engineeringScope:"quantity takeoff only; excludes fabrication allowances, laps, waste, connection plates, bolts, and unmodeled accessories"
 };
}
const api={buildSpatialModelTakeoff};
root.SAHROUDGreenhouseSpatialTakeoff=api;
if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
