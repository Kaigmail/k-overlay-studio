#!/usr/bin/env node
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { validateSkillHandoff } from "./check-skill-handoff.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const repo = path.dirname(root), skill = path.join(repo, ".claude/skills/overlay-fx-generator");
const output = path.join(root, "exports/verify-008");
fs.mkdirSync(output, { recursive: true });
const { EFFECTS } = await import(pathToFileURL(path.join(root, "src/effects/registry.ts")));
const { parseHandoff, parsePickedOverlay, handoffPrompt } = await import(pathToFileURL(path.join(root, "src/overlay/handoff.ts")));
const { buildCardComposition } = await import(pathToFileURL(path.join(root, "src/stage.ts")));
const layoutGeom = await import(pathToFileURL(path.join(root, "src/effects/hud/layoutGeom.ts")));
const results = [];
const check = (name, test) => { test(); results.push({ name, passed: true }); };
const srt = "1\r\n00:00:00,000 --> 00:00:10,000\r\n收入100元，其中产品60元，服务40元。\r\n\r\n2\r\n00:00:10,000 --> 00:00:20,000\r\n甲公司30元，乙公司20元，丙公司10元。\r\n\r\n3\r\n00:00:20,000 --> 00:00:30,000\r\n从100元增加20元，再减少10元，最后110元。\r\n\r\n4\r\n00:00:30,000 --> 00:00:40,000\r\n第一年10元，第二年15元，第三年12元。\r\n\r\n5\r\n00:00:40,000 --> 00:00:50,000\r\n之前是10元，现在是20元。\r\n\r\n6\r\n00:00:50,000 --> 00:01:00,000\r\n所以要区分结构、排名和变化。\r\n";
const srtPath = path.join(output, "sample.srt");
fs.writeFileSync(srtPath, srt);
const subtitle = { relative: "sample.srt", sha256: crypto.createHash("sha256").update(fs.readFileSync(srtPath)).digest("hex") };
const card = (kind, start, params = {}) => ({ id: `card-${start}`, kind, start, end: start + 9, params });
// Synthetic data only: these numbers are in the adjacent synthetic SRT, not claims about companies.
const doc = { version: 1, aspect: "9:16", theme: "dark", font: "Noto Sans SC", breath: true,
  cards: [
    card("donut-split", 0, { title: "收入合计100元", items: "产品:60|服务:40", unit: "元", centerLabel: "构成", accent: "blue" }),
    card("rank-bars", 10, { title: "收入排名", rows: "甲公司,30|乙公司,20|丙公司,10", suffix: "元", accent: "blue" }),
    card("waterfall-bridge", 20, { title: "收入变化", start: "起点:100", steps: "增加:+20|减少:-10", endLabel: "最后", unit: "元", accent: "blue" }),
    card("growth-curve", 30, { points: "第一年 10|第二年 15|第三年 12", unit: "元", caption: "来源：本段口播", focus: "last", delta: false, accent: "blue" }),
    card("rank-bars", 40, { title: "收入对比", rows: "之前,10|现在,20", suffix: "元", accent: "blue" }),
    card("blur-text", 50, { text: "区分结构|排名与变化", accent: "blue" }),
  ],
  handoff: { srt: subtitle.relative, srtSha256: subtitle.sha256, missing: [] } };

check("both aspects and all 501 actual defaults survive handoff", () => {
  for (const aspect of ["9:16", "16:9"]) {
    const all = { ...doc, aspect, cards: EFFECTS.map((def) => card(def.id, 0, def.defaults)).map((c, i) => ({ ...c, id: `all-${i}` })) };
    const clean = validateSkillHandoff(all, subtitle, aspect);
    assert.equal(parseHandoff(JSON.stringify(clean), subtitle, aspect).doc.cards.length, 501);
  }
});
check("new chart kinds accepted without requiring a style pack", () => {
  assert.deepEqual(validateSkillHandoff(doc, subtitle, "9:16"), doc);
});
check("foreign fields and silently discarded draft metadata rejected", () => {
  for (const key of ["emph", "unknown"]) assert.throws(() => validateSkillHandoff({ ...doc, [key]: "plate" }, subtitle, "9:16"), /不支持的字段/);
  for (const key of ["inSlot", "chainNext", "madeUpAction"]) assert.throws(() => validateSkillHandoff({ ...doc, cards: [card("blur-text", 0, { [key]: "a" })] }, subtitle, "9:16"), /不支持的字段/);
  assert.throws(() => validateSkillHandoff({ ...doc, cards: [{ ...doc.cards[0], rel: "set_partition" }] }, subtitle, "9:16"), /不支持的字段/);
});
check("preparation runtime rejects upstream and draft-only fields rather than silently losing intent", () => {
  const read = (value) => parseHandoff(JSON.stringify(value), subtitle, "9:16");
  assert.throws(() => read({ ...doc, emph: "plate" }), /不支持的字段：emph/);
  for (const key of ["inSlot", "chainNext", "rel", "relWhy", "cue", "itemCues", "cueLand", "atCues"]) {
    const head = doc.cards[0];
    assert.throws(() => read({ ...doc, cards: [{ ...head, [key]: true }] }), /不支持的字段/);
    if (key !== "inSlot") assert.throws(() => read({ ...doc, cards: [{ ...head, params: { ...head.params, [key]: true } }] }), /不支持的字段/);
  }
  assert.equal(read(doc).doc.cards.length, doc.cards.length);
  const chained = { ...doc, cards: [card("layout-shot", 0, { chainNext: true }), card("layout-shot", 9, { layout: "board-circle" })] };
  assert.equal(validateSkillHandoff(chained, subtitle, "9:16").cards[0].params.chainNext, true);
  const imported = read(chained).doc;
  assert.equal(imported.cards[0].params.chainNext, true);
  const { withLayoutChain } = layoutGeom;
  const adjacent = withLayoutChain(imported.cards, 8.9);
  assert.equal(adjacent[0].params.__chainOut, true);
  assert.ok(adjacent[1].params.__fromLayout);
  const { handoff: _handoff, ...legacy } = doc;
  const old = parsePickedOverlay(JSON.stringify({ ...legacy, emph: "plate" }), null, "9:16");
  assert.equal(old.verified, false);
  assert.equal(old.doc.cards.length, doc.cards.length);
});
check("draft normalization keeps manual edits and user lintOff", () => {
  const original = { ...card("blur-text", 0, { manualX: 12, manualY: 7, scale: 0.8, breath: false }), seg: "s1", lintOff: ["quiet-gap"] };
  const draft = { ...doc, cards: [{ ...original, rel: "parallel", cue: "收入", cueLand: 0 }] };
  const normalized = validateSkillHandoff(draft, subtitle, "9:16", { draft: true });
  assert.deepEqual(normalized.cards[0], original);
  assert.equal(normalized.breath, true);
  assert.equal(normalized.font, "Noto Sans SC");
});
check("wrong subtitle identity, aspect and parameter types rejected", () => {
  assert.throws(() => validateSkillHandoff(doc, { ...subtitle, sha256: "f".repeat(64) }, "9:16"), /过时/);
  assert.throws(() => validateSkillHandoff(doc, { ...subtitle, relative: "other.srt" }, "9:16"), /字幕/);
  assert.throws(() => validateSkillHandoff(doc, subtitle, "16:9"), /画幅/);
  assert.throws(() => validateSkillHandoff({ ...doc, breath: "true" }, subtitle, "9:16"), /布尔/);
  assert.throws(() => validateSkillHandoff({ ...doc, cards: [card("blur-text", 0, { scale: "0.8" })] }, subtitle, "9:16"), /有限数字/);
});
check("author composition remains opt-in and portrait-only", () => {
  const tier = (kind) => EFFECTS.find(({ id }) => id === kind)?.vTier;
  const pro = card("pro-bars", 0, { vTier: "half" });
  assert.equal(buildCardComposition("9:16", [pro], tier).length, 0);
  const enabled = { ...pro, params: { ...pro.params, followCardComposition: true } };
  assert.ok(buildCardComposition("9:16", [enabled], tier).length > 0);
  assert.equal(buildCardComposition("16:9", [enabled], tier).length, 0);
  assert.throws(() => validateSkillHandoff({ ...doc, aspect: "16:9", cards: [enabled] }, subtitle, "16:9"), /作者构图/);
});
check("workbench prompt uses the same default mode as the skill", () => {
  const prompt = handoffPrompt({ directory: { root: "test", agent: "test/overlay.json", rules: [] }, subtitle: { ...subtitle, path: srtPath, name: "sample.srt", count: 6, start: 0, end: 60 } }, "9:16", "", "");
  assert.match(prompt, /默认按精编流程/);
  assert.doesNotMatch(prompt, /只有 SRT 时默认快排/);
});
check("skill links and provenance are present", () => {
  for (const entry of fs.readdirSync(skill)) {
    if (!entry.endsWith(".md")) continue;
    const text = fs.readFileSync(path.join(skill, entry), "utf8");
    for (const match of text.matchAll(/\[[^\]]*\]\(([^)]+)\)/g)) {
      const link = match[1].split("#")[0];
      if (!link || /^(https?:|mailto:)/.test(link)) continue;
      assert.ok(fs.existsSync(path.resolve(skill, link)), `${entry}: missing ${link}`);
    }
  }
  const manifest = JSON.parse(fs.readFileSync(path.join(repo, "specs/008-overlay-skill-adaptation/source-manifest.json")));
  assert.ok(manifest.files["卡库优先与扩展.md"]);
  const main = fs.readFileSync(path.join(skill, "SKILL.md"), "utf8");
  assert.equal([...main.matchAll(/^\| `[a-z0-9-]+` \|/gm)].length, 501);
  assert.doesNotMatch(main, /没有专门的录屏运镜卡|一出现数字就用/);
});


check("CLI and Preparation agree on validated handoffs; old imports stay permissive", () => {
  const variants = [
    { ...doc, unrecognizedTop: true },
    { ...doc, cards: [{ ...doc.cards[0], description: "unrecognized" }] },
    { ...doc, cards: [{ ...doc.cards[0], params: { ...doc.cards[0].params, nonexistentAnimation: true } }] },
  ];
  for (const value of variants) {
    let cliError;
    try { validateSkillHandoff(value, subtitle, "9:16"); } catch (error) { cliError = error.message; }
    assert.match(cliError, /不支持的字段/);
    assert.throws(() => parseHandoff(JSON.stringify(value), subtitle, "9:16"), { message: cliError });
    const { handoff, ...legacy } = value;
    assert.equal(parsePickedOverlay(JSON.stringify(legacy), subtitle, "9:16").verified, false);
  }
  assert.deepEqual(validateSkillHandoff(doc, subtitle, "9:16"), doc);
  assert.equal(parseHandoff(JSON.stringify(doc), subtitle, "9:16").doc.cards.length, doc.cards.length);
});

check("delivery never replaces an existing file, and both prompts require a new path", () => {
  const dir = fs.mkdtempSync(path.join(output, "no-clobber-"));
  try {
    const draft = path.join(dir, "review.json");
    const dest = path.join(dir, "overlay.json");
    fs.writeFileSync(draft, JSON.stringify(doc));
    const args = ["scripts/check-skill-handoff.mjs", draft, "--srt", srtPath, "--srt-relative", subtitle.relative, "--aspect", "9:16", "--draft", "--out", dest];
    const first = spawnSync(process.execPath, args, { encoding: "utf8" });
    assert.equal(first.status, 0, first.stderr);
    assert.deepEqual(JSON.parse(fs.readFileSync(dest, "utf8")), doc);
    const previous = Buffer.from('{"previous":true}\n');
    fs.writeFileSync(dest, previous);
    const second = spawnSync(process.execPath, args, { encoding: "utf8" });
    assert.equal(second.status, 1, second.stderr);
    assert.match(second.stderr, /文件已存在，未覆盖/);
    assert.deepEqual(fs.readFileSync(dest), previous);
    const context = { directory: { root: dir, agent: dest, rules: [] }, subtitle: { ...subtitle, name: 'sample.srt', relative: 'Word/sample.srt' } };
    assert.match(handoffPrompt(context, "9:16", "", ""), /已存在，请停止，不要覆盖/);
    const standalone = { ...context, subtitle: { ...context.subtitle, relative: context.subtitle.name } };
    assert.match(handoffPrompt(standalone, "9:16", "", "", true), /已存在，请停止，不要覆盖.*新一轮编排/);
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
});

// The all-defaults check above exercises the schema only; this fixture supplies its own SRT values.
fs.writeFileSync(path.join(output, "sample.json"), JSON.stringify(doc, null, 2));
fs.writeFileSync(path.join(output, "beat-plan.md"), "# 合成验证\nscene_id / relation\n占比 set_partition；排名 parallel；增减 accumulation；走势 sequence；对照 contrast_pair。仅字幕与图形，无外部素材。\n");
const run = (name, executable, args, allowed = [0]) => {
  const got = spawnSync(executable, args, { cwd: root, encoding: "utf8", env: { ...process.env, PYTHONIOENCODING: "utf-8" } });
  fs.writeFileSync(path.join(output, `${name}.log`), (got.stdout ?? "") + (got.stderr ?? "") + (got.error?.message ?? ""));
  assert.ok(allowed.includes(got.status), `${name}: ${got.stdout}\n${got.stderr}\n${got.error ?? ""}`);
  results.push({ name, passed: true, exitCode: got.status });
};
const py = process.env.PYTHON || "python";
run("template", py, [path.join(skill, "scripts/recommend-template.py"), srtPath]);
run("semantics", py, [path.join(skill, "scripts/check-semantics.py"), path.join(output, "sample.json"), path.join(output, "beat-plan.md"), "--no-media"]);
run("cues", py, [path.join(skill, "scripts/check-cues.py"), srtPath, path.join(output, "sample.json")]);
run("recent-no-history", py, [path.join(skill, "scripts/recent-kinds.py")]);
run("episode-analysis", py, [path.join(skill, "scripts/模板台/analyze_episodes.py"), path.join(output, "episodes.json")]);
assert.deepEqual(JSON.parse(fs.readFileSync(path.join(output, "episodes.json"), "utf8")), []);
run("handoff-cli", process.execPath, ["scripts/check-skill-handoff.mjs", path.join(output, "sample.json"), "--srt", srtPath, "--srt-relative", subtitle.relative, "--aspect", "9:16"]);
fs.writeFileSync(path.join(output, "result.json"), JSON.stringify({ synthetic: true, precision: "sentence", visualRender: false, listened: false, results }, null, 2));
console.log(`✓ 008 验证通过：${results.length} 项；合成字幕、句级精度，未渲染/核听`);
