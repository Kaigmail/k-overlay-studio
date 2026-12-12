import assert from "node:assert/strict";
import {
  STAGE, VERTICAL_LAYOUT, VERTICAL_VISIBLE, aspectOfDoc, getAspect, setStage, stageGeom, stageRatio,
} from "../src/stage.ts";

const stageReference = STAGE;
const horizontal = { sw: 1920, sh: 1080, vertical: false, edge: 120, maxRightX: 700, minLeftX: 1220, topEdge: 96 };
const vertical = { sw: 1080, sh: 1920, vertical: true, edge: 79, maxRightX: 997, minLeftX: 79, topEdge: 352 };

function verifyStage(aspect, ratio, expected, label) {
  assert.strictEqual(STAGE, stageReference, `${label}: STAGE reference`);
  assert.deepStrictEqual(STAGE, { w: expected.sw, h: expected.sh }, `${label}: stage dimensions`);
  assert.strictEqual(getAspect(), aspect, `${label}: active aspect`);
  assert.strictEqual(stageRatio(), ratio, `${label}: stage ratio`);
  assert.deepStrictEqual(stageGeom(), expected, `${label}: stage geometry`);
}

verifyStage("16:9", "h", horizontal, "Default horizontal");
setStage(aspectOfDoc({ aspect: "9:16" }));
verifyStage("9:16", "v", vertical, "Switch to vertical");

assert.deepStrictEqual(VERTICAL_VISIBLE, {
  left: 59, top: 268, right: 1017, bottom: 1483, notchX: 887, notchY: 769,
}, "Vertical visible area and right-side notch");
assert.strictEqual(VERTICAL_LAYOUT.lower.bottom, 1350, "Vertical lower band bottom");
assert.strictEqual(VERTICAL_LAYOUT.caption.top, 1370, "Vertical caption top");
assert.strictEqual(VERTICAL_LAYOUT.caption.bottom, 1460, "Vertical caption bottom");

for (const [name, band] of Object.entries(VERTICAL_LAYOUT)) {
  const rightBoundary = band.bottom > VERTICAL_VISIBLE.notchY ? VERTICAL_VISIBLE.notchX : VERTICAL_VISIBLE.right;
  assert.ok(
    band.left >= VERTICAL_VISIBLE.left && band.right <= rightBoundary &&
    band.top >= VERTICAL_VISIBLE.top && band.bottom <= VERTICAL_VISIBLE.bottom &&
    band.left < band.right && band.top < band.bottom,
    `Vertical ${name} band must stay inside the visible area`,
  );
}

setStage(aspectOfDoc({ aspect: "16:9" }));
verifyStage("16:9", "h", horizontal, "Switch back to horizontal");
assert.strictEqual(aspectOfDoc({}), "16:9", "Legacy documents without an aspect remain horizontal");

console.log("Stage contract passed: horizontal → vertical → horizontal");
