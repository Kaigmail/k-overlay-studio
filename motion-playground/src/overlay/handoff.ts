import { supportsCardComposition, type Aspect } from "../stage";
import { EFFECTS } from "../effects/registry";
import type { ProductionContext } from "./production";
import { acceptsCardParam, parseOverlay } from "./types";
import { validateLinks } from "./delivery/dependencies";

export function handoffPrompt({ directory, subtitle }: ProductionContext, aspect: Aspect, brief: string, media: string, externalSubtitle = false, applyPersonalPreferences = true) {
  if (!subtitle) return "";
  const originalSubtitle = subtitle.relative === subtitle.name;
  const rules = applyPersonalPreferences ? directory.rules : directory.rules.filter((file) =>
    !/[\\/](?:我的偏好|经验规则)\.md$|^(?:我的偏好|经验规则)\.md$/.test(file));
  return [
    "请为这期视频编排 K-Overlay-Studio 动效。先读下列规则及所选 SRT，先分段，再使用现有卡选配，事实和数字须来自字幕或可核查素材。",
    `${originalSubtitle ? "本期输出目录" : "本期目录"}：${directory.root}`,
    `字幕绝对路径：${subtitle.path}`,
    `${originalSubtitle ? "字幕文件名（用于 handoff.srt）" : "字幕相对路径"}：${subtitle.relative}`,
    ...(externalSubtitle ? ["此字幕由工作台手动导入。请按绝对路径读取字幕，并保留模板里的 handoff.srt。"] : []),
    `字幕原始字节 SHA-256：${subtitle.sha256}`,
    `字幕摘要：${subtitle.count} 条，${subtitle.start}–${subtitle.end} 秒`,
    `画幅：${aspect}`,
    `已知素材：${media.trim() || "目前仅提供字幕"}`,
    `本期要求：${brief.trim() || "按规则及偏好编排"}`,
    "默认按精编流程先分节拍、盘点素材，再按语义与真实能力检索卡库；明确要求快排时才简化时间精修，选卡范围不缩小。交付时说明素材待补项、检查结果，以及关键动作使用词级或句级对齐。仅有 SRT 时如实使用句级精度。",
    "规则及偏好文件：",
    applyPersonalPreferences
      ? "本期应用我的偏好：开启。读取已确认的个人偏好。"
      : "本期应用我的偏好：关闭。只用 K 的中性默认与本期明确要求，不读取、不引用、不更新《我的偏好.md》或《经验规则.md》，不使用其中保存的风格预设、模板和历史取舍。这条本期设置优先于下列文档内要求读取个人偏好的通用规则；K 安全区、可信内容和交稿协议照常生效。",
    ...rules,
    "",
    "写稿前重新计算 SRT 原始字节 SHA-256。如已变化，停下并请我重新复制指令。",
    `只交付这一份文件：${directory.agent}`,
    originalSubtitle
      ? "若交稿文件已存在，请停止，不要覆盖。请用户在准备页点击「新一轮编排」。"
      : "若交稿文件已存在，请停止，不要覆盖。请用户先将上一轮 AI 交稿另存后再重试。",
    "按需创建它的父目录。请使用 UTF-8 的 OverlayDoc v1，把选出的卡片填入 cards，并保留 version、aspect 和 handoff。请替换 missing 为实际待补项，简短说明需要补什么，无待补项时保留空数组。",
    JSON.stringify({ version: 1, aspect, cards: [], handoff: { srt: subtitle.relative, srtSha256: subtitle.sha256, missing: [] } }, null, 2),
    "只写这一份编排，勿改其他文件。完成后请提示我回工作台点击「读取编排结果」。",
  ].join("\n");
}

function parseJson(text: string) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("交稿 JSON 无法解析，请修正后重读。");
  }
  return raw;
}

const TOP = new Set(["version", "aspect", "theme", "glow", "breath", "cam", "font", "inkColor", "cards", "refinement", "handoff"]);
const CARD = new Set(["id", "kind", "start", "end", "seg", "lintOff", "params", "renderDependencies"]);
const DRAFT = new Set(["rel", "relWhy", "cue", "itemCues", "cueLand", "atCues"]);
const COMMON = new Set(["theme", "accent", "scale", "speed", "offsetX", "offsetY", "manualX", "manualY", "dimAt", "dimMode", "breath", "sfx", "sfxVolume"]);
const CAMERA = new Set(["vTier", "vCamX", "vCamY", "vCamW", "vCamH"]);
const own = (o: unknown): o is Record<string, unknown> => o !== null && typeof o === "object" && !Array.isArray(o);
const rejectUnknown = (o: object, allowed: Set<string>, label: string) => {
  for (const key of Object.keys(o)) if (!allowed.has(key)) throw new Error(`${label} 包含当前交稿不支持的字段：${key}。请先规范化检查稿再交付。`);
};

function normalizeHandoff(raw: unknown, draft: boolean) {
  if (!own(raw)) throw new Error("编排应为对象");
  rejectUnknown(raw, TOP, "工程");
  if (raw.version !== 1 || (raw.aspect !== "9:16" && raw.aspect !== "16:9")) throw new Error("需要 OverlayDoc v1 和明确画幅");
  if (raw.theme !== undefined && raw.theme !== "dark" && raw.theme !== "light") throw new Error("theme 应为 dark/light");
  for (const key of ["glow", "breath"]) if (raw[key] !== undefined && typeof raw[key] !== "boolean") throw new Error(`${key} 应为布尔值`);
  for (const key of ["cam", "font", "inkColor"]) if (raw[key] !== undefined && typeof raw[key] !== "string") throw new Error(`${key} 应为文本`);
  if (typeof raw.inkColor === "string" && raw.inkColor && !/^#[0-9a-fA-F]{3,8}$/.test(raw.inkColor)) throw new Error("inkColor 格式非法");
  if (!Array.isArray(raw.cards)) throw new Error("缺少 cards 数组");
  if (!own(raw.handoff)) throw new Error("缺少 handoff");
  rejectUnknown(raw.handoff, new Set(["srt", "srtSha256", "missing"]), "handoff");
  const clean = { ...raw, version: raw.version, aspect: raw.aspect, handoff: raw.handoff, cards: raw.cards.map((card, index) => {
    const label = `第 ${index + 1} 张卡`;
    if (!own(card)) throw new Error(`${label} 应为对象`);
    rejectUnknown(card, new Set([...CARD, ...(draft ? DRAFT : [])]), label);
    if (typeof card.id !== "string" || !card.id.trim()) throw new Error(`${label} 缺少 id`);
    const def = EFFECTS.find(({ id }) => id === card.kind);
    if (!def) throw new Error(`${label} 未知卡型 ${card.kind}`);
    if (typeof card.start !== "number" || typeof card.end !== "number" ||
        !Number.isFinite(card.start) || !Number.isFinite(card.end) || card.start < 0 || card.end <= card.start) {
      throw new Error(`${label}时间无效。`);
    }
    if (card.seg !== undefined && typeof card.seg !== "string") throw new Error(`${label} seg 应为文本`);
    if (card.lintOff !== undefined && card.lintOff !== true && !(Array.isArray(card.lintOff) && card.lintOff.every((x) => typeof x === "string"))) throw new Error(`${label} lintOff 无效`);
    if (card.params !== undefined && !own(card.params)) throw new Error(`${label} params 应为对象`);
    const params = card.params ?? {};
    const allowed = new Set([...Object.keys(def.defaults), ...def.controls.map(({ key }) => key), ...COMMON, "followCardComposition"]);
    if (supportsCardComposition(def.vTier)) CAMERA.forEach((key) => allowed.add(key));
    rejectUnknown(params, allowed, label + " params");
    for (const control of def.controls) {
      if (Object.hasOwn(params, control.key) && !acceptsCardParam(control, params[control.key], def.defaults[control.key])) throw new Error(`${label} 参数 ${control.key} 类型不符`);
    }
    for (const key of ["followCardComposition", "breath"]) if (params[key] !== undefined && typeof params[key] !== "boolean") throw new Error(`${label} ${key} 应为布尔值`);
    if (params.followCardComposition === true && (raw.aspect !== "9:16" || !supportsCardComposition(def.vTier))) throw new Error(`${label} 不支持此画幅的作者构图`);
    if (params.vTier !== undefined && (typeof params.vTier !== "string" || !["still", "half", "full"].includes(params.vTier))) throw new Error(`${label} vTier 无效`);
    for (const key of ["scale", "speed", "offsetX", "offsetY", "manualX", "manualY", "dimAt", ...CAMERA].filter((key) => key !== "vTier")) {
      if (params[key] !== undefined && (typeof params[key] !== "number" || !Number.isFinite(params[key]))) throw new Error(`${label} ${key} 应为有限数字`);
    }
    const kept = draft ? Object.fromEntries(Object.entries(card).filter(([key]) => CARD.has(key))) : card;
    return kept;
  }) };
  return clean;
}

function readMissing(missing: unknown): string[] {
  if (!Array.isArray(missing) || !missing.every((x) => typeof x === "string" && x.trim())) {
    throw new Error("交稿缺少有效的待补项列表。无待补项时请填写空数组。");
  }
  return missing;
}

export function validateSkillHandoff(raw: unknown, subtitle: Pick<NonNullable<ProductionContext["subtitle"]>, "relative" | "sha256">, aspect: Aspect, { draft = false } = {}) {
  const clean = normalizeHandoff(raw, draft);
  if (clean.aspect !== aspect) throw new Error("交稿画幅与本期选择不符。");
  if (typeof clean.handoff.srt !== "string" || clean.handoff.srt.replaceAll("\\", "/") !== subtitle.relative) {
    throw new Error("交稿使用的字幕与本期选择不符。");
  }
  if (typeof clean.handoff.srtSha256 !== "string" || clean.handoff.srtSha256.toLowerCase() !== subtitle.sha256) {
    throw new Error("交稿的字幕内容已过时，请重新生成。");
  }
  const missing = readMissing(clean.handoff.missing);
  const { doc, error, warnings } = parseOverlay(clean);
  if (error || !doc) throw new Error(error || "无法读取编排");
  validateLinks(doc.cards);
  if (warnings?.length) throw new Error(warnings.join("；"));
  return { clean, result: { doc: { ...doc, aspect }, warnings, missing } };
}

export function parseHandoff(text: string, subtitle: NonNullable<ProductionContext["subtitle"]>, aspect: Aspect) {
  return validateSkillHandoff(parseJson(text), subtitle, aspect).result;
}

export function parsePickedOverlay(text: string, subtitle: ProductionContext["subtitle"], aspect: Aspect, legacySubtitle?: NonNullable<ProductionContext["subtitle"]>) {
  const raw = parseJson(text);
  if (subtitle && raw && Object.hasOwn(raw, "handoff")) {
    const relative = raw.handoff?.srt;
    const selected = legacySubtitle && typeof relative === "string" && relative.replaceAll("\\", "/") === legacySubtitle.relative
      ? legacySubtitle : subtitle;
    return { ...validateSkillHandoff(raw, selected, aspect).result, verified: true };
  }
  const { doc, warnings, error, dropped } = parseOverlay(raw);
  if (error || !doc) throw new Error(error || "无法读取编排");
  return {
    doc: { ...doc, aspect: doc.aspect ?? "16:9" } as const,
    warnings: [...(warnings ?? []), ...(dropped ?? []).map(({ kind, n }) => `已跳过未知卡型「${kind}」（${n} 张）。`)],
    missing: raw?.handoff?.missing === undefined ? [] : readMissing(raw.handoff.missing),
    verified: false,
  };
}
