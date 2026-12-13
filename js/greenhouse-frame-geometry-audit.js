/* Validate that the generated 2D frame reproduces the active greenhouse geometry.
   This is a geometry/topology audit only; it does not validate structural adequacy. */
(function(root){
 "use strict";
 const finite=v=>typeof v==="number"&&Number.isFinite(v);
 const near=(a,b,tol)=>finite(a)&&finite(b)&&Math.abs(a-b)<=tol*Math.max(1,Math.abs(a),Math.abs(b));
 function auditGeneratedFrameGeometry(model,geometry){
  const errors=[],warnings=[];
  if(!model||model.modelType!=="greenhouse-generated-2D-frame")errors.push("مدل از مولد قاب گلخانه تولید نشده است.");
  if(!geometry||typeof geometry!=="object")errors.push("پارامترهای هندسی مرجع ارائه نشده‌اند.");
  if(errors.length)return {ok:false,errors,warnings,scope:"geometry-only"};
  const g=geometry,bays=Number(g.bays),width=Number(g.bayWidth),height=Number(g.height),ridge=Number(g.ridge),embed=Number(g.columnEmbedment);
  if(!Number.isInteger(bays)||bays<1||![width,height,ridge,embed].every(finite)||width<=0||height<=0||ridge<=0||embed<0)errors.push("پارامترهای هندسی باید معتبر باشند و طول مدفون نامنفی باشد.");
  const nodes=Array.isArray(model.nodes)?model.nodes:[],elements=Array.isArray(model.elements)?model.elements:[];
  if(errors.length)return {ok:false,errors,warnings,scope:"geometry-only"};
  const expectedNodes=2*(bays+1)+bays,expectedElements=(bays+1)+2*bays;
  if(nodes.length!==expectedNodes)errors.push("تعداد گره‌ها با هندسه مرجع سازگار نیست: انتظار "+expectedNodes+"، موجود "+nodes.length+".");
  if(elements.length!==expectedElements)errors.push("تعداد اعضای ستون و رفتر با هندسه مرجع سازگار نیست: انتظار "+expectedElements+"، موجود "+elements.length+".");
  const tol=1e-7;
  const checkNode=(index,x,y,label)=>{const n=nodes[index];if(!n||!near(n.x,x,tol)||!near(n.y,y,tol))errors.push(label+" با مختصات مرجع سازگار نیست.");};
  const findElement=id=>elements.find(e=>String(e.id)===id);
  for(let j=0;j<=bays;j++){
   const x=j*width*1000,base=2*j,eave=base+1;
   checkNode(base,x,-embed*1000,"گره پای ستون "+(j+1));
   checkNode(eave,x,height*1000,"گره سر ستون "+(j+1));
   const col=findElement("ستون-"+(j+1));
   if(!col||col.i!==base||col.j!==eave)errors.push("اتصال عضو ستون "+(j+1)+" با گره‌های هندسی مرجع تطابق ندارد.");
  }
  for(let j=0;j<bays;j++){
   const ridgeIndex=2*(bays+1)+j,x=(j+.5)*width*1000;
   checkNode(ridgeIndex,x,(height+ridge)*1000,"گره تاج دهانه "+(j+1));
   const left=findElement("رفتر چپ دهانه "+(j+1)),right=findElement("رفتر راست دهانه "+(j+1));
   if(!left||left.i!==2*j+1||left.j!==ridgeIndex)errors.push("اتصال رفتر چپ دهانه "+(j+1)+" نامنطبق است.");
   if(!right||right.i!==ridgeIndex||right.j!==2*(j+1))errors.push("اتصال رفتر راست دهانه "+(j+1)+" نامنطبق است.");
  }
  return {ok:errors.length===0,errors,warnings,scope:"geometry-only",checked:{bays,nodes:nodes.length,elements:elements.length,units:"mm",columnEmbedmentIncluded:true}};
 }
 const api={auditGeneratedFrameGeometry};
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
 root.SAHROUDGreenhouseFrameGeometryAudit=api;
})(typeof globalThis!=="undefined"?globalThis:this);
