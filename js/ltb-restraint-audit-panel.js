/* Browser UI for the documented member-restraint / LTB consistency audit. No geometry or restraint is inferred. */
(function(){
 "use strict";
 function mount(){
  const target=document.querySelector("#structure");
  const api=window.SAHROUDMemberRestraints;
  if(!target||!api||document.getElementById("ltbEvidenceAuditPanel"))return;
  const panel=document.createElement("div");
  panel.id="ltbEvidenceAuditPanel";
  panel.className="card";
  panel.innerHTML=`
   <h3>دفتر مستندات مهاربندی و ممیزی طول مهارنشده LTB</h3>
   <p class="muted">ورودی‌ها باید از نقشه، دیتاشیت یا دستور مهندس وارد شوند. این پنل هندسه یا اثر مهار را از روی مدل حدس نمی‌زند. نمونه اولیه زیر صرفاً داده آزمایشی است؛ برای پروژه واقعی جایگزین کنید.</p>
   <div class="g2">
    <div><label>دفتر اعضا و نقاط مهار (JSON)</label><textarea id="ltbAuditMemberJson" rows="14" dir="ltr" style="text-align:left;font-family:monospace" spellcheck="false"></textarea></div>
    <div><label>طول هندسی عضوها در دفتر LTB (JSON)</label><textarea id="ltbAuditGeometryJson" rows="14" dir="ltr" style="text-align:left;font-family:monospace" spellcheck="false"></textarea></div>
   </div>
   <div class="toolbar" style="margin:8px 0"><button type="button" class="btn-soft" id="ltbAuditExtractFrame">برداشت طول رفترها از تحلیل قاب</button></div>
   <div style="margin-top:10px"><label>دفتر ورودی LTB و نمودار لنگر تحلیل‌شده (JSON)</label><textarea id="ltbAuditDesignJson" rows="14" dir="ltr" style="width:100%;text-align:left;font-family:monospace" spellcheck="false"></textarea></div>
   <div class="toolbar" style="margin:8px 0"><button type="button" class="btn-soft" id="ltbAuditDraftMoment">ساخت پیش‌نویس نمودار لنگر از تحلیل قاب</button></div>
   <div class="toolbar" style="margin:8px 0"><button type="button" class="btn-soft" id="ltbAuditValidateDesign">ممیزی دفتر ورودی LTB در برابر تحلیل جاری</button></div>
   <div class="g2">
    <div><label>تلرانس ممیزی (mm، حداکثر ۱۰)</label><input id="ltbAuditTolerance" type="number" min="0.001" max="10" step="0.1" value="1"></div>
    <div class="toolbar" style="align-self:end"><button type="button" id="ltbAuditRun">اجرای ممیزی</button><button type="button" class="btn-soft" id="ltbAuditSample">بارگذاری نمونه آزمایشی</button><button type="button" class="btn-soft" id="ltbAuditClear">پاک‌کردن ورودی‌ها</button></div>
   </div>
   <div id="ltbAuditOutput"></div><div class="status" id="ltbAuditStatus" aria-live="polite"></div>
   <div class="notice">وضعیت «سازگار/بازبینی» صرفاً تطبیق طول ثبت‌شده با بیشترین فاصله نقاطی است که صریحاً اثر LTB آن‌ها علامت خورده و منبع دارند. این نتیجه ظرفیت مهار، مقاومت LTB، اتصال یا تأیید طراحی را اثبات نمی‌کند.</div>`;
  target.appendChild(panel);
  const memberBox=panel.querySelector("#ltbAuditMemberJson"),geometryBox=panel.querySelector("#ltbAuditGeometryJson"),designBox=panel.querySelector("#ltbAuditDesignJson"),output=panel.querySelector("#ltbAuditOutput"),status=panel.querySelector("#ltbAuditStatus");
  const sampleMember=[{memberId:"DEMO-R1",memberType:"rafter",unbracedLengthX_mm:1000,unbracedLengthY_mm:1000,lateralTorsionalUnbracedLength_mm:500,lateralRestraint:"نمونه آزمایشی - نیازمند مدرک واقعی",torsionalRestraint:"نمونه آزمایشی - نیازمند مدرک واقعی",endCondition:"شرایط انتهایی نمونه",source:"داده آزمایشی، نه نقشه اجرایی",date:"2026-12-06",restraints:[{position_mm:0,type:"نقطه انتهایی نمونه",effectiveForLtb:true,source:"نمونه آزمایشی"},{position_mm:500,type:"نقطه میانی نمونه",effectiveForLtb:true,source:"نمونه آزمایشی"},{position_mm:1000,type:"نقطه انتهایی نمونه",effectiveForLtb:true,source:"نمونه آزمایشی"}]}];
  const sampleGeometry=[{memberId:"DEMO-R1",memberLength_mm:1000}];
  function loadSample(){memberBox.value=JSON.stringify(sampleMember,null,2);geometryBox.value=JSON.stringify(sampleGeometry,null,2);output.innerHTML="";status.textContent="نمونه آموزشی بارگذاری شد؛ این مقادیر را برای ممیزی واقعی با داده مستند جایگزین کنید.";}
  function run(){
   try{
    const members=JSON.parse(memberBox.value),ltb=JSON.parse(geometryBox.value),tol=panel.querySelector("#ltbAuditTolerance").value;
    if(!Array.isArray(members)||!Array.isArray(ltb))throw new Error("هر دو ورودی JSON باید آرایه باشند.");
    const result=api.auditLtbUnbracedLengthConsistency({memberRecords:members,ltbRecords:ltb,tolerance_mm:tol});
    const rows=result.results.map(r=>`<tr><td>${escapeHtml(r.memberId)}</td><td>${r.status==="review"?"سازگار — بازبینی":"missing"===r.status?"مدرک/داده ناقص":"عدم تطابق"}</td><td>${r.declaredLb_mm==null?"—":Number(r.declaredLb_mm).toFixed(2)}</td><td>${r.derivedMaxGap_mm==null?"—":Number(r.derivedMaxGap_mm).toFixed(2)}</td><td>${r.delta_mm==null?"—":Number(r.delta_mm).toFixed(2)}</td><td>${escapeHtml((r.issues||[]).join("؛ ")||"بدون مغایرت در این ممیزی")}</td></tr>`).join("");
    output.innerHTML=`<div class="stats"><div class="stat"><small>تعداد اعضا</small><strong>${result.summary.members}</strong></div><div class="stat"><small>سازگار (نیازمند بازبینی)</small><strong>${result.summary.consistent}</strong></div><div class="stat"><small>ناقص</small><strong>${result.summary.missing}</strong></div><div class="stat"><small>عدم تطابق</small><strong>${result.summary.mismatch}</strong></div></div><div class="tablewrap"><table><thead><tr><th>شناسه عضو</th><th>وضعیت</th><th>Lb ثبت‌شده (mm)</th><th>بیشترین فاصله (mm)</th><th>اختلاف (mm)</th><th>جزئیات</th></tr></thead><tbody>${rows||"<tr><td colspan='6'>هیچ رکوردی وجود ندارد.</td></tr>"}</tbody></table></div><p class="muted">${escapeHtml(result.detail||"")}</p>`;
    status.textContent=result.ok?"ممیزی داده‌ای کامل شد؛ همه موارد در این بررسی سازگارند اما این به‌معنای تأیید طراحی نیست.":"ممیزی اجرا شد؛ رکوردهای ناقص یا مغایر در جدول مشخص شده‌اند.";
   }catch(e){output.innerHTML="";status.textContent="خطا در ورودی یا ممیزی: "+e.message;status.className="status error";}
  }
  function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
  panel.querySelector("#ltbAuditExtractFrame").addEventListener("click",()=>{
   try{
    const bridge=window.SAHROUDGetFrameAnalysisSnapshot;
    if(typeof bridge!=="function")throw new Error("رابط برداشت خروجی تحلیل قاب در برنامه موجود نیست.");
    const snapshot=bridge(),elements=Array.isArray(snapshot.model?.elements)?snapshot.model.elements:[],members=Array.isArray(snapshot.analysis?.members)?snapshot.analysis.members:[];
    const rafters=elements.filter(e=>String(e.id||"").startsWith("رفتر "));
    const rows=rafters.map(e=>{const member=members.find(m=>String(m.id)===String(e.id));if(!member||!(Number(member.length_mm)>0))throw new Error("طول تحلیل‌شده برای عضو "+e.id+" یافت نشد.");return {memberId:String(e.id),memberLength_mm:Number(member.length_mm),source:"طول از مدل و تحلیل قاب؛ نقاط و اثر مهار LTB تعیین نشده‌اند"};});
    if(!rows.length)throw new Error("عضو رفتر با پیشوند «رفتر » در مدل تحلیل‌شده شناسایی نشد.");
    geometryBox.value=JSON.stringify(rows,null,2);output.innerHTML="";status.textContent="طول تحلیل‌شده "+rows.length+" رفتر برداشت شد. نقاط مهار، Lb و اثربخشی LTB همچنان باید جداگانه با مستندات واقعی تکمیل شوند.";
   }catch(e){status.textContent="برداشت ناموفق: "+e.message;status.className="status error";}
  });
  panel.querySelector("#ltbAuditDraftMoment").addEventListener("click",()=>{
   try{
    const bridge=window.SAHROUDGetFrameAnalysisSnapshot,api=window.SAHROUDLtbInputRegister;
    if(typeof bridge!=="function")throw new Error("رابط برداشت خروجی تحلیل قاب در برنامه موجود نیست.");
    if(!api||typeof api.buildLtbMomentDiagramDraft!=="function")throw new Error("ماژول پیش‌نویس ورودی LTB بارگذاری نشده است.");
    const snapshot=bridge(),raw=designBox.value.trim(),existing=raw?JSON.parse(raw):{records:[]};
    if(!existing||!Array.isArray(existing.records))throw new Error("دفتر ورودی LTB باید شیء دارای آرایه records باشد.");
    const draft=api.buildLtbMomentDiagramDraft({model:snapshot.model,analysis:snapshot.analysis,existingInputs:existing});
    if(!draft.ok)throw new Error(draft.detail||"ساخت پیش‌نویس نمودار لنگر ناموفق بود.");
    designBox.value=JSON.stringify({records:draft.records},null,2);
    geometryBox.value=JSON.stringify(draft.records.map(r=>({memberId:r.memberId,memberLength_mm:r.memberLength_mm,source:"طول و نمودار لنگر از تحلیل قاب جاری؛ اثر مهار و پارامترهای طراحی تعیین نشده‌اند"})),null,2);
    output.innerHTML="";
    status.textContent="پیش‌نویس داده‌های "+draft.records.length+" رفتر ساخته شد؛ نمودار لنگر از تحلیل قاب جاری برداشت شد. Cb، محور خمشی، شکل مقطع، ارتفاع بار، سختی/ظرفیت مهار و مبنای آیین‌نامه‌ای باید جداگانه تکمیل و مستند شوند.";
    status.className="status";
   }catch(e){status.textContent="ساخت پیش‌نویس ناموفق: "+e.message;status.className="status error";}
  });
  panel.querySelector("#ltbAuditValidateDesign").addEventListener("click",()=>{
   try{
    const bridge=window.SAHROUDGetFrameAnalysisSnapshot,api=window.SAHROUDLtbInputRegister;
    if(typeof bridge!=="function")throw new Error("رابط برداشت خروجی تحلیل قاب در برنامه موجود نیست.");
    if(!api||typeof api.assessLtbDesignInputs!=="function"||typeof api.validateLtbDesignInputs!=="function")throw new Error("ماژول ممیزی ورودی LTB بارگذاری نشده است.");
    const snapshot=bridge(),input=JSON.parse(designBox.value||"{}");
    if(!input||!Array.isArray(input.records))throw new Error("دفتر ورودی LTB باید شیء دارای آرایه records باشد.");
    const report=api.assessLtbDesignInputs({model:snapshot.model,ltbInputs:input}),validation=api.validateLtbDesignInputs(input);
    const rows=report.rafters.map(r=>'<tr><td>'+escapeHtml(r.memberId)+'</td><td>'+(r.status==="review"?"مدارک کامل — فقط بازبینی":"ناقص")+'</td><td>'+ (r.length_mm==null?"—":Number(r.length_mm).toFixed(1))+'</td><td>'+escapeHtml(r.issues.join("؛ ")||"خطای ساختاریافته‌ای در این بررسی یافت نشد")+'</td></tr>').join("");
    const errors=validation.errors.map(e=>'<li>'+escapeHtml(e)+'</li>').join("");
    const globals=report.globalIssues.map(e=>'<li>'+escapeHtml(e)+'</li>').join("");
    output.innerHTML='<div class="result"><strong>نتیجه ممیزی مدارک: '+(report.status==="review"?"نیازمند بازبینی مهندسی":"ناقص — اقدام لازم")+'</strong><p class="muted">رفترها: '+report.rafters.length+' | خطاهای اعتبارسنجی: '+validation.errors.length+' | رکوردهای یتیم: '+report.orphanRecords.length+' | شناسه‌های تکراری: '+report.duplicateRecordIds.length+'</p><div class="tablewrap"><table><thead><tr><th>عضو</th><th>وضعیت</th><th>طول هندسی (mm)</th><th>یافته‌ها</th></tr></thead><tbody>'+ (rows||'<tr><td colspan="4">رفتر قابل ممیزی نیست.</td></tr>')+'</tbody></table></div>'+(errors?'<h4>خطاهای ورودی</h4><ul>'+errors+'</ul>':"")+(globals?'<h4>موارد سراسری</h4><ul>'+globals+'</ul>':"")+'</div>';
    status.textContent="ممیزی مدارک انجام شد؛ حتی در صورت تکمیل همه ورودی‌ها، این گزارش ظرفیت LTB، اثربخشی مهار یا تأیید طراحی را محاسبه/اثبات نمی‌کند.";
    status.className="status";
   }catch(e){output.innerHTML="";status.textContent="ممیزی دفتر LTB ناموفق: "+e.message;status.className="status error";}
  });
  panel.querySelector("#ltbAuditRun").addEventListener("click",run);
  panel.querySelector("#ltbAuditSample").addEventListener("click",loadSample);
  panel.querySelector("#ltbAuditClear").addEventListener("click",()=>{memberBox.value="";geometryBox.value="";designBox.value="";output.innerHTML="";status.textContent="ورودی‌ها پاک شدند.";});
  loadSample();
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount,{once:true});else mount();
})();