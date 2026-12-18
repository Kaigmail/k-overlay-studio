import type { OverlayCard } from "../types";
import { EFFECTS } from "../../effects/registry";
import { usesExplicitCamera } from "../../stage";

const declared = {
  mask: "共享遮罩", sample: "相互采样", layout: "链式版式",
  continuation: "图形延续", transform: "共同变换",
};
const labels = {
  localOverlap: "\u540c\u5e27\u5408\u6210\u672a\u5355\u72ec\u8bc1\u660e\uff0c\u4fdd\u5b88\u5408\u5e76",
  ...declared,
  group: "共用组布局", order: "跨层合并以保留绘制顺序",
  backdrop: "底幕可能采样同帧下层，已合并", uncertain: "无法证明独立，保守交付全部动效",
};

export type RenderDependency = { type: keyof typeof declared; cardId: string };
type Row = { card: OverlayCard; group?: string; z: number; selected: boolean };
type Edge = { from: string; to: string; type: keyof typeof labels };

export function unsupported(message: string): never {
  throw Object.assign(new Error(message), { code: 3 });
}

export function validateLinks(cards: OverlayCard[]) {
  const known = new Set(cards.map(c => c.id));
  for (const {id, renderDependencies: links} of cards) {
    if (links === undefined) continue;
    if (!Array.isArray(links)) unsupported(id + " 渲染依赖必须为数组");
    for (const link of links) {
      if (!link || typeof link.type !== "string" || !Object.hasOwn(declared, link.type) ||
          Object.keys(link).sort().join(",") !== "cardId,type")
        unsupported(id + " 渲染依赖不明确，请核对类型和目标卡");
      if (!known.has(link.cardId) || link.cardId === id)
        unsupported(id + " 渲染依赖目标无效：" + String(link.cardId));
    }
  }
}

const localPaint = new Set(["kinetic-focus","kinetic-keyword","stat-proof","chapter-bar","caption-track"]);
const localPaintV3 = new Set(["bar-race","blur-text","info-board","term-card","punch-pill","pin-board","type-shift"]);
const definitions = new Map(EFFECTS.map(def => [def.id,def]));

export type DependencyPolicy = "legacy-v1" | "local-paint-v2" | "local-paint-v3";

export function deliveryComponents(rows: Row[], hasCamera: boolean, textDelivery=false, policy:DependencyPolicy="local-paint-v3") {
  validateLinks(rows.map(row => row.card));
  const parent = new Map(rows.map(({card}) => [card.id, card.id]));
  const groups = new Map<string, string>();
  const edges: Edge[] = [];
  function root(id: string) {
    while (parent.get(id) !== id) {
      const next = parent.get(id)!;
      parent.set(id, parent.get(next)!);
      id = next;
    }
    return id;
  }
  function connect(from: string, to: string, type: Edge["type"]) {
    const a = root(from), b = root(to);
    if (a !== b) parent.set(b, a);
    edges.push({ from, to, type });
  }
  for (const {card, group} of rows) {
    const { id, renderDependencies: links } = card;
    if (group) {
      const first = groups.get(group);
      if (first) connect(first, id, "group");
      else groups.set(group, id);
    }
    for (const link of links ?? []) connect(id, link.cardId, link.type);
  }
  const blocked = new Map<string,string>();
  for (const {card, z} of rows) {
    const def = definitions.get(card.kind);
    const label = card.id + " (" + card.kind + ")";
    if (!def) unsupported(label + " 未注册，请恢复卡型或改用整片导出");
    if (usesExplicitCamera(card,def,hasCamera)) {
      blocked.set(card.id,label + " 依赖口播画面，请移除相机引用或使用整片导出");
      continue;
    }
    if (def.id === "glass-pane") {
      if (card.params.blur === 0) continue;
      if (hasCamera) blocked.set(card.id,label + " 底幕可能采样口播画面，请关闭模糊或使用整片导出");
      for (const other of rows) {
        if (other.z < z && other.card.start < card.end && card.start < other.card.end)
          connect(card.id,other.card.id,"backdrop");
      }
      continue;
    }
    if (localPaint.has(def.id) || (policy !== "legacy-v1" && def.id === "formula-pill") ) continue;
    if (policy === "local-paint-v3" && localPaintV3.has(def.id)) {
      if (hasCamera && card.params.followCardComposition === true) {
        blocked.set(card.id,label + " \u4ecd\u6709\u53e3\u64ad\u6784\u56fe\u4f9d\u8d56\uff0c\u8bf7\u4f7f\u7528\u6574\u7247\u5bfc\u51fa");
      }
      for (const other of rows) {
        if (other.card.id !== card.id && other.card.start < card.end && card.start < other.card.end && root(other.card.id) !== root(card.id))
          connect(card.id, other.card.id, "localOverlap");
      }
      continue;
    }
    // Only isolate the additional G2 types when no other card or camera can be sampled.
    if (textDelivery && !hasCamera && ["kinetic-reveal","quote-lockup","compare-split"].includes(def.id) &&
      !rows.some(r=>r.card.id!==card.id && r.card.start<card.end && card.start<r.card.end)) continue;
    if (hasCamera) blocked.set(card.id,label + " 无法排除底片依赖，请改用整片导出");
    for (const other of rows) {
      if (root(other.card.id) !== root(card.id)) connect(card.id,other.card.id,"uncertain");
    }
  }
  for (;;) {
    const parts = new Map<string, Row[]>();
    for (const row of rows) {
      const key = root(row.card.id);
      if (!parts.has(key)) parts.set(key, []);
      parts.get(key)!.push(row);
    }
    const units = [...parts.values()];
    let changed = false;
    for (let i = 0; i < units.length; i++) {
      const lower = units[i];
      for (let j = i + 1; j < units.length && units[j][0].z < lower.at(-1)!.z; j++) {
        const upper = units[j];
        if (!lower.some(a => upper.some(b => a.z > b.z &&
          a.card.start < b.card.end && b.card.start < a.card.end))) continue;
        connect(lower[0].card.id, upper[0].card.id, "order");
        changed = true;
      }
    }
    if (changed) continue;
    const byRoot = new Map<string, Edge[]>();
    for (const edge of edges) {
      const key = root(edge.from);
      if (!byRoot.has(key)) byRoot.set(key, []);
      byRoot.get(key)!.push(edge);
    }
    return units.filter(items => items.some(row => row.selected)).map(items => {
      for (const {card} of items) {
        const message = blocked.get(card.id);
        if (message) unsupported(message);
      }
      const dependencies = byRoot.get(root(items[0].card.id)) ?? [];
      const reason = [...new Set(dependencies.map(edge => policy === "local-paint-v3"
        ? labels[edge.type] + " (" + edge.from + " -> " + edge.to + ")" : labels[edge.type]))].join("、") || "独立";
      return { items, dependencies, reason };
    });
  }
}
