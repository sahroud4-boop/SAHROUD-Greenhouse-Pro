(function(root){
"use strict";
function finite(value,name){const n=Number(value);if(!Number.isFinite(n))throw new TypeError(name+" باید متناهی باشد.");return n}
function analyzeMemberForceDiagram(member,steps=20){
 if(!member||member.type!=="frame3d"||!member.localEndForces)throw new TypeError("نمودار نیرو فقط برای عضو frame3d دارای نیروهای انتهایی ساخته می‌شود.");
 const L=finite(member.length_mm,"طول عضو");if(!(L>0))throw new RangeError("طول عضو باید مثبت باشد.");
 if(!Number.isInteger(steps)||steps<2||steps>500)throw new RangeError("تعداد تقسیمات نمودار باید بین ۲ و ۵۰۰ باشد.");
 const e=member.localEndForces,q=member.memberLoad||{},N1=finite(e.N1_N,"N1"),Vy1=finite(e.Vy1_N,"Vy1"),Vz1=finite(e.Vz1_N,"Vz1"),T1=finite(e.T1_Nmm,"T1"),My1=finite(e.My1_Nmm,"My1"),Mz1=finite(e.Mz1_Nmm,"Mz1");
 const qx=finite(q.qx_N_per_mm??0,"qx"),qy=finite(q.qy_N_per_mm??0,"qy"),qz=finite(q.qz_N_per_mm??0,"qz");
 // Section resultants use the solver's local end-action convention. Cut
 // equilibrium is integrated from end i; moments include the lever arm
 // of the accumulated axial/shear resultants and the distributed load.
 const at=x=>({x_mm:x,N_N:N1+qx*x,Vy_N:Vy1+qy*x,Vz_N:Vz1+qz*x,T_Nmm:T1,My_Nmm:My1+Vz1*x+qz*x*x/2,Mz_Nmm:Mz1-Vy1*x-qy*x*x/2});
 const points=Array.from({length:steps+1},(_,i)=>at(L*i/steps));
 const extrema={};
 for(const key of ["N_N","Vy_N","Vz_N","T_Nmm","My_Nmm","Mz_Nmm"]){
  const candidates=[at(0),at(L)];
  // Linear force extrema occur at the ends. Quadratic bending extrema
  // occur where the corresponding shear resultant is zero.
  if(key==="My_Nmm"&&Math.abs(qz)>1e-14){const x=-Vz1/qz;if(x>0&&x<L)candidates.push(at(x))}
  if(key==="Mz_Nmm"&&Math.abs(qy)>1e-14){const x=-Vy1/qy;if(x>0&&x<L)candidates.push(at(x))}
  const vals=candidates.map(p=>({x_mm:p.x_mm,value:p[key]}));
  extrema[key]={min:vals.reduce((a,b)=>b.value<a.value?b:a),max:vals.reduce((a,b)=>b.value>a.value?b:a)};
 }
 return {id:member.id,length_mm:L,convention:"local section actions integrated from end i; N/V signs follow solver end-action fields; My/Mz from cut equilibrium",points,extrema};
}
function analyzeForceDiagrams(analysis,steps=20){
 if(!analysis||!Array.isArray(analysis.members))throw new TypeError("نتیجه تحلیل اعضا موجود نیست.");
 return analysis.members.filter(m=>m.type==="frame3d").map(m=>analyzeMemberForceDiagram(m,steps));
}
const api={analyzeMemberForceDiagram,analyzeForceDiagrams};root.SAHROUDFrameMemberForceDiagrams=api;if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
