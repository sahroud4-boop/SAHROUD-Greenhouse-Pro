(function(root){
"use strict";
function buildGreenhouseTrussSchematicData(p){
 if(!p||![p.length,p.bayWidth,p.height,p.ridge,p.bays].every(v=>Number.isFinite(Number(v)))||Number(p.length)<=0||Number(p.bayWidth)<=0||Number(p.height)<=0||Number(p.ridge)<=0||Number(p.bays)<1)throw new TypeError("پارامترهای هندسی شماتیک خرپا نامعتبر است.");
 const L=Number(p.length),H=Number(p.height),R=Number(p.ridge),bays=Math.floor(Number(p.bays)),bw=Number(p.bayWidth);
 const ys=Array.isArray(p.frameYs)&&p.frameYs.length>=2?p.frameYs.slice():Array.from({length:Math.ceil(L/Math.max(.1,Number(p.spacing)||5))+1},(_,i)=>Math.min(L,i*(Number(p.spacing)||5)));
 if(ys[ys.length-1]<L-1e-7)ys.push(L);
 const frames=ys.map((y,i)=>({index:i+1,y}));
 const selected=(Array.isArray(p.bracingBays)?p.bracingBays:[]).filter(n=>Number.isInteger(n)&&n>=1&&n<ys.length);
 const longitudinal={topChord:[[0,H],[L,H]],bottomChord:[[0,0],[L,0]],verticals:frames.map(f=>[[f.y,0],[f.y,H]]),diagonals:[]};
 selected.forEach(bay=>{const y0=ys[bay-1],y1=ys[bay];longitudinal.diagonals.push([[y0,0],[y1,H]],[[y0,H],[y1,0]])});
 const transverse=[];
 for(let j=0;j<bays;j++){
  const x=j*bw,mid=x+bw/2;
  transverse.push({
   bay:j+1,posts:[[[x,0],[x,H]],[[x+bw,0],[x+bw,H]]],
   rafters:[[[x,H],[mid,H+R]],[[mid,H+R],[x+bw,H]]],
   tie:[[x,0],[x+bw,0]],kingPost:[[mid,0],[mid,H+R]],
   webs:[[[x+bw*.25,H+R*.5],[mid,0]],[[x+bw*.75,H+R*.5],[mid,0]]]
  });
 }
 return {length:L,height:H,ridge:R,bays,bayWidth:bw,frames,selectedBays:selected,longitudinal,transverse};
}
function drawGreenhouseTrussSchematic(canvas,p){
 if(!canvas||!p)return null;
 const data=buildGreenhouseTrussSchematicData(p),rect=canvas.getBoundingClientRect(),w=Math.max(320,rect.width||canvas.clientWidth||900),h=Math.max(360,rect.height||canvas.clientHeight||520),ratio=Math.min(root.devicePixelRatio||1,2);
 canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
 const ctx=canvas.getContext("2d");ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);
 ctx.fillStyle="#fbfefd";ctx.fillRect(0,0,w,h);
 const narrow=w<760,gap=24,pad=24,sideH=narrow?Math.round(h*.46):h-90,sideW=narrow?w-2*pad:Math.round(w*.63)-pad;
 const drawLine=(a,b,color,width=2,dash=[])=>{ctx.beginPath();ctx.setLineDash(dash);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();ctx.setLineDash([])};
 const label=(txt,x,y,color="#294b3c",size=12,align="right")=>{ctx.fillStyle=color;ctx.font=size+"px Tahoma,Arial";ctx.textAlign=align;ctx.fillText(txt,x,y)};
 const panel=(x,y,pw,ph,title)=>{ctx.fillStyle="#f3f8f5";ctx.strokeStyle="#d6e5dc";ctx.lineWidth=1;ctx.beginPath();ctx.roundRect(x,y,pw,ph,10);ctx.fill();ctx.stroke();label(title,x+pw-12,y+22,"#075b43",13)};
 // Longitudinal elevation
 const sx=pad+42,sy=54,sw=Math.max(180,sideW-84),sh=sideH-105;
 panel(pad,12,sideW,sideH-10,"۱) نمای طولی — خرپای طولی دو طرف گلخانه");
 const lx=x=>sx+(x/data.length)*sw,ly=y=>sy+sh-(y/Math.max(data.height,1))*sh;
 const topA=[lx(0),ly(data.height)],topB=[lx(data.length),ly(data.height)],botA=[lx(0),ly(0)],botB=[lx(data.length),ly(0)];
 drawLine(topA,topB,"#087f5b",4);drawLine(botA,botB,"#899b91",2,[7,5]);
 data.longitudinal.verticals.forEach(v=>drawLine([lx(v[0][0]),ly(v[0][1])],[lx(v[1][0]),ly(v[1][1])],"#3478b9",2.2));
 data.longitudinal.diagonals.forEach(v=>drawLine([lx(v[0][0]),ly(v[0][1])],[lx(v[1][0]),ly(v[1][1])],"#d97732",3));
 data.frames.forEach(f=>{ctx.fillStyle="#3478b9";ctx.beginPath();ctx.arc(lx(f.y),ly(data.height),3,0,Math.PI*2);ctx.fill();});
 label("وتر بالایی: تیر طولی لبه سقف",sx+sw,ly(data.height)-12,"#087f5b",11);
 label("خط‌چین: وتر پایین مفهومی / هنوز عضو متره‌شده نیست",sx+sw,ly(0)+18,"#687b70",10);
 label("قاب‌های عرضی",sx+sw,sy+sh+30,"#3478b9",10);
 label("دهانه‌های مهاربندی انتخاب‌شده: "+(data.selectedBays.join("، ")||"ثبت نشده"),sx+sw,sideH-18,"#b85c22",10);
 // Transverse section
 const tx=narrow?pad:Math.round(w*.66),ty=narrow?sideH+8:12,tw=narrow?w-2*pad:w-tx-pad,th=narrow?h-ty-12:h-10;
 panel(tx,ty,tw,th,"۲) نمای عرضی — خرپای سقف");
 const cx=tx+tw/2,baseY=ty+th-48,roofTop=ty+62,span=Math.max(120,Math.min(tw-72,260)),eaveY=baseY-Math.min(95,th*.30),midY=roofTop+8;
 const left=cx-span/2,right=cx+span/2,mid=cx;
 const sxScale=(x)=>x;
 drawLine([left,baseY],[right,baseY],"#899b91",2,[7,5]);
 drawLine([left,eaveY],[left,baseY],"#087f5b",4);drawLine([right,eaveY],[right,baseY],"#087f5b",4);
 drawLine([left,eaveY],[mid,midY],"#c58a32",4);drawLine([mid,midY],[right,eaveY],"#c58a32",4);
 drawLine([mid,baseY],[mid,midY],"#3478b9",2.5);
 drawLine([left+(span*.25),eaveY-(eaveY-midY)*.5],[mid,baseY],"#d97732",2.5);
 drawLine([right-(span*.25),eaveY-(eaveY-midY)*.5],[mid,baseY],"#d97732",2.5);
 label("تاج",mid,midY-12,"#8a641e",11,"center");
 label("ستون",left,baseY+17,"#087f5b",10,"center");label("ستون",right,baseY+17,"#087f5b",10,"center");
 label("وتر پایین/کش: شماتیک",mid,baseY+32,"#687b70",10,"center");
 label("وترهای بالایی: رفترها",mid,Math.min(eaveY,midY)+18,"#8a641e",10,"center");
 // Legend
 const ly0=h-13,items=[["#087f5b","وتر/ستون موجود در هندسه"],["#3478b9","قائم"],["#d97732","قطری مفهومی"],["#899b91","خط‌چین: عضو پیشنهادی"]];
 let x=pad;ctx.font="10px Tahoma";ctx.textAlign="right";
 items.forEach(([c,t])=>{drawLine([x+16,ly0-4],[x+38,ly0-4],c,3);label(t,x+12,ly0,"#53685d",10);x+=Math.min(190,ctx.measureText(t).width+48)});
 return data;
}
const api={buildGreenhouseTrussSchematicData,drawGreenhouseTrussSchematic};
root.SAHROUDGreenhouseTrussSchematic=api;
if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:globalThis);
