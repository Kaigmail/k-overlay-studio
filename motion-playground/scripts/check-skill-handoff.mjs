#!/usr/bin/env node
/** Validate the skill's delivery against K, without silently discarding upstream fields. */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";
import { register } from "tsx/esm/api";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
register({ tsconfig: path.join(ROOT, "tsconfig.app.json") });
const { EFFECTS } = await import(pathToFileURL(path.join(ROOT, "src/effects/registry.ts")));
const { parseHandoff } = await import(pathToFileURL(path.join(ROOT, "src/overlay/handoff.ts")));
const { acceptsCardParam } = await import(pathToFileURL(path.join(ROOT, "src/overlay/types.ts")));
const { supportsCardComposition } = await import(pathToFileURL(path.join(ROOT, "src/stage.ts")));

const TOP = new Set(["version", "aspect", "theme", "glow", "breath", "cam", "font", "inkColor", "cards", "refinement", "handoff"]);
const CARD = new Set(["id", "kind", "start", "end", "seg", "lintOff", "params"]);
const DRAFT = new Set(["rel", "relWhy", "cue", "itemCues", "cueLand", "atCues"]);
const COMMON = new Set(["theme", "accent", "scale", "speed", "offsetX", "offsetY", "manualX", "manualY", "dimAt", "dimMode", "breath", "sfx", "sfxVolume"]);
const CAMERA = new Set(["vTier", "vCamX", "vCamY", "vCamW", "vCamH"]);
const own = (o) => o !== null && typeof o === "object" && !Array.isArray(o);
const unknown = (o, allowed, label) => {
  for (const key of Object.keys(o)) if (!allowed.has(key)) throw new Error(`${label} 不支持字段 ${key}`);
};

export function validateSkillHandoff(raw, subtitle, aspect, { draft = false } = {}) {
  if (!own(raw)) throw new Error("编排应为对象");
  unknown(raw, TOP, "工程");
  if (raw.version !== 1 || !["9:16", "16:9"].includes(raw.aspect)) throw new Error("需要 OverlayDoc v1 和明确画幅");
  if (raw.theme !== undefined && !["dark", "light"].includes(raw.theme)) throw new Error("theme 应为 dark/light");
  for (const key of ["glow", "breath"]) if (raw[key] !== undefined && typeof raw[key] !== "boolean") throw new Error(`${key} 应为布尔值`);
  for (const key of ["cam", "font", "inkColor"]) if (raw[key] !== undefined && typeof raw[key] !== "string") throw new Error(`${key} 应为文本`);
  if (raw.inkColor && !/^#[0-9a-fA-F]{3,8}$/.test(raw.inkColor)) throw new Error("inkColor 格式非法");
  if (!Array.isArray(raw.cards)) throw new Error("缺少 cards 数组");
  if (!own(raw.handoff)) throw new Error("缺少 handoff");
  unknown(raw.handoff, new Set(["srt", "srtSha256", "missing"]), "handoff");
  const clean = { ...raw, cards: raw.cards.map((card, index) => {
    const label = `第 ${index + 1} 张卡`;
    if (!own(card)) throw new Error(`${label} 应为对象`);
    unknown(card, new Set([...CARD, ...(draft ? DRAFT : [])]), label);
    if (typeof card.id !== "string" || !card.id.trim()) throw new Error(`${label} 缺少 id`);
    const def = EFFECTS.find(({ id }) => id === card.kind);
    if (!def) throw new Error(`${label} 未知卡型 ${card.kind}`);
    if (card.seg !== undefined && typeof card.seg !== "string") throw new Error(`${label} seg 应为文本`);
    if (card.lintOff !== undefined && card.lintOff !== true && !(Array.isArray(card.lintOff) && card.lintOff.every((x) => typeof x === "string"))) throw new Error(`${label} lintOff 无效`);
    if (card.params !== undefined && !own(card.params)) throw new Error(`${label} params 应为对象`);
    const params = card.params ?? {};
    const allowed = new Set([...Object.keys(def.defaults), ...def.controls.map(({ key }) => key), ...COMMON, "followCardComposition"]);
    if (supportsCardComposition(def.vTier)) CAMERA.forEach((key) => allowed.add(key));
    unknown(params, allowed, label + " params");
    for (const control of def.controls) {
      if (Object.hasOwn(params, control.key) && !acceptsCardParam(control, params[control.key], def.defaults[control.key])) throw new Error(`${label} 参数 ${control.key} 类型不符`);
    }
    for (const key of ["followCardComposition", "breath"]) if (params[key] !== undefined && typeof params[key] !== "boolean") throw new Error(`${label} ${key} 应为布尔值`);
    if (params.followCardComposition === true && (raw.aspect !== "9:16" || !supportsCardComposition(def.vTier))) throw new Error(`${label} 不支持此画幅的作者构图`);
    if (params.vTier !== undefined && !["still", "half", "full"].includes(params.vTier)) throw new Error(`${label} vTier 无效`);
    for (const key of ["scale", "speed", "offsetX", "offsetY", "manualX", "manualY", "dimAt", ...CAMERA].filter((key) => key !== "vTier")) {
      if (params[key] !== undefined && (typeof params[key] !== "number" || !Number.isFinite(params[key]))) throw new Error(`${label} ${key} 应为有限数字`);
    }
    const kept = Object.fromEntries(Object.entries(card).filter(([key]) => CARD.has(key)));
    return kept;
  }) };
  // Use the independently calculated subtitle identity, not metadata copied from the JSON.
  const parsed = parseHandoff(JSON.stringify(clean), subtitle, aspect);
  if (parsed.warnings?.length) throw new Error(parsed.warnings.join("；"));
  return clean;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const args = process.argv.slice(2);
    const file = args[0];
    const option = (key) => { const i = args.indexOf(key); return i < 0 ? undefined : args[i + 1]; };
    const srt = option("--srt"), relative = option("--srt-relative"), aspect = option("--aspect"), output = option("--out");
    const draft = args.includes("--draft");
    if (!file || !srt || !relative || !["9:16", "16:9"].includes(aspect)) throw new Error("用法：check-skill-handoff.mjs <JSON> --srt <原字幕> --srt-relative <交接标识> --aspect 9:16|16:9 [--draft --out <最终稿>]");
    if (output && (!draft || path.resolve(output) === path.resolve(file))) throw new Error("--out 仅用于 --draft，且不能覆盖检查稿");
    const subtitle = { relative, sha256: crypto.createHash("sha256").update(fs.readFileSync(srt)).digest("hex") };
    const raw = JSON.parse(fs.readFileSync(file, "utf8").replace(/^\uFEFF/, ""));
    const clean = validateSkillHandoff(raw, subtitle, aspect, { draft });
    if (output) { fs.mkdirSync(path.dirname(path.resolve(output)), { recursive: true }); fs.writeFileSync(output, JSON.stringify(clean, null, 2) + "\n"); }
    console.log(`✓ K 交稿校验通过：${clean.cards.length} 张卡，${aspect}，字幕摘要匹配${output ? "，已输出最终稿" : ""}`);
  } catch (error) { console.error("✗ " + error.message); process.exitCode = 1; }
}
