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
 function auditGeneratedFrameConnections(model){
  const errors=[],warnings=[];
  if(!model||model.modelType!=="greenhouse-generated-2D-frame")errors.push("مدل از مولد قاب گلخانه تولید نشده است.");
  const elements=Array.isArray(model&&model.elements)?model.elements:[];
  const byId=id=>elements.find(e=>String(e&&e.id)===id);
  const released=(element,end)=>!!(element&&element.releases&&element.releases[end]&&element.releases[end].rz===true);
  const columns=elements.filter(e=>/^ستون-\\d+$/.test(String(e&&e.id)));
  const leftRafters=elements.filter(e=>/^رفتر چپ دهانه \\d+$/.test(String(e&&e.id)));
  const rightRafters=elements.filter(e=>/^رفتر راست دهانه \\d+$/.test(String(e&&e.id)));
  if(!columns.length||leftRafters.length!==rightRafters.length||!leftRafters.length)errors.push("اعضای ستون و رفتر برای ممیزی اتصالات کامل نیستند.");
  for(const col of columns){
   if(!released(col,"j")||released(col,"i"))errors.push("سر ستون باید مفصلی و پای ستون بدون آزادسازی دورانی باشد: "+col.id+".");
  }
  for(const rafter of leftRafters){
   if(!released(rafter,"i")||released(rafter,"j"))errors.push("انتهای لبه‌ای رفتر چپ باید مفصلی و انتهای تاج پیوسته باشد: "+rafter.id+".");
  }
  for(const rafter of rightRafters){
   if(released(rafter,"i")||!released(rafter,"j"))errors.push("انتهای تاج رفتر راست باید پیوسته و انتهای لبه‌ای مفصلی باشد: "+rafter.id+".");
  }
  const bayIds=new Set([...leftRafters.map(e=>String(e.id).replace("رفتر چپ دهانه ",""))]);
  for(const rafter of rightRafters)if(!bayIds.has(String(rafter.id).replace("رفتر راست دهانه ","")))errors.push("جفت رفتر چپ و راست برای یک دهانه کامل نیست.");
  return {ok:errors.length===0,errors,warnings,scope:"connection-topology-only",checked:{columns:columns.length,leftRafters:leftRafters.length,rightRafters:rightRafters.length,columnBaseMomentReleased:false,columnHeadMomentReleased:true,rafterEaveMomentReleased:true,ridgeMomentContinuous:true}};
 }
 function auditGeneratedFrameAgainstSharedLayout(model,input){
  const errors=[],warnings=[];
  const layoutApi=typeof module!=="undefined"&&module.exports?require("./greenhouse-member-layout.js"):root.SAHROUDGreenhouseMemberLayout;
  if(!layoutApi||typeof layoutApi.buildGreenhouseMemberLayout!=="function")return {ok:false,errors:["موتور مشترک چیدمان اعضا در دسترس نیست."],warnings,scope:"shared-layout-geometry-only"};
  if(!input||!input.geometry||!Array.isArray(input.frameYs))return {ok:false,errors:["هندسه یا مختصات قاب‌ها برای ممیزی مشترک ارائه نشده است."],warnings,scope:"shared-layout-geometry-only"};
  let layout;
  try{layout=layoutApi.buildGreenhouseMemberLayout({geometry:input.geometry,frameYs:input.frameYs,braceIntervals:[]})}
  catch(e){return {ok:false,errors:["ساخت مرجع مشترک هندسه ناموفق است: "+e.message],warnings,scope:"shared-layout-geometry-only"}}
  if(!model||model.modelType!=="greenhouse-generated-2D-frame")errors.push("مدل دوبعدی از مولد قاب گلخانه تولید نشده است.");
  const nodes=Array.isArray(model&&model.nodes)?model.nodes:[],elements=Array.isArray(model&&model.elements)?model.elements:[];
  const expectedColumns=layout.members.columns.filter(m=>m.frame===1),expectedRafters=layout.members.rafters.filter(m=>m.frame===1);
  const expected=[...expectedColumns,...expectedRafters],expectedCount=expected.length;
  if(elements.length!==expectedCount)errors.push("تعداد اعضای قاب دوبعدی با مقطع متناظر از موتور مشترک برابر نیست: انتظار "+expectedCount+"، موجود "+elements.length+".");
  const tol=1e-7,near=(a,b)=>Number.isFinite(Number(a))&&Number.isFinite(Number(b))&&Math.abs(Number(a)-Number(b))<=tol*Math.max(1,Math.abs(Number(a)),Math.abs(Number(b)));
  const nodeAt=(index,point,label)=>{const n=nodes[index];if(!n||!near(n.x,point[0]*1000)||!near(n.y,point[1]*1000))errors.push(label+" با تصویر دوبعدی مختصات موتور مشترک برابر نیست.")};
  for(let j=0;j<=layout.bays;j++){const col=expectedColumns[j],base=2*j;if(col){nodeAt(base,col.start,"پای ستون "+(j+1));nodeAt(base+1,col.end,"سر ستون "+(j+1))}}
  for(let j=0;j<layout.bays;j++){const left=expectedRafters[j*2],right=expectedRafters[j*2+1],ridgeIndex=2*(layout.bays+1)+j;if(left)nodeAt(ridgeIndex,left.end,"گره تاج دهانه "+(j+1));if(right)nodeAt(ridgeIndex,right.start,"گره تاج دهانه "+(j+1))}
  const expectedIds=[...Array.from({length:layout.bays+1},(_,i)=>"ستون-"+(i+1)),...Array.from({length:layout.bays},(_,i)=>["رفتر چپ دهانه "+(i+1),"رفتر راست دهانه "+(i+1)]).flat()];
  for(let i=0;i<Math.min(expected.length,elements.length);i++){const e=elements.find(x=>String(x.id)===expectedIds[i]),m=expected[i];if(!e){errors.push("عضو "+expectedIds[i]+" در قاب دوبعدی وجود ندارد.");continue}const a=nodes[e.i],b=nodes[e.j],actual=a&&b?Math.hypot(Number(b.x)-Number(a.x),Number(b.y)-Number(a.y)):NaN;if(!near(actual,m.length*1000))errors.push("طول عضو "+expectedIds[i]+" با طول مرجع موتور مشترک برابر نیست.")}
  return {ok:errors.length===0,errors,warnings,scope:"shared-layout-geometry-only",checked:{frames:layout.frames,firstFrameColumns:expectedColumns.length,firstFrameRafters:expectedRafters.length,frameElements:elements.length,units:"mm",source:"SAHROUDGreenhouseMemberLayout"}};
 }
 function auditFrameAnalysisAgainstModel(model,output){
  const errors=[],warnings=[];
  if(!model||!Array.isArray(model.nodes)||!Array.isArray(model.elements))errors.push("مدل هندسی قاب برای ممیزی تحلیل معتبر نیست.");
  if(!output||!Array.isArray(output.members)||!Array.isArray(output.displacements)||!output.equilibrium)errors.push("خروجی تحلیل قاب ساختار کامل ندارد.");
  if(errors.length)return {ok:false,errors,warnings,scope:"solver-model-integrity-only"};
  if(output.members.length!==model.elements.length)errors.push("تعداد اعضای خروجی حل‌گر با تعداد اعضای مدل برابر نیست.");
  const tol=1e-7,near=(a,b)=>Number.isFinite(Number(a))&&Number.isFinite(Number(b))&&Math.abs(Number(a)-Number(b))<=tol*Math.max(1,Math.abs(Number(a)),Math.abs(Number(b)));
  const ids=new Set();
  for(let i=0;i<model.elements.length;i++){
   const el=model.elements[i],result=output.members[i],expectedId=String(el.id||("E"+(i+1)));
   if(!result){errors.push("نتیجه تحلیل عضو شماره "+(i+1)+" موجود نیست.");continue}
   if(String(result.id)!==expectedId)errors.push("شناسه عضو تحلیل‌شده با مدل برابر نیست: "+expectedId+".");
   if(ids.has(String(result.id)))errors.push("شناسه تکراری در خروجی تحلیل: "+result.id+".");
   ids.add(String(result.id));
   const a=model.nodes[el.i],b=model.nodes[el.j],length=a&&b?Math.hypot(Number(b.x)-Number(a.x),Number(b.y)-Number(a.y)):NaN;
   if(!Number.isFinite(length)||!(length>0))errors.push("مختصات یا اتصال عضو "+expectedId+" در مدل معتبر نیست.");
   else if(!near(result.length_mm,length))errors.push("طول عضو "+expectedId+" در خروجی حل‌گر با طول هندسی مدل برابر نیست.");
   if(!Array.isArray(result.local_end_forces_N_Nmm)||result.local_end_forces_N_Nmm.length!==6||result.local_end_forces_N_Nmm.some(v=>!Number.isFinite(Number(v))))errors.push("بردار نیروهای انتهایی عضو "+expectedId+" ناقص یا غیرمتناهی است.");
  }
  if(output.displacements.length!==model.nodes.length*3)errors.push("تعداد درجات آزادی جابه‌جایی خروجی با سه درجه آزادی هر گره برابر نیست.");
  const eq=output.equilibrium,finiteKeys=["fx","fy","mz"];
  for(const group of ["applied","support","residual","relative"]){if(!eq[group]||finiteKeys.some(k=>!Number.isFinite(Number(eq[group][k]))))errors.push("داده تعادل "+group+" ناقص یا غیرمتناهی است.")}
  if(typeof eq.passed!=="boolean")errors.push("وضعیت کنترل تعادل حل‌گر مشخص نشده است.");
  return {ok:errors.length===0,errors,warnings,scope:"solver-model-integrity-only",checked:{modelNodes:model.nodes.length,modelMembers:model.elements.length,analysisMembers:output.members.length,displacementDofs:output.displacements.length,memberLengthsCompared:true,memberForceVectorsChecked:true,equilibriumDataPresent:!errors.some(x=>x.includes("تعادل"))}};
 }
 const api={auditGeneratedFrameGeometry,auditGeneratedFrameConnections,auditGeneratedFrameAgainstSharedLayout,auditFrameAnalysisAgainstModel};
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
 root.SAHROUDGreenhouseFrameGeometryAudit=api;
})(typeof globalThis!=="undefined"?globalThis:this);
