import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify, parseArgs } from "node:util";
import { tsImport } from "tsx/esm/api";
import { withEditor, isolateWorkspace } from "./verify-002/editor.mjs";
import { openEditorPage, upload } from "./verify-002/preview.mjs";
import { verifyDesktop } from "./verify-002/desktop.mjs";

const { values } = parseArgs({ options: {
  baseline: { type: "string" }, output: { type: "string" }, desktop: { type: "boolean" },
} });
const evidenceDir = values.output ?? join(tmpdir(), "overlay-006-" + Date.now());
await mkdir(evidenceDir, { recursive: true });
const report = { baseline: values.baseline ?? null, checks: [] };
const command = async (...args) => (await promisify(execFile)(...args)).stdout;
const input = '.production-heading input[accept=".json,application/json"]';
const ids = ["synthetic-pin", "synthetic-stat", "synthetic-quote"];
const fixture = (aspect) => ({ version: 1, aspect, theme: "dark", cards: [
  { id: ids[0], kind: "pin-board", start: 0, end: 20, seg: "test", params: {} },
  { id: ids[1], kind: "stat-proof", start: 0, end: 20, seg: "test", params: { value: "123", label: "合成测试" } },
  { id: ids[2], kind: "quote-lockup", start: 0, end: 18, params: { quote: "合成字幕用于布局回归测试" } },
] });
async function check(name, run) {
  try { const details = await run(); report.checks.push({ name, status: "passed", details }); return details ?? true; }
  catch (e) { report.checks.push({ name, status: "failed", error: e.stack }); return false; }
}
async function unit() {
  const { sameLayoutSelection: same } = await tsImport("../src/components/layoutSelection.ts", import.meta.url);
  const layout = { box: { x: 100, y: 200, w: 788, h: 203.525 }, scale: 0.89,
    group: { name: "test", visibleCount: 2, order: ["a", "b"],
      frame: { x: 100, y: 200, fit: 0.89 }, box: { x: 100, y: 200, w: 788, h: 400 } } };
  const a = { id: "a", layout };
  const changed = (edit) => { const b = structuredClone(a); edit(b); return b; };
  assert.ok(same(a, changed(b => { b.layout.box.w += 0.00034; b.layout.box.h -= 0.0003; })));
  for (const edit of [
    b => { b.id = "b"; }, b => { b.layout.box.x += 0.02; }, b => { b.layout.scale += 0.00001; },
    b => { b.layout.group.name = "other"; }, b => { b.layout.group.visibleCount = 1; },
    b => { b.layout.group.order.reverse(); }, b => { b.layout.group.order.push("c"); },
    b => { b.layout.group.frame.fit += 0.00001; }, b => { b.layout.group.frame.x += 0.02; },
    b => { b.layout.group.box.h += 0.02; }, b => { delete b.layout.group; },
    b => { b.layout = undefined; },
  ]) assert.ok(!same(a, changed(edit)));
  assert.ok(same({ id: null, layout: undefined }, { id: null, layout: undefined }));
  let committed = a, commits = 0;
  for (let i = 1; i <= 100; i++) {
    const next = changed(b => { b.layout.box.x += i * 0.001; });
    if (!same(committed, next)) { committed = next; commits++; }
  }
  assert.ok(commits >= 8 && Math.abs(committed.layout.box.x - 100.1) <= 0.01,
    "累计移动必须与最近提交值比较，不能被逐次吞掉");
  return { toleranceStagePixels: 0.01, toleranceScale: 0.000001, cumulativeCommits: commits };
}
async function choose(page, id) {
  const selector = '.fx-item[data-card-id="' + id + '"]';
  await page.locator(selector + " .fx-name").click();
  await page.waitForSelector(selector + ".is-on");
  await page.waitForSelector('.card-edit-box[data-edit-card="' + id + '"]');
}
async function box(page, selector) {
  return page.$eval(selector, node => {
    const b = node.getBoundingClientRect(), stage = node.closest(".stage");
    const s = stage.getBoundingClientRect(), zoom = s.width / stage.offsetWidth;
    return { x: (b.x - s.x) / zoom, y: (b.y - s.y) / zoom, w: b.width / zoom, h: b.height / zoom };
  });
}
const close = (a, b) => {
  for (const key of Object.keys(b)) assert.ok(Math.abs(a[key] - b[key]) <= 1, key + ": " + JSON.stringify({ a, b }));
};
async function follow(page, id) {
  // Independent visible anchor, rather than a copy of the production layout calculation.
  const selector = '.stage [data-card-id="' + id + '"] .hud-anchor';
  await page.waitForFunction(selector => {
    const a = document.querySelector(selector)?.getBoundingClientRect();
    const b = document.querySelector(".card-edit-box")?.getBoundingClientRect();
    const stage = document.querySelector(".stage"), zoom = stage.getBoundingClientRect().width / stage.offsetWidth;
    return a && b && ["x", "y", "width", "height"].every(key => Math.abs(a[key] - b[key]) <= zoom);
  }, {}, selector);
  const actual = await box(page, selector);
  close(await box(page, ".card-edit-box"), actual);
  return actual;
}
async function drag(page, selector, dx, dy) {
  const node = await page.waitForSelector(selector), b = await node.boundingBox();
  await page.keyboard.down("Alt");
  try {
    await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down();
    await page.mouse.move(b.x + b.width / 2 + dx, b.y + b.height / 2 + dy, { steps: 5 });
  } finally { await page.mouse.up(); await page.keyboard.up("Alt"); }
}
async function save(page, dir) {
  await mkdir(dir, { recursive: true });
  const cdp = await page.createCDPSession();
  await cdp.send("Browser.setDownloadBehavior", { behavior: "allowAndName",
    browserContextId: page.browserContext().id, downloadPath: dir, eventsEnabled: true });
  try {
    const downloaded = new Promise((resolve, reject) => {
      cdp.on("Browser.downloadProgress", event => {
        if (event.state === "completed") resolve(join(dir, event.guid));
        if (event.state === "canceled") reject(new Error("下载取消"));
      });
      const timer = setTimeout(() => reject(new Error("下载超时")), 10000); timer.unref();
    });
    await page.locator('button::-p-text(导出编排 JSON)').click();
    return JSON.parse(await readFile(await downloaded, "utf8"));
  } finally { await cdp.detach(); }
}
async function exercise(page, file, label, errors) {
  await upload(page, input, file);
  await page.waitForSelector(".tlb-card");
  const lint = await page.$(".lint-head-btns button:last-child");
  if (lint) await lint.click();

  for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(async () => {
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  });
  await (await page.$(".stage")).screenshot({ path: join(evidenceDir, label + "-initial.png") });
  let drags = 0, resizes = 0, seeks = 0;
  try {
    // Preserve the exact natural failure sequence before adding broader interactions.
    for (let i = 0; i < 60; i++) {
      const id = ids[i % 3]; await choose(page, id);
      await drag(page, ".card-edit-label", i % 2 ? -9 : 11, i % 2 ? 7 : -5);
      drags++;
      assert.deepEqual(errors, [], "编辑台不能发生 React 错误");
      await follow(page, id);
    }
    await choose(page, ids[0]);
    const groupButton = page.locator('.panel-right button::-p-text(移动整组)');
    await groupButton.click();
    await page.waitForSelector('.card-edit-box[data-edit-group="test"]');
    assert.match(await page.$eval(".card-edit-label", node => node.textContent), /test.*2 张/);
    const groupBefore = await box(page, ".card-edit-box");
    await drag(page, ".card-edit-label", 5, 3);
    const groupAfter = await box(page, ".card-edit-box");
    assert.ok(groupAfter.x > groupBefore.x && groupAfter.y > groupBefore.y);
    await groupButton.click();
    for (let i = 0; i < 15; i++) {
      const id = ids[i % 3]; await choose(page, id);
      await drag(page, '[aria-label="右下角缩放"]', i % 2 ? -3 : 3, i % 2 ? -2 : 2);
      resizes++;
      await page.$eval(".card-edit-label", (node, deltaY) =>
        node.dispatchEvent(new WheelEvent("wheel", { bubbles: true, deltaY })), i % 2 ? 100 : -100);
      await follow(page, id);
      await page.$eval(".tlb-ruler", (ruler, ratio) => {
        const b = ruler.getBoundingClientRect();
        ruler.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0,
          clientX: b.x + b.width * ratio, clientY: b.y + b.height / 2 }));
        window.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
      }, i % 2 ? 0.3 : 0.5);
      seeks++;
      await follow(page, id);
      assert.deepEqual(errors, []);
    }
    await choose(page, ids[2]);
    const before = await follow(page, ids[2]);
    // Real font/box size change must still reach the selection state.
    await page.$eval('.stage [data-card-id="synthetic-quote"] .hud-anchor', node => {
      node.style.width = "540px"; node.style.height = "300px";
    });
    await page.waitForFunction(() => {
      const b = document.querySelector(".card-edit-box").getBoundingClientRect();
      const a = document.querySelector('.stage [data-card-id="synthetic-quote"] .hud-anchor').getBoundingClientRect();
      return Math.abs(b.width - a.width) < 0.25 && Math.abs(b.height - a.height) < 0.25;
    });
    const after = await follow(page, ids[2]);
    assert.ok(Math.abs(before.w - after.w) > 1 || Math.abs(before.h - after.h) > 1);
    await page.$eval('.stage [data-card-id="synthetic-quote"] .hud-anchor', node => {
      node.style.width = ""; node.style.height = "";
    });
    await page.waitForFunction(() => {
      const a = document.querySelector('.stage [data-card-id="synthetic-quote"] .hud-anchor').getBoundingClientRect();
      const b = document.querySelector(".card-edit-box").getBoundingClientRect();
      return Math.abs(a.width - b.width) < 0.25;
    });
    await drag(page, ".card-edit-label", 7, 3);
    const savedBox = await follow(page, ids[2]);
    const doc = await save(page, join(evidenceDir, label + "-downloads"));
    assert.ok(doc.refinement?.byCard?.[ids[2]]);
    const savedFile = join(evidenceDir, label + "-saved.json");
    await writeFile(savedFile, JSON.stringify(doc));
    await upload(page, '.topbar input[accept=".json,application/json"]', savedFile);
    // Import is asynchronous; wait for its default selection before the next click.
    await page.waitForSelector('.fx-item[data-card-id="synthetic-pin"].is-on');
    await page.waitForFunction(() => Number(document.querySelector("[data-frame-index]")?.dataset.frameIndex) === 0);
    const savedLint = await page.$(".lint-head-btns button:last-child");
    if (savedLint) await savedLint.click();
    for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowRight");
    await choose(page, ids[2]);
    close(await follow(page, ids[2]), savedBox);
    await page.screenshot({ path: join(evidenceDir, label + "-edited.png") });
    await page.locator(".tb-tab:nth-of-type(2)").click();
    await page.locator(".tb-tab:nth-of-type(1)").click();
    close(await follow(page, ids[2]), savedBox);
    // Card disappearance and deselection must clear the old box.
    await page.$eval(".tlb-ruler", ruler => {
      const b = ruler.getBoundingClientRect();
      ruler.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true, button: 0, clientX: b.right, clientY: b.y + b.height / 2 }));
      window.dispatchEvent(new PointerEvent("pointerup", { bubbles: true }));
    });
    await page.waitForFunction(() => !document.querySelector(".card-edit-box"));
    assert.deepEqual(errors, []);
    return { drags, resizes, seeks, groupMove: { groupBefore, groupAfter }, libraryRoundtrip: true, savedBox, realSizeChange: { before, after } };
  } finally {
    await page.screenshot({ path: join(evidenceDir, label + ".png") }).catch(() => {});
  }
}
await check("layout-comparison", unit);
const context = { evidenceDir, signal: new AbortController().signal };
if (!values.desktop) {
  await check("browser", () => withEditor(context, async editor => {
    if (values.baseline) {
      const original = await command("git", ["show", values.baseline + ":motion-playground/src/components/Canvas.tsx"]);
      await writeFile(join(editor.root, "src/components/Canvas.tsx"), original);
    }
    for (const aspect of ["9:16", "16:9"]) {
      const label = aspect === "9:16" ? "portrait" : "landscape";
      const file = join(evidenceDir, label + ".json"); await writeFile(file, JSON.stringify(fixture(aspect)));
      await check(label, async () => {
        let result;
        await openEditorPage(editor, async (page, dialogs) => {
          const errors = []; page.on("pageerror", e => errors.push(e.message));
          page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
          result = await exercise(page, file, label, errors);
          assert.deepEqual(dialogs.filter(message => !message.startsWith("💡 刚才这份「AI 排的 vs 你改完的」")), []);
        });
        return result;
      });
    }
    return { browser: await editor.browser.version() };
  }, { isolateUploads: true }));
} else {
  await check("desktop", () => verifyDesktop({
    ...context, command, check, skip: (name, reason) => report.checks.push({ name, status: "pending", reason }),
    isolateWorkspace: () => isolateWorkspace(evidenceDir),
  }, async page => {
    const file = join(evidenceDir, "desktop.json"); await writeFile(file, JSON.stringify(fixture("9:16")));
    const errors = []; page.on("pageerror", e => errors.push(e.message));
    page.on("console", m => { if (m.type() === "error") errors.push(m.text()); });
    return exercise(page, file, "desktop", errors);
  }));
}
report.status = report.checks.every(c => c.status === "passed") ? "passed" : "failed";
await writeFile(join(evidenceDir, "result.json"), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ evidenceDir, status: report.status, checks: report.checks.map(({ name, status, error }) => ({ name, status, error })) }, null, 2));
process.exitCode = report.status === "passed" ? 0 : 1;
