/* SAHROUD structural load register — traceable inputs only; no inferred design loads. */
(function(root){
 "use strict";
 const STORE="sahroud.structuralLoadRegister.v1";
 const TYPES=[
  ["G","بار مرده"],["Q","بار زنده/بهره‌برداری"],["S","بار برف"],["W","بار باد"],
  ["E","اثر زلزله"],["R","باران/آب‌ماندگی"],["I","یخ"],["T","دما"],["O","سایر"]
 ];
 const $=id=>document.getElementById(id);
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const read=()=>{try{const x=JSON.parse(localStorage.getItem(STORE)||"[]");return Array.isArray(x)?x:[]}catch(_){return []}};
 const write=x=>localStorage.setItem(STORE,JSON.stringify(x));
 const validUrl=s=>{try{const u=new URL(s);return ["http:","https:"].includes(u.protocol)}catch(_){return false}};
 function render(){
  const host=$("sahroudLoadRegisterRows");if(!host)return;
  const rows=read();
  $("sahroudLoadRegisterCount").textContent=rows.length+" رکورد";
  $("sahroudLoadRegisterUserCount").textContent=rows.filter(x=>x.status==="user").length+" ورودی کاربر";
  host.innerHTML=rows.length?rows.map((x,i)=>{
   const targetCase=root.SAHROUDStructuralLoadCases?.recordToCase?.[x.type];
   const transferable=!!(targetCase&&root.SAHROUDStructuralLoadCases?.prepareFrameLoadInput(x,targetCase)?.ok);
   return '<tr><td>'+esc(x.name)+'</td><td>'+esc((TYPES.find(t=>t[0]===x.type)||["","—"])[1])+'</td><td>'+esc(x.value)+' '+esc(x.unit)+'</td><td>'+esc(x.reference)+'</td><td>'+esc(x.edition)+'</td><td><span class="badge">'+(x.status==="user"?"ورودی کاربر":"نیازمند بررسی فنی")+'</span></td><td><button class="btn-soft" data-use="'+esc(x.id)+'" type="button" '+(transferable?"":"disabled")+' title="انتقال صریح به ورودی مقدماتی قاب">انتقال به قاب</button> <button class="btn-soft" data-del="'+i+'" type="button">حذف</button></td></tr>';
  }).join(""):'<tr><td colspan="7">هنوز هیچ مقدار باری ثبت نشده است. مقادیر خالی به‌صورت عمدی پیش‌فرض هستند.</td></tr>';
  host.querySelectorAll("[data-del]").forEach(b=>b.addEventListener("click",()=>{const a=read();a.splice(Number(b.dataset.del),1);write(a);render()}));
  host.querySelectorAll("[data-use]").forEach(b=>b.addEventListener("click",()=>applyToFrame(b.dataset.use)));
  const blocked=rows.some(x=>!Number.isFinite(x.value)||!x.unit||!x.reference||!x.edition||!x.scope||!x.date||!x.status);
  $("sahroudLoadRegisterGate").textContent=blocked||!rows.length?"ثبت بارها ناقص است؛ این دفتر فقط شناسنامه ورودی‌هاست و هیچ بار طراحی را خودکار به مدل قاب تزریق نمی‌کند.":"رکوردها از نظر فیلدهای پایه کامل‌اند؛ این وضعیت به معنی تأیید مهندسی نیست. کنترل منبع، سازگاری واحدها، انطباق آیین‌نامه‌ای و تبدیل بار به مدل قاب باید جداگانه بازبینی شود.";
 }
 function applyToFrame(id){
  const record=read().find(x=>String(x.id)===String(id));if(!record)return;
  const cases=root.SAHROUDStructuralLoadCases,caseType=cases?.recordToCase?.[record.type],prepared=cases?.prepareFrameLoadInput(record,caseType);
  if(!prepared?.ok){$("sahroudLoadRegisterStatus").textContent=prepared?.reason||"انتقال بار انجام نشد.";return}
  const targetId=({D:"sD",L:"sL",W:"sW",S:"sS"})[caseType],target=$(targetId);if(!target)return;
  target.value=String(prepared.valueKnm2);
  Object.assign(target.dataset,{sourceRecordId:prepared.recordId,sourceRecordName:prepared.name,sourceRecordReference:prepared.reference,sourceRecordEdition:prepared.edition,sourceRecordStatus:prepared.reviewStatus,sourceRecordUnit:prepared.unit,sourceRecordValue:String(prepared.valueKnm2)});
  $("sahroudLoadRegisterStatus").textContent="رکورد «"+prepared.name+"» به ورودی "+caseType+" منتقل شد؛ مقدار با واحد kN/m² و پیوند منبع ثبت شد. وضعیت رکورد همچنان "+prepared.reviewStatus+" است و تأیید مهندسی محسوب نمی‌شود.";
 }
 function add(){
  const value=$("slrValue").value.trim(),url=$("slrUrl").value.trim();
  if(!value||!$("slrUnit").value.trim()||!$("slrReference").value.trim()||!$("slrEdition").value.trim()||!$("slrScope").value.trim()||!$("slrDate").value||!validUrl(url)){
   $("sahroudLoadRegisterStatus").textContent="مقدار، واحد، مرجع، ویرایش، دامنه کاربرد، تاریخ و نشانی معتبر http/https منبع الزامی است.";return;
  }
  const n=Number(value);if(!Number.isFinite(n)||(n<0&&$("slrType").value!=="W")){$("sahroudLoadRegisterStatus").textContent="مقدار باید متناهی باشد؛ مقدار منفی فقط برای فشار/مکش باد W و با قرارداد علامت صریح مجاز است.";return}
  const rows=read();rows.push({id:"load-"+Date.now(),type:$("slrType").value,name:$("slrName").value.trim()||"بار ثبت‌شده",value:n,unit:$("slrUnit").value.trim(),reference:$("slrReference").value.trim(),edition:$("slrEdition").value.trim(),scope:$("slrScope").value.trim(),date:$("slrDate").value,url,status:$("slrStatus").value,notes:$("slrNotes").value.trim(),createdAt:new Date().toISOString()});
  write(rows);["slrValue","slrUnit","slrReference","slrEdition","slrScope","slrUrl","slrNotes"].forEach(id=>$(id).value="");$("sahroudLoadRegisterStatus").textContent="رکورد بار ذخیره شد؛ هنوز به حل‌گر قاب متصل نشده است.";render();
 }
 function selfTest(){
  const before=read(),sample={id:"self-test",type:"G",name:"test",value:1,unit:"kN/m²",reference:"test",edition:"test",scope:"test",date:"2026-01-01",url:"https://example.org",status:"user"};
  let ok=true;try{write([...before,sample]);ok=read().some(x=>x.id==="self-test")}catch(_){ok=false}finally{write(before);render()}
  $("sahroudLoadRegisterStatus").textContent=ok?"آزمون ذخیره‌سازی و بازیابی موفق بود.":"آزمون ذخیره‌سازی ناموفق بود.";
 }
 function mount(){
  const frame=$("frameModel");if(!frame)return;
  const section=document.getElementById("structure");if(!section)return;
  const panel=document.createElement("div");panel.className="card";panel.style.marginBottom="14px";
  panel.innerHTML='<h3>دفتر ثبت و ردیابی بارهای سازه‌ای</h3><p class="muted">ثبت بارهای مرده، بهره‌برداری، برف، باد، زلزله و اثرات محیطی همراه با واحد، مرجع، ویرایش، دامنه کاربرد و تاریخ. این دفتر عمداً هیچ مقدار اقلیمی یا ضریب آیین‌نامه‌ای را حدس نمی‌زند و فعلاً بارها را به حل‌گر قاب تزریق نمی‌کند. وضعیت «تأیید مهندس» از داخل این فرم قابل انتخاب نیست.</p><div class="stats"><div class="stat"><small>کل رکوردها</small><strong id="sahroudLoadRegisterCount">۰</strong></div><div class="stat"><small>رکوردهای ورودی کاربر</small><strong id="sahroudLoadRegisterUserCount">۰</strong></div></div><div class="g3"><div><label>نوع بار</label><select id="slrType">'+TYPES.map(t=>'<option value="'+t[0]+'">'+t[1]+'</option>').join("")+'</select></div><div><label>عنوان/شرح بار</label><input id="slrName" placeholder="مثلاً بار برف روی بام"></div><div><label>مقدار عددی</label><input id="slrValue" type="number" min="0" step="any" placeholder="بدون مقدار پیش‌فرض"></div><div><label>واحد</label><input id="slrUnit" placeholder="مثلاً kN/m²"></div><div><label>مرجع دقیق / بند / جدول</label><input id="slrReference" placeholder="عنوان سند و شماره بند"></div><div><label>ویرایش / سال انتشار</label><input id="slrEdition" placeholder="مثلاً ویرایش و سال"></div><div><label>دامنه کاربرد و فرض‌ها</label><input id="slrScope" placeholder="نوع سازه، ارتفاع، شرایط سایت..."></div><div><label>تاریخ برداشت/بازبینی</label><input id="slrDate" type="date"></div><div><label>وضعیت داده</label><select id="slrStatus"><option value="missing">نیازمند بررسی فنی</option><option value="user">ورودی کاربر</option></select></div><div style="grid-column:1/-1"><label>نشانی منبع مستند</label><input id="slrUrl" type="url" dir="ltr" placeholder="https://..."></div><div style="grid-column:1/-1"><label>یادداشت / روش تبدیل / جهت بار</label><textarea id="slrNotes" rows="2" placeholder="روش استخراج، ضریب شکل، ارتفاع مرجع، جهت و توزیع بار..."></textarea></div></div><div class="toolbar"><button id="slrAdd" type="button">ثبت رکورد بار</button><button id="slrTest" class="btn-soft" type="button">آزمون ذخیره‌سازی</button><button id="slrExport" class="btn-soft" type="button">خروجی JSON</button></div><div class="status" id="sahroudLoadRegisterStatus" aria-live="polite"></div><div class="tablewrap"><table><thead><tr><th>شرح</th><th>نوع</th><th>مقدار</th><th>مرجع</th><th>ویرایش</th><th>وضعیت</th><th>عملیات</th></tr></thead><tbody id="sahroudLoadRegisterRows"></tbody></table></div><div class="notice" id="sahroudLoadRegisterGate" role="status"></div>';
  const target=frame.closest(".card");if(target&&target.parentElement)target.parentElement.insertBefore(panel,target);else section.insertBefore(panel,section.firstChild);
  $("slrAdd").addEventListener("click",add);$("slrTest").addEventListener("click",selfTest);
  $("slrExport").addEventListener("click",()=>{const blob=new Blob([JSON.stringify({schema:"sahroud.structural-load-register.v1",exportedAt:new Date().toISOString(),records:read()},null,2)],{type:"application/json"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download="SAHROUD-Structural-Load-Register.json";a.click();URL.revokeObjectURL(a.href)});
  render();
 }
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount);else mount();
})(typeof globalThis!=="undefined"?globalThis:this);