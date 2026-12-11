import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

// An unpacked Windows package must not depend on executable lookup or user PATH.
const runtime = new URL("../runtime/ffmpeg/bin/", import.meta.url);
function executable(name) {
  return process.platform === "win32" && existsSync(runtime)
    ? fileURLToPath(new URL(name + ".exe", runtime))
    : name;
}
export const FFMPEG = executable("ffmpeg");
export const FFPROBE = executable("ffprobe");
