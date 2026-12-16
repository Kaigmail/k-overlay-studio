import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { tsImport } from "tsx/esm/api";
import { FFMPEG, FFPROBE } from "../media-binaries.mjs";
import { check, digest, hashFile, safe, sha, tool } from "./package.mjs";

export const root = fileURLToPath(new URL("../../",import.meta.url));
const text = bytes => bytes.toString("utf8").replace(/^\uFEFF/,"");
const options = { parentURL: import.meta.url, tsconfig: path.join(root,"tsconfig.app.json") };
const {planDelivery,validateCandidate} = await tsImport("../../src/overlay/delivery/plan.ts",options);

function dependencies(doc) {
  const fonts = {};
  const assets = {};
  const fontDir = path.join(root,"src/assets/fonts");
  const files = fs.existsSync(fontDir) ? fs.readdirSync(fontDir).filter(f=>/\.(ttf|otf|woff2?)$/i.test(f)).sort() : [];
  for (const file of files) fonts[file] = hashFile(safe(fontDir,file));
  for (const family of [doc.font,...doc.cards.map(c=>c.params?.font)].filter(Boolean))
    check(files.some(f=>f.replace(/(-\d{3})?\.[^.]+$/,"") === family),"缺失字体 "+family,3);
  const visit = (v,id) => {
    if (v && typeof v === "object") return Object.values(v).forEach(x=>visit(x,id));
    if (typeof v !== "string" || !/\.(png|webp|gif|jpe?g|svg|avif|mp4|mov|webm|m4v)(\?|$)/i.test(v)) return;
    const name = decodeURIComponent(v.split("?")[0]).replace(/^\//,"");
    const file = safe(path.join(root,"public"),name);
    check(fs.existsSync(file) && fs.statSync(file).isFile(),id+" 缺失素材 "+path.basename(name),3);
    assets[name] ??= hashFile(file);
  };
  for (const c of doc.cards) visit(c.params,c.id);
  return {fonts,assets};
}

export function soundPath(name) {
  check(typeof name === "string" && /^[\p{L}\p{N}_ -]+$/u.test(name),"音效名称无效",3);
  const local = safe(root,"public/sfx/"+name+".mp3");
  return fs.existsSync(local) ? local : safe(root,"public/sfx-default/"+name+".mp3");
}

export function prepare(job,dir) {
  const source = fs.readFileSync(safe(dir,job.source));
  const doc = JSON.parse(text(source));
  for (const key of ["scale","speed"]) if (job[key] !== undefined)
    check(Number.isFinite(job[key]) && job[key] > 0,"缩放和速度必须为正数");
  const srt = job.srt === null ? null : fs.readFileSync(safe(dir,job.srt));
  if (job.candidate) {
    check(srt,"候选稿必须绑定原字幕");
    validateCandidate(doc,job.subtitleName ?? job.srt,sha(srt),job.aspect);
  }
  check(srt?.length || (!doc.handoff && job.srt === null && job.unboundReason?.trim()),"字幕不可缺失，纯手工工程须注明无绑定原因");
  if (doc.handoff) {
    check(srt && doc.handoff.srtSha256?.toLowerCase() === sha(srt) &&
      doc.handoff.srt.replaceAll("\\","/") === (job.subtitleName ?? job.srt).replaceAll("\\","/"),"字幕绑定失效，请重新校验");
    check(!doc.handoff.missing?.length,"工程仍有缺失素材",3);
  }
  const base = planDelivery(doc,job);
  const {fonts,assets} = dependencies(doc);
  const sounds = [];
  if (job.includeSfx) for (const u of base.units) for (const cardId of u.cardIds) {
    const card = doc.cards.find(c=>c.id===cardId);
    const name = card.params?.sfx;
    if (!name || name === "none") continue;
    const file = soundPath(name);
    check(fs.existsSync(file),cardId+" 缺失指定音效 "+name,3);
    sounds.push({cardId,name,sha256:hashFile(file),offsetUs:Math.round(card.start*1e6)});
  }
  const engine = {version:JSON.parse(fs.readFileSync(path.join(root,"package.json"))).version,
    node:process.version, platform:process.platform, fonts, assets,
    tools:[FFMPEG,FFPROBE].map(cmd=>tool(cmd,["-version"]).split(/\r?\n/)[0]),
    renderer:digest(["scripts/export-frames.mjs","src/ExportView.tsx","src/components/OverlayLayout.tsx",
      "src/stage.ts","src/overlay/delivery/plan.ts"].map(f=>hashFile(path.join(root,f))))};
  const ids = new Set();
  const units = base.units.map(u=>{
    const cards = u.cardIds.map(id=>doc.cards.find(c=>c.id===id));
    const id = "u-"+digest([job.projectId,job.cutId,u.id]).slice(0,24);
    check(!ids.has(id),"单元 ID 冲突");
    ids.add(id);
    return {...u,id,fingerprints:{
      layout:digest([job.aspect,doc.refinement,cards.map(c=>[c.seg,c.params])]),
      paint:digest([doc.glow,doc.theme,doc.inkColor,doc.breath,cards.map(c=>[c.kind,c.params]),job.scale]),
      timing:digest([job.programRate,base.renderRate,cards.map(c=>[c.start,c.end]),job.speed]),
      assets:digest([fonts,assets])}};
  });
  const plan = {schema:1,job,...base,units,engine,sounds,sourceHash:sha(source),srtHash:srt && sha(srt),
    warnings:base.cameraActions.length ? ["相机动作需另行核对："+base.cameraActions.join(",")] : []};
  return {doc,source,srt,plan};
}
