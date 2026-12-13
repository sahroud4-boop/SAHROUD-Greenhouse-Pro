"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const html = fs.readFileSync(require("node:path").join(__dirname, "..", "index.html"), "utf8");
const match = html.match(/function frameSectionDemandScreen\([\s\S]*?\n}\nfunction frameCandidateMemberScreen/);
assert.ok(match, "frameSectionDemandScreen must exist in index.html");
const source = match[0].replace(/\nfunction frameCandidateMemberScreen[\s\S]*$/, "");
const sandbox = {};
vm.runInNewContext(source + "\nglobalThis.runDemand = frameSectionDemandScreen;", sandbox);
const demand = sandbox.runDemand;

const member = {
  length_mm: 1000,
  local_end_forces_N_Nmm: [-10000, 1000, -200000, 0, 0, 0],
  uniform_load_local_N_per_mm: { qx: 0, qy: -2 }
};
const section = { A: 1000, W: 100000, Fy: 250, Av: 500 };
const result = demand(member, section, 3);

assert.equal(result.maxN_N, 10000);
assert.equal(result.maxV_N, 1000);
assert.equal(result.maxM_Nmm, 450000);
assert.equal(result.MAt_mm, 500);
assert.equal(result.VAt_mm, 0);
assert.equal(result.maxNormalStress_MPa, 14.5);
assert.equal(result.maxShearStress_MPa, 2);
assert.equal(result.maxVonMises_MPa, 14.5);
assert.equal(result.normalRatio, 14.5 / 250);
assert.equal(result.interactionRatio, 14.5 / 250);
assert.ok(result.candidateCount >= 1);

// Without a verified shear area, the function must not fabricate shear or
// von-Mises values from a missing/invalid section property.
const noShearArea = demand(member, { A: 1000, W: 100000, Fy: 250 }, 3);
assert.equal(noShearArea.maxShearStress_MPa, null);
assert.equal(noShearArea.maxVonMises_MPa, null);
assert.equal(noShearArea.interactionRatio, null);

// Invalid geometry, section data, and sampling controls must fail closed.
assert.throws(() => demand({ ...member, length_mm: 0 }, section), /طول و نیروهای انتهایی/);
assert.throws(() => demand(member, { ...section, W: 0 }), /A، W و Fy/);
assert.throws(() => demand(member, section, 1), /تعداد نقاط نمونه‌برداری/);

console.log("Frame section demand regression tests passed.");
