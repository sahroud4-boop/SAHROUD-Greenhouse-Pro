/* Build independent linear frame load-case models from explicitly classified nodal and member loads. */
(function(root){
 "use strict";
 const numeric=value=>value===null||value===undefined||(typeof value==="string"&&!value.trim())?NaN:Number(value);
 function splitFrameLoadCases(model){
  if(!model||!Array.isArray(model.nodes)||!Array.isArray(model.elements)||!Array.isArray(model.restraints)||!Array.isArray(model.elementLoads)||!Array.isArray(model.loads))return {ok:false,error:"مدل قاب کامل یا فهرست بارها معتبر نیست."};
  const cases={G:{nodal:[],member:[]},S:{nodal:[],member:[]},Q:{nodal:[],member:[]},W:{nodal:[],member:[]}};
  for(const row of model.loads){
   if(!Number.isInteger(row.node)||row.node<0||row.node>=model.nodes.length)return {ok:false,error:"شماره گره در بار متمرکز نامعتبر است."};
   const components=row.loadAudit&&row.loadAudit.components;
   if(!Array.isArray(components)||!components.length)return {ok:false,error:"حداقل یک بار گره‌ای فاقد برچسب صریح G/S/Q/W است."};
   for(const c of components){
    const fx=numeric(c.fx),fy=numeric(c.fy),mz=numeric(c.mz??0);
    if(!Number.isFinite(fx)||!Number.isFinite(fy)||!Number.isFinite(mz))return {ok:false,error:"مؤلفه بار گره‌ای در حالت "+String(c.caseKey||"نامشخص")+" نامعتبر است."};
    const key=String(c.caseKey||"");
    if(!Object.prototype.hasOwnProperty.call(cases,key))return {ok:false,error:"نوع حالت بار ناشناخته است: "+key};
    if(Math.abs(fx)>1e-14||Math.abs(fy)>1e-14||Math.abs(mz)>1e-14)cases[key].nodal.push({node:row.node,fx,fy,mz,loadAudit:{source:"explicitly-classified-nodal-load",caseKey:key,component:c}});
   }
  }
  for(const row of model.elementLoads){
   if(!Number.isInteger(row.element)||row.element<0||row.element>=model.elements.length)return {ok:false,error:"شماره عضو در بار گسترده نامعتبر است."};
   const components=row.loadAudit&&row.loadAudit.components;
   if(!Array.isArray(components)||!components.length)return {ok:false,error:"حداقل یک بار گسترده فاقد برچسب صریح G/S/Q/W است."};
   for(const c of components){
    const qx=numeric(c.qx),qy=numeric(c.qy);
    if(!Number.isFinite(qx)||!Number.isFinite(qy))return {ok:false,error:"مؤلفه بار محلی در حالت "+String(c.caseKey||"نامشخص")+" نامعتبر است."};
    const key=String(c.caseKey||"");
    if(!Object.prototype.hasOwnProperty.call(cases,key))return {ok:false,error:"نوع حالت بار ناشناخته است: "+key};
    if(Math.abs(qx)>1e-14||Math.abs(qy)>1e-14)cases[key].member.push({element:row.element,qx,qy,loadAudit:{source:"generated-surface-pressure",caseKey:key,component:c}});
   }
  }
  const result={};
  for(const key of Object.keys(cases)){
   const active=cases[key];
   if(active.nodal.length||active.member.length)result[key]={...model,loads:active.nodal,elementLoads:active.member,loadCase:{key,source:"explicitly-classified-nodal-and-member-loads"}};
  }
  if(!Object.keys(result).length)return {ok:false,error:"هیچ بار غیرصفری با طبقه‌بندی صریح یافت نشد."};
  return {ok:true,cases:result,keys:Object.keys(result)};
 }
 root.SAHROUDFrameLoadCases={splitFrameLoadCases};
 if(typeof module!=="undefined"&&module.exports)module.exports=root.SAHROUDFrameLoadCases;
})(typeof globalThis!=="undefined"?globalThis:this);
