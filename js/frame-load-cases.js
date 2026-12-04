/* Build independent linear frame load-case models from explicitly classified generated loads. */
(function(root){
 "use strict";
 const numeric=value=>value===null||value===undefined||(typeof value==="string"&&!value.trim())?NaN:Number(value);\n function splitFrameLoadCases(model){
  if(!model||!Array.isArray(model.nodes)||!Array.isArray(model.elements)||!Array.isArray(model.restraints)||!Array.isArray(model.elementLoads))return {ok:false,error:"مدل قاب کامل یا بارهای گسترده معتبر نیست."};
  if(Array.isArray(model.loads)&&model.loads.length)return {ok:false,error:"مدل دارای بارهای گره‌ای بدون برچسب حالت است؛ برای جلوگیری از طبقه‌بندی حدسی، ابتدا بارهای گره‌ای را در مدل‌های مستقل تعریف کنید."};
  const cases={G:[],S:[],Q:[],W:[]};
  for(const row of model.elementLoads){
   if(!Number.isInteger(row.element)||row.element<0||row.element>=model.elements.length)return {ok:false,error:"شماره عضو در بار گسترده نامعتبر است."};
   const components=row.loadAudit&&row.loadAudit.components;
   if(!Array.isArray(components)||!components.length)return {ok:false,error:"حداقل یک بار گسترده فاقد برچسب صریح G/S/Q/W است."};
   for(const c of components){
    const qx=numeric(c.qx),qy=numeric(c.qy);
    if(!Number.isFinite(qx)||!Number.isFinite(qy))return {ok:false,error:"مؤلفه بار محلی در حالت "+String(c.caseKey||"نامشخص")+" نامعتبر است."};
    if(Math.abs(qx)<=1e-14&&Math.abs(qy)<=1e-14)continue;
    const key=String(c.caseKey||"");
    if(!Object.prototype.hasOwnProperty.call(cases,key))return {ok:false,error:"نوع حالت بار ناشناخته است: "+key};
    cases[key].push({element:row.element,qx,qy,loadAudit:{source:"generated-surface-pressure",caseKey:key,component:c}});
   }
  }
  const result={};
  for(const key of Object.keys(cases)){
   const active=cases[key].filter(x=>Math.abs(x.qx)>1e-14||Math.abs(x.qy)>1e-14);
   if(active.length)result[key]={...model,loads:[],elementLoads:active,loadCase:{key,source:"explicitly-classified-generated-surface-loads"}};
  }
  if(!Object.keys(result).length)return {ok:false,error:"هیچ بار غیرصفری با طبقه‌بندی صریح یافت نشد."};
  return {ok:true,cases:result,keys:Object.keys(result)};
 }
 root.SAHROUDFrameLoadCases={splitFrameLoadCases};
 if(typeof module!=="undefined"&&module.exports)module.exports=root.SAHROUDFrameLoadCases;
})(typeof globalThis!=="undefined"?globalThis:this);
