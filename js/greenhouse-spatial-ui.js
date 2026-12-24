(function(root){
"use strict";
function byId(id){return root.document.getElementById(id)}
function status(message,isError){
 const el=byId("spatialAnalysisStatus");if(!el)return;
 el.textContent=message;el.classList.toggle("error",!!isError);
}
function showResult(value){
 const host=byId("spatialAnalysisOutput");if(!host)return;
 const pre=root.document.createElement("pre");
 pre.style.direction="ltr";pre.style.textAlign="left";pre.style.whiteSpace="pre-wrap";pre.style.fontSize="11px";
 pre.textContent=JSON.stringify(value,null,2);host.replaceChildren(pre);
}
function validateSpatialFrameStations(frameYs,nominalSpacing){
 if(!Array.isArray(frameYs)||frameYs.length<2)throw new RangeError("برای تحلیل فضایی حداقل دو ایستگاه قاب لازم است.");
 const intervals=frameYs.slice(1).map((x,i)=>Number(x)-Number(frameYs[i]));
 if(intervals.some(x=>!Number.isFinite(x)||x<=0))throw new RangeError("ایستگاه‌های قاب باید صعودی و با فاصله مثبت باشند.");
 const spacing=Number(nominalSpacing),tolerance=1e-6;
 const irregular=intervals.findIndex(x=>Math.abs(x-spacing)>tolerance);
 if(irregular>=0)throw new RangeError("تحلیل فضایی فعلاً فقط فاصله قاب یکنواخت را پشتیبانی می‌کند. دهانه آخر "+(irregular+1)+" برابر "+intervals[irregular].toFixed(3)+" متر است، درحالی‌که فاصله اسمی "+spacing.toFixed(3)+" متر است. برای جلوگیری از جابه‌جایی قاب‌ها، تحلیل اجرا نشد.");
 return {bays:intervals.length,length:Number(frameYs[frameYs.length-1])-Number(frameYs[0]),intervals};
}
function createSpatialSectionTemplate(){
 const template={
  column:{A:null,E:null,G:null,Iy:null,Iz:null,J:null},
  chord:{A:null,E:null},
  web:{A:null,E:null},
  longitudinalRail:{A:null,E:null},
  longitudinalBrace:{A:null,E:null},
  longitudinalPurlin:{A:null,E:null},
  longitudinalBottomTie:{A:null,E:null}
 };
 byId("spatialSectionsJson").value=JSON.stringify(template,null,2);
 status("قالب ساخته شد. تمام خواص را از دیتاشیت معتبر وارد کنید؛ مقدار null قابل تحلیل نیست.",false);
}
function toggleSpatialTopologyOverlay(){
 const state=root.SAHROUDGreenhouseSpatialViewState||(root.SAHROUDGreenhouseSpatialViewState={enabled:false,lastResult:null});
 state.enabled=!state.enabled;
 const button=byId("spatialTopologyOverlayBtn");if(button){button.textContent=state.enabled?"پنهان‌کردن توپولوژی تحلیل‌شده":"نمایش توپولوژی تحلیل‌شده";button.setAttribute("aria-pressed",String(state.enabled));}
 if(typeof root.calculateGeometry==="function"&&typeof root.drawModel==="function"){const currentGeometry=root.calculateGeometry();if(currentGeometry&&currentGeometry.width)root.drawModel(currentGeometry);}
 status(state.enabled?(state.lastResult?"توپولوژی مدل تحلیل‌شده روی نمایشگر هندسی فعال شد.":"ابتدا تحلیل فضایی را اجرا کنید؛ فعلاً توپولوژی ذخیره نشده است."):"لایه توپولوژی تحلیل‌شده پنهان شد.",false);
}
function runGreenhouseSpatialAnalysis(){
 try{
  if(typeof root.calculateGeometry!=="function"||typeof root.geometryParams!=="function")throw new Error("ماژول هندسه اصلی بارگذاری نشده است.");
  const viewState=root.SAHROUDGreenhouseSpatialViewState||(root.SAHROUDGreenhouseSpatialViewState={enabled:false,lastResult:null});
  viewState.lastResult=null;
  const geometryResult=root.calculateGeometry();
  if(!geometryResult||!geometryResult.frameYs)throw new Error("ابتدا هندسه گلخانه را کامل و معتبر کنید.");
  const p=root.geometryParams();
  const stationLayout=validateSpatialFrameStations(geometryResult.frameYs,p.spacing);
  const sections=JSON.parse(byId("spatialSectionsJson").value||"{}");
  const loadInput=JSON.parse(byId("spatialLoadsJson").value||"{}");
  if(!loadInput||typeof loadInput!=="object"||Array.isArray(loadInput))throw new Error("ساختار JSON بارها باید یک شیء باشد.");
  const selected=typeof root.getSelectedBracingBays==="function"?root.getSelectedBracingBays():[];
  const bays=stationLayout.bays;
  const geometry={
   lengthM:Number(p.length),
   baySpacingM:Number(p.spacing),
   widthM:Number(p.bays)*Number(p.bayWidth),
   eaveHeightM:Number(p.height),
   // geometryParams().ridge is roof rise above eaves, while the spatial builder expects absolute ridge elevation.
   ridgeHeightM:Number(p.height)+Number(p.ridge),
   columnEmbedmentM:Number(p.columnEmbedment),
   transverseTrussPanels:Number(p.transverseTrussPanels||4),
   roofProfileType:p.roofProfileType||"gable",
   bracedBays:selected.length?selected.map(b=>Number(b)-1):[0,bays-1]
  };
  const input={geometry,sections,...loadInput};
  const api=root.SAHROUDGreenhouseSpatialIntegration;
  if(!api||typeof api.buildAndAnalyze!=="function")throw new Error("ماژول اتصال مدل فضایی به حل‌گر بارگذاری نشده است.");
  const result=api.buildAndAnalyze(input),eq=result.analysis.equilibrium;
  viewState.lastResult=result;
  // Solver output contains translations in mm and rotations in rad; never mix their units.
  const maxDisplacement=result.analysis.displacements.filter(d=>/_mm$/.test(d.dof)).reduce((m,d)=>Math.max(m,Math.abs(Number(d.value)||0)),0);
  const maxTrussForce=result.analysis.members.filter(e=>e.type==="truss3d").reduce((m,e)=>Math.max(m,Math.abs(Number(e.axial_N)||0)),0);
  const summary={
   modelType:result.model.modelType,
   nodes:result.topology.nodes,
   members:result.topology.elements,
   frame3dMembers:result.topology.frame3d,
   truss3dMembers:result.topology.truss3d,
   maxDisplacementComponent_mm:maxDisplacement,
   maxTrussAxialForce_kN:maxTrussForce/1000,
   equilibrium:eq,
   checks:result.checks,
   limitations:["ترکیبات بار آیین‌نامه‌ای به‌صورت خودکار تولید نشده‌اند.","تحلیل مرتبه دوم و P-Delta انجام نشده است.","کمانش و ظرفیت اعضا کنترل نشده‌اند.","اتصالات و فونداسیون کنترل نشده‌اند.","فرض گیرداری پای ستون به‌تنهایی ظرفیت واقعی اتصال به بتن را اثبات نمی‌کند."]
  };
  showResult(summary);
  if(viewState.enabled&&typeof root.drawModel==="function"&&geometryResult.width)root.drawModel(geometryResult);
  status(eq&&eq.passed?"تحلیل فضایی اجرا شد و تعادل عددی کل مدل برقرار است؛ این نتیجه تأیید طراحی نیست.":"تحلیل اجرا شد، اما تعادل کل مدل برقرار نیست یا باید بازبینی شود.",!(eq&&eq.passed));
 }catch(error){
  showResult({error:String(error&&error.message||error),designApproval:false});
  status("تحلیل فضایی اجرا نشد: "+String(error&&error.message||error),true);
 }
}
root.createSpatialSectionTemplate=createSpatialSectionTemplate;
root.validateSpatialFrameStations=validateSpatialFrameStations;
root.runGreenhouseSpatialAnalysis=runGreenhouseSpatialAnalysis;
root.toggleSpatialTopologyOverlay=toggleSpatialTopologyOverlay;
})(typeof globalThis!=="undefined"?globalThis:this);
