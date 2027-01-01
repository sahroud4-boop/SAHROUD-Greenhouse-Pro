(function(root){
"use strict";
function byId(id){return root.document.getElementById(id)}
function status(message,isError){
 const el=byId("spatialAnalysisStatus");if(!el)return;
 el.textContent=message;el.classList.toggle("error",!!isError);
}
function showResult(value,diagrams,sectionAssignments){
 const host=byId("spatialAnalysisOutput");if(!host)return;
 const pre=root.document.createElement("pre");
 pre.style.direction="ltr";pre.style.textAlign="left";pre.style.whiteSpace="pre-wrap";pre.style.fontSize="11px";
 pre.textContent=JSON.stringify(value,null,2);
 if(!Array.isArray(diagrams)||!diagrams.length){host.replaceChildren(pre);return}
 const panel=root.document.createElement("section");panel.className="result";
 const heading=root.document.createElement("h4");heading.textContent="نمودار نیروهای داخلی اعضای قاب (مبنای محلی عضو)";panel.appendChild(heading);
 const label=root.document.createElement("label");label.textContent="انتخاب عضو قاب";panel.appendChild(label);
 const select=root.document.createElement("select");select.id="spatialForceDiagramMember";
 diagrams.forEach(d=>{const option=root.document.createElement("option");option.value=String(d.id);option.textContent=d.id+" — "+(d.length_mm/1000).toFixed(3)+" m";select.appendChild(option)});
 panel.appendChild(select);
 const sectionTitle=root.document.createElement("h4");sectionTitle.textContent="ردیابی مقطع تخصیص‌یافته به هر عضو";panel.appendChild(sectionTitle);
 const sectionTable=root.document.createElement("table");sectionTable.id="spatialSectionAssignments";
 const sectionHead=root.document.createElement("thead"),sectionHeadRow=root.document.createElement("tr");
 ["شناسه عضو","نقش سازه‌ای","خانواده مقطع","A (mm²)","E (MPa)","وضعیت خواص"].forEach(value=>{const th=root.document.createElement("th");th.textContent=value;sectionHeadRow.appendChild(th)});
 sectionHead.appendChild(sectionHeadRow);sectionTable.appendChild(sectionHead);
 const sectionBody=root.document.createElement("tbody");
 (Array.isArray(sectionAssignments)?sectionAssignments:[]).forEach(item=>{
  const row=root.document.createElement("tr");
  [item.memberId,item.role,item.sectionKey,item.A==null?"—":String(item.A),item.E==null?"—":String(item.E),item.status].forEach(value=>{const cell=root.document.createElement("td");cell.textContent=String(value);row.appendChild(cell)});
  sectionBody.appendChild(row);
 });
 sectionTable.appendChild(sectionBody);panel.appendChild(sectionTable);
 const criticalTitle=root.document.createElement("h4");criticalTitle.textContent="اعضای بحرانی بر اساس بیشینه قدرمطلق نیرو و لنگر";panel.appendChild(criticalTitle);
 const criticalTable=root.document.createElement("table");criticalTable.id="spatialCriticalMembers";
 const criticalHead=root.document.createElement("thead"),headRow=root.document.createElement("tr");
 ["کمیت","عضو","مقدار","موقعیت در عضو","انتخاب"].forEach(text=>{const th=root.document.createElement("th");th.textContent=text;headRow.appendChild(th)});
 criticalHead.appendChild(headRow);criticalTable.appendChild(criticalHead);
 const criticalBody=root.document.createElement("tbody");
 const metricSpecs=[
  {key:"N_N",label:"محوری N",unit:"N"},
  {key:"Vy_N",label:"برشی Vy",unit:"N"},
  {key:"Vz_N",label:"برشی Vz",unit:"N"},
  {key:"My_Nmm",label:"خمشی My",unit:"N·mm"},
  {key:"Mz_Nmm",label:"خمشی Mz",unit:"N·mm"}
 ];
 metricSpecs.forEach(spec=>{
  let best=null;
  diagrams.forEach(d=>{
   const values=d.extrema?.[spec.key];if(!values)return;
   [values.min,values.max].forEach(point=>{
    if(!point||!Number.isFinite(Number(point.value)))return;
    if(!best||Math.abs(Number(point.value))>Math.abs(best.value))best={id:d.id,value:Number(point.value),x_mm:Number(point.x_mm),length_mm:d.length_mm};
   });
  });
  if(!best)return;
  const row=root.document.createElement("tr");
  [spec.label,String(best.id),best.value.toPrecision(6)+" "+spec.unit,best.x_mm.toFixed(1)+" / "+best.length_mm.toFixed(1)+" mm"].forEach(value=>{const cell=root.document.createElement("td");cell.textContent=value;row.appendChild(cell)});
  const actionCell=root.document.createElement("td"),pick=root.document.createElement("button");pick.type="button";pick.textContent="نمایش عضو";pick.addEventListener("click",()=>root.selectSpatialForceDiagramMember(best.id));actionCell.appendChild(pick);row.appendChild(actionCell);
  criticalBody.appendChild(row);
 });
 criticalTable.appendChild(criticalBody);panel.appendChild(criticalTable);
 const charts=root.document.createElement("div");charts.id="spatialForceDiagramCharts";panel.appendChild(charts);
 const note=root.document.createElement("p");note.className="muted";note.textContent="نمودارها بر اساس تعادل برش مقطع از انتهای i و بار گسترده یکنواخت محلی رسم می‌شوند. محور افقی طول عضو بر حسب mm است؛ N و V بر حسب N و M بر حسب N·mm. این نمودارها برای truss3d محوری تولید نمی‌شوند و هنوز کنترل ظرفیت/مقاومت مقطع نیستند.";panel.appendChild(note);
 const draw=()=>{
  const selected=diagrams.find(d=>String(d.id)===String(select.value))||diagrams[0];
  if(!selected)return;
  root.SAHROUDSpatialSelectedMemberId=String(selected.id);
  renderSelectedForceDiagram(charts,selected);
  if(typeof root.calculateGeometry==="function"&&typeof root.drawModel==="function"){const p=root.calculateGeometry();if(p&&p.width)root.drawModel(p)}
 };
 select.addEventListener("change",draw);
 root.selectSpatialForceDiagramMember=function(id){
  const found=diagrams.find(d=>String(d.id)===String(id));
  if(!found)return false;
  select.value=String(found.id);draw();return true;
 };
 if(diagrams.length){select.value=String(diagrams[0].id);draw()}
 host.replaceChildren(pre,panel);
}
function renderSelectedForceDiagram(host,diagram){
 host.replaceChildren();
 const specs=[
  {title:"نیروی محوری N (N)",keys:["N_N"],colors:["#087f5b"]},
  {title:"نیروی برشی V (N)",keys:["Vy_N","Vz_N"],colors:["#d97732","#3478b9"]},
  {title:"لنگر خمشی M (N·mm)",keys:["My_Nmm","Mz_Nmm"],colors:["#7444a5","#0b956b"]}
 ];
 const ns="http://www.w3.org/2000/svg";
 for(const spec of specs){
  const block=root.document.createElement("div");
  const title=root.document.createElement("h4");title.textContent=spec.title;block.appendChild(title);
  const svg=root.document.createElementNS(ns,"svg");svg.setAttribute("viewBox","0 0 720 190");svg.setAttribute("role","img");svg.setAttribute("aria-label",spec.title);svg.style.width="100%";svg.style.maxHeight="210px";svg.style.background="#fbfdfb";
  const values=diagram.points.flatMap(p=>spec.keys.map(k=>Number(p[k]))),max=Math.max(1,...values.map(Math.abs)),left=48,right=700,top=18,bottom=150;
  const axis=root.document.createElementNS(ns,"line");axis.setAttribute("x1",left);axis.setAttribute("x2",right);axis.setAttribute("y1",(top+bottom)/2);axis.setAttribute("y2",(top+bottom)/2);axis.setAttribute("stroke","#9aa9a0");svg.appendChild(axis);
  spec.keys.forEach((key,index)=>{
   const d=diagram.points.map((p,i)=>{const x=left+(right-left)*i/(diagram.points.length-1),y=(top+bottom)/2-Number(p[key])/max*(bottom-top)/2;return (i?"L":"M")+x.toFixed(2)+" "+y.toFixed(2)}).join(" ");
   const path=root.document.createElementNS(ns,"path");path.setAttribute("d",d);path.setAttribute("fill","none");path.setAttribute("stroke",spec.colors[index]);path.setAttribute("stroke-width","2.5");svg.appendChild(path);
   const legend=root.document.createElementNS(ns,"text");legend.setAttribute("x",left+index*110);legend.setAttribute("y",12);legend.setAttribute("fill",spec.colors[index]);legend.setAttribute("font-size","11");legend.textContent=key;svg.appendChild(legend);
  });
  const start=root.document.createElementNS(ns,"text");start.setAttribute("x",left);start.setAttribute("y",174);start.setAttribute("font-size","10");start.textContent="0 mm";svg.appendChild(start);
  const end=root.document.createElementNS(ns,"text");end.setAttribute("x",right);end.setAttribute("y",174);end.setAttribute("text-anchor","end");end.setAttribute("font-size","10");end.textContent=diagram.length_mm+" mm";svg.appendChild(end);
  block.appendChild(svg);
  const extrema=root.document.createElement("p");extrema.className="muted";extrema.textContent=spec.keys.map(k=>k+": min "+diagram.extrema[k].min.value.toPrecision(5)+" در x="+diagram.extrema[k].min.x_mm.toFixed(1)+" mm؛ max "+diagram.extrema[k].max.value.toPrecision(5)+" در x="+diagram.extrema[k].max.x_mm.toFixed(1)+" mm").join(" | ");block.appendChild(extrema);
  host.appendChild(block);
 }
}
function validateSpatialFrameStations(frameYs,nominalSpacing){
 if(!Array.isArray(frameYs)||frameYs.length<2)throw new RangeError("برای تحلیل فضایی حداقل دو ایستگاه قاب لازم است.");
 const intervals=frameYs.slice(1).map((x,i)=>Number(x)-Number(frameYs[i]));
 if(intervals.some(x=>!Number.isFinite(x)||x<=0))throw new RangeError("ایستگاه‌های قاب باید صعودی و با فاصله مثبت باشند.");
 const spacing=Number(nominalSpacing),tolerance=1e-6;
 if(!Number.isFinite(spacing)||spacing<=0)throw new RangeError("فاصله اسمی قاب‌ها باید مثبت باشد.");
 if(Math.abs(Number(frameYs[0]))>tolerance)throw new RangeError("اولین قاب باید در مختصات صفر باشد.");
 return {bays:intervals.length,length:Number(frameYs[frameYs.length-1]),intervals,frameStationsM:frameYs.map(Number),hasIrregularBay:intervals.some(x=>Math.abs(x-spacing)>tolerance)};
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
  const combinationDefinitions=JSON.parse(byId("spatialCombinationsJson")?.value||"[]");
  if(!loadInput||typeof loadInput!=="object"||Array.isArray(loadInput))throw new Error("ساختار JSON بارها باید یک شیء باشد.");
  if(!Array.isArray(combinationDefinitions))throw new Error("ساختار ترکیب بار باید یک آرایه از ترکیب‌های صریح باشد.");
  const selected=typeof root.getSelectedBracingBays==="function"?root.getSelectedBracingBays():[];
  const bays=stationLayout.bays;
  const geometry={
   lengthM:Number(p.length),baySpacingM:Number(p.spacing),frameStationsM:stationLayout.frameStationsM,
   widthM:Number(p.bays)*Number(p.bayWidth),eaveHeightM:Number(p.height),
   ridgeHeightM:Number(p.height)+Number(p.ridge),columnEmbedmentM:Number(p.columnEmbedment),
   transverseTrussPanels:Number(p.transverseTrussPanels||4),roofProfileType:p.roofProfileType||"gable",
   bracedBays:selected.length?selected.map(b=>Number(b)-1):[0,bays-1]
  };
  const input={geometry,sections,...loadInput};
  const integrationApi=root.SAHROUDGreenhouseSpatialIntegration;
  if(!integrationApi||typeof integrationApi.buildAndAnalyze!=="function")throw new Error("ماژول اتصال مدل فضایی به حل‌گر بارگذاری نشده است.");
  let result,displayAnalysis,combinationSummaries=[];
  if(combinationDefinitions.length){
   const modelApi=root.SAHROUDGreenhouseSpatialModel,combinationApi=root.SAHROUDGreenhouseLoadCombinations,solverApi=root.SAHROUDFrameTruss3D;
   if(!modelApi||typeof modelApi.buildGreenhouseSpatialModel!=="function"||!combinationApi||typeof combinationApi.buildSpatialLoadCombinations!=="function"||!solverApi||typeof solverApi.analyzeFrameTruss3D!=="function")throw new Error("ماژول سازنده مدل، ترکیب بار یا حل‌گر فضایی بارگذاری نشده است.");
   const built=modelApi.buildGreenhouseSpatialModel(input);
   const combinations=combinationApi.buildSpatialLoadCombinations(built.model,combinationDefinitions);
   const analyses=combinations.map(combo=>({combo,analysis:solverApi.analyzeFrameTruss3D(combo.model)}));
   displayAnalysis=analyses[0].analysis;
   combinationSummaries=analyses.map(({combo,analysis})=>{
    const maxDisplacement=analysis.displacements.filter(d=>/_mm$/.test(d.dof)).reduce((m,d)=>Math.max(m,Math.abs(Number(d.value)||0)),0);
    const maxTrussForce=analysis.members.filter(e=>e.type==="truss3d").reduce((m,e)=>Math.max(m,Math.abs(Number(e.axial_N)||0)),0);
    return {id:combo.id,title:combo.title,factors:combo.factors,maxDisplacementComponent_mm:maxDisplacement,maxTrussAxialForce_kN:maxTrussForce/1000,equilibrium:analysis.equilibrium,memberCount:analysis.members.length,designApproval:false};
   });
   result={model:built.model,topology:built.topology,longitudinal:built.longitudinal,topologyChecks:built.checks,analysis:displayAnalysis,checks:{modelBuilt:true,analysisCompleted:true,equilibriumPassed:!!displayAnalysis.equilibrium&&displayAnalysis.equilibrium.passed===true,equilibrium:displayAnalysis.equilibrium||null,loadCombinationsCompleted:analyses.length===combinationDefinitions.length,loadCombinationCount:analyses.length,codeComplianceVerified:false,secondOrderEffects:false,bucklingChecks:false,connectionChecks:false,foundationChecks:false,designApproval:false}};
  }else{
   result=integrationApi.buildAndAnalyze(input);
   displayAnalysis=result.analysis;
  }
  const takeoffApi=root.SAHROUDGreenhouseSpatialTakeoff;
  if(!takeoffApi||typeof takeoffApi.buildSpatialModelTakeoff!=="function")throw new Error("ماژول متره اعضای مدل فضایی بارگذاری نشده است.");
  const quantityTakeoff=takeoffApi.buildSpatialModelTakeoff(result.model);
  viewState.lastResult={...result,loadCombinationResults:combinationSummaries,quantityTakeoff};
  const maxDisplacement=displayAnalysis.displacements.filter(d=>/_mm$/.test(d.dof)).reduce((m,d)=>Math.max(m,Math.abs(Number(d.value)||0)),0);
  const maxTrussForce=displayAnalysis.members.filter(e=>e.type==="truss3d").reduce((m,e)=>Math.max(m,Math.abs(Number(e.axial_N)||0)),0);
  const diagramApi=root.SAHROUDFrameMemberForceDiagrams;
  if(!diagramApi||typeof diagramApi.analyzeForceDiagrams!=="function")throw new Error("ماژول نمودار نیروهای داخلی بارگذاری نشده است.");
  const forceDiagrams=diagramApi.analyzeForceDiagrams(displayAnalysis,40);
  const sectionAssignments=result.model.elements.map(element=>{
   const family=element.sectionKey||null,properties=family&&result.model.sectionCatalog?result.model.sectionCatalog[family]:null;
   const complete=!!(properties&&Number.isFinite(Number(properties.A))&&Number(properties.A)>0&&Number.isFinite(Number(properties.E))&&Number(properties.E)>0);
   return {memberId:element.id,role:element.role||element.type,sectionKey:family||"نامشخص",A:properties?properties.A:null,E:properties?properties.E:null,status:complete?"خواص پایه ثبت‌شده":"نیازمند بررسی"};
  });
  const summary={
   modelType:result.model.modelType,nodes:result.topology.nodes,members:result.topology.elements,frame3dMembers:result.topology.frame3d,truss3dMembers:result.topology.truss3d,
   maxDisplacementComponent_mm:maxDisplacement,maxTrussAxialForce_kN:maxTrussForce/1000,frameMemberForceDiagrams:forceDiagrams.length,
   equilibrium:displayAnalysis.equilibrium,loadCombinationResults:combinationSummaries,quantityTakeoff,checks:result.checks,
   limitations:[combinationSummaries.length?"ضرایب ترکیب بار به‌صورت صریح توسط کاربر وارد شده‌اند؛ انطباق آیین‌نامه‌ای آن‌ها بررسی نشده است.":"ترکیبات بار آیین‌نامه‌ای به‌صورت خودکار تولید نشده‌اند.","نمودارهای نیرو برای نخستین ترکیب واردشده نمایش داده می‌شوند؛ خلاصه همه ترکیب‌ها در گزارش JSON موجود است.","تحلیل مرتبه دوم و P-Delta انجام نشده است.","کمانش و ظرفیت اعضا کنترل نشده‌اند.","اتصالات و فونداسیون کنترل نشده‌اند.","فرض گیرداری پای ستون به‌تنهایی ظرفیت واقعی اتصال به بتن را اثبات نمی‌کند."]
  };
  showResult(summary,forceDiagrams,sectionAssignments);
  if(viewState.enabled&&typeof root.drawModel==="function"&&geometryResult.width)root.drawModel(geometryResult);
  status(displayAnalysis.equilibrium&&displayAnalysis.equilibrium.passed?(combinationSummaries.length?"ترکیب‌های بار صریح تحلیل شدند؛ نمودارها مربوط به نخستین ترکیب هستند. تعادل عددی برقرار است، اما این نتیجه تأیید طراحی نیست.":"تحلیل فضایی اجرا شد و تعادل عددی کل مدل برقرار است؛ این نتیجه تأیید طراحی نیست."):"تحلیل اجرا شد، اما تعادل کل مدل برقرار نیست یا باید بازبینی شود.",!(displayAnalysis.equilibrium&&displayAnalysis.equilibrium.passed));
 }catch(error){
  showResult({error:String(error&&error.message||error),designApproval:false});
  status("تحلیل فضایی اجرا نشد: "+String(error&&error.message||error),true);
 }
}
function refreshSpatialSectionBankOptions(){
 try{
  const profiles=typeof root.SAHROUDGetSectionProfileBank==="function"?root.SAHROUDGetSectionProfileBank():null;
  if(!Array.isArray(profiles))throw new Error("دسترسی به بانک مقاطع محلی برقرار نیست.");
  const api=root.SAHROUDGreenhouseSpatialSectionBank;
  if(!api||!Array.isArray(api.ROLE_KEYS))throw new Error("ماژول نگاشت بانک مقاطع بارگذاری نشده است.");
  for(const key of api.ROLE_KEYS){
   const suffix=key[0].toUpperCase()+key.slice(1),select=byId("spatialProfile"+suffix);
   if(!select)continue;
   const current=select.value;
   select.innerHTML='<option value="">انتخاب از بانک</option>'+profiles.map(p=>'<option value="'+String(p.name).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))+'">'+String(p.name).replace(/[&<>]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;"}[c]))+'</option>').join("");
   if(profiles.some(p=>p.name===current))select.value=current;
  }
  status("spatialSectionBankStatus","فهرست "+profiles.length+" مقطع ثبت‌شده از بانک محلی بارگذاری شد. کامل‌بودن خواص و منابع هنگام انتساب کنترل می‌شود.",false);
 }catch(error){status("spatialSectionBankStatus",error.message,true)}
}
function applySpatialSectionBank(){
 try{
  const api=root.SAHROUDGreenhouseSpatialSectionBank;
  if(!api||typeof api.buildSpatialSectionsFromProfileBank!=="function")throw new Error("ماژول نگاشت بانک مقاطع بارگذاری نشده است.");
  const profiles=typeof root.SAHROUDGetSectionProfileBank==="function"?root.SAHROUDGetSectionProfileBank():null;
  if(!Array.isArray(profiles))throw new Error("بانک مقاطع در دسترس نیست.");
  const selection={};
  for(const key of api.ROLE_KEYS){const suffix=key[0].toUpperCase()+key.slice(1),el=byId("spatialProfile"+suffix);selection[key]=el?el.value:"";}
  const result=api.buildSpatialSectionsFromProfileBank(profiles,selection);
  byId("spatialSectionsJson").value=JSON.stringify(result.sections,null,2);
  status("spatialSectionBankStatus","انتساب موفق: ۷ گروه عضو از بانک مقاطع. خواص ستون با نگاشت محور مستند ثبت شد؛ مدل فضایی هنوز باید جداگانه اجرا و کنترل شود. تأیید طراحی صادر نشده است.",false);
 }catch(error){status("spatialSectionBankStatus","انتساب انجام نشد: "+error.message,true)}
}
root.createSpatialSectionTemplate=createSpatialSectionTemplate;
root.refreshSpatialSectionBankOptions=refreshSpatialSectionBankOptions;
root.applySpatialSectionBank=applySpatialSectionBank;
root.validateSpatialFrameStations=validateSpatialFrameStations;
root.runGreenhouseSpatialAnalysis=runGreenhouseSpatialAnalysis;
root.toggleSpatialTopologyOverlay=toggleSpatialTopologyOverlay;
})(typeof globalThis!=="undefined"?globalThis:this);
