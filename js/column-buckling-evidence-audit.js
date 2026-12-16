(function(root){
 "use strict";
 const numeric=v=>(typeof v==="number"&&Number.isFinite(v))||(typeof v==="string"&&v.trim()!==""&&Number.isFinite(Number(v)));
 const positive=v=>numeric(v)&&Number(v)>0;
 const validDate=v=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(v||""));if(!m)return false;const d=new Date(Date.UTC(+m[1],+m[2]-1,+m[3]));return d.getUTCFullYear()===+m[1]&&d.getUTCMonth()+1===+m[2]&&d.getUTCDate()===+m[3]};
 function auditColumnBucklingEvidence(input={}){
  const members=Array.isArray(input.members)?input.members:[],records=Array.isArray(input.records)?input.records:[];
  const errors=[],duplicateMembers=new Set(),duplicateRecords=new Set(),memberIds=new Set(),recordMap=new Map();
  members.forEach(m=>{const id=String(m?.memberId||"");if(memberIds.has(id))duplicateMembers.add(id);memberIds.add(id)});
  records.forEach(r=>{const id=String(r?.memberId||"");if(recordMap.has(id))duplicateRecords.add(id);else recordMap.set(id,r)});
  const results=members.map(m=>{
   const id=String(m?.memberId||""),r=recordMap.get(id),issues=[];
   const L=Number(m?.length_mm),E=Number(m?.section?.E),Ix=Number(m?.section?.Ix),Iy=Number(m?.section?.Iy),demand=Number(m?.compressionDemand_N);
   if(!id)issues.push("شناسه ستون در مدل خالی است");
   if(duplicateMembers.has(id))issues.push("شناسه ستون در مدل تکراری است");
   if(!r)issues.push("رکورد مستند کمانش برای این ستون وجود ندارد");
   if(duplicateRecords.has(id))issues.push("رکوردهای کمانش برای این شناسه تکراری‌اند");
   if(!positive(L))issues.push("طول واقعی ستون از تحلیل قاب معتبر نیست");
   if(!positive(E))issues.push("مدول الاستیسیته E مقطع ستون موجود نیست");
   if(!positive(Ix)||!positive(Iy))issues.push("Ix و Iy معتبر و مستقل از بانک مقاطع لازم‌اند");
   for(const [key,label] of [["unbracedLengthX_mm","طول مهارنشده محور X"],["unbracedLengthY_mm","طول مهارنشده محور Y"],["Kx","Kx"],["Ky","Ky"]])if(!positive(r?.[key]))issues.push(label+" باید مستند و مثبت باشد");
   for(const [key,label] of [["KxSource","منبع Kx"],["KySource","منبع Ky"],["endCondition","شرایط انتهایی"],["restraintDescription","شرح مهاربندی"],["source","منبع نقشه/مدرک"]])if(!String(r?.[key]||"").trim())issues.push(label+" ثبت نشده است");
   for(const key of ["KxDate","KyDate","date"])if(!validDate(r?.[key]))issues.push(key+" باید تاریخ معتبر YYYY-MM-DD باشد");
   if(r?.axisMapping?.sectionX!=="global_X"||r?.axisMapping?.sectionY!=="global_Y"||!String(r?.axisMapping?.source||"").trim())issues.push("نگاشت محورهای مقطع به مدل قاب باید صریح و مستند باشد");
   const lengthX=Number(r?.unbracedLengthX_mm),lengthY=Number(r?.unbracedLengthY_mm),Kx=Number(r?.Kx),Ky=Number(r?.Ky);
   if(positive(L)&&positive(lengthX)&&lengthX>L+1e-6)issues.push("طول مهارنشده محور X از طول واقعی ستون بیشتر است");
   if(positive(L)&&positive(lengthY)&&lengthY>L+1e-6)issues.push("طول مهارنشده محور Y از طول واقعی ستون بیشتر است");
   const ready=issues.length===0;
   const PcrX_N=ready?Math.PI*Math.PI*E*Ix/Math.pow(Kx*lengthX,2):null;
   const PcrY_N=ready?Math.PI*Math.PI*E*Iy/Math.pow(Ky*lengthY,2):null;
   const demandReady=m?.compressionDemand_N!==null&&m?.compressionDemand_N!==undefined&&Number.isFinite(demand)&&demand>=0;
   const ratioX=ready&&demandReady?demand/PcrX_N:null,ratioY=ready&&demandReady?demand/PcrY_N:null;
   if(!demandReady)issues.push("بیشینه نیروی فشاری از نمودار محوری تحلیل قاب برای این ستون موجود نیست");
   return {memberId:id,status:ready?"review":"missing",actualLength_mm:positive(L)?L:null,unbracedLengthX_mm:positive(lengthX)?lengthX:null,unbracedLengthY_mm:positive(lengthY)?lengthY:null,compressionDemand_N:demandReady?demand:null,PcrEulerX_N:PcrX_N,PcrEulerY_N:PcrY_N,compressionToEulerX:ratioX,compressionToEulerY:ratioY,governingCompressionToEuler:ratioX===null||ratioY===null?null:Math.max(ratioX,ratioY),issues,designApproval:false};
  });
  const orphanRecords=records.map(r=>String(r?.memberId||"")).filter(id=>!memberIds.has(id));
  return {ok:members.length>0&&results.every(r=>r.status==="review")&&orphanRecords.length===0,results,orphanRecords,summary:{columns:results.length,documented:results.filter(r=>r.status==="review").length,missing:results.filter(r=>r.status==="missing").length,orphanRecords:orphanRecords.length,designApproval:false},detail:"Pcr خروجی صرفاً بار بحرانی الاستیک اویلر ایده‌آل با طول و K ورودی است؛ نقص اولیه، تنش پسماند، کمانش موضعی/خمشی‌پیچشی، اندرکنش N-M، مقاومت آیین‌نامه‌ای و کفایت واقعی مهارها محاسبه یا تأیید نمی‌شوند."};
 }
 function selfTest(){
  const member={memberId:"C1",length_mm:3000,section:{E:200000,Ix:8e6,Iy:2e6}};
  const record={memberId:"C1",unbracedLengthX_mm:3000,unbracedLengthY_mm:3000,Kx:1,Ky:1,KxSource:"engineer memo",KySource:"engineer memo",KxDate:"2026-12-01",KyDate:"2026-12-01",endCondition:"documented",restraintDescription:"documented",source:"drawing C-1",date:"2026-12-01",axisMapping:{sectionX:"global_X",sectionY:"global_Y",source:"section orientation drawing"}};
  const pass=auditColumnBucklingEvidence({members:[member],records:[record]});
  const bad=auditColumnBucklingEvidence({members:[member],records:[{...record,Ky:0}]});
  const dup=auditColumnBucklingEvidence({members:[member],records:[record,{...record}]});
  const orphan=auditColumnBucklingEvidence({members:[member],records:[{...record,memberId:"C2"}]});
  return {passed:pass.ok&&pass.results[0].PcrEulerX_N>pass.results[0].PcrEulerY_N&&bad.summary.missing===1&&dup.summary.missing===1&&orphan.summary.orphanRecords===1,checks:5};
 }
 const api={auditColumnBucklingEvidence,selfTest};root.SAHROUDColumnBucklingEvidence=api;
 if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
