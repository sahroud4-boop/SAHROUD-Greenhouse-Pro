(function(root){
 "use strict";
 function positive(value){const n=Number(value);return Number.isFinite(n)&&n>0?n:null}
 function resolveOne(role,profile,manual){
  const label=role==="columns"?"ستون":"رفتر";
  if(profile){
   const A=positive(profile.A),E=positive(profile.E),I=positive(profile.I),W=positive(profile.W),Fy=positive(profile.Fy);
   if([A,E,I,W,Fy].some(v=>v===null))throw new Error("خواص مقطع "+label+" ناقص است؛ A، E، I، W و Fy باید مثبت باشند.");
   return {role,A,E,I,section:{...profile,A,E,I,W,Fy,profile:String(profile.profile||profile.name||"").trim(),bendingAxis:profile.bendingAxis||null}};
  }
  const A=positive(manual&&manual.A),E=positive(manual&&manual.E),I=positive(manual&&manual.I);
  if([A,E,I].some(v=>v===null))throw new Error("برای "+label+" بدون مقطع بانک، A و I مستقل و E معتبر را وارد کنید.");
  return {role,A,E,I,section:null};
 }
 function resolveRoles(input){
  if(!input||typeof input!=="object")throw new Error("ورودی مقاطع قاب نامعتبر است.");
  return {
   columns:resolveOne("columns",input.columnProfile||null,input.columnManual||{}),
   rafters:resolveOne("rafters",input.rafterProfile||null,input.rafterManual||{})
  };
 }
 const api={resolveRoles};
 root.SAHROUDFrameSectionAssignment=api;
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
