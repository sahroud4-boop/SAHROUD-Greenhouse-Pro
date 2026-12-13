/* AISC 360-22 F2 flexural strength for doubly-symmetric compact I-shapes only.
   This module does not establish restraint effectiveness, derive Cb, classify elements,
   or cover axial interaction, shear, local buckling, connections, or system stability. */
(function(root){
 "use strict";
 const n=v=>{if(typeof v==="number")return Number.isFinite(v)?v:null;if(typeof v==="string"&&v.trim()!==""){const x=Number(v);return Number.isFinite(x)?x:null;}return null;};
 const pos=v=>n(v)!==null&&n(v)>0;
 const iso=v=>{const s=String(v??""),m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s);if(!m)return false;const t=Date.parse(s+"T00:00:00Z");return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s;};
 const trace=x=>!!String(x?.source??"").trim()&&/^https?:\/\//i.test(String(x?.sourceUrl??""))&&iso(x?.sourceDate);
 function calculateAisc360F2(input={}){
  const issues=[],s=input.section||{},basis=input.designBasis||{},cb=input.cb||{};
  if(basis.standard!=="AISC 360-22"||basis.clause!=="F2")issues.push("مبنای طراحی باید صریحاً AISC 360-22 بند F2 باشد");
  if(!["LRFD","ASD"].includes(basis.method))issues.push("روش طراحی باید LRFD یا ASD باشد");
  if(!trace(basis))issues.push("منبع، پیوند و تاریخ مبنای طراحی معتبر نیست");
  if(s.shape!=="I"||s.symmetry!=="doubly"||s.bendingAxis!=="major")issues.push("دامنه فقط مقطع I دوبل‌متقارن تحت خمش حول محور اصلی است");
  if(s.webClass!=="compact"||s.flangeClass!=="compact")issues.push("بند F2 نیازمند جان و بال فشرده است؛ طبقه‌بندی باید جداگانه مستند شود");
  if(!trace(s.classificationEvidence))issues.push("مدرک طبقه‌بندی فشردگی جان و بال معتبر و قابل ردیابی نیست");
  if(!trace(cb))issues.push("Cb باید همراه منبع، پیوند و تاریخ معتبر ثبت شود؛ این ماژول آن را از نمودار لنگر استخراج نمی‌کند");
  const Cb=n(cb.value),Lb=n(input.Lb_mm),N=n(input.maxAbsAxialForce_N);
  if(!pos(Cb))issues.push("Cb باید عددی و مثبت باشد");
  if(!pos(Lb))issues.push("طول مهارنشده Lb باید مثبت و بر حسب mm باشد");
  if(N===null||N!==0)issues.push("این محاسبه فقط خمش خالص را پوشش می‌دهد؛ maxAbsAxialForce_N باید صریحاً صفر باشد");
  const keys=["E_MPa","Fy_MPa","Sx_mm3","Zx_mm3","Iy_mm4","J_mm4","Cw_mm6","ho_mm","ry_mm"];
  const v={};for(const k of keys){v[k]=n(s[k]);if(!pos(v[k]))issues.push(k+" باید مثبت و معتبر باشد");}
  if(issues.length)return {status:"not_assessed",method:basis.method||null,issues,detail:"به علت ورودی ناقص یا خارج از دامنه، مقاومت خمشی محاسبه نشد."};
  const {E_MPa:E,Fy_MPa:Fy,Sx_mm3:Sx,Zx_mm3:Zx,Iy_mm4:Iy,J_mm4:J,Cw_mm6:Cw,ho_mm:ho,ry_mm:ry}=v;
  const Mp=Fy*Zx;
  const rts=Math.sqrt(Math.sqrt(Iy*Cw)/Sx);
  const Lp=1.76*ry*Math.sqrt(E/Fy);
  const ratio=J/(Sx*ho);
  const Lr=1.95*rts*E/(0.7*Fy)*Math.sqrt(ratio+Math.sqrt(ratio**2+6.76*(0.7*Fy/E)**2));
  if(![Mp,rts,Lp,Lr].every(Number.isFinite)||Mp<=0||rts<=0||Lp<=0||Lr<=Lp)return {status:"not_assessed",issues:["نتایج میانی F2 از نظر عددی نامعتبرند؛ خواص مقطع و واحدها بررسی شوند"],detail:"محاسبه به‌دلیل ناسازگاری عددی متوقف شد."};
  let Mn,mode,Fcr=null;
  if(Lb<=Lp){Mn=Mp;mode="yielding_no_ltb";}
  else if(Lb<=Lr){Mn=Cb*(Mp-(Mp-0.7*Fy*Sx)*((Lb-Lp)/(Lr-Lp)));Mn=Math.min(Mn,Mp);mode="inelastic_ltb";}
  else {const slender=Lb/rts;Fcr=Cb*Math.PI**2*E/(slender**2)*Math.sqrt(1+0.078*ratio*slender**2);Mn=Math.min(Fcr*Sx,Mp);mode="elastic_ltb";}
  if(!Number.isFinite(Mn)||Mn<=0)return {status:"not_assessed",issues:["مقاومت اسمی محاسبه‌شده نامعتبر یا غیرمثبت است"],detail:"محاسبه به‌دلیل نتیجه عددی نامعتبر متوقف شد."};
  const phi= basis.method==="LRFD"?0.9:null,omega=basis.method==="ASD"?1.67:null;
  const available=basis.method==="LRFD"?phi*Mn:Mn/omega;
  return {status:"calculated_limited_scope",standard:"AISC 360-22",clause:"F2",method:basis.method,mode,Lb_mm:Lb,Lp_mm:Lp,Lr_mm:Lr,rts_mm:rts,Cb,Mp_Nmm:Mp,Fcr_MPa:Fcr,Mn_Nmm:Mn,phi_b:phi,Omega_b:omega,availableFlexuralStrength_Nmm:available,utilization:null,detail:"مقاومت اسمی و مقاومت خمشی قابل استفاده برای مقطع I دوبل‌متقارن با جان و بال فشرده طبق F2 محاسبه شد. این نتیجه به‌تنهایی نسبت بهره‌برداری نیست و تأیید کفایت مهار، صحت Cb، ترکیب بار، اندرکنش محوری، برش، اتصالات یا پایداری کلی محسوب نمی‌شود."};
 }
 function selfTest(){
  const base={maxAbsAxialForce_N:0,Lb_mm:4000,cb:{value:1,source:"test",sourceUrl:"https://example.com/cb",sourceDate:"2026-12-01"},designBasis:{standard:"AISC 360-22",clause:"F2",method:"LRFD",source:"AISC",sourceUrl:"https://example.com/aisc",sourceDate:"2026-12-01"},section:{shape:"I",symmetry:"doubly",bendingAxis:"major",webClass:"compact",flangeClass:"compact",classificationEvidence:{source:"classification",sourceUrl:"https://example.com/class",sourceDate:"2026-12-01"},E_MPa:200000,Fy_MPa:345,Sx_mm3:800000,Zx_mm3:900000,Iy_mm4:80000000,J_mm4:1000000,Cw_mm6:2e12,ho_mm:500,ry_mm:100}};
  const out=[],check=(name,ok)=>out.push({name,passed:!!ok});
  const short=calculateAisc360F2(base);check("short Lb gives plastic yielding strength",short.status==="calculated_limited_scope"&&short.mode==="yielding_no_ltb"&&Math.abs(short.Mn_Nmm-345*900000)<1e-6);
  const mid=calculateAisc360F2({...base,Lb_mm:short.Lp_mm?short.Lp_mm*1.5:3000});check("intermediate LTB branch selected",mid.status==="calculated_limited_scope"&&mid.mode==="inelastic_ltb");
  const long=calculateAisc360F2({...base,Lb_mm:100000});check("elastic LTB branch selected",long.status==="calculated_limited_scope"&&long.mode==="elastic_ltb"&&long.Fcr_MPa>0);
  const asd=calculateAisc360F2({...base,designBasis:{...base.designBasis,method:"ASD"}});check("ASD available strength uses Omega 1.67",asd.status==="calculated_limited_scope"&&asd.Omega_b===1.67&&Math.abs(asd.availableFlexuralStrength_Nmm-asd.Mn_Nmm/1.67)<1e-6);
  check("nonzero axial force rejected",calculateAisc360F2({...base,maxAbsAxialForce_N:1000}).status==="not_assessed");
  check("noncompact flange rejected",calculateAisc360F2({...base,section:{...base.section,flangeClass:"noncompact"}}).status==="not_assessed");
  check("untraceable Cb rejected",calculateAisc360F2({...base,cb:{value:1}}).status==="not_assessed");
  check("nonpositive Cb rejected",calculateAisc360F2({...base,cb:{...base.cb,value:0}}).status==="not_assessed");
  check("unsupported minor-axis bending rejected",calculateAisc360F2({...base,section:{...base.section,bendingAxis:"minor"}}).status==="not_assessed");
  return {passed:out.every(x=>x.passed),summary:{total:out.length,passed:out.filter(x=>x.passed).length,failed:out.filter(x=>!x.passed).length},checks:out};
 }
 root.SAHROUDLtbFlexuralStrength={calculateAisc360F2,selfTest};
})(typeof globalThis!=="undefined"?globalThis:window);
