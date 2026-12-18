import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { FFMPEG, FFPROBE } from "../media-binaries.mjs";

export function check(ok, message, code = 2) {
  if (!ok) throw Object.assign(new Error(message), { code });
}
export const sha = data => createHash("sha256").update(data).digest("hex");
export const digest = data => sha(JSON.stringify(data));
export const read = file => JSON.parse(fs.readFileSync(file,"utf8").replace(/^\uFEFF/,""));
export const write = (file, value) => fs.writeFileSync(file,JSON.stringify(value,null,2),{flag:"wx"});

export function safe(root, name) {
  check(typeof name === "string" && name.length > 0, "缺少相对路径");
  let file = root;
  for (const part of name.split(/[\\/]/)) {
    check(part && !/[. ]$|[<>:"|?*\x00-\x1f]|^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i.test(part), "路径越界或文件名无效");
    file = path.join(file,part);
    if (fs.existsSync(file)) check(!fs.lstatSync(file).isSymbolicLink(), "拒绝链接路径");
  }
  return file;
}

export function hashFile(file) {
  const hash = createHash("sha256");
  const fd = fs.openSync(file,"r");
  const buffer = Buffer.alloc(1024*1024);
  try {
    let n;
    while ((n = fs.readSync(fd,buffer,0,buffer.length,null))) hash.update(buffer.subarray(0,n));
    return hash.digest("hex");
  } finally { fs.closeSync(fd); }
}

export function tool(command,args,options={}) {
  try {
    return execFileSync(command,args,{windowsHide:true,encoding:"utf8",maxBuffer:16*1024*1024,...options});
  } catch {
    check(false, command === FFPROBE ? "ffprobe 核验失败" : "FFmpeg 不可用或解码失败", args[0] === "-version" ? 3 : 4);
  }
}

export function hasVisibleFrame(file,frames){
  const alpha=tool(FFMPEG,["-v","error","-xerror","-i",file,"-vf",
    "alphaextract,scale=32:32:flags=area,format=gray","-f","rawvideo","-"],
    {encoding:"buffer",maxBuffer:frames*1024+1024});
  check(alpha.length===frames*1024,"解码帧数错误",4);
  return alpha.some(v=>v>0);
}

export function emptyPlateFallback(unit,policy){
  check(unit.mode==="hybrid" && unit.cardIds.length===1 && policy.hybrid.includes(unit.cardIds[0]) &&
    !policy.requiredHybrid?.includes(unit.cardIds[0]),"装饰全透明，无法满足必须分层",4);
  return {...unit,mode:"native",fallbackReason:"装饰全透明，改交原生文字",
    losses:["仅保留居中的原生标题，系统字体替代，文字动画不保留"]};
}

export async function verify(dir, staging = false) {
  check((staging || !path.basename(dir).startsWith(".incomplete-")) &&
    !fs.existsSync(path.join(dir,"incomplete.json")), "未完成发布的包不可交付",4);
  const m = read(safe(dir,"manifest.json"));
  check(m.schema === 1 && m.status === "ready" && m.units?.length, "清单不可交付",4);
  const report = read(safe(dir,"report.json"));
  check(report.manifest === digest(m), "清单摘要不一致",4);
  const seen = new Set();
  const media = entry => {
    const file = safe(dir,entry.file);
    const key = file.toLowerCase();
    check(!seen.has(key) && fs.existsSync(file) && hashFile(file) === entry.sha256,"文件重复、缺失或摘要不一致",4);
    seen.add(key);
    return file;
  };
  const source = media(m.source);
  const {planDelivery} = await import("./planner.mjs");
  try {
    const doc = JSON.parse(fs.readFileSync(source,"utf8").replace(/^\uFEFF/,""));
    const {schema,projectId,cutId,programFrames,programRate,selection} = m;
    const preset = {resolution:Math.min(...m.canvas)+"p",fps:m.renderRate[1]===1 ? m.renderRate[0] : m.renderRate.join("/")};
    check(m.dependencyPolicy === undefined || ["local-paint-v2","local-paint-v3"].includes(m.dependencyPolicy), "未知交付依赖策略",4);
    const expected = planDelivery(doc,{schema,projectId,cutId,programFrames,programRate,selection,preset,
      aspect:doc.aspect ?? "16:9",g1:m.g1,modeByCard:m.modeByCard,textPolicy:m.textPolicy,scale:m.scale,speed:m.speed},m.dependencyPolicy ?? "legacy-v1");
    check(expected.units.length === m.units.length && expected.scope === m.scope &&
      digest(expected.canvas) === digest(m.canvas) && digest(expected.renderRate) === digest(m.renderRate),
      "单元数量、交付范围或规格不符",4);
    for (const [i,planned] of expected.units.entries()) {
      const actual = m.units[i];
      const unit=planned.mode==="hybrid" && actual.mode==="native" ?
        emptyPlateFallback(planned,m.textPolicy) : planned;
      const id = "u-"+digest([projectId,cutId,unit.id]).slice(0,24);
      const legacy = actual.dependencies === undefined && !doc.cards.some(c=>c.renderDependencies !== undefined);
      check(actual.mode===unit.mode && actual.id === id && (legacy || (Array.isArray(actual.dependencies) && digest(actual.dependencies) === digest(unit.dependencies))) &&
        ["cardIds","expanded","z","program","render","targetUs","dependsOn"].every(
        key => digest(actual[key]) === digest(unit[key])),id+" 单元成员、依赖、层序或时序与源快照不符",4);
      if (m.textPolicy) check(["sourceField","fallbackReason","requestedMode","losses","editableFields","reviewRequired"]
        .every(k=>JSON.stringify(actual[k])===JSON.stringify(unit[k])),"简化或回退信息不符",4);
      if (unit.mode==="native" || unit.mode==="hybrid") {
        const order=unit.mode==="hybrid"?1:0;
        const l = actual.layers[order];
        const {x,y,w,h} = l.box;
        check(l.type==="text" && l.id===id+"-text" && l.order===order && !("file" in l) &&
          l.sourceField.cardId===unit.cardIds[0] && l.sourceField.field===(unit.sourceField??"title") &&
          l.text===unit.text && ["text","requestedMode","losses","editableFields","reviewRequired","fallbackReason"]
            .every(k=>digest(actual[k])===digest(unit[k])) &&
          [x,y,w,h,l.style.sizePx].every(Number.isFinite) && l.style.sizePx>0 && l.style.font &&
          x>=0 && y>=0 && w>0 && h>0 && x+w<=1 && y+h<=1,"原生文字或布局不符",4);
      }
    }
  } catch (e) {
    check(false,"无法复核交付计划："+e.message,4);
  }
  if (m.srt) media(m.srt);
  for (const sound of m.sounds ?? []) media(sound);
  const ids = new Set();
  for (const u of m.units) {
    try {
      const layer = u.layers[0];
      check(u.layers.length === (u.mode==="hybrid"?2:1) && !ids.has(u.id) &&
        u.dependsOn.every(id => m.units.some(v => v.id === id)), "单元或依赖异常",4);
      ids.add(u.id);
      for(const l of u.layers){
        check(typeof l.id==="string" && l.id && !ids.has(l.id),"图层 ID 重复或缺失",4);
        ids.add(l.id);
        if(u.mode==="hybrid") check(!["targetUs","program","render","seconds","start","end","duration","local","z"]
          .some(k=>k in l),"配对层须继承单元时序与层级",4);
      }
      if(u.mode==="hybrid") check(layer.id===u.id+"-plate","装饰层引用不符",4);
      if (u.mode==="native") continue;
      check(layer.type==="media" && layer.order===0,"整卡媒体层异常",4);
      const file = media(layer);
      const {streams} = JSON.parse(tool(FFPROBE,["-v","error","-count_frames","-show_streams","-of","json",file]));
      const v = streams[0];
      const [n,d] = m.renderRate;
      check(streams.length === 1 && v.codec_name === "prores" && v.profile === "4444" &&
        v.pix_fmt.startsWith("yuva") && v.width === m.canvas[0] && v.height === m.canvas[1] &&
        v.avg_frame_rate === n+"/"+d && v.color_space === "bt709" &&
        layer.frames === u.render.out-u.render.in && +v.nb_read_frames === layer.frames &&
        Math.abs(+v.duration - layer.frames*d/n) < 0.0001 && layer.sourceIn === 0 &&
        layer.alpha === "premultiplied", "编码、时长、透明通道或帧数不符",4);
      check(hasVisibleFrame(file,layer.frames),"全透明误片",4);
      if (layer.webm) media(layer.webm);
    } catch(e) {
      check(false,u.id+" ("+u.cardIds.join(",")+") "+e.message,4);
    }
  }
  return m;
}
