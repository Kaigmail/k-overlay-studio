#!/usr/bin/env node
/** Validate the skill's delivery against K, without silently discarding upstream fields. */
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";
import { register } from "tsx/esm/api";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
register({ tsconfig: path.join(ROOT, "tsconfig.app.json") });
const { validateSkillHandoff: validate } = await import(pathToFileURL(path.join(ROOT, "src/overlay/handoff.ts")));

export function validateSkillHandoff(raw, subtitle, aspect, options) {
  return validate(raw, subtitle, aspect, options).clean;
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
    if (output) {
      fs.mkdirSync(path.dirname(path.resolve(output)), { recursive: true });
      try {
        fs.writeFileSync(output, JSON.stringify(clean, null, 2) + "\n", { flag: "wx" });
      } catch (error) {
        if (error.code === "EEXIST") throw new Error("交稿文件已存在，未覆盖。请开启新一轮或先将上一轮交稿另存。");
        throw error;
      }
    }
    console.log(`✓ K 交稿校验通过：${clean.cards.length} 张卡，${aspect}，字幕摘要匹配${output ? "，已输出最终稿" : ""}`);
  } catch (error) { console.error("✗ " + error.message); process.exitCode = 1; }
}
