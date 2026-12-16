(function(root){"use strict";
const GROUPS=["topChord","bottomChord","verticals","diagonals"];
function near(a,b,tol){return Number.isFinite(Number(a))&&Number.isFinite(Number(b))&&Math.abs(Number(a)-Number(b))<=tol*Math.max(1,Math.abs(Number(a)),Math.abs(Number(b)));}
function auditTransverseTrussRoofProfile(input){
 const errors=[],warnings=[],truss=input&&input.truss,roof=input&&input.roof;
 if(!truss||!roof||!truss.nodes||!roof.nodes||!truss.members||!roof.members)return {ok:false,errors:["هندسه خرپای عرضی و پروفیل سقف برای تطبیق باید موجود باشند."],warnings,scope:"geometry-consistency-only"};
 const tol=1e-8*Math.max(1,Number(truss.width)||1,Number(truss.eaveHeight)||1,Number(truss.rise)||1);
 for(const key of ["profile","panels"])if(truss[key]!==roof[key])errors.push("پارامتر "+key+" بین خرپای عرضی و پروفیل سقف یکسان نیست.");
 for(const key of ["width","eaveHeight","rise"])if(!near(truss[key],roof[key],tol))errors.push("پارامتر هندسی "+key+" بین دو مدل یکسان نیست.");
 for(const key of ["top","bottom"]){
  const a=truss.nodes[key],b=roof.nodes[key];
  if(!Array.isArray(a)||!Array.isArray(b)||a.length!==b.length){errors.push("تعداد گره‌های "+key+" بین دو مدل برابر نیست.");continue;}
  for(let i=0;i<a.length;i++)if(!Array.isArray(a[i])||!Array.isArray(b[i])||!near(a[i][0],b[i][0],tol)||!near(a[i][1],b[i][1],tol)){errors.push("مختصات گره "+key+" شماره "+(i+1)+" بین دو مدل متفاوت است.");break;}
 }
 const groupCounts={};
 for(const key of GROUPS){
  const a=truss.members[key],b=roof.members[key];
  if(!Array.isArray(a)||!Array.isArray(b)||a.length!==b.length){errors.push("تعداد اعضای گروه "+key+" بین خرپا و پروفیل برابر نیست.");groupCounts[key]={truss:Array.isArray(a)?a.length:0,roof:Array.isArray(b)?b.length:0};continue;}
  groupCounts[key]=a.length;
  for(let i=0;i<a.length;i++){
   for(const end of ["start","end"]){
    const p=a[i]&&a[i][end],q=b[i]&&b[i][end];
    if(!Array.isArray(p)||!Array.isArray(q)||!near(p[0],q[0],tol)||!near(p[1],q[1],tol)){errors.push("مختصات "+end+" عضو "+(i+1)+" از گروه "+key+" بین دو مدل متفاوت است.");break;}
   }
  }
 }
 return {ok:errors.length===0,errors,warnings,scope:"geometry-consistency-only; no member capacity, buckling, connection, support resistance, or load-path verification",checked:{profile:truss.profile,panels:truss.panels,groups:groupCounts,tolerance:tol}};
}
const api={auditTransverseTrussRoofProfile};root.SAHROUDGreenhouseTrussRoofProfileAudit=api;if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
