import fs from "node:fs";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";

const version = "source-pts-v2";
const retentionMs = 7 * 864e5;

export function mergeVideoSpans(spans) {
  const merged = [];
  for (const { start, end } of [...spans].sort((a, b) => a.start - b.start)) {
    const previous = merged.at(-1);
    if (previous && start <= previous.end) previous.end = Math.max(previous.end, end);
    else merged.push({ start, end });
  }
  return merged;
}

export function videoCacheIdentity(file, rate, decoder) {
  const { size, mtimeNs, ctimeNs } = fs.statSync(file, { bigint: true });
  return createHash("sha256").update(JSON.stringify([
    version, fs.realpathSync(file), String(size), String(mtimeNs), String(ctimeNs), rate, decoder,
  ])).digest("hex").slice(0, 24);
}

function readCache(dir, identity, required) {
  try {
    const manifest = JSON.parse(fs.readFileSync(path.join(dir, "manifest.json"), "utf8"));
    const { timestamps, coverage } = manifest;
    if (manifest.identity !== identity || !Array.isArray(coverage) || !Array.isArray(timestamps) ||
        !timestamps.length || timestamps.some((t, i) => !Number.isFinite(t) || (i && t < timestamps[i - 1])) ||
        !required.every(span => coverage.some(range => range.start <= span.start && range.end >= span.end))) return null;
    const files = new Set(fs.readdirSync(dir));
    if (timestamps.some((_, i) => !files.has(`f_${String(i + 1).padStart(5, "0")}.jpg`))) return null;
    return manifest;
  } catch {
    return null;
  }
}

export function findVideoFrameCache(root, identity, required) {
  if (!fs.existsSync(root)) return null;
  const prefix = `${version}-${identity}-`;
  let best = null;
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || !entry.name.startsWith(prefix)) continue;
    const dir = path.join(root, entry.name);
    const manifest = readCache(dir, identity, required);
    if (manifest && (!best || manifest.timestamps.length < best.timestamps.length)) {
      best = { ...manifest, key: entry.name };
    }
  }
  if (best) {
    const dir = path.join(root, best.key);
    const now = new Date();
    fs.utimesSync(dir, now, now);
  }
  return best;
}

/** Publish an immutable directory only after JPEGs and their timestamps are complete. */
export function writeVideoFrameCache(root, pendingRoot, identity, decode) {
  fs.mkdirSync(root, { recursive: true });
  const id = randomUUID();
  const pendingKey = `pending-source-pts-${id}`;
  const temp = path.join(root, pendingKey);
  const marker = pendingRoot && path.join(pendingRoot, pendingKey);
  if (marker) {
    fs.mkdirSync(pendingRoot, { recursive: true });
    fs.writeFileSync(marker, "");
  }
  try {
    fs.mkdirSync(temp);
    const data = decode(temp);
    if (!data) return null;
    const manifest = { identity, ...data };
    fs.writeFileSync(path.join(temp, "manifest.json"), JSON.stringify(manifest));
    const key = `${version}-${identity}-${id}`;
    fs.renameSync(temp, path.join(root, key));
    return { ...manifest, key };
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
    if (marker) fs.rmSync(marker, { force: true });
  }
}

export function removeExpiredVideoFrameCaches(root, now = Date.now()) {
  if (!fs.existsSync(root)) return;
  for (const entry of fs.readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || !/^(source-pts-v[12]-|pending-source-pts-)/.test(entry.name)) continue;
    const dir = path.join(root, entry.name);
    try {
      if (now - fs.statSync(dir).mtimeMs > retentionMs) fs.rmSync(dir, { recursive: true, force: true });
    } catch (error) {
      if (error.code !== "ENOENT") console.error(`无法清理旧抽帧缓存：${dir} (${error.message})`);
    }
  }
}
