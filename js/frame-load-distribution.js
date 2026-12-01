/* Explicit conversion of area pressure to 2D frame-member line loads.
 * Input pressure: kN/m2; tributary width: m; coordinates: mm.
 * Output qx/qy: N/mm (numerically equal to kN/m).
 * Positive vertical pressure acts downward; positive roof-normal pressure acts inward.
 */
(function(root){
 "use strict";
 function surfacePressureToMemberLoad(input){
  if(!input||!input.start||!input.end) return null;
  const pressure=Number(input.pressureKPa),width=Number(input.tributaryWidthM);
  const x1=Number(input.start.x),y1=Number(input.start.y),x2=Number(input.end.x),y2=Number(input.end.y);
  const mode=String(input.mode||"");
  if(![pressure,width,x1,y1,x2,y2].every(Number.isFinite)||width<=0) return null;
  const dx=x2-x1,dy=y2-y1,L=Math.hypot(dx,dy);
  if(!(L>1e-9)) return null;
  const c=dx/L,s=dy/L;
  let qgx=0,qgy=0,qx=0,qy=0;
  if(mode==="vertical-horizontal-projection"){
   qgy=-pressure*width*Math.abs(c);
   qx=qgx*c+qgy*s;
   qy=-qgx*s+qgy*c;
  }else if(mode==="normal-inward"){
   qy=-pressure*width;
   qgx=qx*c-qy*s;
   qgy=qx*s+qy*c;
  }else if(mode==="global-x"){
   qgx=pressure*width;
   qx=qgx*c+qgy*s;
   qy=-qgx*s+qgy*c;
  }else return null;
  const values=[qx,qy,qgx,qgy];
  if(!values.every(Number.isFinite)) return null;
  return {mode,pressureKPa:pressure,tributaryWidthM:width,lengthMm:L,direction:{c,s},local:{qx,qy},global:{qx:qgx,qy:qgy},resultantN:{fx:qgx*L,fy:qgy*L},units:{pressure:"kN/m2",lineLoad:"N/mm",resultant:"N"}};
 }
 root.SAHROUDFrameLoadDistribution={surfacePressureToMemberLoad};
 if(typeof module!=="undefined"&&module.exports)module.exports=root.SAHROUDFrameLoadDistribution;
})(typeof globalThis!=="undefined"?globalThis:this);
