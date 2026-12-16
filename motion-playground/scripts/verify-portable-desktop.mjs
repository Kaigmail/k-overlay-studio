import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { mkdtemp, readFile } from "node:fs/promises";
import { createServer, connect } from "node:net";
import { join, delimiter, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import puppeteer from "puppeteer";

const app = fileURLToPath(new URL("../", import.meta.url));
assert.equal(process.platform, "win32");
const nodeDir = join(app, "runtime", "node");
const ffmpeg = join(app, "runtime", "ffmpeg", "bin");
const exe = join(app, "desktop", "bin", "K-Overlay-Studio.exe");
assert.equal(dirname(process.execPath).toLowerCase(), nodeDir.toLowerCase(), "Run this test with the unpacked Node.exe");
const value = (url) => fetch(url, { signal: AbortSignal.timeout(3000) });
const base = "http://localhost:5177";
const isBusy = (host) => new Promise((resolve) => {
  const socket = connect({ host, port: 5177 });
  socket.setTimeout(2500);
  socket.on("connect", () => { socket.destroy(); resolve(true); });
  socket.on("timeout", () => { socket.destroy(); resolve(true); });
  socket.on("error", (error) => resolve(!["ECONNREFUSED", "EAFNOSUPPORT", "EADDRNOTAVAIL"].includes(error.code)));
});
assert.ok(!(await isBusy("127.0.0.1")) && !(await isBusy("::1")), "Close the other editor on localhost:5177 before running this check");

const evidence = await mkdtemp(join(process.env.TEMP, "overlay-024-"));
const reserved = createServer();
await new Promise((resolve, reject) => {
  reserved.once("error", reject);
  reserved.listen(0, "127.0.0.1", resolve);
});
const debugPort = reserved.address().port;
await new Promise((resolve) => reserved.close(resolve));

const ignored = new Set(["PATH", "NODE_PATH", "NODE_OPTIONS", "PUPPETEER_EXECUTABLE_PATH",
  "PUPPETEER_CACHE_DIR", "PUPPETEER_BROWSER_REVISION", "PUPPETEER_BROWSER"]);
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !ignored.has(key.toUpperCase())));
const system = process.env.SystemRoot;
env.PATH = [join(system, "System32"), system].join(delimiter);
env.PUPPETEER_CACHE_DIR = join(evidence, "empty-browser-cache");
env.PUPPETEER_SKIP_DOWNLOAD = "true";

const proc = spawn(exe, ["--verify", evidence, String(debugPort)], { env, stdio: "ignore" });
let error;
proc.on("error", (cause) => { error = cause; });
const debug = "http://127.0.0.1:" + debugPort;
let browser;
try {
  const deadline = Date.now() + 55_000;
  for (;;) {
    if (error) throw error;
    if (proc.exitCode !== null) throw new Error("Unpacked desktop launcher exited before startup");
    if (await value(debug + "/json/version").then((r) => r.ok).catch(() => false)) break;
    if (Date.now() > deadline) throw new Error("Unpacked desktop launcher did not start WebView2");
    await delay(200);
  }
  browser = await puppeteer.connect({ browserURL: debug, defaultViewport: null });
  const target = await browser.waitForTarget((entry) => entry.type() === "page" && entry.url() === base + "/");
  const page = await target.page();
  await page.waitForSelector(".production-heading");
  const identity = JSON.parse(await readFile(join(evidence, "test-profile", "session-info.json"), "utf8"));
  assert.equal(identity.hostPid, proc.pid);
  const version = JSON.parse(await readFile(join(app, "package.json"), "utf8")).version;
  assert.match(await page.$eval(".production-heading", (element) => element.textContent), new RegExp(`v${version.replaceAll(".", "\\.")}`));
  await page.locator('button::-p-text(打开示例)').click();
  await page.waitForSelector(".production-editactions");
  if (process.argv.includes("--delivery")) {
    const { verifyDelivery } = await import("./verify-009/parity.mjs");
    console.log("009 evidence", evidence);
    await verifyDelivery(page, evidence);
  }

  const doc = JSON.parse(await readFile(join(app, "public", "demo", "demo-916-overlay.json"), "utf8"));
  doc.cards = doc.cards.slice(0, 2).map((card) => ({ ...card, end: Math.min(card.end, 1.5) }));
  const response = await fetch(base + "/api/export", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ doc, duration: 1.5, includeWebm: false, preset: { resolution: "720p", fps: 24 } }),
    signal: AbortSignal.timeout(180_000),
  });
  const result = await response.json();
  assert.ok(response.ok && result.ok, JSON.stringify(result));
  const options = { cwd: app, env, windowsHide: true };
  const probe = JSON.parse(execFileSync(join(ffmpeg, "ffprobe.exe"), [
    "-v", "error", "-count_frames", "-select_streams", "v:0",
    "-show_entries", "stream=codec_name,profile,width,height,nb_read_frames", "-of", "json", result.mov,
  ], options)).streams[0];
  assert.deepEqual([probe.codec_name, probe.profile, probe.width, probe.height, probe.nb_read_frames],
    ["prores", "4444", 720, 1280, "36"]);
  const alpha = execFileSync(join(ffmpeg, "ffmpeg.exe"), [
    "-v", "error", "-i", result.mov, "-vf", "alphaextract,scale=90:160", "-pix_fmt", "gray", "-f", "rawvideo", "pipe:1",
  ], options);
  assert.ok(alpha.some((value) => value < 5) && alpha.some((value) => value > 80), "MOV alpha is not meaningful");
  console.log(JSON.stringify({ version, checks: ["real EXE with stripped PATH and fresh browser cache",
    "WebView2 UI and built-in demo", "36 ProRes 4444 frames with verified alpha"], evidence, mov: result.mov }));
} finally {
  browser?.disconnect();
  if (proc.pid && proc.exitCode === null) proc.kill();
}
