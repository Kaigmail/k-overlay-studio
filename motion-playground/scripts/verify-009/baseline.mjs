import { createServer } from "vite";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { createHash } from "node:crypto";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fixture } from "./fixtures.mjs";

const run = promisify(execFile);
const hash = b => createHash("sha256").update(b).digest("hex");
mkdirSync("exports", { recursive: true });
const root = mkdtempSync(resolve("exports/009-baseline-"));
console.log(root);
const server = await createServer({ server: { host: "127.0.0.1", open: false, port: 0, strictPort: false } });
try {
  await server.listen();
  for (const aspect of ["9:16", "16:9"]) {
    const { doc, duration, job } = fixture(aspect, true);
    const file = join(root, aspect.replace(":", "x") + ".json");
    writeFileSync(file, JSON.stringify({ doc, duration, preset: job.preset, stageOnly: true,
      keepFrames: true, base: server.resolvedUrls.local[0].replace(/\/$/, "") }));
    const { stdout } = await run(process.execPath, ["scripts/export-frames.mjs", file],
      { env: { ...process.env, OVERLAY_DESKTOP_WORK: root }, windowsHide: true });
    const result = JSON.parse(stdout.trim().split("\n").at(-1));
    const { stdout: audio } = await run("ffprobe", ["-v", "error", "-select_streams", "a", "-show_streams", result.mov]);
    const report = { aspect, duration, source: hash(JSON.stringify(doc)), audio: hash(audio), frames: result.frames,
      samples: [0, 9, 17, 24, 35].map(i => hash(readFileSync(join(result.dir, "frame_" + String(i).padStart(6,"0") + ".png")))) };
    writeFileSync(file + ".report.json", JSON.stringify({ ...result, report }));
    console.log(report);
  }
} finally {
  await server.close();
}
