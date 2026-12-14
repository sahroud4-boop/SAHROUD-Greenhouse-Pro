(function(root){
"use strict";
const layoutApi=typeof module!=="undefined"&&module.exports?require("./greenhouse-member-layout.js"):root.SAHROUDGreenhouseMemberLayout;
const trussApi=typeof module!=="undefined"&&module.exports?require("./greenhouse-transverse-truss.js"):root.SAHROUDGreenhouseTransverseTruss;
function stationsFor(p,options){
 const L=Number(p.length),spacing=Number(p.spacing)||5;
 const ys=Array.isArray(options.frameYs)?options.frameYs.slice():Array.isArray(p.frameYs)?p.frameYs.slice():Array.from({length:Math.ceil(L/spacing)+1},(_,i)=>Math.min(L,i*spacing));
 if(ys[ys.length-1]<L-1e-7)ys.push(L);
 return ys;
}
function buildGreenhouseTrussSchematicData(p,options={}){
 if(!p||![p.length,p.bayWidth,p.height,p.ridge,p.bays].every(v=>Number.isFinite(Number(v)))||Number(p.length)<=0||Number(p.bayWidth)<=0||Number(p.height)<=0||Number(p.ridge)<=0||Number(p.bays)<1)throw new TypeError("پارامترهای هندسی شماتیک خرپا نامعتبر است.");
 if(!layoutApi||typeof layoutApi.buildGreenhouseMemberLayout!=="function")throw new Error("موتور مشترک چیدمان اعضا برای شماتیک بارگذاری نشده است.");
 const geometry={...p,bays:Math.floor(Number(p.bays))},frameYs=stationsFor(geometry,options);
 const intervals=Array.isArray(options.braceIntervals)?options.braceIntervals:(Array.isArray(p.bracingBays)?p.bracingBays:[]).map(bay=>({bay,y0:frameYs[bay-1],y1:frameYs[bay]}));
 const layout=layoutApi.buildGreenhouseMemberLayout({geometry,frameYs,braceIntervals:intervals});
 const transverseTruss=trussApi.buildTransversePrattTruss({width:Number(p.bayWidth),eaveHeight:Number(p.height),rise:Number(p.ridge),panels:Number(p.transverseTrussPanels)||4,profile:String(p.roofProfileType||"gable")});
 const width=geometry.bays*Number(geometry.bayWidth);
 const longitudinal=[0,width].map((x,sideIndex)=>{
  const eaves=layout.members.eaves.filter(m=>Math.abs(m.start[0]-x)<1e-8);
  const columns=layout.members.columns.filter(m=>Math.abs(m.start[0]-x)<1e-8);
  const braces=layout.members.braces.filter(m=>m.kind==="side-wall"&&Math.abs(m.start[0]-x)<1e-8);
  return {side:sideIndex===0?"چپ":"راست",x,eaves,columns,braces};
 });
 const transverse={columns:layout.members.columns.filter(m=>m.frame===1),rafters:layout.members.rafters.filter(m=>m.frame===1)};
 const selectedBays=[...new Set(intervals.map(x=>Number(x.bay)).filter(Number.isInteger))].sort((a,b)=>a-b);
 return {length:Number(p.length),height:Number(p.height),ridge:Number(p.ridge),transverseTruss,bays:geometry.bays,bayWidth:Number(p.bayWidth),width,frames:layout.frames,frameYs,selectedBays,longitudinal,transverse,layout,actualCounts:{columns:layout.counts.columns,rafters:layout.counts.rafters,eaves:layout.counts.eaves,ridges:layout.counts.ridges,purlins:layout.counts.purlins,braces:layout.counts.braces},actualLengths:{...layout.totalLengths}};
}
function drawGreenhouseTrussSchematic(canvas,p,options={}){
 if(!canvas||!p)return null;
 const data=buildGreenhouseTrussSchematicData(p,options),rect=canvas.getBoundingClientRect(),w=Math.max(320,rect.width||canvas.clientWidth||900),h=Math.max(360,rect.height||canvas.clientHeight||540),ratio=Math.min(root.devicePixelRatio||1,2);
 canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
 const ctx=canvas.getContext("2d");ctx.setTransform(ratio,0,0,ratio,0,0);ctx.clearRect(0,0,w,h);ctx.fillStyle="#fbfefd";ctx.fillRect(0,0,w,h);
 const narrow=w<760,pad=20,sideH=narrow?Math.round(h*.46):h-100,sideW=narrow?w-2*pad:Math.round(w*.63)-pad;
 const line=(a,b,color,width=2,dash=[])=>{ctx.beginPath();ctx.setLineDash(dash);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.moveTo(a[0],a[1]);ctx.lineTo(b[0],b[1]);ctx.stroke();ctx.setLineDash([])};
 const label=(txt,x,y,color="#294b3c",size=11,align="right")=>{ctx.fillStyle=color;ctx.font=size+"px Tahoma,Arial";ctx.textAlign=align;ctx.fillText(txt,x,y)};
 const panel=(x,y,pw,ph,title)=>{ctx.fillStyle="#f3f8f5";ctx.strokeStyle="#d6e5dc";ctx.lineWidth=1;ctx.beginPath();ctx.roundRect(x,y,pw,ph,10);ctx.fill();ctx.stroke();label(title,x+pw-12,y+22,"#075b43",13)};
 // Longitudinal elevation: exact projections of shared-layout members, one side per half.
 panel(pad,10,sideW,sideH-8,"۱) نمای طولی — اعضای واقعی چیدمان مشترک");
 const sx=pad+40,sy=54,sw=Math.max(150,sideW-78),sh=sideH-112;
 const px=z=>sx+(z/data.length)*sw,py=y=>sy+sh-(y/Math.max(data.height,1))*sh;
 data.longitudinal.forEach((side,idx)=>{
  const offset=idx===0?0:Math.max(0,sh*.015);
  side.eaves.forEach(m=>line([px(m.start[2]),py(m.start[1])-offset],[px(m.end[2]),py(m.end[1])-offset],"#087f5b",3));
  side.columns.forEach(m=>line([px(m.start[2]),py(m.start[1])],[px(m.end[2]),py(m.end[1])],"#3478b9",1.6));
  side.braces.forEach(m=>line([px(m.start[2]),py(m.start[1])],[px(m.end[2]),py(m.end[1])],"#d97732",2.7));
 });
 label("تیرهای لبه طولی",sx+sw,py(data.height)-12,"#087f5b",10);
 label("قاب‌ها / ستون‌های واقعی",sx+sw,py(0)+15,"#3478b9",10);
 label("مهاربندهای واقعی در دهانه‌های انتخاب‌شده",sx+sw,sideH-18,"#b85c22",10);
 // Transverse section: exact columns and rafters from the same layout.
 const tx=narrow?pad:Math.round(w*.66),ty=narrow?sideH+6:10,tw=narrow?w-2*pad:w-tx-pad,th=narrow?h-ty-12:h-10;
 panel(tx,ty,tw,th,"۲) نمای عرضی — قاب موجود و خرپای پیشنهادی");
 const margin=32,usableW=Math.max(80,tw-2*margin),usableH=Math.max(100,th-90),xScale=usableW/data.width,yScale=usableH/(data.height+data.ridge),scale=Math.min(xScale,yScale),drawW=data.width*scale,drawH=(data.height+data.ridge)*scale,cx=tx+tw/2,baseY=ty+th-38,originX=cx-drawW/2;
 const q=(pt)=>[originX+pt[0]*scale,baseY-pt[1]*scale];
 data.transverse.columns.forEach(m=>line(q(m.start),q(m.end),"#087f5b",3));
 data.transverse.rafters.forEach(m=>line(q(m.start),q(m.end),"#c58a32",3.3));
 // Panelized transverse Pratt arrangement; tie and web members remain conceptual.
 for(let bay=0;bay<data.bays;bay++){
  const x0=bay*data.bayWidth,truss=data.transverseTruss;
  for(const m of truss.members.bottomChord)line(q([x0+m.start[0],m.start[1],0]),q([x0+m.end[0],m.end[1],0]),"#4776a8",1.8,[6,4]);
  for(const m of [...truss.members.verticals,...truss.members.diagonals])line(q([x0+m.start[0],m.start[1],0]),q([x0+m.end[0],m.end[1],0]),"#8b67a9",1.8,[5,4]);
 }
 label("خرپای مفهومی "+(data.transverseTruss.profile==="arched"?"قوسی":"دوطرفه شیب‌دار")+" / "+data.transverseTruss.panels+" پنل",cx,ty+th-12,"#8a641e",10,"center");
 label("ستون و رفتر پیوسته: اعضای فعلی مدل",cx,ty+42,"#087f5b",10,"center");
 return data;
}
const api={buildGreenhouseTrussSchematicData,drawGreenhouseTrussSchematic};
root.SAHROUDGreenhouseTrussSchematic=api;
if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:globalThis);
