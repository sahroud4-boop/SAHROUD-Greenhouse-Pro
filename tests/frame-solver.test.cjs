"use strict";
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const scriptMatch = html.match(/<script>\s*"use strict";([\s\S]*?)<\/script>/);
assert.ok(scriptMatch, "main inline application script must exist");
const greenhouseGenerator = html.slice(html.indexOf("function generateGreenhouseFrame()"), html.indexOf("function loadFrameExample()"));
assert.ok(greenhouseGenerator.includes('section:colResolved.section,releases:{j:{rz:true}}'),
  "generated columns must release rotation at their eaves");
assert.ok(greenhouseGenerator.includes('roofWindLeft,{i:{rz:true}}'),
  "left rafters must release rotation at the column connection");
assert.ok(greenhouseGenerator.includes('roofWindRight,{j:{rz:true}}'),
  "right rafters must release rotation at the column connection");

function extractFunction(source, name) {
  const marker = new RegExp("function\\s+" + name + "\\s*\\(");
  const found = marker.exec(source);
  assert.ok(found, "missing function: " + name);
  const start = found.index;
  const open = source.indexOf("{", found.index);
  let depth = 0, quote = null, escaped = false, lineComment = false, blockComment = false, template = false;
  for (let i = open; i < source.length; i++) {
    const c = source[i], n = source[i + 1];
    if (lineComment) { if (c === "\n") lineComment = false; continue; }
    if (blockComment) { if (c === "*" && n === "/") { blockComment = false; i++; } continue; }
    if (quote) {
      if (escaped) { escaped = false; continue; }
      if (c === "\\") { escaped = true; continue; }
      if (c === quote) quote = null;
      continue;
    }
    if (template) {
      if (escaped) { escaped = false; continue; }
      if (c === "\\") { escaped = true; continue; }
      if (c === "`") template = false;
      continue;
    }
    if (c === "/" && n === "/") { lineComment = true; i++; continue; }
    if (c === "/" && n === "*") { blockComment = true; i++; continue; }
    if (c === "'" || c === '"') { quote = c; continue; }
    if (c === "`") { template = true; continue; }
    if (c === "{") depth++;
    if (c === "}" && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error("unterminated function: " + name);
}

const names = ["frame2DStiffness", "frame2DTransform", "matVec", "transpose", "matMul", "solveLinearSystem", "condenseFrame2DEndReleases", "analyzeFrame2D", "frameElasticExtremeFiberStress", "frameAxialForceScreen", "frameSectionDemandScreen", "frameCandidateMemberScreen", "frameSectionAxisForRoll", "frameSectionPropertiesForAxis", "frameEulerBucklingForAxis", "frameEulerBucklingMinimum", "validateSectionProfileData", "calculateIdealizedISection", "buildFabItemsFromGeometry", "fabricationMemberWeight", "resolveColumnEmbedment", "greenhouseCoverSurfaceBreakdown", "greenhouseOpeningSchedule", "greenhouseAirVolume", "calculateVentilationDemand", "sizeMechanicalVentilation", "requiredPipeInnerDiameterMm", "sizeWaterDistribution", "sizeWaterTank", "hydroponicDrainageBalance", "sizeFilterBank", "calculateIrrigationZoneFlow", "calculateFertigationInjection", "sizeBranchedWaterPath", "solveIrrigationTreeNetwork", "calculateIrrigationTreeTakeoff"];
const code = names.map(name => extractFunction(scriptMatch[1], name)).join("\n") +
  "\nglobalThis.api = { analyzeFrame2D, frameElasticExtremeFiberStress, frameAxialForceScreen, frameSectionDemandScreen, frameCandidateMemberScreen, frameSectionAxisForRoll, frameSectionPropertiesForAxis, frameEulerBucklingForAxis, frameEulerBucklingMinimum, validateSectionProfileData, calculateIdealizedISection, buildFabItemsFromGeometry, fabricationMemberWeight, resolveColumnEmbedment, greenhouseCoverSurfaceBreakdown, greenhouseOpeningSchedule, greenhouseAirVolume, calculateVentilationDemand, sizeMechanicalVentilation, requiredPipeInnerDiameterMm, sizeWaterDistribution, sizeWaterTank, hydroponicDrainageBalance, sizeFilterBank, calculateIrrigationZoneFlow, calculateFertigationInjection, sizeBranchedWaterPath, solveIrrigationTreeNetwork, calculateIrrigationTreeTakeoff };";
const context = vm.createContext({});
vm.runInContext(code, context, { timeout: 5000 });
const driplineSource = fs.readFileSync(path.join(__dirname, "..", "js", "dripline-pressure.js"), "utf8");
vm.runInContext(driplineSource, context, { timeout: 5000 });
const zoneSource = fs.readFileSync(path.join(__dirname, "..", "js", "dripline-zone.js"), "utf8");
vm.runInContext(zoneSource, context, { timeout: 5000 });
const buildFabItemsFromGeometry = context.api.buildFabItemsFromGeometry;
const fabricationMemberWeight = context.api.fabricationMemberWeight;
const resolveColumnEmbedment = context.api.resolveColumnEmbedment;
const coverBreakdown = context.api.greenhouseCoverSurfaceBreakdown;
const openingSchedule = context.api.greenhouseOpeningSchedule;
const airVolume = context.api.greenhouseAirVolume;
const ventilationDemand = context.api.calculateVentilationDemand;
const mechanicalVentilation = context.api.sizeMechanicalVentilation;
const mechanicalResult = mechanicalVentilation(24000, 8000, 150, "Catalog model X, page 4", 1.2, 2.5);
assert.equal(mechanicalResult.fanCount, 3, "fan count uses rated flow at operating static pressure");
assert.equal(mechanicalResult.padAreaM2, (24000 / 3600) / 1.2, "pad area uses airflow divided by face velocity");
assert.equal(mechanicalResult.waterCirculationLMin, mechanicalResult.padAreaM2 * 2.5, "pad recirculation flow uses entered catalogue rate");
assert.equal(mechanicalVentilation(24000, 8000, 150, "", 1.2, 2.5), null, "catalogue source is required");
assert.equal(mechanicalVentilation(24000, 8000, -1, "Catalog", 1.2, ""), null, "negative static pressure is rejected");
assert.equal(mechanicalVentilation(24000, 8000, 150, "Catalog", 0, ""), null, "zero pad face velocity is rejected");
assert.equal(mechanicalVentilation(24000, 8000, 150, "Catalog", "", 2.5), null, "water circulation rate requires pad velocity");

assert.equal(airVolume(2, 8, 30, 4, 2), 30 * (2 * 8 * 4 + .5 * 2 * 8 * 2), "air volume includes rectangular and roof-gable prism");
const ventDemand = ventilationDemand(1000, 20, 1.5);
assert.equal(ventDemand.flowM3h, 20000, "target airflow is volume times air changes per hour");
assert.equal(ventDemand.flowM3s, 20000 / 3600, "airflow converts to cubic metres per second");
assert.equal(ventDemand.idealOpeningAreaM2, (20000 / 3600) / 1.5, "ideal area follows continuity equation Q divided by velocity");
assert.equal(ventilationDemand(1000, 0, 1.5), null, "zero air changes is rejected");
assert.equal(ventilationDemand(1000, 20, 0), null, "zero design velocity is rejected");
assert.equal(airVolume(0, 8, 30, 4, 2), null, "invalid geometry is rejected");

const openingAreas = openingSchedule(2, 3, 3, 4, 10, 1.5, 2, 8, 1);
assert.equal(openingAreas.doors, 18, "door schedule uses count times width times height");
assert.equal(openingAreas.sideVents, 60, "side vent schedule area is calculated independently");
assert.equal(openingAreas.roofVents, 16, "roof vent schedule area is calculated independently");
assert.equal(openingAreas.total, 94, "opening schedule total sums non-overlapping groups");
assert.equal(openingSchedule(1, 0, 2, 0, "", "", 0, "", ""), null, "configured openings require positive dimensions");
assert.equal(openingSchedule(1.5, 2, 2, 0, "", "", 0, "", ""), null, "opening counts must be whole numbers");

const coverAreas = coverBreakdown(2, 8, 30, 4, 2);
assert.equal(coverAreas.roof, 2 * 2 * Math.hypot(4, 2) * 30, "roof cover uses actual sloped length across every span");
assert.equal(coverAreas.sideWalls, 2 * 30 * 4, "longitudinal side walls are calculated independently");
assert.equal(coverAreas.endRectangles, 2 * 16 * 4, "both rectangular end walls are itemized");
assert.equal(coverAreas.gableTriangles, 16 * 2, "both triangular gables are itemized across spans");
assert.equal(coverAreas.gross, coverAreas.roof + coverAreas.sideWalls + coverAreas.endRectangles + coverAreas.gableTriangles, "gross envelope is the sum of disjoint surface groups");
assert.equal(coverBreakdown(0, 8, 30, 4, 2), null, "invalid greenhouse geometry is rejected for cover takeoff");

const fabSourceMembers = [
  { key: "columns", profile: "IPE-TEST", count: 12, unitLength: 5.15, massPerM: 15.8 },
  { key: "rafters", profile: "RHS-TEST", count: 24, unitLength: 6.2, massPerM: 22.4 },
  { key: "eaves", profile: "IPE-EDGE", count: 2, unitLength: 20 },
  { key: "ridges", profile: "", count: 1, unitLength: 20 },
  { key: "purlins", profile: "Z-TEST", count: 2, unitLength: 20 },
  { key: "braces", profile: "مهاربند", count: 8, unitLength: 4 },
  { key: "columns", profile: "INVALID", count: 0, unitLength: 5 }
];
const importedFab = buildFabItemsFromGeometry(fabSourceMembers);
assert.equal(importedFab.length, 4, "only the five supported member groups with valid profile, count and length transfer; blank profiles and braces are excluded");
assert.equal(importedFab.map(x => x.sourceKey).join(","), "columns,rafters,eaves,purlins");
assert.equal(importedFab[0].pieces, "12");
assert.equal(importedFab[0].cutLength, "5.15");
assert.equal(importedFab[0].stockLength, "", "stock length must remain unset rather than guessed");
assert.equal(importedFab[0].stockRate, "", "purchase rate must remain unset rather than guessed");
assert.equal(importedFab[0].source, "geometry", "transferred rows are marked so repeat transfers can replace only generated rows");
assert.equal(importedFab[0].massPerM, 15.8, "profile mass per metre is transferred with the member");
assert.equal(importedFab[1].massPerM, 22.4, "each member group retains its own unit mass");
assert.equal(importedFab[2].massPerM, null, "missing profile mass remains unknown, never inferred");
assert.equal(fabricationMemberWeight(12, 5.15, 15.8), 12*5.15*15.8, "net steel weight uses count × cut length × verified unit mass");
assert.equal(fabricationMemberWeight(12, 5.15, null), null, "unknown unit mass yields unknown weight");
assert.equal(fabricationMemberWeight(0, 5.15, 15.8), null, "zero quantity is not treated as a valid member weight");
assert.equal(fabricationMemberWeight(1.5, 5.15, 15.8), null, "fractional piece count is rejected");

assert.equal(buildFabItemsFromGeometry(null).length, 0, "missing geometry data safely yields no transfer rows");
assert.equal(resolveColumnEmbedment(0.8, ""), 0.65, "embedment is derived as footing depth minus 150 mm");
assert.equal(resolveColumnEmbedment(0.8, null), 0.65, "missing manual override still follows the project embedment rule");
assert.equal(resolveColumnEmbedment(0.8, "0.35"), 0.65, "project rule derives embedment from footing depth rather than accepting a conflicting manual override");
assert.equal(resolveColumnEmbedment(0.8, "0.9"), null, "embedment cannot exceed a supplied footing depth");
assert.equal(resolveColumnEmbedment(0.8, "-0.1"), null, "negative embedment is rejected");
assert.equal(resolveColumnEmbedment(0.8, "not-a-number"), null, "non-numeric embedment is rejected");
assert.equal(resolveColumnEmbedment(0, "0.35"), null, "foundation depth is required to derive embedment");
console.log("PASS: geometry-to-fabrication transfer eligibility and no-guessed-purchase-data regression");
console.log("PASS: column embedment is derived from foundation depth minus 150 mm");

const analyze = context.api.analyzeFrame2D;
const stressScreen = context.api.frameElasticExtremeFiberStress;
const axialScreen = context.api.frameAxialForceScreen;
const sectionDemandScreen = context.api.frameSectionDemandScreen;
const sectionPropertiesForAxis = context.api.frameSectionPropertiesForAxis;
const eulerBucklingForAxis = context.api.frameEulerBucklingForAxis;
const eulerBucklingMinimum = context.api.frameEulerBucklingMinimum;
const sectionProfile = { name: "TEST-I", area: 1200, E: 200000, Fy: 250, Ix: 8e6, Iy: 2e6, Wx: 4e5, Wy: 1e5, Av: 600 };
const xAxisProperties = sectionPropertiesForAxis(sectionProfile, "x");
const yAxisProperties = sectionPropertiesForAxis({ ...sectionProfile, sectionRotationDeg: 90 }, "y");
assert.equal(xAxisProperties.I, 8e6, "X bending axis must use Ix");
assert.equal(xAxisProperties.W, 4e5, "X bending axis must use Wx, never the smaller arbitrary modulus");
assert.equal(yAxisProperties.I, 2e6, "Y bending axis must use Iy");
assert.equal(yAxisProperties.W, 1e5, "Y bending axis must use Wy");
assert.equal(sectionPropertiesForAxis(sectionProfile, null), null, "an unspecified bending axis must disable section property mapping");

const eulerX = eulerBucklingForAxis(sectionProfile, "x", 2, 1, 3000);
const eulerY = eulerBucklingForAxis(sectionProfile, "y", 2, 1, 3000);
near(eulerX.I, sectionProfile.Ix, 1e-9, "X-axis Euler screen uses Ix");
near(eulerX.K, 2, 1e-12, "X-axis Euler screen uses Kx");
near(eulerY.I, sectionProfile.Iy, 1e-9, "Y-axis Euler screen uses Iy");
near(eulerY.K, 1, 1e-12, "Y-axis Euler screen uses Ky");
near(eulerX.pcr, Math.PI ** 2 * sectionProfile.E * sectionProfile.Ix / (2 * 3000) ** 2, 1e-9,
  "X-axis Euler critical load formula");
near(eulerY.pcr, Math.PI ** 2 * sectionProfile.E * sectionProfile.Iy / (1 * 3000) ** 2, 1e-9,
  "Y-axis Euler critical load formula");
assert.throws(() => eulerBucklingForAxis(sectionProfile, null, 2, 1, 3000), /محور خمشی/,
  "Euler screening requires an explicit selected bending axis");
const eulerMinimum = eulerBucklingMinimum(sectionProfile, 2, 1, 3000);
near(eulerMinimum.x.pcr, eulerX.pcr, 1e-9, "two-axis Euler minimum retains X-axis result");
near(eulerMinimum.y.pcr, eulerY.pcr, 1e-9, "two-axis Euler minimum retains Y-axis result");
near(eulerMinimum.minimum, Math.min(eulerX.pcr, eulerY.pcr), 1e-9,
  "column candidate screening uses the lower of both Euler axis loads");
assert.equal(eulerMinimum.axis, "x", "weaker Euler axis is identified");


const demand = sectionDemandScreen({
  length_mm: 3000,
  local_end_forces_N_Nmm: [-100000, 15000, 0, -100000, -15000, 0],
  uniform_load_local_N_per_mm: { qx: 0, qy: -10 }
}, { A: 1000, W: 100000, Fy: 250, Av: 1000 });
assert.ok(Math.abs(demand.maxM_Nmm - 11250000) < 1e-6, "maximum moment is found at the internal zero-shear station");
assert.ok(Math.abs(demand.MAt_mm - 1500) < 1e-9, "maximum moment location is retained");
assert.ok(Math.abs(demand.maxNormalStress_MPa - 212.5) < 1e-9, "normal stress combines axial and bending demand at the same station");
assert.ok(Math.abs(demand.normalAt_mm - 1500) < 1e-9, "critical normal stress location is retained");
assert.ok(Math.abs(demand.maxShearStress_MPa - 15) < 1e-9, "shear stress uses the section shear area");
assert.equal(demand.shearAt_mm, 0, "critical shear location is retained");
assert.ok(demand.interactionRatio < 1, "von Mises interaction is evaluated at common stations");

const candidateScreen = context.api.frameCandidateMemberScreen({
  length_mm: 3000,
  local_end_forces_N_Nmm: [-100000, 15000, 0, -100000, -15000, 0],
  uniform_load_local_N_per_mm: { qx: 0, qy: -10 }
}, { A: 1000, W: 100000, Fy: 250, Av: 1000 });
assert.ok(Math.abs(candidateScreen.ratio - 0.85) < 1e-12,
  "candidate ranking uses the full-member internal normal-stress peak, not end forces only");
assert.equal(candidateScreen.criticalAt_mm, 1500,
  "candidate ranking retains the interior critical station");
assert.ok(candidateScreen.interactionRatio < 1,
  "candidate ranking exposes full-member von Mises screening when Av is available");
assert.ok(Math.abs(candidateScreen.axialRatio - 0.4) < 1e-12,
  "candidate axial screening uses maximum absolute axial force over A Fy");

const offGridCritical = sectionDemandScreen({
  length_mm: 3000,
  local_end_forces_N_Nmm: [0, 1375, 0, 0, -1625, 0],
  uniform_load_local_N_per_mm: { qx: 0, qy: -1 }
}, { A: 1000, W: 100000, Fy: 250, Av: 1000 });
assert.ok(Math.abs(offGridCritical.MAt_mm - 1375) < 1e-9, "analytical zero-shear station is retained even when it falls between uniform samples");
assert.ok(Math.abs(offGridCritical.maxM_Nmm - 945312.5) < 1e-6, "moment maximum is evaluated exactly at the off-grid station");
assert.ok(Math.abs(offGridCritical.normalAt_mm - 1375) < 1e-9, "normal stress maximum uses analytical stationary candidate");

const noAv = sectionDemandScreen({
  length_mm: 1000, local_end_forces_N_Nmm: [0, 1000, 0, 0, -1000, 0],
  uniform_load_local_N_per_mm: { qx: 0, qy: -2 }
}, { A: 1000, W: 10000, Fy: 250 });
assert.equal(noAv.maxShearStress_MPa, null, "shear stress is withheld when Av is not supplied");
assert.equal(noAv.interactionRatio, null, "von Mises interaction is withheld when Av is not supplied");
assert.throws(() => sectionDemandScreen({ length_mm: 0 }, { A: 1, W: 1, Fy: 1 }), /طول و نیروهای انتهایی/, "invalid member geometry is rejected");
const axialForces = axialScreen({ force_diagram_local: [
  { x_mm: 0, N_N: -120000 }, { x_mm: 1500, N_N: 50000 }, { x_mm: 3000, N_N: 180000 }
] });
assert.equal(axialForces.maxTension_N, 180000, "maximum tension is reported independently");
assert.equal(axialForces.tensionAt_mm, 3000, "maximum tension station is retained");
assert.equal(axialForces.maxCompression_N, 120000, "maximum compression magnitude is reported independently");
assert.equal(axialForces.compressionAt_mm, 0, "maximum compression station is retained");
const interiorCompression = axialScreen({ force_diagram_local: [
  { x_mm: 0, N_N: 10000 }, { x_mm: 1250, N_N: -95000 }, { x_mm: 3000, N_N: -20000 }
] });
assert.equal(interiorCompression.maxCompression_N, 95000, "internal axial force station governs compression demand");
assert.equal(interiorCompression.compressionAt_mm, 1250, "internal compression location is retained");
assert.throws(() => axialScreen({ force_diagram_local: [] }), /نمودار نیروی محوری/, "empty axial force diagram is rejected");
const stressResult = stressScreen({ local_end_forces_N_Nmm: [100000, 0, 0, 0, 0, 8000000] }, 1000, 100000, 250);
assert.equal(stressResult.criticalEnd, "i", "critical elastic stress is selected at the same physical end");
assert.ok(Math.abs(stressResult.stressAbs - 100) < 1e-12, "same-end axial and bending stress is evaluated consistently");
assert.ok(Math.abs(stressResult.ratio - 0.4) < 1e-12, "elastic stress-to-yield ratio");
assert.equal(stressResult.axialCriticalEnd, "i", "axial-only screening identifies its critical member end");
assert.ok(Math.abs(stressResult.axialStressAbs - 100) < 1e-12, "axial-only elastic stress");
assert.ok(Math.abs(stressResult.axialRatio - 0.4) < 1e-12, "axial-only stress-to-yield ratio");
const oppositeEndAxial = stressScreen({ local_end_forces_N_Nmm: [100000,0,0,200000,0,0] }, 1000, 100000, 250);
assert.equal(oppositeEndAxial.axialCriticalEnd, "j", "axial-only critical end is selected independently");
assert.ok(Math.abs(oppositeEndAxial.axialRatio - 0.8) < 1e-12, "axial-only maximum is taken across both member ends");
assert.throws(() => stressScreen({ local_end_forces_N_Nmm: [1, 2] }, 1000, 100000, 250),
  /نیروهای انتهایی/, "incomplete member end forces are rejected");
console.log("PASS: same-end elastic extreme-fiber stress screening and input validation");


const base = {
  nodes: [{ x: 0, y: 0 }, { x: 3000, y: 0 }],
  elements: [{ id: "CANT-1", i: 0, j: 1, A: 2000, E: 200000, I: 80000000 }],
  restraints: [{ node: 0, dofs: [true, true, true] }],
  loads: [{ node: 1, fx: 0, fy: -1000, mz: 0 }]
};
const first = analyze(base);
assert.equal(first.equilibrium.passed, true, "cantilever equilibrium");
const uy = first.displacements.find(x => x.node === 1 && x.dof === "uy_mm").value;
const expectedUy = -(1000 * Math.pow(3000, 3)) / (3 * 200000 * 80000000);
assert.ok(Math.abs(uy - expectedUy) < 1e-9, "cantilever tip deflection matches Euler-Bernoulli closed form");
assert.ok(Math.abs(first.equilibrium.support.fy - 1000) < 1e-7, "vertical support reaction");

const doubled = analyze({ ...base, loads: [{ node: 1, fy: -2000 }] });
const uy2 = doubled.displacements.find(x => x.node === 1 && x.dof === "uy_mm").value;
assert.ok(Math.abs(uy2 - 2 * uy) < 1e-9, "linear scaling: doubled load doubles displacement");

const reversed = analyze({ ...base, loads: [{ node: 1, fy: 1000 }] });
const uyReverse = reversed.displacements.find(x => x.node === 1 && x.dof === "uy_mm").value;
assert.ok(Math.abs(uyReverse + uy) < 1e-9, "load reversal reverses signed displacement");

const pinnedBeam = analyze({
  nodes: [{ x: 0, y: 0 }, { x: 3000, y: 0 }],
  elements: [{ id: "PIN-PIN", i: 0, j: 1, A: 2000, E: 200000, I: 80000000,
    releases: { i: { rz: true }, j: { rz: true } } }],
  restraints: [{ node: 0, dofs: [true, true, false] }, { node: 1, dofs: [true, true, false] }],
  loads: [], elementLoads: [{ element: 0, qx: 0, qy: -1 }]
});
assert.equal(pinnedBeam.equilibrium.passed, true, "pin-ended beam with distributed load satisfies global equilibrium");
near(pinnedBeam.equilibrium.support.fy, 3000, 1e-7, "pin-ended beam support reactions sum to distributed load");
near(pinnedBeam.members[0].local_end_forces_N_Nmm[2], 0, 1e-6, "released i-end moment is zero");
near(pinnedBeam.members[0].local_end_forces_N_Nmm[5], 0, 1e-6, "released j-end moment is zero");
assert.equal(Array.from(pinnedBeam.members[0].releasedEndRotations).join(","), "i,j", "released end rotations are reported");
assert.ok(Math.abs(pinnedBeam.members[0].local_end_displacements_mm_rad[2]) > 0, "released i-end rotation is recovered by static condensation");
assert.ok(Math.abs(pinnedBeam.members[0].local_end_displacements_mm_rad[5]) > 0, "released j-end rotation is recovered by static condensation");
const oneEndRelease = analyze({
  nodes: [{ x: 0, y: 0 }, { x: 3000, y: 0 }],
  elements: [{ id: "CANT-PIN", i: 0, j: 1, A: 2000, E: 200000, I: 80000000,
    releases: { j: { rz: true } } }],
  restraints: [{ node: 0, dofs: [true, true, true] }],
  loads: [{ node: 1, fy: -1000 }]
});
near(oneEndRelease.members[0].local_end_forces_N_Nmm[5], 0, 1e-6, "single released end has zero end moment");
near(oneEndRelease.equilibrium.support.fy, 1000, 1e-7, "one-end release preserves vertical equilibrium");

const pinnedEavePortal = analyze({
  nodes: [{x:0,y:-650},{x:0,y:5000},{x:6000,y:7400},{x:12000,y:5000},{x:12000,y:-650}],
  elements: [
    {id:"COLUMN-L",i:0,j:1,A:2000,E:200000,I:80000000,releases:{j:{rz:true}}},
    {id:"COLUMN-R",i:4,j:3,A:2000,E:200000,I:80000000,releases:{j:{rz:true}}},
    {id:"RAFTER-L",i:1,j:2,A:1500,E:200000,I:50000000,releases:{i:{rz:true}}},
    {id:"RAFTER-R",i:2,j:3,A:1500,E:200000,I:50000000,releases:{j:{rz:true}}}
  ],
  restraints: [{node:0,dofs:[true,true,true]},{node:4,dofs:[true,true,true]}],
  loads: [],
  elementLoads: [{element:2,qx:0,qy:-1},{element:3,qx:0,qy:-1}]
});
assert.equal(pinnedEavePortal.equilibrium.passed,true,"pinned-eave greenhouse portal satisfies global equilibrium");
near(pinnedEavePortal.members[0].local_end_forces_N_Nmm[5],0,1e-6,"left column eave moment is released");
near(pinnedEavePortal.members[1].local_end_forces_N_Nmm[5],0,1e-6,"right column eave moment is released");
near(pinnedEavePortal.members[2].local_end_forces_N_Nmm[2],0,1e-6,"left rafter eave moment is released");
near(pinnedEavePortal.members[3].local_end_forces_N_Nmm[5],0,1e-6,"right rafter eave moment is released");
console.log("PASS: pinned-eave portal-frame release integration and equilibrium");

const distributed = analyze({
  nodes: base.nodes, elements: base.elements, restraints: base.restraints,
  loads: [], elementLoads: [{ element: 0, qx: 0, qy: -1 }]
});
assert.equal(distributed.equilibrium.passed, true, "uniform member-load equilibrium");
assert.ok(Math.abs(distributed.equilibrium.support.fy - 3000) < 1e-7, "uniform load resultant reaction");
const maxM = Math.max(...distributed.members[0].force_diagram_local.map(p => Math.abs(p.M_Nmm)));
assert.ok(Math.abs(maxM - 4500000) < 1e-5, "uniform-load fixed-end moment");

// With no member-distributed load, the local shear is constant and the
// bending-moment diagram is linear between the end-force boundary values.
const pointLoadOnly = analyze({ ...base, elementLoads: [] });
const pointLoadMember = pointLoadOnly.members[0];
assert.equal(pointLoadMember.uniform_load_local_N_per_mm.qy, 0,
  "nodal point-load case must report zero distributed transverse load");
for (const station of pointLoadMember.force_diagram_local) {
  near(station.V_N, pointLoadMember.local_end_forces_N_Nmm[1], 1e-7,
    "point-load-only member has constant local shear");
  near(station.M_Nmm, -pointLoadMember.local_end_forces_N_Nmm[2] +
    pointLoadMember.local_end_forces_N_Nmm[1] * station.x_mm, 1e-7,
    "point-load-only moment diagram is linear when qy is zero");
}
near(pointLoadMember.force_diagram_local[0].M_Nmm,
  -pointLoadMember.local_end_forces_N_Nmm[2], 1e-7,
  "point-load-only moment diagram starts at the i-end boundary value");
near(pointLoadMember.force_diagram_local.at(-1).M_Nmm,
  pointLoadMember.local_end_forces_N_Nmm[5], 1e-7,
  "point-load-only moment diagram ends at the j-end boundary value");

// Reversing the distributed load must reverse the signed internal actions
// and reactions without changing their magnitudes.
const distributedReverse = analyze({
  nodes: base.nodes, elements: base.elements, restraints: base.restraints,
  loads: [], elementLoads: [{ element: 0, qx: 0, qy: 1 }]
});
assert.equal(distributedReverse.equilibrium.passed, true,
  "reversed uniform member load must satisfy global equilibrium");
near(distributedReverse.equilibrium.support.fy, -distributed.equilibrium.support.fy, 1e-7,
  "reversed uniform load reverses support reaction");
const reversedDistributedMember = distributedReverse.members[0];
assert.equal(reversedDistributedMember.force_diagram_local.length,
  distributed.members[0].force_diagram_local.length,
  "load reversal preserves the force-diagram station count");
for (let i = 0; i < distributed.members[0].force_diagram_local.length; i++) {
  const positive = distributed.members[0].force_diagram_local[i];
  const negative = reversedDistributedMember.force_diagram_local[i];
  near(negative.V_N, -positive.V_N, 1e-7, "reversed distributed load reverses signed shear");
  near(negative.M_Nmm, -positive.M_Nmm, 1e-7, "reversed distributed load reverses signed moment");
}

console.log("PASS: cantilever closed-form deflection and reaction");
console.log("PASS: linear load scaling and signed load reversal");
console.log("PASS: uniform member load equilibrium and fixed-end moment");
console.log("All 4 frame-solver regression checks passed.");

const comboSource = scriptMatch[1];
const comboNames = ["readCombinationBasis", "frameTopologySignature", "runFrameCombinations"];
const comboCode = comboNames.map(name => extractFunction(comboSource, name)).join("\n") + `
let frameCombinationLast = null;
const ui = Object.create(null);
function $(id) { return ui[id] || (ui[id] = { value: "", innerHTML: "" }); }
function status(id, message) { $(id).textContent = message; }
function fmt(v) { return String(v); }
function esc(v) { return String(v); }
globalThis.comboApi = { runFrameCombinations, getLast: () => frameCombinationLast, ui, get: $ };
`;
context.SAHROUDCombinationBasis = require(path.join(__dirname, "..", "js", "structural-combination-basis.js"));
context.SAHROUDMemberDemandEnvelope = require(path.join(__dirname, "..", "js", "member-demand-envelope.js"));
vm.runInContext(code + "\n" + comboCode, context, { timeout: 5000 });
const combo = context.comboApi;
const beam = {
  nodes: [{ x: 0, y: 0 }, { x: 3000, y: 0 }],
  elements: [{ id: "BEAM-1", i: 0, j: 1, A: 2000, E: 200000, I: 80000000 }],
  restraints: [{ node: 0, dofs: [true, true, false] }, { node: 1, dofs: [true, true, false] }],
  loads: [],
  elementLoads: [{ element: 0, qx: 0, qy: -1 }]
};
function runCases(g, gf, sCase, sf) {
  const ui = combo.ui, get = combo.get;
  get("cmbBasisReference").value = "Test standard";
  get("cmbBasisEdition").value = "2026";
  get("cmbBasisClause").value = "Clause 1";
  get("cmbBasisDate").value = "2026-12-16";
  get("cmbBasisMethod").value = "LRFD";
  get("cmbBasisUrl").value = "https://example.org/standard.pdf";
  get("cmbModelG").value = g ? JSON.stringify(g) : "";
  get("cmbFactorG").value = String(gf ?? 1);
  get("cmbModelS").value = sCase ? JSON.stringify(sCase) : "";
  get("cmbFactorS").value = String(sf ?? 1);
  get("cmbModelW").value = "";
  get("cmbFactorW").value = "1";
  combo.runFrameCombinations();
  return combo.getLast();
}
const single = runCases(beam, 1);
assert.ok(single, "single active case must calculate");
const directBeam = analyze(beam);
assert.ok(Math.abs(single.displacements.find(x => x.dof === "uy_mm" && x.node === 0).value -
  directBeam.displacements.find(x => x.dof === "uy_mm" && x.node === 0).value) < 1e-9,
  "factor 1 must reproduce independent analysis");
const doubledCombo = runCases(beam, 1, beam, 1);
assert.ok(doubledCombo, "two identical active cases must calculate");
const singleMoment = single.members[0].force_diagram_local.find(p => Math.abs(p.M_Nmm) > 1).M_Nmm;
const doubleMoment = doubledCombo.members[0].force_diagram_local.find(p => Math.abs(p.M_Nmm) > 1).M_Nmm;
assert.ok(Math.abs(doubleMoment - 2 * singleMoment) < 1e-7, "two identical cases must double signed member moment");
const cancelled = runCases(beam, 1, beam, -1);
assert.ok(cancelled, "opposite factors must calculate");
assert.ok(cancelled.members[0].force_diagram_local.every(p => Math.abs(p.M_Nmm) < 1e-7 && Math.abs(p.V_N) < 1e-7),
  "equal and opposite cases must cancel signed member actions");
assert.ok(cancelled.members[0].deflection_curve_local.every(p => Math.abs(p.transverse_mm) < 1e-9),
  "equal and opposite cases must cancel local deflection");
assert.ok(single.members[0].force_diagram_local.some(p => Math.abs(p.x_mm - 1500) < 1e-8),
  "uniform-load shear-zero station must be included at midspan");
const mismatched = JSON.parse(JSON.stringify(beam));
mismatched.nodes[1].x = 3200;
assert.equal(runCases(beam, 1, mismatched, 1), null, "different geometry must be rejected");
assert.ok(String(combo.ui.cmbStatus.textContent).includes("خطا"), "mismatched topology must report a validation error");

console.log("PASS: load-combination identity, doubling, signed cancellation, critical station and topology rejection");
console.log("All frame solver and load-combination regression checks passed.");


// Regression coverage: combined nodal responses, reactions, zero factors and mixed load types.
function near(actual, expected, tolerance, label) {
  assert.ok(Math.abs(actual - expected) <= tolerance,
    label + ": expected " + expected + ", received " + actual);
}
function keyedValues(rows, key) {
  return new Map(rows.map(row => [key(row), row.value]));
}
function assertCombinedVector(actual, a, af, b, bf, key, label) {
  const av = keyedValues(a, key), bv = keyedValues(b, key);
  for (const row of actual) {
    const id = key(row);
    near(row.value, af * (av.get(id) || 0) + bf * (bv.get(id) || 0), 1e-8, label + " " + id);
  }
}
const doubledDisplacements = keyedValues(doubledCombo.displacements, x => x.node + ":" + x.dof);
for (const row of single.displacements) {
  near(doubledDisplacements.get(row.node + ":" + row.dof), 2 * row.value, 1e-8,
    "doubling factor doubles displacement " + row.node + ":" + row.dof);
}
const doubledReactions = keyedValues(doubledCombo.reactions, x => x.node + ":" + x.dof);
for (const row of single.reactions) {
  near(doubledReactions.get(row.node + ":" + row.dof), 2 * row.value, 1e-7,
    "doubling factor doubles reaction " + row.node + ":" + row.dof);
}
for (const row of cancelled.displacements) near(row.value, 0, 1e-9, "cancelled displacement");
for (const row of cancelled.reactions) near(row.value, 0, 1e-8, "cancelled reaction");
const zeroFactor = runCases(beam, 0, null, 1);
assert.equal(zeroFactor, null, "zero-factor-only input must not create an active load case");
assert.ok(String(combo.ui.cmbStatus.textContent).includes("حداقل یک مدل"),
  "zero-factor-only input must explain that no active case remains");

// A cantilever allows a true nodal point load and a distinct uniform member load
// to be superposed on exactly the same topology and support conditions.
const mixedBase = {
  nodes: [{ x: 0, y: 0 }, { x: 3000, y: 0 }],
  elements: [{ id: "MIX-1", i: 0, j: 1, A: 2000, E: 200000, I: 80000000 }],
  restraints: [{ node: 0, dofs: [true, true, true] }],
  loads: [], elementLoads: []
};
const uniformCase = { ...mixedBase, elementLoads: [{ element: 0, qx: 0, qy: -0.8 }] };
const pointCase = { ...mixedBase, loads: [{ node: 1, fx: 0, fy: -700, mz: 0 }] };
const mixed = runCases(uniformCase, 1.25, pointCase, -0.4);
assert.ok(mixed, "different load types with signed factors must combine");
const directUniform = analyze(uniformCase), directPoint = analyze(pointCase);
assertCombinedVector(mixed.displacements, directUniform.displacements, 1.25,
  directPoint.displacements, -0.4, x => x.node + ":" + x.dof, "mixed displacement");
assertCombinedVector(mixed.reactions, directUniform.reactions, 1.25,
  directPoint.reactions, -0.4, x => x.node + ":" + x.dof, "mixed reaction");
const uniformMember = directUniform.members[0], pointMember = directPoint.members[0];
for (const p of mixed.members[0].force_diagram_local) {
  const q = uniformMember.local_end_forces_N_Nmm, uq = uniformMember.uniform_load_local_N_per_mm;
  const r = pointMember.local_end_forces_N_Nmm, rq = pointMember.uniform_load_local_N_per_mm;
  const x = p.x_mm;
  const expectedN = 1.25 * (-q[0] - uq.qx * x) - 0.4 * (-r[0] - rq.qx * x);
  const expectedV = 1.25 * (q[1] + uq.qy * x) - 0.4 * (r[1] + rq.qy * x);
  const expectedM = 1.25 * (-q[2] + q[1] * x + uq.qy * x * x / 2) -
    0.4 * (-r[2] + r[1] * x + rq.qy * x * x / 2);
  near(p.N_N, expectedN, 1e-7, "mixed axial force at " + x);
  near(p.V_N, expectedV, 1e-7, "mixed shear at " + x);
  near(p.M_Nmm, expectedM, 1e-6, "mixed moment at " + x);
}
const zeroPlusActive = runCases(uniformCase, 0, pointCase, 1);
assert.ok(zeroPlusActive, "a zero factor must be ignored when another case is active");
const pointOnly = analyze(pointCase);
assertCombinedVector(zeroPlusActive.displacements, pointOnly.displacements, 1,
  pointOnly.displacements, 0, x => x.node + ":" + x.dof, "zero-factor displacement");
assertCombinedVector(zeroPlusActive.reactions, pointOnly.reactions, 1,
  pointOnly.reactions, 0, x => x.node + ":" + x.dof, "zero-factor reaction");

console.log("PASS: combined displacement/reaction scaling and cancellation, zero factors, and mixed nodal/distributed signed superposition");

assert.ok(mixed.equilibrium && mixed.equilibrium.passed,
  "mixed load-case combination must independently pass global equilibrium");
for (const component of ["fx", "fy", "mz"]) {
  near(mixed.equilibrium.residual[component], 0, 1e-7,
    "mixed combined global equilibrium residual " + component);
}
assert.ok(cancelled.equilibrium && cancelled.equilibrium.passed,
  "equal and opposite cases must retain equilibrium after cancellation");
for (const component of ["fx", "fy", "mz"]) {
  near(cancelled.equilibrium.applied[component], 0, 1e-9,
    "cancelled combined applied resultant " + component);
  near(cancelled.equilibrium.support[component], 0, 1e-8,
    "cancelled combined support resultant " + component);
}
console.log("PASS: independent global force and moment equilibrium of signed load combinations");


// Regression coverage: signed local member-deflection superposition and combined shear-zero station.
const combinedCurve = mixed.members[0].deflection_curve_local;
const uniformCurve = directUniform.members[0].deflection_curve_local;
const pointCurve = directPoint.members[0].deflection_curve_local;
assert.equal(combinedCurve.length, uniformCurve.length, "combined deflection curve keeps the reference station count");
assert.equal(combinedCurve.length, pointCurve.length, "all load cases must share deflection stations");
for (let k = 0; k < combinedCurve.length; k++) {
  const c = combinedCurve[k], u = uniformCurve[k], p = pointCurve[k];
  near(c.x_mm, u.x_mm, 1e-8, "uniform deflection station " + k);
  near(c.x_mm, p.x_mm, 1e-8, "point-load deflection station " + k);
  near(c.axial_mm, 1.25 * u.axial_mm - 0.4 * p.axial_mm, 1e-10,
    "signed combined axial member displacement at " + c.x_mm);
  near(c.transverse_mm, 1.25 * u.transverse_mm - 0.4 * p.transverse_mm, 1e-10,
    "signed combined transverse member displacement at " + c.x_mm);
}
const independentlyCritical = combinedCurve.reduce((best, p) =>
  Math.abs(p.transverse_mm) > Math.abs(best.transverse_mm) ? p : best, combinedCurve[0]);
near(mixed.members[0].max_transverse_deflection.value_mm,
  independentlyCritical.transverse_mm, 1e-10, "combined critical deflection retains its signed value");
near(mixed.members[0].max_transverse_deflection.x_mm,
  independentlyCritical.x_mm, 1e-8, "combined critical deflection station");
assert.ok(Math.abs(independentlyCritical.transverse_mm) > 1e-6,
  "mixed load case must produce a non-zero combined local deflection");

// The signed-deflection checks above use two distinct load types. The zero-shear
// station is covered by the solver's existing uniform-load midpoint regression;
 // do not assume every support/load arrangement has an interior shear zero.
console.log("PASS: signed local deflection superposition and critical-deflection recomputation");


// Regression coverage: profile-bank validation for geometry and imported records.
const validateProfile = context.api.validateSectionProfileData;
const validIProfile = {
  name: "I-TEST-300", mass: 42.5, shape: "i",
  depth: 300, flangeWidth: 150, webThickness: 8, flangeThickness: 12,
  bendingAxis: "x", area: 5400, Ix: 8e7, Iy: 6e6, Wx: 5.3e5, Wy: 8e4
};
assert.equal(validateProfile(validIProfile), "",
  "a positive, geometrically compatible I-section profile must pass basic data validation");
assert.match(validateProfile({...validIProfile, mass: 0}), /جرم واحد طول/,
  "zero mass must be rejected");
assert.match(validateProfile({...validIProfile, shape: "unknown"}),
  /نوع شکل مقطع/,
  "unknown shape values must be rejected");
assert.match(validateProfile({...validIProfile, bendingAxis: "z"}),
  /محور خمشی/,
  "unsupported bending axis must be rejected");
assert.match(validateProfile({...validIProfile, Ix: "not-a-number"}),
  /فیلد Ix/,
  "non-numeric entered section properties must be rejected");
assert.match(validateProfile({...validIProfile, depth: 20, flangeThickness: 12}),
  /ابعاد واردشده/,
  "incompatible flange and overall depth dimensions must be rejected");
assert.match(validateProfile({...validIProfile, webThickness: 160}),
  /ابعاد واردشده/,
  "web thickness greater than flange width must be rejected");
assert.match(validateProfile({...validIProfile, flangeThickness: null, webThickness: null}),
  /d و bf و tw و tf/,
  "I-section geometry must not silently pass with missing required dimensions");
assert.equal(validateProfile({name:"LEGACY",mass:7,area:900}),
  "",
  "legacy profiles without optional shape metadata remain import-compatible");
assert.match(validateProfile({name:" ",mass:7}), /نام یا کد/,
  "blank profile names must be rejected");
console.log("PASS: section-profile bank validation, geometry consistency, and legacy import compatibility");


// Regression coverage: idealized sharp-corner symmetric I-section gross geometry.
const idealizedI = context.api.calculateIdealizedISection;
const idealI = idealizedI(300, 150, 8, 12);
assert.equal(idealI.error, undefined, "valid symmetric I geometry must calculate");
near(idealI.area, 5808, 1e-10, "idealized I gross area");
near(idealI.Ix, (150*Math.pow(300,3)-142*Math.pow(276,3))/12, 1e-6,
  "idealized I strong-axis second moment");
near(idealI.Iy, (2*12*Math.pow(150,3)+276*Math.pow(8,3))/12, 1e-6,
  "idealized I weak-axis second moment");
near(idealI.Wx, idealI.Ix/150, 1e-8, "idealized I strong-axis elastic modulus");
near(idealI.Wy, idealI.Iy/75, 1e-8, "idealized I weak-axis elastic modulus");
near(idealI.rx, Math.sqrt(idealI.Ix/idealI.area), 1e-10, "idealized I x radius of gyration");
near(idealI.ry, Math.sqrt(idealI.Iy/idealI.area), 1e-10, "idealized I y radius of gyration");
assert.match(idealI.assumption, /گوشه‌های تیز/,
  "idealized result must disclose sharp-corner geometry assumptions");
assert.ok(idealizedI(24, 150, 8, 12).error,
  "overlapping flange thicknesses must be rejected");
assert.ok(idealizedI(300, 150, 160, 12).error,
  "web thicker than flange width must be rejected");
assert.ok(idealizedI("x", 150, 8, 12).error,
  "non-numeric geometry must be rejected");
console.log("PASS: idealized sharp-corner I-section geometric properties and invalid-dimension rejection");

const pipeDiameter = context.api.requiredPipeInnerDiameterMm;
const waterNetwork = context.api.sizeWaterDistribution;
const waterTank = context.api.sizeWaterTank;
near(pipeDiameter(60, 1.5), Math.sqrt((4*.001)/(Math.PI*1.5))*1000, 1e-10,
  "pipe diameter helper returns required internal diameter from flow and design velocity");
assert.equal(pipeDiameter(0, 1), null, "zero design flow is rejected for pipe sizing");
assert.equal(pipeDiameter(10, 0), null, "zero design velocity is rejected for pipe sizing");
const waterPath = waterNetwork(60, 50, 30, .025, 8, 4, 3, .7);
assert.ok(waterPath, "valid equivalent water path calculates");
const expectedVelocity = (60/60000)/(Math.PI*.05*.05/4);
const expectedVelocityHead = expectedVelocity**2/(2*9.80665);
near(waterPath.velocityMs, expectedVelocity, 1e-12, "water velocity uses actual internal diameter");
near(waterPath.majorLossM, .025*(30/.05)*expectedVelocityHead, 1e-12, "Darcy-Weisbach straight-pipe loss");
near(waterPath.minorLossM, 8*expectedVelocityHead, 1e-12, "minor losses use entered aggregate K");
near(waterPath.totalHeadM, 4+3+waterPath.majorLossM+waterPath.minorLossM, 1e-12, "total head sums static, terminal, major and minor terms");
near(waterPath.shaftPowerKw, waterPath.hydraulicPowerKw/.7, 1e-12, "shaft power uses entered pump efficiency");
assert.equal(waterNetwork(60, 0, 30, .025, 8, 4, 3, .7), null, "zero internal diameter is rejected");
assert.equal(waterNetwork(60, 50, -1, .025, 8, 4, 3, .7), null, "negative pipe length is rejected");
assert.equal(waterNetwork(60, 50, 30, .025, 8, 4, 3, 1.2), null, "pump efficiency above one is rejected");
const tank = waterTank(120, 10, 100, 80, 200);
assert.equal(tank.usefulVolumeL, 1200, "tank useful volume follows consumption times autonomy");
assert.equal(tank.nominalCapacityL, 1580, "nominal tank capacity includes dead volume, freeboard and reserve");
assert.equal(waterTank(0, 10, 100, 80, 200), null, "zero water consumption is rejected");
assert.equal(waterTank(120, 10, "", 80, 200), null, "tank sizing requires explicit dead-volume input");
console.log("PASS: water-network hydraulics, internal pipe sizing, and separated useful/nominal tank capacity");

const drainageBalance = context.api.hydroponicDrainageBalance;
const balance = drainageBalance(1000, .25, .8);
assert.equal(balance.drainageVolumeL, 250, "drainage volume uses entered drainage fraction");
assert.equal(balance.recoveredVolumeL, 200, "recovery volume uses entered recovery fraction");
assert.equal(balance.dischargeVolumeL, 50, "unrecovered drainage is separately reported");
assert.equal(balance.freshMakeupVolumeL, 800, "makeup volume subtracts recovered solution only");
assert.equal(drainageBalance(1000, 0, 1).recoveredVolumeL, 0, "zero drainage has no recovered volume");
assert.equal(drainageBalance(1000, 1, 1).freshMakeupVolumeL, 0, "complete recovery returns all delivered volume in simplified balance");
assert.equal(drainageBalance(0, .2, .8), null, "zero applied volume is rejected");
assert.equal(drainageBalance(1000, 1.1, .8), null, "drainage fraction above one is rejected");
assert.equal(drainageBalance(1000, .2, -0.1), null, "negative recovery fraction is rejected");
console.log("PASS: hydroponic drainage, recovery, discharge, and makeup-water balance");

const filterBank = context.api.sizeFilterBank;
const irrigationZone = context.api.calculateIrrigationZoneFlow;
const fertigation = context.api.calculateFertigationInjection;
const filters = filterBank(18, 7, .15, .45, .6);
assert.equal(filters.requiredUnits, 3, "filter count rounds total flow up to whole rated units");
assert.equal(filters.flowPerUnitM3h, 6, "filter parallel duty divides flow among required units");
near(filters.cleanPressureMarginBar, .45, 1e-12, "clean filter pressure margin uses entered budget");
assert.equal(filters.dirtyWithinBudget, true, "dirty filter drop is checked against available budget");
assert.equal(filterBank(18, 7, .45, .15, .6), null, "dirty filter drop below clean drop is rejected");
assert.equal(filterBank(18, 7, "", .45, .6), null, "missing clean filter pressure drop is rejected");
assert.equal(filterBank(18, 0, .15, .45, .6), null, "zero rated filter capacity is rejected");
assert.equal(filterBank(18, 7, .15, .45, -1), null, "negative pressure budget is rejected");
const zone = irrigationZone(500, 2, 2.0);
assert.equal(zone.totalEmitters, 1000, "irrigation zone emitter count is plant count times emitters per plant");
assert.equal(zone.totalFlowLph, 2000, "zone flow sums nominal emitter flow");
assert.equal(zone.totalFlowM3h, 2, "zone flow converts litres per hour to cubic metres per hour");
assert.equal(irrigationZone(1.5, 2, 2), null, "fractional plant count is rejected");
assert.equal(irrigationZone(500, 0, 2), null, "zero emitters per plant is rejected");
assert.equal(irrigationZone(500, 2, 0), null, "zero emitter flow is rejected");
const fert = fertigation(2000, 3, 5, 40);
assert.equal(fert.irrigationFlowM3h, 2, "fertigation flow converts to cubic metres per hour");
assert.equal(fert.injectionRateLph, 6, "injection flow equals irrigation flow times stock ratio");
assert.equal(fert.dailyStockUseL, 30, "daily stock use follows injection rate times operation hours");
assert.ok(Math.abs(fert.tankRuntimeHours - (40/6)) < 1e-12, "tank runtime follows stock volume divided by injection rate");
assert.equal(fertigation(0, 3, 5, 40), null, "zero irrigation flow is rejected");
assert.equal(fertigation(2000, 0, 5, 40), null, "zero injection ratio is rejected");
assert.equal(fertigation(2000, 3, 25, 40), null, "operation time above one day is rejected");
assert.equal(fertigation(2000, 3, 5, -1), null, "negative stock tank volume is rejected");
console.log("PASS: filtration, irrigation zone, and fertigation sizing with invalid-input checks");

const branchedPath = context.api.sizeBranchedWaterPath;
const branched = branchedPath(120, 4, 25, 50, 80, .025, 4, 25, 30, .025, 6, 2, 10, .65);
assert.equal(branched.distributedBranchFlowLMin, 100, "branch flows aggregate across identical active branches");
assert.equal(branched.unallocatedFlowLMin, 20, "unused main flow is reported rather than silently assigned");
assert.equal(branched.mainPipeTakeoffM, 80, "main pipe takeoff uses main route length once");
assert.equal(branched.totalBranchPipeTakeoffM, 120, "branch takeoff multiplies branch length by branch count");
assert.equal(branched.totalHeadM, branched.mainLossM + branched.branchLossM + 2 + 10, "critical path head sums main and lateral losses, elevation and terminal head");
assert.ok(branched.main.velocityMs > branched.branch.velocityMs, "main line velocity uses total flow while each lateral uses per-branch flow at its own diameter");
assert.ok(branched.shaftPowerKw > branched.hydraulicPowerKw, "shaft power accounts for pump efficiency");
assert.equal(branchedPath(90, 4, 25, 50, 80, .025, 4, 25, 30, .025, 6, 2, 10, .65), null, "branch total exceeding main flow is rejected");
assert.equal(branchedPath(120, 0, 25, 50, 80, .025, 4, 25, 30, .025, 6, 2, 10, .65), null, "zero branches are rejected");
assert.equal(branchedPath(120, 2.5, 25, 50, 80, .025, 4, 25, 30, .025, 6, 2, 10, .65), null, "fractional branch count is rejected");
assert.equal(branchedPath(120, 4, 25, 0, 80, .025, 4, 25, 30, .025, 6, 2, 10, .65), null, "zero main pipe diameter is rejected");
assert.equal(branchedPath(120, 4, 25, 50, 80, .025, 4, 25, 30, .025, -1, 2, 10, .65), null, "negative branch minor loss coefficient is rejected");
assert.equal(branchedPath(120, 4, 25, 50, 80, .025, 4, 25, 30, .025, 6, 2, 10, 1.2), null, "pump efficiency above unity is rejected");

console.log("PASS: branched water path, critical head and pipe takeoff with invalid-input checks");

const treeSolver=context.api.solveIrrigationTreeNetwork;
const treeModel={sourceNodeId:"S",availableSourceHeadM:0,pipes:[{id:"M",from:"S",to:"J",lengthM:30,diameterMm:50,frictionFactor:.025,minorLossK:2,elevationRiseM:0},{id:"A",from:"J",to:"T1",lengthM:18,diameterMm:32,frictionFactor:.03,minorLossK:3,elevationRiseM:1.2},{id:"B",from:"J",to:"T2",lengthM:24,diameterMm:25,frictionFactor:.03,minorLossK:4,elevationRiseM:.5}],terminals:[{nodeId:"T1",flowLMin:18,requiredPressureHeadM:10},{nodeId:"T2",flowLMin:12,requiredPressureHeadM:12}]};
const tree=treeSolver(treeModel);
assert.equal(tree.totalFlowLMin,30,"tree flow aggregates terminal demands at common main");
assert.equal(tree.pipeResults.find(p=>p.id==="M").flowLMin,30,"main pipe carries sum of downstream terminal flows");
assert.equal(tree.pipeResults.find(p=>p.id==="A").flowLMin,18,"nonuniform branch carries its own terminal demand");
assert.equal(tree.criticalTerminalNodeId,tree.terminals.slice().sort((a,b)=>b.requiredSourceHeadM-a.requiredSourceHeadM)[0].nodeId,"critical terminal is selected by required source head");
assert.ok(tree.requiredSourceHeadM>0,"required source head includes losses and terminal pressure");
assert.equal(treeSolver({...treeModel,pipes:[...treeModel.pipes,{id:"dup",from:"S",to:"J",lengthM:1,diameterMm:20,frictionFactor:.02,minorLossK:0}]}),null,"duplicate parent is rejected");
assert.equal(treeSolver({...treeModel,pipes:[...treeModel.pipes,{id:"cycle",from:"T1",to:"S",lengthM:1,diameterMm:20,frictionFactor:.02,minorLossK:0}]}),null,"cycle is rejected");
assert.equal(treeSolver({...treeModel,pipes:[...treeModel.pipes,{id:"orphan",from:"X",to:"Y",lengthM:1,diameterMm:20,frictionFactor:.02,minorLossK:0}]}),null,"disconnected nodes are rejected");
assert.equal(treeSolver({...treeModel,terminals:[...treeModel.terminals,{nodeId:"T1",flowLMin:1,requiredPressureHeadM:1}]}),null,"duplicate terminal node is rejected");
assert.equal(treeSolver({...treeModel,pipes:treeModel.pipes.map((p,i)=>i===0?{...p,diameterMm:0}:p)}),null,"zero internal diameter is rejected");
assert.equal(treeSolver({...treeModel,terminals:[{nodeId:"T1",flowLMin:-1,requiredPressureHeadM:1}]}),null,"negative terminal demand is rejected");
assert.equal(treeSolver({...treeModel,pipes:treeModel.pipes.map((p,i)=>i===0?{...p,frictionFactor:NaN}:p)}),null,"nonfinite friction factor is rejected");
console.log("PASS: nonuniform irrigation tree solver, flow aggregation, critical pressure path, and graph validation");
const treeTakeoff=context.api.calculateIrrigationTreeTakeoff;
const takeoff=treeTakeoff({pipes:[{id:"M",lengthM:30,diameterMm:50,nominalSize:"DN50",material:"PE100",unitPricePerM:100,fittings:[{type:"زانو",count:2,unitPrice:20}]},{id:"A",lengthM:18,diameterMm:32,nominalSize:"DN32",material:"PE100",unitPricePerM:80,fittings:[{type:"سه‌راهی",count:1}]},{id:"B",lengthM:24,diameterMm:25,nominalSize:"DN25",material:"PE100",fittings:[]}]});
assert.equal(takeoff.totalLengthM,72,"pipe takeoff totals entered lengths");
assert.equal(takeoff.pipes.length,3,"pipe takeoff groups by internal diameter/material");
assert.equal(takeoff.knownPipeCost,4440,"pipe cost uses only entered unit prices");
assert.equal(takeoff.fittings.find(f=>f.type==="زانو").count,2,"fitting counts are explicitly entered");
assert.equal(takeoff.fittings.find(f=>f.type==="سه‌راهی").cost,null,"missing fitting price remains unknown");
assert.equal(takeoff.fittings.find(f=>f.type==="سه‌راهی").unpricedCount,1,"unpriced fitting count remains visible");
assert.equal(takeoff.hasUnpricedFittings,true,"unpriced fittings are flagged");
assert.equal(treeTakeoff({pipes:[{id:"x",lengthM:2,diameterMm:20,fittings:[{type:"elbow",count:-1}]}]}),null,"negative fitting count is rejected");
assert.equal(treeTakeoff({pipes:[{id:"x",lengthM:2,diameterMm:20,unitPricePerM:-1}]}),null,"negative pipe price is rejected");
console.log("PASS: irrigation pipe diameter takeoff, explicit fittings schedule, optional pricing");
assert.equal(takeoff.pipes.find(p=>p.internalDiameterMm===25).cost,null,"unpriced pipe length does not inherit another segment price");
assert.equal(takeoff.pipes.find(p=>p.internalDiameterMm===25).unpricedLengthM,24,"unpriced pipe length remains visible");

const dripline=context.solveDriplinePressureProfile;
const drip=dripline(6,1,16,.025,.2,12,2,10,.5,0,5,15);
assert.ok(drip,"valid dripline inputs solve");
assert.equal(drip.lengthM,5,"lateral length uses emitter intervals");
assert.equal(drip.emitters.length,6,"one result per emitter");
assert.ok(drip.emitters[0].pressureHeadM>drip.emitters[5].pressureHeadM,"pressure falls along level lateral");
assert.ok(drip.emitters[0].flowLph>drip.emitters[5].flowLph,"emitter flow responds to local pressure");
assert.ok(drip.segmentFlowsLph[0]>drip.segmentFlowsLph[4],"upstream segment carries accumulated downstream flow");
assert.ok(drip.flowUniformityRatio>0&&drip.flowUniformityRatio<=1,"flow ratio remains bounded");
assert.ok(dripline(6,1,16,.025,.2,12,2,10,.5,3).minPressureHeadM<drip.minPressureHeadM,"uphill elevation reduces pressure");
assert.ok(dripline(6,1,16,.025,.2,12,2,10,.5,-3).minPressureHeadM>drip.minPressureHeadM,"downhill elevation increases pressure");
assert.equal(dripline(6,1,16,.025,.2,12,2,10,.5,0,13,15).allEmittersWithinCatalogPressureRange,false,"catalog pressure range is checked");
assert.equal(dripline(6,1,16,.025,.2,12,2,10,.5,0,5,null),null,"pressure limits must be paired");
assert.equal(dripline(1,1,16,.025,.2,12,2,10,.5,0),null,"single emitter is rejected");
assert.equal(dripline(6,0,16,.025,.2,12,2,10,.5,0),null,"zero spacing rejected");
assert.equal(dripline(6,1,0,.025,.2,12,2,10,.5,0),null,"zero diameter rejected");
assert.equal(dripline(6,1,16,-.01,.2,12,2,10,.5,0),null,"negative friction rejected");
assert.equal(dripline(6,1,16,.025,.2,0,2,10,.5,0),null,"zero inlet pressure rejected");
assert.equal(dripline(6,1,16,.025,.2,12,2,0,.5,0),null,"zero reference pressure rejected");
assert.equal(dripline(6,1,16,.025,.2,12,2,10,-.1,0),null,"negative exponent rejected");
assert.equal(dripline(6,1,16,.025,.2,12,2,10,.5,0,16,10),null,"reversed pressure range rejected");
assert.equal(dripline(6,1,16,.025,.2,12,2,10,.5,100),null,"nonpositive local pressure rejected");
console.log("PASS: pressure-dependent dripline, segment flow, elevation and catalog limit tests");

const solveZone=context.solveDriplineZonePressure;
const zoneMulti=solveZone({sourcePressureHeadM:20,headerSegments:[{id:"H1",lengthM:20,diameterMm:50,frictionFactor:.025,minorLossK:1,elevationRiseM:0},{id:"H2",lengthM:20,diameterMm:40,frictionFactor:.025,minorLossK:1,elevationRiseM:0}],laterals:[{id:"L1",tapIndex:1,emitterCount:20,spacingM:.3,diameterMm:16,frictionFactor:.03,minorLossKPerSegment:.1,nominalFlowLph:2,nominalPressureHeadM:10,pressureExponent:.5,elevationRiseM:0},{id:"L2",tapIndex:2,emitterCount:20,spacingM:.3,diameterMm:16,frictionFactor:.03,minorLossKPerSegment:.1,nominalFlowLph:2,nominalPressureHeadM:10,pressureExponent:.5,elevationRiseM:0}]});
assert.ok(zoneMulti,"valid multi-lateral zone solves");
assert.equal(zoneMulti.laterals.length,2,"one result per lateral");
assert.ok(zoneMulti.totalFlowLph>0&&zoneMulti.totalFlowM3h>0,"zone total flow is calculated");
assert.ok(zoneMulti.headerSegments[0].flowLph>zoneMulti.headerSegments[1].flowLph,"upstream header segment carries downstream lateral flow");
assert.ok(zoneMulti.laterals[0].inletPressureHeadM>=zoneMulti.laterals[1].inletPressureHeadM,"downstream lateral receives lower or equal header pressure");
assert.ok(zoneMulti.laterals.every(l=>l.emitters.length===20),"emitter profiles are retained for every lateral");
assert.equal(solveZone({sourcePressureHeadM:20,headerSegments:[{id:"H1",lengthM:20,diameterMm:50,frictionFactor:.025,minorLossK:1}],laterals:[{id:"L1",tapIndex:2,emitterCount:20,spacingM:.3,diameterMm:16,frictionFactor:.03,minorLossKPerSegment:.1,nominalFlowLph:2,nominalPressureHeadM:10,pressureExponent:.5}]}),null,"tap index beyond header is rejected");
assert.equal(solveZone({sourcePressureHeadM:20,headerSegments:[{id:"H1",lengthM:20,diameterMm:0,frictionFactor:.025,minorLossK:1}],laterals:[{id:"L1",tapIndex:1,emitterCount:20,spacingM:.3,diameterMm:16,frictionFactor:.03,minorLossKPerSegment:.1,nominalFlowLph:2,nominalPressureHeadM:10,pressureExponent:.5}]}),null,"zero header diameter is rejected");
assert.equal(solveZone({sourcePressureHeadM:20,headerSegments:[{id:"H1",lengthM:20,diameterMm:50,frictionFactor:.025,minorLossK:1}],laterals:[]}),null,"empty lateral list is rejected");
assert.equal(solveZone({sourcePressureHeadM:0,headerSegments:[{id:"H1",lengthM:20,diameterMm:50,frictionFactor:.025,minorLossK:1}],laterals:[{id:"L1",tapIndex:1,emitterCount:20,spacingM:.3,diameterMm:16,frictionFactor:.03,minorLossKPerSegment:.1,nominalFlowLph:2,nominalPressureHeadM:10,pressureExponent:.5}]}),null,"zero source pressure is rejected");
assert.equal(solveZone({sourcePressureHeadM:20,headerSegments:[{id:"H1",lengthM:20,diameterMm:50,frictionFactor:.025,minorLossK:1},{id:"H1",lengthM:20,diameterMm:50,frictionFactor:.025,minorLossK:1}],laterals:[{id:"L1",tapIndex:1,emitterCount:20,spacingM:.3,diameterMm:16,frictionFactor:.03,minorLossKPerSegment:.1,nominalFlowLph:2,nominalPressureHeadM:10,pressureExponent:.5}]}),null,"duplicate header segment IDs are rejected");
console.log("PASS: multi-lateral header pressure and flow distribution tests");


// Regression: asymmetric left/right roof pressures on sloped rafters preserve
// signed global resultants and satisfy force/moment equilibrium at the supports.
const roofDistribution = require(path.join(__dirname, "..", "js", "frame-load-distribution.js"));
const roofNodes = [
  { x: 0, y: 0, z: 0 },       // left base
  { x: 0, y: 3000, z: 0 },    // left eave
  { x: 4000, y: 5000, z: 0 }, // ridge
  { x: 8000, y: 3000, z: 0 }, // right eave
  { x: 8000, y: 0, z: 0 }     // right base
];
const roofElements = [
  { id: "COL-L", i: 0, j: 1, A: 2000, E: 200000, I: 8e7 },
  { id: "RAF-L", i: 1, j: 2, A: 2000, E: 200000, I: 8e7 },
  { id: "RAF-R", i: 2, j: 3, A: 2000, E: 200000, I: 8e7 },
  { id: "COL-R", i: 4, j: 3, A: 2000, E: 200000, I: 8e7 }
];
const roofElementLoads = [];
const expectedRoofResultant = { fx: 0, fy: 0, mz: 0 };
function addRoofSurfacePressure(elementIndex, pressureKPa, mode) {
  const element = roofElements[elementIndex];
  const start = roofNodes[element.i], end = roofNodes[element.j];
  const converted = roofDistribution.surfacePressureToMemberLoad({
    pressureKPa, tributaryWidthM: 5, start, end, mode
  });
  assert.ok(converted, "sloped roof surface pressure must convert to a member load");
  const existing = roofElementLoads.find(row => row.element === elementIndex);
  if (existing) {
    existing.qx += converted.local.qx;
    existing.qy += converted.local.qy;
  } else {
    roofElementLoads.push({
      element: elementIndex, qx: converted.local.qx, qy: converted.local.qy
    });
  }
  expectedRoofResultant.fx += converted.resultantN.fx;
  expectedRoofResultant.fy += converted.resultantN.fy;
  const cx = (start.x + end.x) / 2, cy = (start.y + end.y) / 2;
  expectedRoofResultant.mz += cx * converted.resultantN.fy - cy * converted.resultantN.fx;
}
// Unequal vertical roof pressures plus inward pressure on the left and suction on the right.
addRoofSurfacePressure(1, 0.60, "vertical-horizontal-projection");
addRoofSurfacePressure(2, 0.90, "vertical-horizontal-projection");
addRoofSurfacePressure(1, 0.25, "normal-inward");
addRoofSurfacePressure(2, -0.15, "normal-inward");
const asymmetricRoof = analyze({
  nodes: roofNodes,
  elements: roofElements,
  restraints: [
    { node: 0, dofs: [true, true, true] },
    { node: 4, dofs: [true, true, true] }
  ],
  loads: [],
  elementLoads: roofElementLoads
});
assert.equal(asymmetricRoof.equilibrium.passed, true,
  "asymmetric sloped-roof loading must satisfy global equilibrium");
near(asymmetricRoof.equilibrium.applied.fx, expectedRoofResultant.fx, 1e-6,
  "equivalent nodal loads preserve asymmetric global Fx resultant");
near(asymmetricRoof.equilibrium.applied.fy, expectedRoofResultant.fy, 1e-6,
  "equivalent nodal loads preserve asymmetric global Fy resultant");
near(asymmetricRoof.equilibrium.applied.mz, expectedRoofResultant.mz, 1e-3,
  "equivalent nodal loads preserve asymmetric global moment resultant");
near(asymmetricRoof.equilibrium.residual.fx, 0, 1e-6,
  "asymmetric roof support force residual in X");
near(asymmetricRoof.equilibrium.residual.fy, 0, 1e-6,
  "asymmetric roof support force residual in Y");
near(asymmetricRoof.equilibrium.residual.mz, 0, 1e-3,
  "asymmetric roof support moment residual");
assert.ok(roofElementLoads.some(row => row.element === 1 && row.qy !== 0) &&
  roofElementLoads.some(row => row.element === 2 && row.qy !== 0),
  "left and right roof members retain independent nonzero local loads");
console.log("PASS: asymmetric sloped-roof pressure conversion, signed suction, and global force/moment equilibrium");
 
// Integration regression: LTB moment-diagram draft consumes the real frame
// solver's member output (not a hand-built force-diagram fixture).
const ltbRegisterSource = fs.readFileSync(path.join(__dirname, "..", "js", "ltb-input-register.js"), "utf8");
vm.runInContext(ltbRegisterSource, context, { timeout: 5000 });
const ltbModel = {
  units: "N, mm, MPa, mm2, mm4",
  nodes: [{ x: 0, y: 0 }, { x: 3000, y: 0 }],
  elements: [{ id: "رفتر آزمون", i: 0, j: 1, A: 2000, E: 200000, I: 8e7,
    section: { profile: "I-test", shape: "i", bendingAxis: "y", Ix: 8e7, Iy: 6e6, J: 2e5, Cw: 3e10 } }],
  restraints: [
    { node: 0, dofs: [true, true, true] }
  ],
  loads: [],
  elementLoads: [{ element: 0, qx: 0, qy: -10 }]
};
const ltbAnalysis = context.api.analyzeFrame2D(ltbModel);
const ltbDraft = context.SAHROUDLtbInputRegister.buildLtbMomentDiagramDraft({
  model: ltbModel, analysis: ltbAnalysis, demandBasis: { reference: "Frame solver integration fixture", edition: "test", clause: "test", method: "LRFD", runAt: "2026-12-16T12:00:00.000Z", caseNames: ["test-combination"], approval: false }, existingInputs: { records: [] }
});
assert.equal(ltbDraft.ok, true, "real frame solver output must produce a valid full-length rafter moment diagram draft");
assert.equal(ltbDraft.records.length, 1, "one rafter should produce one draft record");
assert.equal(ltbDraft.records[0].memberId, "رفتر آزمون");
assert.equal(ltbDraft.records[0].memberLength_mm, 3000);
assert.equal(ltbDraft.records[0].bendingAxis, "y", "LTB draft inherits explicit section bending axis");
assert.equal(ltbDraft.records[0].sectionShape, "i", "LTB draft inherits explicit section shape");
assert.equal(ltbDraft.records[0].momentDiagram[0].x_mm, 0);
assert.equal(ltbDraft.records[0].momentDiagram.at(-1).x_mm, 3000);
assert.ok(ltbDraft.records[0].momentDiagram.every(p => Number.isFinite(p.M_Nmm)));
assert.equal(ltbDraft.records[0].cb.value, null, "Cb must remain unset rather than guessed");
assert.deepEqual(Array.from(ltbDraft.records[0].restraintEvidence), [], "restraint evidence must remain unset");
console.log("PASS: real frame solver to LTB moment-diagram draft integration");


// The solver's local moment diagram must follow the same local x-axis and
// end-force sign convention at both ends, including the consistent member load.
const ltbMemberOutput=ltbAnalysis.members.find(m=>m.id==="رفتر آزمون");
const ltbLocalForces=ltbMemberOutput.local_end_forces_N_Nmm;
const ltbLocalLoad=ltbMemberOutput.uniform_load_local_N_per_mm;
near(ltbMemberOutput.force_diagram_local[0].M_Nmm,-ltbLocalForces[2],1e-7,
  "local moment diagram at x=0 equals negative i-end resisting moment");
near(ltbMemberOutput.force_diagram_local.at(-1).M_Nmm,ltbLocalForces[5],1e-7,
  "local moment diagram at x=L equals j-end resisting moment");
for(const station of ltbMemberOutput.force_diagram_local){
  near(station.M_Nmm,-ltbLocalForces[2]+ltbLocalForces[1]*station.x_mm+
    ltbLocalLoad.qy*station.x_mm*station.x_mm/2,1e-7,
    "local moment diagram follows the solver's shear/load integration convention");
}
const reversedLtbModel={...ltbModel,nodes:[{x:3000,y:0},{x:0,y:0}],elements:[{...ltbModel.elements[0],i:0,j:1}]};
const reversedLtbAnalysis=context.api.analyzeFrame2D(reversedLtbModel);
const reversedLtbMember=reversedLtbAnalysis.members[0];
near(reversedLtbMember.force_diagram_local[0].M_Nmm,-reversedLtbMember.local_end_forces_N_Nmm[2],1e-7,
  "reversed global member orientation preserves local i-end moment convention");
near(reversedLtbMember.force_diagram_local.at(-1).M_Nmm,reversedLtbMember.local_end_forces_N_Nmm[5],1e-7,
  "reversed global member orientation preserves local j-end moment convention");
console.log("PASS: local-axis moment diagram sign, endpoint continuity and reversed member orientation");
