"use strict";
const assert=require("node:assert/strict");
const fs=require("node:fs");
const html=fs.readFileSync(require("node:path").join(__dirname,"..","index.html"),"utf8");
const order=["frame-3d-end-release.js","frame-3d-geometric-stiffness.js","frame-3d-geometric-tangent.js","frame-3d-geometric-assembly.js","frame-3d-axial-force-map.js","pdelta-iteration-control.js","truss-3d-corotational.js","mixed-frame-truss-3d-solver.js"];
const positions=order.map(file=>html.indexOf(`<script src="js/${file}"></script>`));
assert.ok(positions.every(p=>p>=0),"all second-order foundation modules must be loaded by the browser");
assert.deepEqual(positions.slice().sort((a,b)=>a-b),positions,"browser script dependencies must be loaded in order");
console.log("Geometric/P-Delta browser module load order regression tests passed.");
