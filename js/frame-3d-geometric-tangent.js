(function(root){
"use strict";
const geometricApi=(typeof module!=="undefined"&&module.exports)?require("./frame-3d-geometric-stiffness.js"):root.SAHROUDFrame3DGeometricStiffness;
const releaseApi=(typeof module!=="undefined"&&module.exports)?require("./frame-3d-end-release.js"):root.SAHROUDFrame3DEndRelease;
if(!geometricApi||!releaseApi)throw new Error("3D geometric-stiffness and end-release modules must be loaded first.");
function buildFrame3DGeometricTangent(options){
 const o=options||{},K=o.materialStiffness,L=Number(o.length_mm),N=Number(o.axialForce_N);
 if(!Array.isArray(K)||K.length!==12||K.some(r=>!Array.isArray(r)||r.length!==12||r.some(v=>!Number.isFinite(v))))throw new TypeError("A finite 12x12 local material stiffness matrix is required.");
 if(!Number.isFinite(L)||L<=0)throw new RangeError("Member length must be positive and finite.");
 if(!Number.isFinite(N))throw new TypeError("Member axial force must be finite.");
 for(let i=0;i<12;i++)for(let j=0;j<12;j++)if(Math.abs(K[i][j]-K[j][i])>1e-9*Math.max(1,Math.abs(K[i][j]),Math.abs(K[j][i])))throw new TypeError("Material stiffness matrix must be symmetric.");
 const Kg=geometricApi.frame3DGeometricStiffness(L,N),full=K.map((row,i)=>row.map((v,j)=>v+Kg[i][j]));
 const condensed=releaseApi.condenseFrame3DEndReleases(full,o.releases||{},o.localLoad||Array(12).fill(0));
 return {K:condensed.K,load:condensed.load,active:condensed.active,released:condensed.released,geometricStiffness:Kg,fullTangent:full,recover:condensed.recover};
}
const api={buildFrame3DGeometricTangent};
root.SAHROUDFrame3DGeometricTangent=api;
if(typeof module!=="undefined"&&module.exports)module.exports=api;
})(typeof globalThis!=="undefined"?globalThis:this);
