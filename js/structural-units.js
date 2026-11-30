/* SAHROUD structural units — explicit dimensional parsing; no silent unit guessing. */
(function(root){
 "use strict";
 const UNITS={
  "N":{dimension:"force",factor:1,si:"N"},
  "kN":{dimension:"force",factor:1000,si:"N"},
  "MN":{dimension:"force",factor:1e6,si:"N"},
  "kgf":{dimension:"force",factor:9.80665,si:"N"},
  "N/m":{dimension:"line-load",factor:1,si:"N/m"},
  "kN/m":{dimension:"line-load",factor:1000,si:"N/m"},
  "kgf/m":{dimension:"line-load",factor:9.80665,si:"N/m"},
  "N/m2":{dimension:"area-load",factor:1,si:"N/m²"},
  "kN/m2":{dimension:"area-load",factor:1000,si:"N/m²"},
  "Pa":{dimension:"area-load",factor:1,si:"N/m²"},
  "kPa":{dimension:"area-load",factor:1000,si:"N/m²"},
  "MPa":{dimension:"area-load",factor:1e6,si:"N/m²"},
  "N/mm2":{dimension:"area-load",factor:1e6,si:"N/m²"},
  "kgf/m2":{dimension:"area-load",factor:9.80665,si:"N/m²"},
  "kg/m2":{dimension:"mass-area",factor:1,si:"kg/m²"},
  "kg/m":{dimension:"mass-line",factor:1,si:"kg/m"},
  "kg":{dimension:"mass",factor:1,si:"kg"},
  "mm":{dimension:"length",factor:.001,si:"m"},
  "cm":{dimension:"length",factor:.01,si:"m"},
  "m":{dimension:"length",factor:1,si:"m"}
 };
 function normalize(unit){
  return String(unit??"").trim().replace(/²/g,"2").replace(/³/g,"3").replace(/·/g,"").replace(/\s+/g,"").replace(/\\/g,"/");
 }
 function parse(unit){
  const key=normalize(unit),entry=UNITS[key];
  return entry?{unit:key,dimension:entry.dimension,factorToSI:entry.factor,siUnit:entry.si}:null;
 }
 function convert(value,from,to){
  const n=Number(value),a=parse(from),b=parse(to);
  if(!Number.isFinite(n)||!a||!b||a.dimension!==b.dimension) return null;
  return n*a.factorToSI/b.factorToSI;
 }
 function validateLoadRecord(record,expectedDimension){
  if(!record||!Number.isFinite(Number(record.value)))return {ok:false,reason:"مقدار بار عددی و متناهی نیست.",parsedUnit:null};
  const parsed=parse(record.unit);
  if(!parsed)return {ok:false,reason:"واحد ناشناخته است؛ آن را با نماد استاندارد ثبت کنید.",parsedUnit:null};
  if(expectedDimension&&parsed.dimension!==expectedDimension)return {ok:false,reason:"بعد فیزیکی واحد با نوع ورودی مورد انتظار سازگار نیست.",parsedUnit:parsed};
  return {ok:true,reason:"واحد از نظر بعد فیزیکی قابل شناسایی است؛ صحت مقدار و منبع جداگانه باید بررسی شود.",parsedUnit:parsed};
 }
 const api={normalize,parse,convert,validateLoadRecord};
 root.SAHROUDStructuralUnits=api;
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
