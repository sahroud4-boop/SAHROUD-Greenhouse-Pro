(function(root){"use strict";
function auditTransverseTrussBearings(input){
 if(!input||!input.truss||!input.truss.nodes||!Array.isArray(input.frameYs))throw new TypeError("هندسه خرپا و ایستگاه قاب‌ها برای ممیزی تکیه‌گاه لازم است.");
 const bays=Number(input.bays),bayWidth=Number(input.bayWidth),eave=Number(input.eaveHeight),frames=input.frameYs.map(Number),bottom=input.truss.nodes.bottom;
 if(!Number.isInteger(bays)||bays<1||!Number.isFinite(bayWidth)||bayWidth<=0||!Number.isFinite(eave)||eave<=0||frames.length<2||frames.some((y,i)=>!Number.isFinite(y)||(i&&y<=frames[i-1])))throw new RangeError("پارامترهای ممیزی تکیه‌گاه خرپا نامعتبرند.");
 if(!Array.isArray(bottom)||bottom.length<2)throw new TypeError("گره‌های وتر پایینی خرپا ناقص‌اند.");
 const tol=1e-8*Math.max(1,bayWidth,eave),aligned=(p,x)=>Array.isArray(p)&&p.length>=2&&Math.abs(Number(p[0])-x)<=tol&&Math.abs(Number(p[1])-eave)<=tol;
 const leftAligned=aligned(bottom[0],0),rightAligned=aligned(bottom[bottom.length-1],bayWidth),trussCount=frames.length*bays,bearingCount=2*trussCount,uniqueColumnLines=frames.length*(bays+1);
 return {passed:leftAligned&&rightAligned,trussCount,bearingCount,uniqueColumnLines,sharedInteriorBearings:frames.length*Math.max(0,bays-1),frameCount:frames.length,bays,bayWidth,eaveHeight:eave,leftAligned,rightAligned,tolerance:tol,scope:"geometric bearing alignment only; no connection resistance, bearing plate, weld, bolt, local column capacity, or load transfer verification"};
}
const api={auditTransverseTrussBearings};root.SAHROUDGreenhouseTrussBearingAudit=api;if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
