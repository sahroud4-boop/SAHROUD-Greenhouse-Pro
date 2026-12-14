/* Integrity audit for the simplified longitudinal 3D axial-bracing model.
   It verifies topology, shared-layout coordinates, brace mapping, restraints and applied resultant.
   It does not derive code wind loads or certify the real greenhouse load path. */
(function(root){
 "use strict";
 const near=(a,b,tol=1e-7)=>Number.isFinite(Number(a))&&Number.isFinite(Number(b))&&Math.abs(Number(a)-Number(b))<=tol*Math.max(1,Math.abs(Number(a)),Math.abs(Number(b)));
 const samePair=(a,b,i,j)=>a===i&&b===j;
 function auditLongitudinalTrussModel(model,input){
  const errors=[],warnings=[];
  if(!model||model.modelType!=="idealized-3D-axial-longitudinal-bracing")errors.push("نوع مدل خرپای طولی سه‌بعدی معتبر نیست.");
  const g=input&&input.geometry,frameYs=input&&input.frameYs,selected=input&&input.selectedBracingBays,force=Number(input&&input.forceKN);
  if(!g||!Array.isArray(frameYs)||frameYs.length<2||!Array.isArray(selected)||!Number.isFinite(force))errors.push("هندسه، مختصات قاب‌ها، دهانه‌های مهاربندی یا برآیند بار مرجع ناقص است.");
  if(errors.length)return {ok:false,errors,warnings,scope:"longitudinal-model-integrity-only"};
  const bays=Number(g.bays),bw=Number(g.bayWidth),length=Number(g.length),height=Number(g.height),ridge=Number(g.ridge),embed=Number(g.columnEmbedment||0);
  if(!Number.isInteger(bays)||bays<1||![bw,length,height,ridge,embed].every(Number.isFinite)||bw<=0||length<=0||height<=0||ridge<=0||embed<0)errors.push("ابعاد مرجع خرپای طولی معتبر نیست.");
  if(frameYs.some((y,i)=>!Number.isFinite(Number(y))||(i>0&&Number(y)<=Number(frameYs[i-1])))||!near(frameYs[0],0)||!near(frameYs[frameYs.length-1],length))errors.push("مختصات قاب‌های واقعی باید صعودی و از صفر تا طول گلخانه باشند.");
  if(selected.some(b=>!Number.isInteger(b)||b<1||b>=frameYs.length)||new Set(selected).size!==selected.length)errors.push("فهرست دهانه‌های مهاربندی نامعتبر یا تکراری است.");
  const nodes=Array.isArray(model.nodes)?model.nodes:[],elements=Array.isArray(model.elements)?model.elements:[],stationY=Array.isArray(model.stationY_mm)?model.stationY_mm:[];
  if(stationY.length<2||stationY.some((y,i)=>!Number.isFinite(Number(y))||(i>0&&y<=stationY[i-1]))||!near(stationY[0],0)||!near(stationY[stationY.length-1],length*1000))errors.push("ایستگاه‌های نماینده مدل باید صعودی و شامل دو انتهای گلخانه باشند.");
  const layoutApi=typeof module!=="undefined"&&module.exports?require("./greenhouse-member-layout.js"):root.SAHROUDGreenhouseMemberLayout;
  if(!layoutApi||typeof layoutApi.buildGreenhouseMemberLayout!=="function")errors.push("موتور مرجع مشترک هندسه و متره بارگذاری نشده است.");
  let sharedLayout=null;
  if(layoutApi&&typeof layoutApi.buildGreenhouseMemberLayout==="function"){
   try{sharedLayout=layoutApi.buildGreenhouseMemberLayout({geometry:g,frameYs,braceIntervals:selected.map(bay=>({bay,y0:Number(frameYs[bay-1]),y1:Number(frameYs[bay])}))});}
   catch(e){errors.push("ساخت هندسه مرجع مشترک ناموفق است: "+e.message);}
  }
  const nStations=stationY.length,nps=2*(bays+1)+bays,expectedNodeCount=nStations*nps;
  if(nodes.length!==expectedNodeCount)errors.push("تعداد گره‌ها با شبکه ایستگاه‌های طولی و قاب عرضی سازگار نیست.");
  const nodeIndex=(si,kind,j)=>si*nps+(kind==="base"?2*j:kind==="eave"?2*j+1:2*(bays+1)+j);
  for(let si=0;si<nStations;si++){
   for(let j=0;j<=bays;j++){
    const x=j*bw*1000,base=nodeIndex(si,"base",j),eave=nodeIndex(si,"eave",j),y=stationY[si];
    const b=nodes[base],e=nodes[eave];
    if(!b||!near(b.x,x)||!near(b.y,y)||!near(b.z,-embed*1000))errors.push("مختصات گره پای ستون شبکه طولی نامنطبق است؛ ایستگاه "+(si+1)+"، محور "+(j+1)+".");
    if(!e||!near(e.x,x)||!near(e.y,y)||!near(e.z,height*1000))errors.push("مختصات گره لبه سقف شبکه طولی نامنطبق است؛ ایستگاه "+(si+1)+"، محور "+(j+1)+".");
   }
   for(let j=0;j<bays;j++){
    const r=nodes[nodeIndex(si,"ridge",j)];
    if(!r||!near(r.x,(j+.5)*bw*1000)||!near(r.y,stationY[si])||!near(r.z,(height+ridge)*1000))errors.push("مختصات گره تاج خرپای طولی نامنطبق است؛ ایستگاه "+(si+1)+"، دهانه "+(j+1)+".");
   }
  }
  const expected=[];
  const add=(id,i,j,role,kind)=>expected.push({id,i,j,sectionRole:role,kind});
  for(let si=0;si<nStations;si++){
   for(let j=0;j<=bays;j++){add("ستون محیطی "+(j+1)+" - مقطع "+(si+1),nodeIndex(si,"base",j),nodeIndex(si,"eave",j),"columns","ستون/تکیه‌گاه محیطی");if(j<bays)add("کلاف پای عرضی "+(j+1)+" - مقطع "+(si+1),nodeIndex(si,"base",j),nodeIndex(si,"base",j+1),"ties","کلاف عرضی مفهومی")}
   for(let j=0;j<bays;j++){const e0=nodeIndex(si,"eave",j),e1=nodeIndex(si,"eave",j+1),r=nodeIndex(si,"ridge",j);add("رفتر چپ دهانه "+(j+1)+" - مقطع "+(si+1),e0,r,"rafters","رفتر عرضی محوری");add("رفتر راست دهانه "+(j+1)+" - مقطع "+(si+1),r,e1,"rafters","رفتر عرضی محوری");add("قطری عرضی معادل چپ دهانه "+(j+1)+" - مقطع "+(si+1),nodeIndex(si,"base",j),r,"ties","قطری عرضی معادل");add("قطری عرضی معادل راست دهانه "+(j+1)+" - مقطع "+(si+1),nodeIndex(si,"base",j+1),r,"ties","قطری عرضی معادل")}
  }
  for(let si=0;si<nStations-1;si++){
   for(let j=0;j<=bays;j++){add("ریل پای طولی "+(j+1)+" - پنل "+(si+1),nodeIndex(si,"base",j),nodeIndex(si+1,"base",j),"longitudinal","ریل طولی");add("تیر لبه طولی "+(j+1)+" - پنل "+(si+1),nodeIndex(si,"eave",j),nodeIndex(si+1,"eave",j),"longitudinal","تیر لبه طولی")}
   for(let j=0;j<bays;j++)add("تیر تاج طولی "+(j+1)+" - پنل "+(si+1),nodeIndex(si,"ridge",j),nodeIndex(si+1,"ridge",j),"longitudinal","تیر تاج طولی");
  }
  const stationApi=typeof module!=="undefined"&&module.exports?require("./greenhouse-longitudinal-stations.js"):root.SAHROUDGreenhouseLongitudinalStations;
  let mapping=[],panels=[];
  if(!stationApi||typeof stationApi.mapSelectedBracingBays!=="function")errors.push("ماژول نگاشت دقیق دهانه‌های مهاربندی برای ممیزی بارگذاری نشده است.");
  else{
   try{const exact=stationApi.mapSelectedBracingBays(frameYs,stationY.map(y=>Number(y)/1000),selected);mapping=exact.panelMap;panels=exact.panels;}
   catch(e){errors.push("نگاشت دقیق دهانه‌های مهاربندی در ممیزی ناموفق است: "+e.message);}
  }
  if(JSON.stringify(model.generationInputs?.bracingBays)!==JSON.stringify(selected))errors.push("دهانه‌های مهاربندی مدل با انتخاب‌های هندسی فعلی برابر نیستند.");
  if(JSON.stringify(model.generationInputs?.bracingPanelMap)!==JSON.stringify(mapping))errors.push("نگاشت دهانه‌های واقعی به پنل‌های نماینده نادرست یا ناقص است.");
  if(JSON.stringify(model.bracedPanels)!==JSON.stringify(panels))errors.push("فهرست پنل‌های مهاربندی‌شده با نگاشت دهانه‌های واقعی سازگار نیست.");
  for(const panel of panels){
   const si=panel;
   for(const j of [0,bays]){add("مهاربند X دیوار جانبی A "+j+" پنل "+(si+1),nodeIndex(si,"base",j),nodeIndex(si+1,"eave",j),"braces","مهاربند دیوار جانبی");add("مهاربند X دیوار جانبی B "+j+" پنل "+(si+1),nodeIndex(si,"eave",j),nodeIndex(si+1,"base",j),"braces","مهاربند دیوار جانبی")}
   for(let j=0;j<bays;j++){const e0=nodeIndex(si,"eave",j),e1=nodeIndex(si,"eave",j+1),r=nodeIndex(si,"ridge",j),e0n=nodeIndex(si+1,"eave",j),e1n=nodeIndex(si+1,"eave",j+1),rn=nodeIndex(si+1,"ridge",j);add("مهاربند سقف چپ A دهانه "+(j+1)+" پنل "+(si+1),e0,rn,"braces","مهاربند سقفی");add("مهاربند سقف چپ B دهانه "+(j+1)+" پنل "+(si+1),r,e0n,"braces","مهاربند سقفی");add("مهاربند سقف راست A دهانه "+(j+1)+" پنل "+(si+1),r,e1n,"braces","مهاربند سقفی");add("مهاربند سقف راست B دهانه "+(j+1)+" پنل "+(si+1),e1,rn,"braces","مهاربند سقفی")}
  }
  if(elements.length!==expected.length)errors.push("تعداد اعضای خرپای طولی با توپولوژی مورد انتظار برابر نیست: انتظار "+expected.length+"، موجود "+elements.length+".");
  const actualById=new Map();
  for(const el of elements){if(!el||!el.id||actualById.has(String(el.id)))errors.push("شناسه عضو خالی یا تکراری در خرپای طولی وجود دارد.");else actualById.set(String(el.id),el)}
  for(const ex of expected){const el=actualById.get(ex.id);if(!el){errors.push("عضو مورد انتظار در مدل موجود نیست: "+ex.id+".");continue}if(!samePair(el.i,el.j,ex.i,ex.j)||el.sectionRole!==ex.sectionRole||el.kind!==ex.kind)errors.push("اتصال گره یا نقش عضو با توپولوژی مرجع برابر نیست: "+ex.id+".")}
  if(sharedLayout&&sharedLayout.members.braces.length!==selected.length*(4+4*bays))errors.push("تعداد مهاربندهای هندسه مرجع مشترک با آرایش انتخابی سازگار نیست.");
  const braces=elements.filter(x=>x.sectionRole==="braces");
  if(braces.length!==panels.length*(4+4*bays))errors.push("تعداد مهاربندهای طولی/سقفی با پنل‌های انتخاب‌شده سازگار نیست.");
  for(const item of mapping){const panel=item.representativePanel,actual0=stationY[panel]/1000,actual1=stationY[panel+1]/1000;if(!near(item.y0,actual0)||!near(item.y1,actual1))errors.push("دو انتهای دهانه مهاربندی واقعی "+item.bay+" دقیقاً بر ایستگاه‌های متوالی منطبق نیستند.");}
  const expectedRestraints=[];
  for(let si=0;si<nStations;si++)for(let j=0;j<=bays;j++)expectedRestraints.push({node:nodeIndex(si,"base",j),dofs:[true,si===0||si===nStations-1,true]});
  if(JSON.stringify(model.restraints)!==JSON.stringify(expectedRestraints))errors.push("قیود پایه با فرضیات صریح مدل طولی مطابقت ندارند.");
  const topNodes=[];for(let j=0;j<=bays;j++)topNodes.push(nodeIndex(0,"eave",j));for(let j=0;j<bays;j++)topNodes.push(nodeIndex(0,"ridge",j));
  const loads=Array.isArray(model.loads)?model.loads:[],totalN=force*1000,perNode=totalN/topNodes.length;
  if(loads.length!==topNodes.length)errors.push("تعداد بارهای گره‌ای با توزیع بار تعریف‌شده برابر نیست.");
  const loadByNode=new Map();for(const l of loads){if(loadByNode.has(l.node))errors.push("برای یک گره بیش از یک بار ثبت شده است.");loadByNode.set(l.node,l)}
  for(const node of topNodes){const l=loadByNode.get(node);if(!l||!near(l.fx??0,0)||!near(l.fy,perNode)||!near(l.fz??0,0))errors.push("بار گره‌ای جلوی سازه با توزیع یکنواخت برآیند طولی سازگار نیست؛ گره "+node+".")}
  const sum={fx:0,fy:0,fz:0,mx:0,my:0,mz:0};
  for(const l of loads){if(!Number.isInteger(l.node)||!nodes[l.node]){errors.push("بار به گره نامعتبر ارجاع داده شده است.");continue}const n=nodes[l.node],fx=Number(l.fx||0),fy=Number(l.fy||0),fz=Number(l.fz||0);if(![fx,fy,fz].every(Number.isFinite)){errors.push("بار گره‌ای شامل مؤلفه غیرمتناهی است.");continue}sum.fx+=fx;sum.fy+=fy;sum.fz+=fz;sum.mx+=Number(n.y)*fz-Number(n.z)*fy;sum.my+=Number(n.z)*fx-Number(n.x)*fz;sum.mz+=Number(n.x)*fy-Number(n.y)*fx}
  if(!near(sum.fx,0)||!near(sum.fy,totalN)||!near(sum.fz,0))errors.push("برآیند نیروهای اعمالی با نیروی کل واردشده از رابط برابر نیست.");
  const ld=model.loadDistribution||{};
  if(!near(ld.totalN,totalN)||!near(ld.perNodeN,perNode)||!near(ld.resultantN,totalN)||ld.nodeCount!==topNodes.length||ld.distribution!=="equal")errors.push("خلاصه توزیع بار ذخیره‌شده با بارهای واقعی مدل مطابقت ندارد.");
  if(nStations<frameYs.length)warnings.push("مدل طولی فقط ایستگاه‌های نماینده را برای محدودیت ظرفیت حل‌گر نگه می‌دارد؛ دهانه‌های مهاربندی انتخاب‌شده دقیقاً در مدل حضور دارند، اما قاب‌های بدون مهاربندِ حذف‌شده به‌صورت مستقل مدل نشده‌اند.");
  return {ok:errors.length===0,errors,warnings,scope:"longitudinal-model-integrity-only",checked:{nodes:nodes.length,members:elements.length,braceMembers:braces.length,bracedRepresentativePanels:panels,selectedActualBracingBays:selected,appliedResultant:sum,loadDistribution:"equal to front eave/ridge nodes",supports:"base X/Z fixed; Y fixed at both end stations",sharedLayoutComparison:sharedLayout?"shared member-layout engine":"unavailable",sharedLayoutBraceMembers:sharedLayout?.members?.braces?.length??null}};
 }
 const api={auditLongitudinalTrussModel};
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
 root.SAHROUDGreenhouseLongitudinalTrussAudit=api;
})(typeof globalThis!=="undefined"?globalThis:this);
