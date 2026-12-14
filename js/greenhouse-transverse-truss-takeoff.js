(function(root){
"use strict";
const ROLE_KEYS=["topChord","bottomChord","verticals","diagonals"];
const LABELS={topChord:"وتر بالایی",bottomChord:"وتر پایینی/کششی",verticals:"اعضای قائم جان",diagonals:"اعضای قطری جان"};
function positive(v){const n=Number(v);return Number.isFinite(n)&&n>0?n:null}
function buildTransversePrattTakeoff(input){
 if(!input||typeof input!=="object"||!input.truss||!input.truss.members)throw new TypeError("هندسه خرپای عرضی برای متره موجود نیست.");
 const frames=Number(input.frames),bays=Number(input.bays);
 if(!Number.isInteger(frames)||frames<2||!Number.isInteger(bays)||bays<1)throw new RangeError("تعداد قاب‌ها یا دهانه‌ها برای متره خرپا نامعتبر است.");
 const all=ROLE_KEYS.map(key=>{
  const members=input.truss.members[key];
  if(!Array.isArray(members))throw new TypeError("گروه عضو خرپا ناقص است: "+key);
  const lengths=members.map(m=>Math.hypot(Number(m.end[0])-Number(m.start[0]),Number(m.end[1])-Number(m.start[1])));
  if(lengths.some(l=>!Number.isFinite(l)||l<=0))throw new RangeError("طول عضو خرپا باید مثبت باشد: "+key);
  const repetitions=frames*bays,count=members.length*repetitions,totalLength=lengths.reduce((a,b)=>a+b,0)*repetitions;
  const spec=(input.sections||{})[key]||{},profile=String(spec.profileName||"").trim(),manual=positive(spec.manualMass),catalog=positive(spec.catalogMass),massPerM=manual??catalog;
  return {key,name:LABELS[key],profile,count,unitLength:members.length?lengths.reduce((a,b)=>a+b,0)/members.length:null,totalLength,massPerM,massSource:manual!==null?"manual":catalog!==null?"section-bank":null,weight:massPerM===null?null:totalLength*massPerM,unitMembers:members.length,perFramePerBayLength:lengths.reduce((a,b)=>a+b,0),repetitions};
 });
 const totalLength=all.reduce((a,m)=>a+m.totalLength,0),weight=all.every(m=>m.weight!==null)?all.reduce((a,m)=>a+m.weight,0):null;
 return {type:"conceptual-transverse-pratt-takeoff",frames,bays,repetitions:frames*bays,members:all,totalLength,weight,scope:"conceptual only; excluded from solver and existing steel procurement totals"};
}
const api={buildTransversePrattTakeoff,roleKeys:ROLE_KEYS.slice()};
root.SAHROUDGreenhouseTransverseTrussTakeoff=api;
if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
