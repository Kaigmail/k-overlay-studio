#!/usr/bin/env node
/**
 * 导出透明动效层 · PNG 序列
 * 无头浏览器按成品帧号计算节目秒，等待该帧布局与素材后截图。
 * 用法: node scripts/export-frames.mjs <job.json>
 * job: { doc, fps, duration, base, compositionCam? }
 * compositionCam 是编辑台当前的主视频，null 表示未导入；旧 job 缺省回退到 doc.cam。
 */
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";
import { FFMPEG, FFPROBE } from "./media-binaries.mjs";
import { createPngStream } from "./png-stream.mjs";
import { orderedFrames, planParallelFrames } from "./parallel-frames.mjs";
import { createBlankFrameCapture } from "./blank-frame-cache.mjs";
import { findVideoFrameCache, invalidateVideoFrameCache, mergeVideoSpans, removeExpiredVideoFrameCaches, videoCacheIdentity, writeVideoFrameCache } from "./video-frame-cache.mjs";
import { tsImport } from "tsx/esm/api";

const { frameTime, resolveExport } = await tsImport("../src/overlay/export-preset.ts", import.meta.url);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");

const jobFile = process.argv[2];
if (!jobFile) {
  console.error("usage: node export-frames.mjs <job.json>");
  process.exit(1);
}
const job = JSON.parse(fs.readFileSync(jobFile, "utf8"));
const {
  doc = null, // 整份 overlay JSON
  scale = 1,
  speed = 1, // 动画速度倍率(与 Studio「动画速度」滑杆一致)
  videoScale = 1,
  compositionCam = doc?.cam,
  base = "http://localhost:5177",
  keepFrames = false, // true = 保留 PNG 中间目录
  stageOnly = false,
  parallelFrames = false,
  streamFrames = false, includeWebm = false,
} = job;

// 画布跟随编排(Kai fork · P1 双画布):doc.aspect = "9:16" → 1080×1920 竖屏,
// 缺省/其余 → 1920×1080 横屏(原版行为)。必须与页面侧一致(ExportView 里
// setStage(aspectOfDoc(doc))),否则 viewport 和页面画布尺寸对不上、成片拉伸。
if (typeof parallelFrames !== "boolean") throw new Error("并行渲染设置必须为布尔值。");
if (typeof includeWebm !== "boolean") throw new Error("附加 WebM 设置必须为布尔值。");
if (typeof streamFrames !== "boolean") throw new Error("边渲染边编码设置必须为布尔值。");
const parallel = job.deliveryUnit && parallelFrames
  ? { requested: true, workers: 1, reason: "独立交付尚未通过并行逐像素校验，已使用串行渲染" }
  : planParallelFrames(doc, parallelFrames);
const ffmpeg = spawnSync(FFMPEG, ["-version"], { encoding: "utf8" });
const hasFfmpeg = ffmpeg.status === 0;
const decoderVersion = ffmpeg.stdout?.split(/\r?\n/)[0];
const streaming = {
  requested: streamFrames,
  enabled: streamFrames && !keepFrames && hasFfmpeg,
  ...(streamFrames && keepFrames ? { reason: "保留 PNG 时使用先渲染再编码" } :
    streamFrames && !hasFfmpeg ? { reason: "缺少 FFmpeg" } : {}),
};
const settings = resolveExport(job);
const { stage: STAGE, fps: FPS, duration, rate, width, height } = settings;
const unit = job.deliveryUnit;
if (unit && (!Array.isArray(unit.cardIds) || !unit.cardIds.length ||
    !Number.isSafeInteger(unit.render.in) || !Number.isSafeInteger(unit.render.out) ||
    unit.render.in < 0 || unit.render.out > settings.frames || unit.render.in >= unit.render.out))
  throw new Error("无效的交付单元或渲染区间");
const totalFrames = unit ? unit.render.out - unit.render.in : settings.frames;
const FPS_ARG = rate.argument;
const resize = settings.resolution === "720p" ? `scale=${width}:${height}:flags=bicubic` : "";

// Use the same codecs, alpha treatment and color metadata for both inputs.
const encoderArgs = {
  MOV: [
    // 预乘 alpha(定案,勿再删)。剪映按**预乘**合成 ProRes 4444:
    // 它算的是 dst*(1-a) + c,而不是 dst*(1-a) + c*a。所以必须先把 RGB 乘上 alpha。
    //
    // 曾以"预乘会把半透明压暗一倍"为由去掉这行 —— 那次测法是错的:
    // 拿 MOV 的 RGB 通道直接叠黑底比亮度(120 vs 58),那测的是文件里的裸颜色,
    // 不是剪映合出来的画面;预乘后 RGB 本来就该变暗,合成时 alpha 不再乘第二遍才对得上。
    //
    // 用真成片回归验证(45s 整帧、按 alpha 分档比对预测值与实际像素):
    //   alpha 档     直通模型误差 / 预乘模型误差
    //   ≈全透明        16.58 / 1.78
    //   很淡           78.11 / 2.28
    //   半透明(玻璃)     8.08 / 0.90
    //   较实            4.93 / 2.97
    // 每一档都是预乘模型胜。不预乘的后果:全透明区的 RGB 是近白垃圾值,
    // 会被直接加进画面 —— 半透明羽化区因此会在成片里烧成一圈白边。
    "-vf", ["premultiply=inplace=1", resize].filter(Boolean).join(","),
    "-c:v", "prores_ks", "-profile:v", "4444", "-pix_fmt", "yuva444p10le", "-vendor", "apl0",
    // 色彩空间标记:不写的话 ffprobe 三项都是 unknown,剪映只能猜,
    // 猜错就整条偏色(导进剪映后整条颜色不对)。原片是 bt709,对齐它。
    "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-movflags", "+write_colr",
  ],
  WebM: [
    ...(resize ? ["-vf", resize] : []),
    "-c:v", "libvpx-vp9", "-pix_fmt", "yuva420p", "-b:v", "0", "-crf", "32",
    "-deadline", "good", "-cpu-used", "4", "-row-mt", "1", "-auto-alt-ref", "0",
  ],
};

// 开工前先看磁盘够不够:按 PNG 序列 + ProRes 成片的体积估,再留余量。
// 中途写满会得到一个"没有 moov 索引"的半截 MOV —— 剪映只会说"文件损坏",查不出原因。
// fs.statfsSync 三平台通用(旧实现用 df,Windows 上没这命令,静默返回 Infinity
// 等于保护失效)。查不到就放行,不为了一个预检卡住导出。
function freeBytes(dir) {
  try {
    const st = fs.statfsSync(dir);
    return st.bavail * st.bsize;
  } catch {
    return Infinity;
  }
}
const needBytes = duration * ((streaming.enabled ? 0 : 14) + 29 + (includeWebm ? 2 : 0)) * 1024 * 1024 + 2 * 1024 ** 3;
const gb = (n) => (n / 1024 ** 3).toFixed(1);

// 工作目录 exports/<名称>-<时间戳>/(PNG 序列等中间产物)
// 成品目录 exports/output/(给剪映用的 MOV/WebM 全部只放这里)
const stamp = new Date().toISOString().replace(/[-:T]/g, "").slice(0, 14) + "-" + randomUUID().slice(0, 8);
const name = "timeline";
const stageKey = typeof job.stageKey === "string" && /^[0-9a-f-]{36}$/.test(job.stageKey) ? job.stageKey : stamp;
const desktopWorkDir = stageOnly ? process.env.OVERLAY_DESKTOP_WORK : undefined;
const workDir = desktopWorkDir || path.join(ROOT, "exports");
const outDir = path.join(workDir, `${name}-${stamp}`);
const finalDir = path.join(workDir, stageOnly ? `.staged-${stageKey}` : "output");


// ---- 卡内视频预抽帧 ----
// 预抽素材为静态帧，截图前等待当前目标图像解码。
const VIDEO_RE = /\.(mp4|mov|webm|m4v)(\?|$)/i;

function localVideoFile(src) {
  let rel;
  try {
    rel = decodeURIComponent(src.split("?")[0]).replace(/^\//, "");
  } catch {
    return undefined;
  }
  const root = path.resolve(ROOT, "public");
  const file = path.resolve(root, rel);
  const relative = path.relative(root, file);
  if (!relative || relative.startsWith(".." + path.sep) || relative === ".." || path.isAbsolute(relative)) return undefined;
  return file;
}

function probeVideoDuration(file) {
  const probe = spawnSync(FFPROBE, [
    "-v", "error", "-show_entries", "format=duration",
    "-of", "default=noprint_wrappers=1:nokey=1", file,
  ], { encoding: "utf8" });
  return parseFloat(probe.stdout) || 0;
}

const cacheRoot = path.join(ROOT, "public", "_fxframes");
const pendingCaches = desktopWorkDir && path.join(desktopWorkDir, "pending-frame-caches");

function planVideoFrames(videoUses) {
  if (!videoUses.size) return [];
  if (!hasFfmpeg || spawnSync(FFPROBE, ["-version"], { stdio: "ignore" }).status !== 0) {
    throw new Error("卡内视频预抽帧需要 FFmpeg 和 FFprobe。请安装并加入 PATH 后重试。");
  }
  removeExpiredVideoFrameCaches(cacheRoot);
  return [...videoUses].flatMap(([src, uses]) => {
    const file = localVideoFile(src);
    if (!file || !fs.existsSync(file)) {
      console.log(`vid-frames: 找不到 ${src}`);
      return [];
    }
    const dur = probeVideoDuration(file);
    if (!(dur > 0)) return [];
    const required = uses ? mergeVideoSpans(uses.map(({ start, end, limit = dur }) => ({
      start: Math.min(start, dur, limit), end: Math.min(end, dur, limit),
    }))) : [{ start: 0, end: dur }];
    const ranges = mergeVideoSpans(required.map(({ start, end }) => ({
      start: Math.max(0, start - 0.5), end: Math.min(dur, end + 0.5),
    })));
    const identity = videoCacheIdentity(file, FPS_ARG, decoderVersion);
    return [{ src, file, dur, required, ranges, identity, cached: findVideoFrameCache(cacheRoot, identity, required) }];
  });
}

function decodeVideoFrames(file, dur, required, ranges, dir) {
  const logFile = path.join(dir, "decode.log");
  const fd = fs.openSync(logFile, "w");
  const full = ranges.length === 1 && ranges[0].start === 0 && ranges[0].end === dur;
  const keep = ranges.map(({ start, end }) => `between(t,${start.toFixed(9)},${end.toFixed(9)})`).join("+");
  const filter = (full ? "" : `select='${keep}',`) + "showinfo=checksum=0,scale=out_color_matrix=bt601";
  let result;
  try {
    result = spawnSync(FFMPEG, [
      "-y", "-hide_banner", "-nostats",
      ...(ranges.at(-1).end + 2 < dur ? ["-t", String(ranges.at(-1).end + 2)] : []),
      "-i", file, "-t", String(ranges.at(-1).end), "-map", "0:v:0",
      "-vf", filter, "-vsync", "0", "-q:v", "4", path.join(dir, "f_%05d.jpg"),
    ], { stdio: ["ignore", "ignore", fd] });
  } finally {
    fs.closeSync(fd);
  }
  const log = fs.readFileSync(logFile, "utf8");
  fs.rmSync(logFile);
  const base = log.match(/config in time_base: (\d+)\/(\d+)/);
  const count = fs.readdirSync(dir).filter(name => name.endsWith(".jpg")).length;
  const timestamps = base ? Array.from(log.matchAll(/ n:\s*\d+\s+pts:\s*(-?\d+)\s+pts_time:/g),
    ([, pts]) => Number(pts) * Number(base[1]) / Number(base[2])).slice(0, count) : [];
  if (result.status !== 0 || !count || timestamps.length !== count) return null;
  // A sparse section must include the predecessor. Never promise reuse inside
  // the leading padding before the first frame actually retained.
  const coverage = ranges.flatMap(({ start, end }) => {
    const first = timestamps.find(t => t >= start - 1e-9 && t <= end + 1e-9);
    if (first === undefined && !(start === 0 && end === dur)) return [];
    return [{ start: start === 0 ? 0 : first, end: end === dur ? dur : end - 1e-6 }];
  });
  if (!required.every(span => coverage.some(range => range.start <= span.start && range.end >= span.end))) return null;
  return { ranges, coverage, timestamps };
}

async function extractVideoFrames(plans, stats) {
  const manifest = {};
  for (const { src, file, dur, required, ranges, identity, cached } of plans) {
    const decode = (spans, dir) => {
      const frames = decodeVideoFrames(file, dur, required, spans, dir);
      if (videoCacheIdentity(file, FPS_ARG, decoderVersion) !== identity) {
        throw new Error(`导出期间视频素材已变更，请重新导出：${src}`);
      }
      return frames;
    };
    let entry = cached;
    let fallback = false;
    if (!entry) {
      console.log(`extracting video frames: ${src} (${ranges.map(({ start, end }) => `${start.toFixed(3)}–${end.toFixed(3)}s`).join(", ")})`);
      entry = await writeVideoFrameCache(cacheRoot, pendingCaches, identity, dir => decode(ranges, dir));
      if (!entry && (ranges.length > 1 || ranges[0].start > 0 || ranges[0].end < dur)) {
        fallback = true;
        checkDisk([{ ranges: [{ start: 0, end: dur }] }]);
        console.log(`vid-frames: 使用完整区间重试 ${src}`);
        entry = await writeVideoFrameCache(cacheRoot, pendingCaches, identity, dir =>
          decode([{ start: 0, end: dur }], dir));
      }
    }
    stats.push({ source: src, duration: dur, requested: required, ranges: entry?.ranges ?? ranges,
      cached: !!cached, frames: entry?.timestamps.length ?? 0, fallback });
    if (entry) manifest[src] = { dir: `/_fxframes/${entry.key}`, timestamps: entry.timestamps, dur };
  }
  return manifest;
}

// ---- 磁盘预检:放在抽帧清单算出来之后 ----
// 以前只算 PNG 序列 + ProRes 成片,**卡内视频抽的 JPEG 不在账里** —— 全局口播是按整条时长抽的,
// 20 分钟的口播在 30fps 下就是三万多张 JPEG(几个 GB),预检说「够」,抽到一半盘满了。
// 按每帧 200KB 估(1080p、-q:v 4 的典型量级),宁可高估。
function checkDisk(plans) {
  const frameBytes = plans.filter(plan => !plan.cached).reduce((bytes, { ranges }) =>
    bytes + ranges.reduce((seconds, { start, end }) => seconds + end - start, 0) * Math.max(FPS, 60) * 200 * 1024, 0);
  const needTotal = needBytes + frameBytes;
  const freeNow = freeBytes(ROOT);
  if (freeNow >= needTotal) return;
  throw new Error(
    `磁盘空间不够:还剩 ${gb(freeNow)}GB,这条 ${Math.round(duration)}s 的片子` +
      `大约需要 ${gb(needTotal)}GB(${streaming.enabled ? "" : "PNG 序列 + "}ProRes 成片` +
      (frameBytes ? ` + 卡内视频抽帧 ${gb(frameBytes)}GB` : "") +
      ` + 余量)。\n` +
      `先腾地方再导 —— exports/ 里除 output 外的目录都是 PNG 中间产物,成片出来后可以整个删;` +
      `public/_fxframes/ 是视频抽帧缓存,也可以整个删。`,
  );
}

// 整份编排不放 URL:中文转码后网址会超过服务器 16KB 上限(HTTP 431),
// 改在 page.goto 前用 evaluateOnNewDocument 注入 window.__EXPORT_DOC
const url = `${base}/?export=1&fx=${scale}&spd=${speed}&videoScale=${encodeURIComponent(videoScale)}`;

const LAUNCH_OPTS = {
  headless: "new",
  pipe: true,
  protocolTimeout: 35_000,
  args: [
    "--force-color-profile=srgb", "--disable-gpu",
    ...(path.basename(process.env.PUPPETEER_EXECUTABLE_PATH ?? "").toLowerCase() === "msedge.exe"
      ? ["--edge-skip-compat-layer-relaunch"] : []),
    ...(process.argv.includes("--no-sandbox") ? ["--no-sandbox", "--disable-dev-shm-usage"] : []),
    "--disable-background-timer-throttling",
    ...(parallel.workers > 1 ? ["--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows"] : []),
    "--disable-lcd-text",
  ],
};

// Chromium 未安装时提示运行仓库支持的安装命令。
let browser;
// 渲染循环跑完才置 true:catch 里靠它区分「渲染到一半崩了」(PNG 是半成品,删)
// 和「渲染完了、合成失败」(PNG 是几分钟的成果,留着可手动重合成)。
let framesDone = false;
let pngStream;
const streamPublications = [];
try {
  browser = await puppeteer.launch(LAUNCH_OPTS);
} catch (err) {
  if (stageOnly) fs.rmSync(finalDir, { recursive: true, force: true });
  if (!keepFrames) fs.rmSync(outDir, { recursive: true, force: true });
  if (!/executablePath|Could not find/i.test(String(err?.message))) throw err;
  console.error(
    "\n【导出失败原因】渲染器(Chromium)没装好,导不了。\n" +
      "在项目文件夹里运行这一条,然后重新导出:\n" +
      "  npx puppeteer browsers install chrome\n",
  );
  process.exit(1);
}

try {
  async function openRenderPage(context) {
    const page = await context.newPage();

    await page.setViewport({ width: STAGE.w, height: STAGE.h, deviceScaleFactor: 1 });
    const client = await page.createCDPSession();

    // 记录页面里的 JS 报错,失败时给出人话原因
    const pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(String(e).split("\n")[0]));

    // 页面底色透明(截图 omitBackground 的前提)
    await client.send("Emulation.setDefaultBackgroundColorOverride", {
      color: { r: 0, g: 0, b: 0, a: 0 },
    });

    // 整份编排在页面脚本运行前注入(见上面 url 处注释)
    await page.evaluateOnNewDocument((s, cam, ids, plate) => {
      window.__FOCUS_PLATE = plate;
      window.__DELIVERY_IDS = ids;
      window.__EXPORT_DOC = s;
      window.__COMPOSITION_CAM = cam;
    }, JSON.stringify(doc), unit ? null : compositionCam ?? null, unit?.cardIds, unit?.mode==="hybrid");
    // 页面收到首帧前保持透明。
    const loadTimeout = unit ? 90000 : 30000;
    await page.goto(url, { waitUntil: "networkidle0", timeout: loadTimeout }).catch((e) => {
      throw new Error(
        `导出页面加载失败（限时 ${loadTimeout / 1000} 秒），请检查依赖及素材。${String(e).split("\n")[0]}`,
      );
    });

    // TimelineExport 挂载后才有 __setExportT;
    // 没有 = 编排解析失败(页面上会显示红字原因)或页面 JS 崩溃
    await page
      .waitForFunction("typeof window.__setExportT === 'function' && typeof window.__seekVideos === 'function' && typeof window.__getCompositionSegments === 'function' && typeof window.__collectVideoUses === 'function'", { timeout: 15000 })
      .catch(async () => {
        const hint = await page
          .evaluate(() => (document.body.innerText || "").trim().slice(0, 200))
          .catch(() => "");
        throw new Error(
          `导出页面未就绪:${hint || pageErrors[0] || "页面白屏(JS 报错)"}`,
        );
      });

    return page;
  }

  let page = await openRenderPage(browser.defaultBrowserContext());
  const statCards = (doc?.cards ?? []).filter(c => c.kind === "stat-proof" && (!unit || unit.cardIds.includes(c.id)) &&
    c.start < duration && c.end > 0 && (c.params?.kicker || c.params?.kickerZh));
  if (statCards.length) {
    for (const card of statCards) {
      const t = (Math.max(0, card.start) + Math.min(duration, card.end))/2;
      const overflow = await page.evaluate(async ({id,t}) => {
        window.__setExportT(t);
        await document.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        window.__setExportT(t + 0.000001);
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
        const root = document.querySelector(`[data-card-id="${CSS.escape(id)}"] .spfx`);
        const title = root?.querySelector("[data-stat-proof-title]");
        if (!title) return false;
        const content = title.parentElement.getBoundingClientRect();
        const board = title.closest('[data-fx-role="group"]').getBoundingClientRect();
        const reading = root.querySelector('[data-fx-role="reading"]').getBoundingClientRect();
        const glyphs = [...title.querySelectorAll("span")].filter(s => s.textContent).map(s => s.getBoundingClientRect());
        const stage = document.querySelector(".stage.is-export").getBoundingClientRect();
        return title.children.length > 8 || glyphs.some(g => g.right > content.right + 1 || g.left < content.left - 1 || g.bottom > reading.top + 1) ||
          board.height > stage.height || glyphs.some(g => g.height > board.height);
      }, {id:card.id,t});
      if (overflow) throw new Error(`StatProof (${card.id}): \u6807\u9898\u8d85\u8fc7\u516b\u884c\u6216\u8d85\u51fa\u5e95\u677f\u6216\u753b\u5e03\uff0c\u8bf7\u7f29\u77ed\u6807\u9898\u6216\u8c03\u6574\u5361\u7247\u5e03\u5c40\u540e\u91cd\u8bd5\u5bfc\u51fa\u3002`);
    }
    await page.close();
    page = await openRenderPage(browser.defaultBrowserContext());
  }
  const compositionSegments = unit ? [] : await page.evaluate((frames, rate) => window.__getCompositionSegments(frames, rate), totalFrames, rate);
  const formatSpan = ({ start, end }) => `${start.toFixed(3)}–${end.toFixed(3)} 秒`;
  const videoUses = new Map(await page.evaluate(seconds => window.__collectVideoUses(seconds), duration));
  const cam = typeof compositionCam === "string" ? compositionCam : "";
  const compositionLabel = `跟随卡片构图口播「${cam || "未设置"}」（${compositionSegments.map(formatSpan).join("、")}）`;
  if (compositionSegments.length) {
    const file = cam && localVideoFile(cam);
    if (!file || !fs.existsSync(file)) throw new Error(`${compositionLabel}找不到素材，请重新导入口播视频后重试。`);
    if (videoUses.get(cam) !== null) videoUses.set(cam, [...(videoUses.get(cam) ?? []), ...compositionSegments]);
  }
  const videoPlans = planVideoFrames(videoUses);
  const videoStats = [];
  checkDisk(videoPlans);
  const extractedAt = performance.now();
  const vidFrames = await extractVideoFrames(videoPlans, videoStats);
  const extractionMs = Math.round(performance.now() - extractedAt);
  if (compositionSegments.length && !vidFrames[cam]?.timestamps.length) {
    throw new Error(`${compositionLabel}无法读取或抽帧，请检查素材后重试。`);
  }
  // A separate browser context avoids Puppeteer's screenshot lock across render pages.
  const pages = [page];
  if (parallel.workers === 2) {
    const context = await browser.createBrowserContext();
    pages.push(await openRenderPage(context));
  }
  await Promise.all(pages.map(worker => worker.evaluate(manifest => { window.__VID_FRAMES = manifest; }, vidFrames)));
  fs.mkdirSync(outDir, { recursive: true });
  fs.mkdirSync(finalDir, { recursive: true });

  const frameStats = { captured: 0, reused: 0 };
  const renderers = pages.map(worker => {
    let captureFrame = createBlankFrameCapture(frameStats);
    let previous = -1;
    return async index => {
      if (index !== previous + 1) captureFrame = createBlankFrameCapture(frameStats);
      previous = index;
      const time = frameTime(index + (unit?.render.in ?? 0), rate);
      try {
        const empty = await worker.evaluate(sec => {
          window.__setExportT(sec);
          const stage = document.querySelector(".stage.is-export");
          const layout = stage?.firstElementChild;
          return stage?.childNodes.length === 1 && layout?.classList.contains("overlay-layout") &&
            !layout.childNodes.length && !document.getAnimations().length;
        }, time);
        return await captureFrame(empty, async () => {
          const videoFailure = await worker.evaluate(async sec => {
            const images = Array.from(document.querySelectorAll(".stage img[src]:not([data-fx-vidimg])"));
            // Puppeteer 抛出的异常不保留页面 Error 上的自定义字段。
            const video = window.__seekVideos(sec).catch(error => {
              if (!error?.mediaDir) throw error;
              return { message: error.message, mediaDir: error.mediaDir };
            });
            const [failure] = await Promise.all([
              video,
              document.fonts.ready,
              ...images.filter(image => !image.complete).map(image => image.decode().catch(() => {})),
            ]);
            if (failure) return failure;
            // 给素材及字体触发的重新布局、ResizeObserver 落位留一轮提交。
            await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
          }, time);
          if (videoFailure) {
            const media = Object.values(vidFrames).find(entry => entry.dir === videoFailure.mediaDir);
            let message = videoFailure.message;
            if (media) {
              try {
                invalidateVideoFrameCache(cacheRoot, path.posix.basename(media.dir));
                message += "。已标记该素材的抽帧缓存，下次导出将重新抽帧。";
              } catch (error) {
                console.error(`无法标记抽帧缓存失效：${media.dir} (${error.message})`);
              }
            }
            throw new Error(message);
          }
          if (unit) await worker.evaluate(() => {
            if ([...document.querySelectorAll(".stage img[src]")].some(img => !img.naturalWidth))
              throw new Error("交付画面存在解码失败的素材");
            if ([...document.fonts].some(font => font.status === "error")) throw new Error("字体加载失败");
          });
          return worker.screenshot({ omitBackground: true, captureBeyondViewport: false });
        });
      } catch (error) {
        throw new Error(`第 ${index + 1} 帧渲染失败：${error.message}`, { cause: error });
      }
    };
  });
  if (parallel.requested) console.log(`parallel render: ${parallel.workers} page(s)${parallel.reason ? `，${parallel.reason}` : ""}`);
  if (streaming.requested) console.log(streaming.enabled ? (includeWebm ? "stream encoding: MOV + WebM" : "stream encoding: MOV") : `stream encoding: ${streaming.reason}`);
  const streamFiles = streaming.enabled ? {
    mov: path.join(outDir, `${name}-${stamp}.mov`),
    webm: includeWebm && path.join(outDir, `${name}-${stamp}.webm`),
  } : null;
  if (streamFiles) {
    pngStream = createPngStream({ fps: FPS_ARG, frames: totalFrames, formats: {
      MOV: [...encoderArgs.MOV, streamFiles.mov],
      ...(includeWebm ? { WebM: [...encoderArgs.WebM, streamFiles.webm] } : {}),
    } });
  }
  console.log(`rendering frames: ${totalFrames}`);
  const renderStartedAt = performance.now();
  for await (const [index, png] of orderedFrames(renderers, totalFrames)) {
    if (pngStream) await pngStream.write(png);
    else fs.writeFileSync(path.join(outDir, `frame_${String(index).padStart(6, "0")}.png`), png);
    if ((index + 1) % 30 === 0 || index + 1 === totalFrames) {
      console.log(`progress ${index + 1}/${totalFrames}`);
    }
  }
  const renderingMs = Math.round(performance.now() - renderStartedAt);

  framesDone = true;

  // 烤入人物的时间段(导出页按「卡有没有 camSrc 控件」算好挂在 window 上)。
  // 趁浏览器还开着取出来,后面写进「合成说明」。
  const camSegs = await page.evaluate(() => window.__CAM_SEGMENTS ?? []).catch(() => []);

  // ---- PNG 序列 → 自动合成透明视频(需要本机 ffmpeg;没有则跳过,只留 PNG) ----
  const result = {
    ok: true, dir: outDir, frames: totalFrames, fps: FPS, rate: FPS_ARG, width, height,
    mov: null, webm: null, optimizations: { blankFrames: frameStats, videoFrames: videoStats, extractionMs, renderingMs, parallel, streaming }, ...(stageOnly ? { stageDir: finalDir } : {}),
  };
  const encodeStartedAt = performance.now();
  if (pngStream) {
    console.log("composing MOV: draining PNG stream...");
    result.webmWarning = await pngStream.finish();
    result.mov = streamFiles.mov;
    if (includeWebm && !result.webmWarning) result.webm = streamFiles.webm;
    else if (streamFiles.webm) fs.rmSync(streamFiles.webm, { force: true });
  } else if (hasFfmpeg) {
    const seq = path.join(outDir, "frame_%06d.png");
    const seqArgs = ["-y", "-framerate", FPS_ARG, "-start_number", "0", "-i", seq];
    console.log("composing MOV (ProRes 4444 alpha)...");
    const mov = path.join(finalDir, `${name}-${stamp}.mov`);
    const r1 = spawnSync(FFMPEG, ["-hide_banner", "-loglevel", "error", ...seqArgs, ...encoderArgs.MOV, mov], { encoding: "utf8", maxBuffer: 1024 * 1024 });
    if (r1.status === 0 && fs.existsSync(mov)) {
      result.mov = mov;
    } else {
      // 失败多半是写到一半磁盘满了:半截 MOV 没有 moov 索引,留着只会被误当成成片
      fs.rmSync(mov, { force: true });
      result.ok = false;
      result.error = `MOV 合成失败(磁盘还剩 ${gb(freeBytes(ROOT))}GB),半截文件已删除`;
      console.error(`\n【导出失败原因】${result.error}`, (r1.stderr || r1.error?.message || "").trim().slice(-1200));
    }
    if (includeWebm && result.mov) {
      console.log("composing WebM (VP9 alpha)...");
      const webm = path.join(finalDir, `${name}-${stamp}.webm`);
      const r2 = spawnSync(FFMPEG, ["-hide_banner", "-loglevel", "error", ...seqArgs, ...encoderArgs.WebM, webm], { encoding: "utf8", maxBuffer: 1024 * 1024 });
      if (r2.status === 0 && fs.existsSync(webm)) result.webm = webm;
      else {
        fs.rmSync(webm, { force: true });
        result.webmWarning = "WebM 合成失败，MOV 已保留。";
        console.error(result.webmWarning, (r2.stderr || r2.error?.message || "").trim().slice(-1200));
      }
    }
  } else {
    console.log("ffmpeg not found — skip video composing, PNG sequence only");
    if (job.preset !== undefined || job.destinationId) {
      result.ok = false;
      result.error = `FFmpeg 无法启动（${ffmpeg.error?.code ?? ffmpeg.status ?? ffmpeg.signal ?? "未知错误"}），当前仅生成 PNG 帧。`;
    }
  }

  result.optimizations.encodingMs = Math.round(performance.now() - encodeStartedAt);

  // ---- 音效烤入:按每张卡的出现时刻把音效混成音轨,直接封进 MOV ----
  // 每卡可用参数 sfx 覆盖:留空 = 按类型自动;"none" = 静音;其余 = public/sfx/<名>.mp3
  // public/sfx/ 里没放同名文件时,退回随仓库附带的 CC0 默认音效(public/sfx-default/)
  if (!unit && doc?.cards?.length && result.mov && hasFfmpeg) {
    const SFX_DIR = path.join(ROOT, "public", "sfx");
    const SFX_DEFAULT_DIR = path.join(ROOT, "public", "sfx-default");
    const KIND_SFX = {
      // 计数/数据 → 数字上升
      "stat-proof": "rise", odometer: "rise", "ring-metric": "rise", "rank-bars": "rise",
      "growth-curve": "rise",
      // 对撞 → 重击
      "versus-card": "impact",
      // 满屏运镜 → 嗖
      "focus-card": "whoosh",
      // 截图标注 → 快门
      "ui-callout": "shutter",
      // 打字/代码
      "terminal-3d": "type", "type-shift": "type",
      // 结构/步骤/清单/名牌
      "chapter-bar": "chime", checklist: "ding", "step-timeline": "click", "entity-chips": "click",
      // 常驻字幕层不配音效
      "caption-track": null,
    };
    const DEFAULT_SFX = "pop-light";
    const points = doc.cards
      .map((c) => {
        const chosen = c.params?.sfx === "none"
          ? null
          : (c.params?.sfx || (c.kind in KIND_SFX ? KIND_SFX[c.kind] : DEFAULT_SFX));
        if (!chosen) return null;
        const own = path.join(SFX_DIR, `${chosen}.mp3`);
        const file = fs.existsSync(own) ? own : path.join(SFX_DEFAULT_DIR, `${chosen}.mp3`);
        if (!fs.existsSync(file)) return null;
        return { t: c.start, file, sfx: chosen, kind: c.kind };
      })
      .filter(Boolean)
      .sort((a, b) => a.t - b.t);
    if (points.length) {
      console.log(`baking ${points.length} sfx into MOV...`);
      // 1) 静音底轨(定全长)+ 每个音效裁 3.2s 渐出、延迟到卡片出现时刻,混成一条音轨
      const mixFile = path.join(outDir, "sfx-mix.m4a");
      const args = ["-y", "-f", "lavfi", "-t", String(duration), "-i", "anullsrc=r=44100:cl=stereo"];
      for (const p of points) args.push("-i", p.file);
      const ms = (t) => Math.max(0, Math.round(t * 1000));
      const chains = points.map(
        (p, i) =>
          `[${i + 1}]atrim=0:3.2,afade=t=out:st=2.7:d=0.5,volume=0.8,adelay=${ms(p.t)}|${ms(p.t)}[s${i}]`,
      );
      const mixIn = points.map((_, i) => `[s${i}]`).join("");
      args.push(
        "-filter_complex",
        `${chains.join(";")};[0]${mixIn}amix=inputs=${points.length + 1}:duration=first:normalize=0[out]`,
        "-map", "[out]", "-c:a", "aac", "-b:a", "192k", mixFile,
      );
      const rMix = spawnSync(FFMPEG, args, { stdio: "ignore" });
      // 2) 音轨封进 MOV(视频流原样拷贝,不重编码)
      if (rMix.status === 0 && fs.existsSync(mixFile)) {
        const tmp = result.mov.replace(/\.mov$/, "-audio.mov");
        const rMux = spawnSync(
          FFMPEG,
          ["-y", "-i", result.mov, "-i", mixFile,
            // 音轨转 PCM 再封进 MOV。剪映读 .mov 里的 AAC 不稳:有一次导出
            // 音轨齐全(40 个点、max 0dB)但剪映里就是没声音,转成 pcm_s16le 后立刻正常。
            // AAC 也不是每次都出问题,
            // 所以这不是必现问题 —— 但 PCM 是 MOV 的通用选择,只多约 30MB,直接默认给它。
            "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "pcm_s16le",
            "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709", "-movflags", "+write_colr", tmp],
          { stdio: "ignore" },
        );
        if (rMux.status === 0 && fs.existsSync(tmp)) {
          fs.renameSync(tmp, result.mov);
          result.sfxBaked = points.length;
          console.log(`sfx baked: ${points.length} points`);
        }
      }
      // 3) 清单:记录烤了什么(想换音效:选中卡片 → 「音效」下拉 → 重导)
      if (!result.sfxBaked) {
        result.ok = false;
        result.error = [result.error, "音效混合或封装失败，MOV 未包含计划音效。"].filter(Boolean).join(" ");
      }
      const fmt = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;
      const sheet = [
        `音效清单 · ${name}-${stamp}（${result.sfxBaked ? "已混入 MOV" : "混音失败，供重试核对"}）`,
        "想调整:回 Studio 选中卡片 → 节奏组「音效」下拉换一个(选中即试听)或选「无音效」,重新导出。",
        "整条音效轨的音量在剪映里对 MOV 轨道统一调(建议比人声低,约 -12~-18dB)。",
        "",
        ...points.map((p) => `${fmt(p.t)}  ${p.kind.padEnd(14)}  ${p.sfx}`),
      ].join("\n");
      const sheetPath = path.join(streamFiles ? outDir : finalDir, `${name}-${stamp}-音效清单.txt`);
      fs.writeFileSync(sheetPath, sheet, "utf8");
      result.sfxSheet = sheetPath;
    }
  }

  if (streamFiles && result.ok) {
    for (const format of ["mov", "webm", "sfxSheet"]) {
      if (!result[format]) continue;
      const final = path.join(finalDir, path.basename(result[format]));
      fs.renameSync(result[format], final);
      streamPublications.push(final);
      result[format] = final;
    }
  } else if (streamFiles) {
    throw new Error(result.error || "流式导出未完成。");
  }

  // 合成说明区分自带遮挡底板的构图与既有运镜，避免误切口播底轨。
  if (!unit && (camSegs.length || compositionSegments.length) && result.mov) {
    const fmt2 = (t) => `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}`;
    const note = [
      `合成说明 · ${name}-${stamp}`,
      "",
      ...(compositionSegments.length ? [
        "跟随卡片构图已覆盖下层原人物。将 MOV 从同一时间起点叠在原片上，保留原片的声音。",
        ...compositionSegments.map((segment) => `  ${formatSpan(segment)}   跟随卡片构图`),
        "",
      ] : []),
      ...(camSegs.length ? [
        "既有运镜区间如出现两层人物，请遮住原始口播画面并保留声音。",
        ...camSegs.map((s) => `  ${fmt2(s.start)} — ${fmt2(s.end)}   ${s.kind}`),
        "",
      ] : []),
    ].join("\n");
    const notePath = path.join(finalDir, `${name}-${stamp}-合成说明.txt`);
    fs.writeFileSync(notePath, note, "utf8");
    result.camNote = notePath;
  }

  // ---- 清理 PNG 中间目录:成片(MOV)到手后这几 GB 就没用了,默认删除 ----
  // 合成失败或没装 ffmpeg 时保留:PNG 是几分钟渲染的成果,留着可手动重合成。
  if (result.mov && !keepFrames) {
    fs.rmSync(outDir, { recursive: true, force: true });
    result.dir = null;
    console.log("cleaned PNG frames dir");
  }

  console.log(JSON.stringify(result));
} catch (e) {
  await pngStream?.abort();
  for (const file of streamPublications) fs.rmSync(file, { force: true });
  if (stageOnly) fs.rmSync(finalDir, { recursive: true, force: true });
  // 渲染到一半崩了:半成品 PNG 没用,别留几个 G 在 exports/ 里(界面上只会说「导出失败」,
  // 用户不知道还有这么一堆)。渲染完了才崩(合成阶段)的 PNG 是完整的,照旧保留。
  if ((streaming.enabled || !framesDone) && !keepFrames && fs.existsSync(outDir)) {
    fs.rmSync(outDir, { recursive: true, force: true });
    console.error("导出未完成，已清理本次中间文件。");
  }
  // 人话原因放在 stderr 结尾(接口取尾部展示给用户)
  console.error(String(e?.stack ?? e));
  console.error(`\n【导出失败原因】${String(e?.message ?? e).split("\n")[0]}`);
  process.exitCode = 1;
} finally {
  // 假死的渲染器连 close 都可能不回:给 10 秒,不回就直接杀进程,别让「收尾」再挂一次。
  let closeDeadline;
  try {
    await Promise.race([
      browser.close().catch(() => {}),
      new Promise(resolve => { closeDeadline = setTimeout(resolve, 10_000); }),
    ]);
  } finally {
    clearTimeout(closeDeadline);
    try { browser.process()?.kill("SIGKILL"); } catch { /* 已经退出了 */ }
  }
}
