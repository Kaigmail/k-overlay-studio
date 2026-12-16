import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { pathToFileURL } from "node:url";

export function backdropFixture(short = false) {
  const sample = fixture("9:16",short);
  const {doc} = sample;
  const pane = doc.cards.at(-1);
  pane.kind = "glass-pane";
  pane.params = {layer:"front",side:"left",width:26,strength:0.36,blur:5,sfx:"none"};
  if (short) doc.cards[1].end = pane.start;
  doc.refinement.paintOrder = [...doc.cards.slice(1).map(c=>c.id),"bar"];
  return sample;
}

export function fixture(aspect = "9:16", short = false) {
  const card = (id, kind, start, end, title, seg) => ({
    id, kind, start, end, seg, params: { title, sfx: "none",
      ...(seg && { kickerZh: title, kicker: "TEST", footZh: "合成样例", footEn: "009", value: id === "a" ? 42 : 76 }),
      ...(id === "title" && { keyword: "手调", label: "009", subtitle: "单独移动此卡" }) },
  });
  const start = short ? 0.5 : 100;
  const end = short ? 1.5 : 102;
  const duration = short ? 1.5 : 120;
  const cards = [
    card("bar", "chapter-bar", 0, duration, "009"),
    card("title", "kinetic-focus", short ? 0 : 1, short ? 0.75 : 4, "单卡 · 手调位置"),
    ...short ? [] : [card("focus", "kinetic-keyword", 4, 7, "重点")],
    card("a", "stat-proof", start, end, "联动上行", "proof"),
    card("b", "stat-proof", start + 0.25, end, "联动下行", "proof"),
    card("icon", "kinetic-keyword", start, end, "◆"),
  ];
  const current = { mode: "free", x: aspect === "9:16" ? 148 : 614, y: 512, scale: 0.8 };
  const doc = { version: 1, aspect, cards, refinement: { schema: 1,
    byCard: { title: { frames: { [aspect]: { current } } } },
    paintOrder: cards.map(c => c.id),
  } };
  const job = { schema: 1, projectId: "synthetic", cutId: "cut-01", source: "overlay.json", srt: null,
    unboundReason: "无字幕合成测试", aspect, programRate: [24000, 1001],
    programFrames: Math.ceil(duration * 24000 / 1001), preset: { resolution: "1080p", fps: 24 },
    selection: { type: "ids", ids: ["title", "a"] } };
  return { doc, job, duration };
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const root = process.argv[2];
  mkdirSync(root, { recursive: true });
  const { doc, job } = fixture(process.argv[3], process.argv.includes("--short"));
  for (const [file, value] of [["overlay.json", doc], ["job.json", job]]) {
    const bytes = JSON.stringify(value, null, 2);
    writeFileSync(join(root, file), bytes, { flag: "wx" });
    console.log(file, createHash("sha256").update(bytes).digest("hex"));
  }
}
