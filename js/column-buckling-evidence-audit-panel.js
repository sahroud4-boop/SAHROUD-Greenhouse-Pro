(function(){
"use strict";
function mount(){
 const target=document.querySelector("#structure"),api=window.SAHROUDColumnBucklingEvidence;
 if(!target||!api||document.getElementById("columnBucklingEvidencePanel"))return;
 const panel=document.createElement("div");panel.id="columnBucklingEvidencePanel";panel.className="card";
 panel.innerHTML=`<h3>دفتر شواهد کمانش ستون‌ها — اویلر دو‌محوره</h3>
 <p class="muted">شناسه و طول واقعی اعضا از آخرین تحلیل قاب معتبر برداشت می‌شود. Kx/Ky، طول‌های مهارنشده، شرایط انتهایی و نگاشت محور مقطع باید صریحاً با مدرک مهندس ثبت شوند؛ مقدار فرضی تولید نمی‌شود.</p>
 <label>دفتر داده‌های مهاربندی و K ستون‌ها (JSON؛ mm و K بدون واحد)</label>
 <textarea id="columnBucklingEvidenceJson" rows="12" dir="ltr" spellcheck="false" style="text-align:left;font-family:monospace" placeholder='{"records":[{"memberId":"ستون-1","unbracedLengthX_mm":5000,"unbracedLengthY_mm":5000,"Kx":1,"Ky":1,"KxSource":"مدرک مهندس","KySource":"مدرک مهندس","KxDate":"2026-12-13","KyDate":"2026-12-13","endCondition":"شرایط انتهایی از دیتیل","restraintDescription":"مهاربندی از نقشه","source":"شماره نقشه","date":"2026-12-13","axisMapping":{"sectionX":"global_X","sectionY":"global_Y","source":"دیتیل جهت‌گذاری"}}]}'></textarea>
 <div class="toolbar"><button type="button" id="columnBucklingAuditRun">ممیزی شواهد و محاسبه Pcr اویلر</button><button type="button" class="btn-soft" id="columnBucklingAuditExtract">نمایش شناسه و طول ستون‌های تحلیل</button></div>
 <div id="columnBucklingAuditOutput"></div><div class="status" id="columnBucklingAuditStatus" aria-live="polite"></div>
 <div class="notice">نسبت N/Pcr فقط غربالگری الاستیک اویلر با تقاضای محوری تحلیل قاب است، نه نسبت بهره‌برداری طراحی. نقص اولیه، تنش پسماند، کمانش موضعی/خمشی‌پیچشی، اثر مرتبه دوم، اندرکنش N-M، ترکیبات بار و تأیید آیین‌نامه‌ای در این خروجی لحاظ نشده‌اند.</div>`;
 target.appendChild(panel);
 const box=panel.querySelector("#columnBucklingEvidenceJson"),out=panel.querySelector("#columnBucklingAuditOutput"),status=panel.querySelector("#columnBucklingAuditStatus");
 function getSnapshot(){
  const bridge=window.SAHROUDGetFrameAnalysisSnapshot;
  if(typeof bridge!=="function")throw new Error("رابط تحلیل جاری قاب در دسترس نیست؛ مدل قاب را تحلیل کنید.");
  return bridge();
 }
 function getMembers(snapshot){
  const adapter=window.SAHROUDColumnBucklingSnapshotAdapter;
  if(!adapter||typeof adapter.extractColumnBucklingMembers!=="function")throw new Error("مبدل آزمون‌شده استخراج داده ستون بارگذاری نشده است.");
  const members=adapter.extractColumnBucklingMembers(snapshot);
  const byId=new Map((snapshot.analysis?.members||[]).map(m=>[String(m?.id||""),m]));
  return members.map(member=>{
   const result=byId.get(member.memberId);
   const diagram=Array.isArray(result?.force_diagram_local)?result.force_diagram_local:[];
   const valid=diagram.map(p=>Number(p?.N_N)).filter(Number.isFinite);
   return {...member,compressionDemand_N:valid.length?Math.max(0,...valid.map(n=>-n)):null};
  });
 }
 panel.querySelector("#columnBucklingAuditExtract").addEventListener("click",()=>{try{const snapshot=getSnapshot(),m=getMembers(snapshot);out.innerHTML="<pre dir='ltr' style='white-space:pre-wrap'>"+escapeHtml(JSON.stringify(m,null,2))+"</pre>";status.textContent="شناسه‌ها و طول‌های استخراج‌شده نمایش داده شدند؛ خواص مقطع باید در مدل موجود باشند."}catch(e){status.textContent="خطا: "+e.message;status.className="status error"}});
 panel.querySelector("#columnBucklingAuditRun").addEventListener("click",()=>{try{const records=JSON.parse(box.value);if(!records||!Array.isArray(records.records))throw new Error("ساختار ورودی باید دارای records آرایه‌ای باشد.");const snapshot=getSnapshot(),result=api.auditColumnBucklingEvidence({members:getMembers(snapshot),records:records.records});const rows=result.results.map(r=>"<tr><td>"+escapeHtml(r.memberId)+"</td><td>"+(r.status==="review"?"مدرک ثبت‌شده — بازبینی":"ناقص")+"</td><td>"+(r.compressionDemand_N===null?"—":r.compressionDemand_N.toFixed(2))+"</td><td>"+(r.PcrEulerX_N===null?"—":r.PcrEulerX_N.toFixed(2))+"</td><td>"+(r.PcrEulerY_N===null?"—":r.PcrEulerY_N.toFixed(2))+"</td><td>"+(r.compressionToEulerX===null?"—":r.compressionToEulerX.toFixed(4))+"</td><td>"+(r.compressionToEulerY===null?"—":r.compressionToEulerY.toFixed(4))+"</td><td>"+escapeHtml(r.issues.join("؛ ")||"بدون نقص ساختاری داده در ممیزی")+"</td></tr>").join("");out.innerHTML="<div class='stats'><div class='stat'><small>ستون‌ها</small><strong>"+result.summary.columns+"</strong></div><div class='stat'><small>ثبت‌شده / بازبینی</small><strong>"+result.summary.documented+"</strong></div><div class='stat'><small>ناقص</small><strong>"+result.summary.missing+"</strong></div><div class='stat'><small>رکوردهای یتیم</small><strong>"+result.summary.orphanRecords+"</strong></div></div><div class='tablewrap'><table><thead><tr><th>شناسه</th><th>وضعیت</th><th>بیشینه فشار N (N)</th><th>Pcr X (N)</th><th>Pcr Y (N)</th><th>N/Pcr X</th><th>N/Pcr Y</th><th>موارد لازم</th></tr></thead><tbody>"+(rows||"<tr><td colspan='8'>تحلیل ستون در دسترس نیست.</td></tr>")+"</tbody></table></div><p class='muted'>"+escapeHtml(result.detail)+"</p>";status.textContent=result.ok?"ممیزی داده‌ای کامل شد؛ بازبینی مهندسی همچنان لازم است.":"ممیزی اجرا شد؛ ورودی‌های ناقص/یتیم در خروجی مشخص شدند.";status.className="status"}catch(e){out.innerHTML="";status.textContent="خطا در ممیزی: "+e.message;status.className="status error"}});
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else mount();
})();