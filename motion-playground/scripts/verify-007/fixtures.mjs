import { readFileSync } from "node:fs";

const demo = name => JSON.parse(readFileSync(new URL(
  "../../public/demo/" + name + ".json", import.meta.url), "utf8"));

// Return fresh documents so edits during a round trip cannot alter the control.
export function fixtures() {
  const horizontal = demo("demo-overlay");
  const vertical = demo("demo-916-overlay");
  const source = vertical.cards.find(card => card.kind === "stat-proof");
  const caption = horizontal.cards.find(card => card.kind === "caption-track");
  if (!source || !caption) throw new Error("007 基准示例缺少数据卡或字幕轨");
  const card = (id, start) => ({
    ...source, id, start, end: start + 2,
    params: { ...source.params, sfx: "click" },
  });
  const edited = {
    version: 1, aspect: "9:16",
    cards: [
      card("card-6", 0), card("card-8", 2),
      { ...caption, id: "captions", start: 0, end: 4, params: {
        ...caption.params, lines: "0|2|保留手调位置|\n2|4|仅修改第二张数据卡|", sfx: "none",
      } },
    ],
    refinement: {
      schema: 1,
      byCard: { "card-6": { frames: {
        "9:16": { current: { mode: "free", x: 540, y: 520, scale: 0.8 } },
      } } },
      paintOrder: ["card-6", "card-8", "captions"],
    },
  };
  return { horizontal, edited, preset: { resolution: "1080p", fps: 30 },
    duration: 12 / 30, sampleTimes: [0.3, 1.5, 2.5] };
}
