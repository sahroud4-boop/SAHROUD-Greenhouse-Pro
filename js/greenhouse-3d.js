/* SAHROUD Greenhouse Pro — optional real WebGL greenhouse viewer.
   Uses Three.js when available and retains the original Canvas renderer as fallback. */
(function(){
 "use strict";
 const originalDrawModel=window.drawModel;
 if(typeof originalDrawModel!=="function")return;
 let THREE=null,renderer=null,scene=null,camera=null,root=null,grid=null,loaded=false,failed=false,lastModel=null,lastKey="";
 const canvas=document.getElementById("model");
 if(!canvas)return;
 const statusNode=document.createElement("div");
 statusNode.id="sahroudViewerStatus";
 statusNode.setAttribute("role","status");
 statusNode.setAttribute("aria-live","polite");
 statusNode.style.cssText="margin:7px 0 0;padding:7px 10px;border:1px solid #dce7e0;border-radius:7px;background:#f7fbf8;color:#53685d;font:11px Tahoma,Arial,sans-serif;line-height:1.8";
 statusNode.textContent="در حال آماده‌سازی نمایشگر سه‌بعدی؛ در صورت در دسترس نبودن WebGL، نمای جایگزین فعال می‌شود.";
 const visual=canvas.closest(".visual");
 if(visual&&visual.parentElement)visual.insertAdjacentElement("afterend",statusNode);
 function setViewerStatus(message,isError=false){
  statusNode.textContent=message;
  statusNode.style.color=isError?"#a83232":"#087f5b";
  statusNode.style.borderColor=isError?"#e7caca":"#cfe5d8";
 }
 const loadThree=()=>{
  if(loaded||failed||document.getElementById("sahroud-threejs-lib"))return;
  const script=document.createElement("script");
  script.id="sahroud-threejs-lib";
  script.src="https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js";
  script.async=true;
  script.onload=()=>{try{THREE=window.THREE;init();setViewerStatus("نمایشگر سه‌بعدی WebGL با موفقیت فعال شد. برای چرخش از کشیدن ماوس و برای بزرگ‌نمایی از چرخ ماوس استفاده کنید.");if(lastModel)render(lastModel)}catch(e){failed=true;setViewerStatus("نمای سه‌بعدی WebGL فعال نشد؛ نمایشگر دوبعدی جایگزین در حال استفاده است. علت: "+(e&&e.message?e.message:"خطای ناشناخته"),true);console.warn("SAHROUD WebGL viewer unavailable; Canvas fallback remains active.",e)}};
  script.onerror=()=>{failed=true;setViewerStatus("کتابخانه سه‌بعدی بارگذاری نشد؛ نمای جایگزین Canvas فعال است. اتصال به CDN یا اینترنت را بررسی کنید.",true);console.warn("Three.js could not be loaded; using the built-in Canvas viewer.")};
  document.head.appendChild(script);
 };
 function init(){
  if(!THREE)throw new Error("Three.js not available");
  renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:"high-performance"});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));renderer.setClearColor(0xf5f8f6,1);
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  if("outputColorSpace" in renderer)renderer.outputColorSpace=THREE.SRGBColorSpace;
  scene=new THREE.Scene();scene.background=new THREE.Color(0xf5f8f6);scene.fog=new THREE.Fog(0xf5f8f6,100,260);
  camera=new THREE.PerspectiveCamera(38,1,.1,1000);
  scene.add(new THREE.HemisphereLight(0xeaf7ff,0x687b6e,2));
  const sun=new THREE.DirectionalLight(0xfff2d9,2.6);sun.position.set(-35,55,28);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);scene.add(sun);
  const fill=new THREE.DirectionalLight(0xffffff,.8);fill.position.set(35,25,-35);scene.add(fill);
  root=new THREE.Group();scene.add(root);
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(500,500),new THREE.MeshStandardMaterial({color:0xe9efeb,roughness:1}));
  floor.rotation.x=-Math.PI/2;floor.position.y=-.035;floor.receiveShadow=true;scene.add(floor);
  grid=new THREE.GridHelper(200,80,0x9db5a8,0xd5e1da);grid.position.y=-.02;scene.add(grid);
  loaded=true;resize();
  if(window.ResizeObserver)new ResizeObserver(resize).observe(canvas.parentElement||canvas);
  window.addEventListener("resize",resize,{passive:true});
 }
 function resize(){if(!renderer||!camera)return;const r=canvas.getBoundingClientRect(),w=Math.max(1,r.width),h=Math.max(1,r.height);renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();if(lastModel)render(lastModel)}
 const mat=(c,r=.68,m=.12)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m});
 function addBeam(a,b,width,depth,material){
  const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),d=new THREE.Vector3().subVectors(B,A),len=d.length();if(len<1e-5)return;
  const mesh=new THREE.Mesh(new THREE.BoxGeometry(width,len,depth),material);mesh.position.copy(A).add(B).multiplyScalar(.5);mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());mesh.castShadow=true;mesh.receiveShadow=true;root.add(mesh);
 }
 function addBox(x,y,z,sx,sy,sz,material){const m=new THREE.Mesh(new THREE.BoxGeometry(sx,sy,sz),material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;root.add(m)}
 function clearRoot(){while(root.children.length){const o=root.children.pop();if(o.geometry)o.geometry.dispose();if(o.material){if(Array.isArray(o.material))o.material.forEach(m=>m.dispose());else o.material.dispose()}}}
 function keyOf(p){return [p.bays,p.bayWidth,p.length,p.spacing,p.height,p.ridge,p.columnEmbedment,p.footingDepth,p.footingLength,p.footingWidth,p.footingCount,(p.bracingBays||[]).join(",")].join("|")}
 function build(p){
  clearRoot();
  const bays=Math.max(1,Math.floor(Number(p.bays)||1)),bw=Number(p.bayWidth)||1,L=Number(p.length)||1,H=Number(p.height)||1,R=Number(p.ridge)||0,width=bays*bw;
  const ys=Array.isArray(p.frameYs)&&p.frameYs.length?p.frameYs.slice():[...Array(Math.max(2,Math.ceil(L/Math.max(.1,p.spacing||5))+1))].map((_,i)=>Math.min(L,i*(p.spacing||5)))];
  if(ys[ys.length-1]<L-1e-6)ys.push(L);
  const steel=mat(0x087f5b,.48,.55),gold=mat(0xc58a32,.42,.58),purlin=mat(0x5c987c,.55,.35),brace=mat(0xc45b28,.5,.3),concrete=mat(0x9ba8a0,.92,0),line=mat(0x9bb4a6,.9,0);
  const cover=new THREE.MeshPhysicalMaterial({color:0x8ccfb1,transparent:true,opacity:.20,roughness:.22,metalness:.04,side:THREE.DoubleSide,depthWrite:false});
  ys.forEach(z=>{for(let j=0;j<=bays;j++){const x=j*bw;addBeam([x,-Math.max(0,Number(p.columnEmbedment)||0),z],[x,H,z],.12,.12,steel);
   if(j<bays){const mid=x+bw/2;addBeam([x,H,z],[mid,H+R,z],.095,.11,gold);addBeam([mid,H+R,z],[x+bw,H,z],.095,.11,gold)}
   if(p.footingDepth>0&&p.footingLength>0&&p.footingWidth>0&&p.footingCount===ys.length*(bays+1))addBox(x,-Number(p.footingDepth)/2,z,Number(p.footingLength),Number(p.footingDepth),Number(p.footingWidth),concrete);
  }});
  for(let j=0;j<=bays;j++)addBeam([j*bw,H,0],[j*bw,H,L],.09,.09,steel);
  for(let j=0;j<bays;j++){const x=j*bw,mid=x+bw/2;addBeam([mid,H+R,0],[mid,H+R,L],.085,.085,gold);
   for(const q of [.25,.75]){const px=x+q*bw,py=H+R*(1-Math.abs(2*q-1));addBeam([px,py,0],[px,py,L],.055,.065,purlin)}
   for(let side=0;side<2;side++){const x0=x+(side?bw/2:0),x1=x+(side?bw:bw/2),y0=side?H+R:H,y1=side?H:H+R,geo=new THREE.BufferGeometry();geo.setAttribute("position",new THREE.Float32BufferAttribute([x0,y0,0,x1,y1,0,x1,y1,L,x0,y0,L],3));geo.setIndex([0,1,2,0,2,3]);geo.computeVertexNormals();root.add(new THREE.Mesh(geo,cover))}
  }
  const selected=Array.isArray(p.bracingBays)?p.bracingBays:[];
  for(const bay of selected){const z0=ys[bay-1],z1=ys[bay];if(!Number.isFinite(z0)||!Number.isFinite(z1))continue;
   for(const x of [0,width]){addBeam([x,0,z0],[x,H,z1],.065,.075,brace);addBeam([x,H,z0],[x,0,z1],.065,.075,brace)}
   for(let j=0;j<bays;j++){const x=j*bw,mid=x+bw/2;addBeam([x,H,z0],[mid,H+R,z1],.055,.065,brace);addBeam([mid,H+R,z0],[x+bw,H,z1],.055,.065,brace);addBeam([x,H,z1],[mid,H+R,z0],.055,.065,brace);addBeam([mid,H+R,z1],[x+bw,H,z0],.055,.065,brace)}
  }
  addBeam([0,.015,0],[width,.015,0],.025,.025,line);addBeam([width,.015,0],[width,.015,L],.025,.025,line);addBeam([width,.015,L],[0,.015,L],.025,.025,line);addBeam([0,.015,L],[0,.015,0],.025,.025,line);
  root.position.set(-width/2,0,-L/2);const maxDim=Math.max(width,L,H+R,8);grid.scale.setScalar(Math.max(1,maxDim/90));return {width,L,H,R,maxDim};
 }
 function render(p){
  if(!loaded||!renderer||!p)return;lastModel=p;
  const k=keyOf(p),info=k!==lastKey?(lastKey=k,build(p)):{width:p.bays*p.bayWidth,L:p.length,H:p.height,R:p.ridge,maxDim:Math.max(p.bays*p.bayWidth,p.length,p.height+p.ridge,8)};
  const target=new THREE.Vector3(0,(info.H+info.R)*.48,0),yaw=(typeof modelCamera!=='undefined'?modelCamera.yaw:.72),pitch=Math.max(-.12,Math.min(1.48,(typeof modelCamera!=='undefined'?modelCamera.pitch:.48))),zoom=(typeof modelCamera!=='undefined'?modelCamera.zoom:1),radius=info.maxDim*1.95/Math.max(.45,zoom);
  camera.position.set(radius*Math.cos(pitch)*Math.sin(yaw),target.y+radius*Math.sin(pitch),radius*Math.cos(pitch)*Math.cos(yaw));camera.near=Math.max(.05,radius/500);camera.far=Math.max(1000,radius*20);camera.lookAt(target);camera.updateProjectionMatrix();renderer.render(scene,camera);
 }
 window.drawModel=function(p){lastModel=p||lastModel;if(loaded){try{render(lastModel);return}catch(e){setViewerStatus("خطای نمایش WebGL؛ نمای جایگزین Canvas فعال شد: "+(e&&e.message?e.message:"خطای ناشناخته"),true);console.warn("WebGL render failed; falling back.",e);failed=true}}originalDrawModel(p);loadThree()};
 window.SAHROUDThreeViewer={get active(){return loaded&&!failed},get status(){return loaded&&!failed?"WebGL / Three.js":failed?"Canvas fallback":"Loading Three.js"},render};
 loadThree();
})();