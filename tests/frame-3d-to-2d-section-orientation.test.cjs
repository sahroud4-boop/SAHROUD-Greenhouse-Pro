"use strict";
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const { sectionFrameBasis } = require("../js/greenhouse-3d.js");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8");
const start = html.indexOf("function frameSectionAxisForRoll(");
const end = html.indexOf("\nfunction sectionProfileFrameReadiness(", start);
assert.ok(start >= 0 && end > start, "frame axis selector must exist");
const context = {};
vm.runInNewContext(html.slice(start, end) + "\nglobalThis.axisForRoll = frameSectionAxisForRoll;", context);
const axisForRoll = context.axisForRoll;

function dot(a, b) { return a.reduce((sum, value, i) => sum + value * b[i], 0); }
function near(actual, expected, message) {
  assert.ok(Math.abs(actual - expected) < 1e-9, message + ": " + actual + " vs " + expected);
}
function checkMember(name, startPoint, endPoint) {
  for (const [rotation, expectedAxis, expectedBasis] of [
    [0, "x", "width"], [180, "x", "width"],
    [90, "y", "depth"], [270, "y", "depth"]
  ]) {
    const frame = sectionFrameBasis(startPoint, endPoint, rotation);
    assert.ok(frame, name + " basis should be constructible at " + rotation + " degrees");
    const outOfPlaneBasis = expectedBasis === "width" ? frame.width : frame.depth;
    near(Math.abs(dot(outOfPlaneBasis, [0, 0, 1])), 1,
      name + " local " + expectedBasis + " axis must align with the 2D frame's global Z/Mz axis");
    const inPlaneBasis = expectedBasis === "width" ? frame.depth : frame.width;
    near(Math.abs(dot(inPlaneBasis, [0, 0, 1])), 0,
      name + " other section axis must remain in the 2D frame plane");
    assert.equal(axisForRoll(rotation), expectedAxis,
      name + " section roll and solver principal-axis selection must agree");
  }
}

checkMember("column", [0, 0, 0], [0, 5, 0]);
checkMember("left rafter", [0, 5, 0], [6, 7.4, 0]);
checkMember("right rafter", [6, 7.4, 0], [12, 5, 0]);

assert.equal(axisForRoll(45), null, "oblique roll must not be reduced to a 2D principal-axis case");
assert.equal(axisForRoll(-45), null, "negative oblique roll must fail closed");
console.log("3D-to-2D greenhouse section orientation integration tests passed.");
