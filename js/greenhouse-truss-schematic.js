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
 const longitudinalBaseRails=[0,width].flatMap(x=>frameYs.slice(0,-1).map((z,i)=>({start:[x,0,z],end:[x,0,frameYs[i+1]]})));
 const roofPlan={eaves:layout.members.eaves,ridges:layout.members.ridges,purlins:layout.members.purlins,braces:layout.members.braces.filter(m=>m.kind==="roof")};
 return {length:Number(p.length),height:Number(p.height),ridge:Number(p.ridge),transverseTruss,bays:geometry.bays,bayWidth:Number(p.bayWidth),width,frames:layout.frames,frameYs,selectedBays,longitudinal,longitudinalBaseRails,roofPlan,transverse,layout,actualCounts:{columns:layout.counts.columns,rafters:layout.counts.rafters,eaves:layout.counts.eaves,ridges:layout.counts.ridges,purlins:layout.counts.purlins,braces:layout.counts.braces},actualLengths:{...layout.totalLengths}};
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
 // 1) Longitudinal side-wall bracing elevation: top eave rail, base rail, columns and selected X-braces.
 const sidePanelH=Math.max(150,Math.round((sideH-18)*.55)),roofPanelY=10+sidePanelH+8,roofPanelH=Math.max(120,sideH-sidePanelH-8);
 panel(pad,10,sideW,sidePanelH,"۱) نمای طولی دیوار جانبی — تیر لبه، ریل پای طولی، ستون و مهاربند X");
 const sx=pad+40,sy=54,sw=Math.max(150,sideW-78),sh=Math.max(55,sidePanelH-92);
 const px=z=>sx+(z/data.length)*sw,py=y=>sy+sh-(y/Math.max(data.height,1))*sh;
 data.longitudinalBaseRails.forEach(m=>line([px(m.start[2]),py(0)],[px(m.end[2]),py(0)],"#647d70",2.4));
 data.longitudinal.forEach(side=>{
  side.eaves.forEach(m=>line([px(m.start[2]),py(m.start[1])],[px(m.end[2]),py(m.end[1])],"#087f5b",3.2));
  side.columns.forEach(m=>line([px(m.start[2]),py(m.start[1])],[px(m.end[2]),py(m.end[1])],"#3478b9",1.7));
  side.braces.forEach(m=>line([px(m.start[2]),py(m.start[1])],[px(m.end[2]),py(m.end[1])],"#d97732",2.8));
 });
 label("تیر لبه = وتر بالایی",sx+sw,py(data.height)-10,"#087f5b",10);
 label("ریل پای طولی = خط پایینی",sx+sw,py(0)+14,"#647d70",10);
 label("ستون‌ها و مهاربند X در دهانه‌های منتخب",sx+sw,sidePanelH-16,"#b85c22",10);
 // 2) Roof plan: both roof slopes, longitudinal eave/ridge/purlin rails and the actual roof X-braces.
 panel(pad,roofPanelY,sideW,roofPanelH,"۲) پلان خرپای طولی سقف — تیرهای لبه/تاج، لاپه‌ها و مهاربندهای قطری");
 const rx0=pad+40,ry0=roofPanelY+43,rw=Math.max(150,sideW-78),rh=Math.max(48,roofPanelH-78);
 const rpx=z=>rx0+(z/data.length)*rw,rpy=x=>ry0+rh-(x/data.width)*rh;
 for(const m of data.roofPlan.eaves)line([rpx(m.start[2]),rpy(m.start[0])],[rpx(m.end[2]),rpy(m.end[0])],"#087f5b",2.5);
 for(const m of data.roofPlan.ridges)line([rpx(m.start[2]),rpy(m.start[0])],[rpx(m.end[2]),rpy(m.end[0])],"#c58a32",2.8);
 for(const m of data.roofPlan.purlins)line([rpx(m.start[2]),rpy(m.start[0])],[rpx(m.end[2]),rpy(m.end[0])],"#5c987c",1.5,[4,3]);
 for(const m of data.roofPlan.braces)line([rpx(m.start[2]),rpy(m.start[0])],[rpx(m.end[2]),rpy(m.end[0])],"#d97732",2.5);
 label("مهاربندهای سقف در پنل‌های انتخابی",rx0+rw,roofPanelY+roofPanelH-12,"#b85c22",10);
 // Transverse section: exact columns and rafters from the same layout.
 const tx=narrow?pad:Math.round(w*.66),ty=narrow?sideH+6:10,tw=narrow?w-2*pad:w-tx-pad,th=narrow?h-ty-12:h-10;
 panel(tx,ty,tw,th,"۳) نمای عرضی — قاب موجود و خرپای پیشنهادی");
 const margin=32,usableW=Math.max(80,tw-2*margin),usableH=Math.max(100,th-90),xScale=usableW/data.width,yScale=usableH/(data.height+data.ridge),scale=Math.min(xScale,yScale),drawW=data.width*scale,drawH=(data.height+data.ridge)*scale,cx=tx+tw/2,baseY=ty+th-38,originX=cx-drawW/2;
 const q=(pt)=>[originX+pt[0]*scale,baseY-pt[1]*scale];
 data.transverse.columns.forEach(m=>line(q(m.start),q(m.end),"#087f5b",3));
 data.transverse.rafters.forEach(m=>line(q(m.start),q(m.end),"#c58a32",3.3));
 // Panelized transverse Pratt arrangement; tie and web members remain conceptual.
 for(let bay=0;bay<data.bays;bay++){
  const x0=bay*data.bayWidth,truss=data.transverseTruss;
  for(const m of truss.members.topChord)line(q([x0+m.start[0],m.start[1],0]),q([x0+m.end[0],m.end[1],0]),"#a86d16",3.2);
  for(const m of truss.members.bottomChord)line(q([x0+m.start[0],m.start[1],0]),q([x0+m.end[0],m.end[1],0]),"#1675a8",3);
  for(const m of truss.members.verticals)line(q([x0+m.start[0],m.start[1],0]),q([x0+m.end[0],m.end[1],0]),"#7444a5",2.8);\n  for(const m of truss.members.diagonals)line(q([x0+m.start[0],m.start[1],0]),q([x0+m.end[0],m.end[1],0]),"#c04b78",2.8);
 }
 label("خرپای مفهومی "+(data.transverseTruss.profile==="arched"?"قوسی":"دوطرفه شیب‌دار")+" / "+data.transverseTruss.panels+" پنل؛ وتر بالا، وتر پایین، قائم و قطری",cx,ty+th-12,"#8a641e",10,"center");
 label("ستون و رفتر پیوسته: اعضای فعلی مدل",cx,ty+42,"#087f5b",10,"center");
 return data;
}
const api={buildGreenhouseTrussSchematicData,drawGreenhouseTrussSchematic};
root.SAHROUDGreenhouseTrussSchematic=api;
if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof window!=="undefined"?window:globalThis);
