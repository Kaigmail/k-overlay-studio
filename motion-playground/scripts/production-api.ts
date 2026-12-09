import { randomUUID, createHash } from "node:crypto";
import { readSkillSettings, setSkillPreferenceSync } from "./skill-settings.mjs";
import fs from "node:fs/promises";
import { constants } from "node:fs";
import type { IncomingMessage } from "node:http";
import os from "node:os";
import path from "node:path";
import type { Plugin } from "vite";
import { parseSrt } from "../src/overlay/srt.ts";
import type { Production, Subtitle } from "../src/overlay/production.ts";

const WORD = "Word";
const AGENT = "Projects/overlay-studio/agent/overlay.json";
const EDITED = "Projects/overlay-studio/edited";
const BROLL = "Video/B-roll";
const IMPORT_PREFIX = "overlay-srt-";
const sha256 = (bytes: Buffer) => createHash("sha256").update(bytes).digest("hex");
const errorCode = (error: unknown) => (error as NodeJS.ErrnoException).code;

async function productionRoot(input: unknown) {
  if (typeof input !== "string" || !path.isAbsolute(input)) {
    throw new Error("请输入本期制作目录的完整路径。");
  }
  const root = await fs.realpath(input);
  if (!(await fs.stat(root)).isDirectory()) throw new Error("所选路径不是目录。");
  return root;
}

// 逐级检查子目录，避免链接或 Windows 目录联接将读写重定向到本期目录外。
async function childDirectory(root: string, relative: string, create = false) {
  let current = root;
  for (const name of relative.split("/")) {
    current = path.join(current, name);
    if (create) {
      await fs.mkdir(current).catch((error) => {
        if (errorCode(error) !== "EEXIST") throw error;
      });
    }
    const entry = await fs.lstat(current);
    if (!entry.isDirectory() || entry.isSymbolicLink()) {
      throw new Error(`请检查本期目录中的 ${relative}，这里需要一个普通文件夹。`);
    }
  }
  return current;
}

const MAX_LOCAL_JSON = 16 * 1024 * 1024;

async function readBounded(file: string, label: string, cap = MAX_LOCAL_JSON) {
  const entry = await fs.lstat(file);
  if (!entry.isFile() || entry.isSymbolicLink()) throw new Error(`无法读取 ${label}`);
  const handle = await fs.open(file, "r");
  try {
    const before = await handle.stat();
    if (!before.isFile() || before.dev !== entry.dev || before.ino !== entry.ino)
      throw new Error(`文件已变化，请重试：${label}`);
    if (before.size > cap) throw new Error(`文件太大：${label}`);
    const bytes = Buffer.allocUnsafe(before.size + 1);
    let total = 0;
    while (total < bytes.length) {
      const {bytesRead} = await handle.read(bytes, total, bytes.length - total, total);
      if (!bytesRead) break;
      total += bytesRead;
    }
    const after = await handle.stat();
    if (total > cap) throw new Error(`文件太大：${label}`);
    if (total !== before.size || after.size !== before.size || after.mtimeMs !== before.mtimeMs)
      throw new Error(`文件已变化，请重试：${label}`);
    return bytes.subarray(0, total);
  } finally {
    await handle.close();
  }
}

async function readFile(root: string, relative: string) {
  const parts = relative.split("/");
  const name = parts.pop()!;
  const directory = parts.length ? await childDirectory(root, parts.join("/")) : root;
  return readBounded(path.join(directory, name), relative);
}

function subtitlePath(relative: unknown): string {
  if (typeof relative !== "string" || !/^Word\/[^/\\:\0]+\.srt$/i.test(relative)) {
    throw new Error("请选择 Word 文件夹中的 SRT 字幕。");
  }
  return relative;
}

function subtitleLines(bytes: Buffer) {
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le"
    : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : "utf-8";
  return parseSrt(new TextDecoder(encoding).decode(bytes)).filter(({ start, end }) => end > start);
}

async function readSubtitle(root: string, relative: string) {
  return describeSubtitle(await readFile(root, relative), path.join(root, relative), relative);
}

export function describeSubtitle(bytes: Buffer, file: string, relative: string) {
  const lines = subtitleLines(bytes);
  if (!lines.length) return null;
  const subtitle: Subtitle = {
    name: path.basename(relative),
    path: file,
    relative,
    sha256: sha256(bytes),
    count: lines.length,
    start: lines[0].start,
    end: lines.reduce((end, line) => Math.max(end, line.end), 0),
  };
  return { subtitle, lines };
}

async function inspect(root: string, repo: string): Promise<Production> {
  const subtitles: Subtitle[] = [];
  try {
    const word = await childDirectory(root, WORD);
    const files = await fs.readdir(word, { withFileTypes: true });
    for (const file of files.sort((a, b) => a.name.localeCompare(b.name))) {
      if (!file.isFile() || !/\.srt$/i.test(file.name) || file.name.includes(":")) continue;
      const result = await readSubtitle(root, `Word/${file.name}`);
      if (result) subtitles.push(result.subtitle);
    }
  } catch (error) {
    if (errorCode(error) !== "ENOENT") throw error;
  }
  const skill = path.join(repo, ".claude/skills/overlay-fx-generator");
  const rules = await Promise.all(
    ["SKILL.md", "我的偏好.default.md", "我的偏好.md", "经验规则.md"].map(async (name) => {
      const file = path.join(skill, name);
      return await fs.stat(file).then(() => file, () => null);
    }),
  );
  return {
    root, name: path.basename(root) || root, subtitles,
    agent: path.join(root, AGENT), edited: path.join(root, EDITED), broll: path.join(root, BROLL),
    rules: rules.filter((file) => file !== null),
  };
}

export async function importSubtitleBytes(name: unknown, bytes: Buffer, repo: string) {
  if (typeof name !== "string" || !/^[^<>:"/\\|?*\u0000-\u001f]+\.srt$/i.test(name)
    || /^(?:CON|PRN|AUX|NUL|COM[1-9¹²³]|LPT[1-9¹²³])\./i.test(name)) {
    throw new Error("请选择有效的 SRT 文件名。");
  }
  if (bytes.length > 10 * 1024 * 1024) throw new Error("SRT 文件不能超过 10 MB。");
  if (!subtitleLines(bytes).length) throw new Error("选中的 SRT 没有有效的字幕条目。");
  const root = await fs.mkdtemp(path.join(await fs.realpath(os.tmpdir()), IMPORT_PREFIX));
  const word = await childDirectory(root, WORD, true);
  await fs.writeFile(path.join(word, name), bytes, { flag: "wx" });
  return { ...await inspect(root, repo), temporary: true };
}

async function importedSubtitleRoot(input: unknown) {
  const root = await productionRoot(input);
  if (path.dirname(root) !== await fs.realpath(os.tmpdir()) || !path.basename(root).startsWith(IMPORT_PREFIX)) {
    throw new Error("找不到临时字幕，请重新选择 SRT。");
  }
  return root;
}

export function localRequest(req: IncomingMessage, requireJson = true) {
  const host = req.headers.host || "";
  const origin = req.headers.origin;
  return /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host)
    && (!origin || origin === `http://${host}`)
    && /^(127\.0\.0\.1|::1|::ffff:127\.0\.0\.1)$/.test(req.socket.remoteAddress || "")
    && (!requireJson || req.headers["content-type"]?.split(";")[0] === "application/json");
}

function outputStem(root: string, subtitle: unknown) {
  const name = subtitle == null ? path.basename(root) : path.basename(subtitlePath(subtitle)).slice(0, -4);
  return (name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, "_").slice(0, 120).trim() || "本期") + "-动效";
}

// 先写完整临时文件，再独占发布。对不支持硬链接的文件系统保留独占复制。
export async function saveOverlayJson(directory: string, stem: string, doc: { version?: unknown; cards?: unknown } | null) {
  if (doc?.version !== 1 || !Array.isArray(doc.cards)) throw new Error("当前编排格式无效。");
  return publish(directory, stem + "编排", ".json", (file) =>
    fs.writeFile(file, JSON.stringify(doc, null, 2), { flag: "wx" }));
}

async function publish(directory: string, stem: string, extension: string, stage: (file: string) => Promise<void>) {
  const draft = path.join(directory, `.${randomUUID()}.part`);
  try {
    await stage(draft);
    let useLink = true;
    for (let i = 1; ; i++) {
      const file = path.join(directory, `${stem}${i === 1 ? "" : `-${i}`}${extension}`);
      try {
        if (useLink) {
          try {
            await fs.link(draft, file);
            return file;
          } catch (error) {
            const code = errorCode(error);
            if (!code || !["ENOSYS", "ENOTSUP", "EOPNOTSUPP", "EPERM", "EXDEV"].includes(code)) throw error;
            useLink = false;
          }
        }
        await fs.copyFile(draft, file, constants.COPYFILE_EXCL);
        return file;
      } catch (error) {
        if (errorCode(error) !== "EEXIST") throw error;
      }
    }
  } finally {
    await fs.rm(draft, { force: true }).catch(() => {});
  }
}

const exportSuffix = {
  mov: ".mov", webm: ".webm", sfxSheet: "-音效清单.txt", camNote: "-合成说明.txt",
} as const;
type ExportFile = keyof typeof exportSuffix;
export type RenderedExport = Partial<Record<ExportFile, string | null>> & {
  ok: boolean;
  error?: string;
  webmWarning?: string;
  stageDir?: string;
  dir: string | null;
};

export async function publishExport(
  files: RenderedExport,
  directory: string,
  verifyDirectory: () => Promise<void>,
  includeWebm = false,
) {
  const results: Partial<Record<ExportFile, { path?: string; error?: string }>> = {};
  const source = files.mov || files.webm;
  let stem = source ? path.parse(source).name : "";
  for (const key of Object.keys(exportSuffix) as ExportFile[]) {
    if (key === "webm" && !includeWebm) continue;
    const file = files[key];
    if (!file) {
      if (key === "mov" || key === "webm") results[key] = { error: "编码未生成此格式。" };
      continue;
    }
    try {
      await verifyDirectory();
      const dest = await publish(directory, stem, exportSuffix[key], async (draft) => {
        await fs.copyFile(file, draft, constants.COPYFILE_EXCL);
        await verifyDirectory();
      });
      results[key] = { path: dest };
      if (key === "mov") stem = path.parse(dest).name;
    } catch (error) {
      results[key] = { error: error instanceof Error ? error.message : String(error) };
    }
  }
  return results;
}

type Delivery = { root: string; stem: string; mov: string };
const pending = new Map<string, Delivery>();

export async function deliveryTarget(input: { root?: unknown; subtitle?: unknown }) {
  const root = await productionRoot(input.root);
  return { root, stem: outputStem(root, input.subtitle) };
}

async function deliver({ root, stem, mov }: Delivery) {
  if (await fs.realpath(root) !== root) throw new Error("制作目录已变更，请重新导出。");
  const directory = await childDirectory(root, BROLL, true);
  if (await fs.realpath(path.dirname(mov)) === await fs.realpath(directory)) return mov;
  return publish(directory, stem, ".mov", (file) => fs.copyFile(mov, file, constants.COPYFILE_EXCL));
}

export async function deliverMov(mov: string, target: Omit<Delivery, "mov">) {
  const delivery = { ...target, mov };
  try {
    return { delivered: await deliver(delivery) };
  } catch (error) {
    const retry = randomUUID();
    if (pending.size >= 32) pending.delete(pending.keys().next().value!);
    pending.set(retry, delivery);
    return { retry, deliveryError: String(error) };
  }
}

export function productionApi(): Plugin {
  return {
    name: "overlay-production",
    configureServer(server) {
      server.middlewares.use("/api/production", async (req, res) => {
        res.setHeader("Content-Type", "application/json; charset=utf-8");
        res.setHeader("Cache-Control", "no-store");
        try {
          if (req.method !== "POST" || !localRequest(req)) {
            res.statusCode = 403;
            throw new Error("本期目录操作仅限本机工作台。");
          }
          let body = "";
          req.setEncoding("utf8");
          for await (const chunk of req) {
            body += chunk;
            if (body.length > 16 * 1024 * 1024) {
              res.statusCode = 413;
              res.end(JSON.stringify({ error: "请求内容太大" }));
              return;
            }
          }
          const input = JSON.parse(body);
          const action = req.url;
          if (action === "/skill-settings") {
            if (!input || typeof input !== "object" || Array.isArray(input)) throw new Error("编排设置请求无效。");
            const settings = Object.hasOwn(input, "syncPersonalPreferences")
              ? setSkillPreferenceSync(input.syncPersonalPreferences)
              : readSkillSettings();
            res.end(JSON.stringify(settings));
            return;
          }
          if (action === "/retry-mov") {
            const item = pending.get(input.retry);
            if (!item) throw new Error("找不到待交付成片，请查看原 MOV 路径。");
            pending.delete(input.retry);
            try {
              res.end(JSON.stringify({ path: await deliver(item) }));
            } catch (error) {
              pending.set(input.retry, item);
              throw error;
            }
            return;
          }
          const repo = path.dirname(server.config.root);
          if (action === "/import-srt") {
            if (typeof input.base64 !== "string") throw new Error("无法读取所选 SRT。");
            res.end(JSON.stringify(await importSubtitleBytes(input.name, Buffer.from(input.base64, "base64"), repo)));
            return;
          }
          const root = await productionRoot(input.root);
          if (action === "/round") {
            res.end(JSON.stringify(await roundTrip(root, input)));
            return;
          }
          if (action === "/inspect") {
            res.end(JSON.stringify(await inspect(root, repo)));
          } else if (action === "/read" || action === "/subtitle") {
            const srtRoot = action === "/read" && input.subtitleRoot
              ? await importedSubtitleRoot(input.subtitleRoot) : root;
            const selected = await readSubtitle(srtRoot, subtitlePath(input.subtitle)).catch((error) => {
              if (errorCode(error) === "ENOENT") throw new Error("选中的字幕已找不到，请重新选择字幕。");
              throw error;
            });
            if (!selected) throw new Error("选中的字幕已没有有效条目，请重新扫描字幕。");
            if (selected.subtitle.sha256 !== input.sha256) {
              throw new Error("字幕内容已变更，请重新扫描并复制指令。");
            }
            if (action === "/subtitle") {
              res.end(JSON.stringify({ lines: selected.lines }));
              return;
            }
            const bytes = await readFile(root, AGENT).catch((error) => {
              if (errorCode(error) === "ENOENT") throw new Error(`尚未找到交稿：${path.join(root, AGENT)}`);
              throw error;
            });
            const identity = createHash("sha256").update(root).update("\0").update(bytes).digest("hex");
            res.end(JSON.stringify({ ...selected, text: new TextDecoder().decode(bytes), identity }));
          } else if (action === "/save-json") {
            const directory = await childDirectory(root, EDITED, true);
            const dest = await saveOverlayJson(directory, outputStem(root, input.subtitle), input.doc);
            res.end(JSON.stringify({ path: dest }));
          } else {
            res.statusCode = 404;
            throw new Error("此目录操作不存在。");
          }
        } catch (error) {
          if (res.statusCode === 200) res.statusCode = 400;
          res.end(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }));
        }
      });
    },
  };
}

interface RoundInput {
  project: string; round: string; op: "send"|"read"|"archive";
  subtitle: string; sha256: string; base?: object; origin?: object; scope?: string; archiveDirectory?: string; srtOnly?: boolean;
}
async function atomicJson(dir: string, name: string, data: unknown) {
  const temp = path.join(dir, randomUUID()+".tmp");
  await fs.writeFile(temp, JSON.stringify(data,null,2), {flag:"wx"});
  await fs.rename(temp,path.join(dir,name));
}

async function firstOrigin(root: string, parent: string, area: string, input: RoundInput) {
  const target = path.join(area, "origin.json");
  const read = () => readFile(root, parent+"/origin.json");
  let bytes = await read().catch(error => {
    if (errorCode(error) === "ENOENT") return undefined;
    throw error;
  });
  if (!bytes) {
    const initial = {source: input.origin ? "原始编排" : "首次同步稿", doc: input.origin ?? input.base};
    const staged = path.join(area, `.${randomUUID()}.origin.tmp`);
    try {
      await fs.writeFile(staged, JSON.stringify(initial), {flag: "wx"});
      // Publish only complete bytes and never replace the first version.
      await fs.link(staged, target).catch(error => {
        const code = errorCode(error);
        if (code === "EEXIST") return;
        if (code && ["ENOSYS", "ENOTSUP", "EOPNOTSUPP", "EPERM", "EXDEV"].includes(code))
          throw new Error("当前文件系统无法安全保存首次同步稿，请在本机 NTFS 等支持硬链接的目录重试。");
        throw error;
      });
    } finally {
      await fs.rm(staged, {force: true}).catch(() => {});
    }
    bytes = await read();
  }
  try {
    const record = JSON.parse(bytes.toString("utf8"));
    if (!["原始编排", "首次同步稿"].includes(record?.source) ||
        record?.doc?.version !== 1 || !Array.isArray(record.doc.cards)) throw new Error();
    return record;
  } catch {
    throw new Error("首次同步稿 origin.json 已损坏。请保留原文件并恢复有效备份后重试。");
  }
}

export async function roundTrip(root: string, input: RoundInput) {
  const {project,round,op,subtitle} = input;
  if (![project,round].every(id=>typeof id==="string" && /^[a-f0-9-]{8,64}$/i.test(id)))
    throw new Error("无效的项目或轮次。");
  if (typeof subtitle!=="string" || !path.isAbsolute(subtitle) || !/\.srt$/i.test(subtitle)
      || sha256(await readBounded(subtitle, "字幕", 10 * 1024 * 1024))!==input.sha256)
    throw new Error("字幕已变更，请重新选择。");
  const parent = "Projects/overlay-studio/agent/rounds/"+project;
  let archiveRoot = root;
  if (op === "archive") {
    const temp = await fs.realpath(os.tmpdir());
    const relative = path.relative(temp, root);
    const imported = !path.isAbsolute(relative) && !relative.includes(path.sep) && relative.startsWith(IMPORT_PREFIX);
    const selected = typeof input.archiveDirectory === "string" && input.archiveDirectory.trim();
    if ((imported || input.srtOnly === true) && !selected)
      throw new Error("仅 SRT 模式请填写持久归档目录。");
    if (selected) {
      archiveRoot = await productionRoot(selected);
      const destination = path.relative(temp, archiveRoot);
      if (!path.isAbsolute(destination) && destination !== ".." && !destination.startsWith(".."+path.sep))
        throw new Error("归档目录不能位于系统临时目录。");
      await fs.access(archiveRoot, constants.W_OK);
    }
  }
  const area = await childDirectory(root,parent,op!=="read");
  const token = { project, round, srtSha256:input.sha256 };
  if (op==="archive" || op==="send") {
    if (!input.base || typeof input.base!=="object") throw new Error("缺少当前编排");
    const origin = await firstOrigin(root, parent, area, input);
    if (op==="archive") {
      const dirs = (await fs.readdir(area,{withFileTypes:true}))
        .filter(d=>d.isDirectory() && /^[a-f0-9-]{8,64}$/i.test(d.name));
      const rounds: string[] = [];
      for (const dir of dirs) {
        const request = await fs.lstat(path.join(area,dir.name,"request.json")).catch(error => {
          if (errorCode(error)==="ENOENT") return null;
          throw error;
        });
        if (request?.isFile()) rounds.push(dir.name);
      }
      rounds.sort();
      const archive = { ...token,origin,final:input.base,rounds };
      const outputArea = archiveRoot === root ? area : await childDirectory(archiveRoot,parent,true);
      const dir = path.join(outputArea,round);
      await fs.mkdir(dir);
      await atomicJson(dir,"review.json",archive);
      if(JSON.stringify(JSON.parse((await readFile(archiveRoot,parent+"/"+round+"/review.json")).toString()))!==JSON.stringify(archive))
        throw new Error("归档校验失败");
      return {path:path.join(dir,"review.json")};
    }
    const dir = path.join(area,round);
    await fs.mkdir(dir);
    const identity = {...token,baseSha256:sha256(Buffer.from(JSON.stringify(input.base)))};
    await atomicJson(dir,"base.json",input.base);
    await atomicJson(dir,"request.json",{identity,scope:input.scope,subtitle});
    return {path:path.join(dir,"request.json"),identity};
  }
  if(op!=="read") throw new Error("无效的改稿操作");
  try {
    const bytes = await readFile(root,parent+"/"+round+"/reply.json");
    return {reply: JSON.parse(bytes.toString()),digest:sha256(bytes)};
  } catch(error) {
    if(errorCode(error)==="ENOENT") return {};
    throw error;
  }
}
