import { EFFECTS } from "../../effects/registry";
import { aspectOfDoc, usesExplicitCamera, verticalBand, type Aspect } from "../../stage";
import { cardGroup, frameOf, paintCards } from "../placement";
import { parseOverlay, type OverlayCard } from "../types";
import { validateSkillHandoff } from "../handoff";
import { frameTime, resolveExport, visibleFrameRange, type ExportPreset } from "../export-preset";

export type Selection = { type: "all" } | { type: "ids"; ids: string[] } |
  { type: "group"; group: string } | { type: "range"; in: number; out: number };
export type Request = {
  schema: 1; projectId: string; cutId: string; aspect: Aspect; preset: ExportPreset;
  programFrames: number; programRate: [number, number]; selection: Selection;
  modeByCard?: Record<string, string>;
};

export function validateCandidate(doc: unknown, relative: string, sha256: string, aspect: Aspect) {
  return validateSkillHandoff(doc, { relative, sha256 }, aspect);
}

const positive = (n: number) => Number.isSafeInteger(n) && n > 0;
const valid = (s: unknown): s is string => typeof s === "string" && !!s.trim();

function validateSelection(s: Selection, total: number) {
  const keys = Object.keys(s ?? {}).sort().join(",");
  if (s?.type === "all" && keys === "type") return;
  if (s?.type === "group" && keys === "group,type" && valid(s.group)) return;
  if (s?.type === "ids" && keys === "ids,type" && Array.isArray(s.ids) && s.ids.length &&
      s.ids.every(valid) && new Set(s.ids).size === s.ids.length) return;
  if (s?.type === "range" && keys === "in,out,type" && Number.isSafeInteger(s.in) &&
      s.in >= 0 && positive(s.out) && s.in < s.out && s.out <= total) return;
  throw new Error("请选择一种有效的交付范围，卡 ID 不可重复");
}

export function planDelivery(raw: unknown, job: Request) {
  const { selection, programFrames, programRate, aspect, preset } = job;
  if (job.schema !== 1 || !valid(job.projectId) || !valid(job.cutId) || !positive(programFrames) ||
      !Array.isArray(programRate) || programRate.length !== 2 || !programRate.every(positive) ||
      !preset || !["9:16","16:9"].includes(aspect)) throw new Error("请核对任务版本、项目、画幅和节目帧率");
  validateSelection(selection, programFrames);
  const source = raw as { version: number; cards: OverlayCard[]; aspect?: Aspect };
  if (source?.version !== 1 || !Array.isArray(source.cards) || (source.aspect ?? "16:9") !== aspect ||
      !source.cards.every(c => valid(c?.id))) throw new Error("须提供画幅一致、含稳定卡 ID 的 v1 工程");
  const { doc, warnings, error, dropped } = parseOverlay(raw);
  if (!doc || error || warnings?.length || dropped?.length || aspectOfDoc(doc) !== aspect)
    throw new Error(error || warnings?.join("、") || "工程含未知卡型或画幅不符");
  const known = new Set(doc.cards.map(c => c.id));
  if (selection.type === "ids") for (const id of selection.ids)
    if (!known.has(id)) throw new Error("找不到卡片 " + id);
  for (const [id, mode] of Object.entries(job.modeByCard ?? {}))
    if (!known.has(id) || mode !== "flattened") throw new Error(id + " 仅支持整卡交付");
  const program = { numerator: programRate[0], denominator: programRate[1] };
  const duration = frameTime(programFrames, program);
  const { rate, width, height, frames } = resolveExport({ doc, preset, duration });
  const range = (start: number, end: number, clock: typeof program, total: number, label: string) => {
    const r = visibleFrameRange({ start, end }, clock, total);
    if (!r) throw new Error(label + " 没有可见帧");
    return { in: r.first, out: r.endExclusive };
  };
  const ranks = new Map(paintCards(doc).map((c,i) => [c.id,i]));
  const rows = doc.cards.map((card, i) => {
    const group = cardGroup(card, frameOf(doc, card, aspect)?.current);
    const band = aspect === "9:16" && !group && verticalBand(card.kind, card.params);
    const level = doc.refinement?.paintOrder ? 10 + ranks.get(card.id)! :
      band === "caption" ? 65 : band === "chapter" ? 60 : !group && card.kind === "focus-card" ? 1 : 2;
    const z = level * (doc.cards.length + 1) + (doc.refinement?.paintOrder ? ranks.get(card.id)! : i);
    const span = visibleFrameRange(card, program, programFrames);
    const selected = selection.type === "all" || (selection.type === "group" && group === selection.group) ||
      (selection.type === "ids" && selection.ids.includes(card.id)) ||
      (selection.type === "range" && !!span && span.first < selection.out && span.endExclusive > selection.in);
    return { card, group, z, selected };
  }).sort((a,b) => a.z - b.z);
  const groups = new Map<string, typeof rows>();
  for (const row of rows) {
    const key = row.group ? "group:" + row.group : "card:" + row.card.id;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(row);
  }
  const sets = [...groups.values()];
  for (let i = 0; i < sets.length; i++) {
    const a = sets[i];
    for (let j = i+1; j < sets.length && sets[j][0].z < a.at(-1)!.z; j++) {
      const b = sets[j];
      if (!a.some(x => b.some(y => x.card.start < y.card.end && y.card.start < x.card.end))) continue;
      a.push(...b);
      a.sort((x,y)=>x.z-y.z);
      sets.splice(j,1);
      j = i;
    }
  }
  const units = sets.filter(items => items.some(r => r.selected)).map(items => {
    const cards = items.map(r => r.card);
    for (const c of cards) {
      range(c.start,c.end,program,programFrames,c.id);
      range(c.start,c.end,rate,frames,c.id);
      if (usesExplicitCamera(c, EFFECTS.find(e => e.id === c.kind), !!doc.cam))
        throw new Error(c.id + " 依赖口播画面，请使用整片导出");
    }
    const start = Math.max(0, Math.min(...cards.map(c => c.start)));
    const end = Math.min(duration, Math.max(...cards.map(c => c.end)));
    const cardIds = cards.map(c => c.id);
    const p = range(start,end,program,programFrames,cardIds.join(","));
    const render = range(start,end,rate,frames,cardIds.join(","));
    const micros = (i: number) => Math.round(frameTime(i,program) * 1e6);
    return {
      id: JSON.stringify([...cardIds].sort()), cardIds, z: items[0].z, mode: "flattened",
      names: cards.map(c => EFFECTS.find(e => e.id === c.kind)!.name),
      reason: items.length === 1 ? "独立" : items.every(r=>r.group === items[0].group) ? "共用组布局" : "跨层合并以保留绘制顺序",
      seconds: [start,end], program: p, render, targetUs: { start: micros(p.in), duration: micros(p.out)-micros(p.in) },
      dependsOn: [], expanded: items.filter(r=>!r.selected).map(r=>r.card.id),
    };
  });
  if (!units.length) throw new Error("选择范围内没有卡片");
  return { units, canvas: [width,height], renderRate: [rate.numerator,rate.denominator], duration,
    scope: selection.type === "all" ? "all" : "partial", selection, programFrames, programRate,
    cameraActions: doc.cards.filter(c=>c.params.followCardComposition === true).map(c=>c.id) };
}
