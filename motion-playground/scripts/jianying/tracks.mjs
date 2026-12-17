import {lstatSync} from "node:fs";
import {dirname} from "node:path";
import {FFPROBE} from "../media-binaries.mjs";
import {check,hashFile,safe,tool} from "../delivery/package.mjs";

export const g3Build = "11.9.3.14945";
export const flashBlack = "6724239388189921806";
export const frameUs = n => Math.round(n*1e6/24);
const span = (from,to) => ({start:frameUs(from),duration:frameUs(to)-frameUs(from)});
const end = c => c.at+c.frames;
const integer = Number.isSafeInteger;
const captionKey = c => JSON.stringify([c.at,c.frames,c.text]);
const across = (from,to,cut) => from<cut && cut<to;

export function resolveG3Media(sourcePath, source, canvas) {
  const root = dirname(sourcePath);
  const entries = new Map();
  for (const clip of [...source.video,...source.voice,...source.music]) {
    const {file,sha256} = clip;
    check(typeof sha256==="string" && /^[a-f0-9]{64}$/.test(sha256),"缺少素材 SHA-256");
    if (entries.has(file)) {
      check(entries.get(file).sha256===sha256,"同一素材的指纹不一致");
      continue;
    }
    const path = safe(root,file);
    check(lstatSync(path,{throwIfNoEntry:false})?.isFile(),"合成素材缺失或不是普通文件");
    check(hashFile(path)===sha256,"合成素材指纹不符");
    const {streams = []} = JSON.parse(tool(FFPROBE,["-v","error","-show_streams","-of","json",path]));
    check(streams.length===1,"源素材只接受独立视频或独立音频，防止重复混入");
    const [info] = streams;
    check(Number.isFinite(+info.duration) && +info.duration>0,"无法获取素材时长");
    if (info.codec_type==="video") {
      check(info.avg_frame_rate==="24/1" && info.width===canvas[0] && info.height===canvas[1],"主轨画幅或帧率不符");
    }
    entries.set(file,{path,sha256,type:info.codec_type,frames:Math.floor((+info.duration+0.000001)*24)});
  }
  return entries;
}

export function planG3(m,source,media,overlays,edits = null) {
  check(m.projectId==="K010-G3" && m.programFrames===288 && m.programRate.join()==="24,1" &&
    m.renderRate.join()==="24,1" && ["1080,1920","1920,1080"].includes(m.canvas.join()) &&
    m.textPolicy?.build===g3Build && !m.srt && m.sounds.length===0,"只接受匹配的 G3 合成测试包");
  check(source.schema===1 && source.kind==="K010-G3-synthetic" && source.projectId===m.projectId &&
    source.cutId===m.cutId && source.programFrames===m.programFrames && source.canvas.join()===m.canvas.join(),"源时间线与包不一致");
  const seen = new Set();
  const tracks = [];
  const byId = new Map();
  const manual = [];
  function track(rows,label,type,role,cover=false) {
    check(Array.isArray(rows),"缺少轨道列表");
    let last = 0;
    const items = rows.toSorted((a,b)=>a.at-b.at).map(c=>{
      check(typeof c.id==="string" && /^[A-Za-z0-9_-]{1,60}$/.test(c.id) && !seen.has(c.id),"重复或无效的源片段标识");
      seen.add(c.id);
      check(integer(c.at) && integer(c.frames) && c.at>=last && c.frames>0 && end(c)<=m.programFrames &&
        (!cover || c.at===last),"轨道有重叠、越界或主轨留空");
      last = end(c);
      const item = {sourceId:c.id,time:span(c.at,last),editableFields:type==="text"?["text","position"]:["position"]};
      if (type==="text") {
        check(typeof c.text==="string" && c.text.trim().length>0,"字幕文案为空");
        Object.assign(item,{text:c.text,box:{x:0.15,y:0.79,w:0.7,h:0.08},size:54});
      } else {
        const asset = media.get(c.file);
        check(asset?.type===type && integer(c.sourceIn) && c.sourceIn>=0 &&
          c.sourceIn+c.frames<=asset.frames,"素材类型不符或裁切超出素材时长");
        const gain = c.gain??1;
        check(Number.isFinite(gain) && gain>=0 && gain<=1,"源轨音量无效");
        Object.assign(item,{path:asset.path,sha256:asset.sha256,sourceTime:span(c.sourceIn,c.sourceIn+c.frames),gain});
        byId.set(c.id,{item,clip:c,role,asset});
      }
      return item;
    });
    if (cover) check(last===m.programFrames,"主轨未覆盖未选区及节目头尾");
    if (items.length) tracks.push({label,type,role,items});
  }
  track(source.video,"Program","video","program",true);
  for (const [i, items] of overlays.media.entries()) {
    tracks.push({label:"K MOV "+(i+1),type:"video",role:"overlay",items});
  }
  track(source.voice,"Voice","audio","voice");
  track(source.music,"Music","audio","music");
  const existing = new Set(source.captions.map(captionKey));
  const external = new Set();
  const captions = [...source.captions];
  for (const cue of source.importCaptions??[]) {
    const key = captionKey(cue);
    if (existing.has(key) || external.has(key)) continue;
    external.add(key);
    captions.push(cue);
  }
  track(captions,"Original Captions","text","captions");
  for (const [i, items] of overlays.text.entries()) {
    tracks.push({label:"K Text "+(i+1),type:"text",role:"editable",items});
  }

  const applied = [];
  if (edits!==null) {
    check(edits.schema===1 && edits.projectId===m.projectId && edits.cutId===m.cutId &&
      edits.build===g3Build && edits.sourceSha256===source.sourceSha256,"剪辑计划未绑定此源与目标构建");
    const requested = new Set();
    for (const req of edits.transitions??[]) {
      check(typeof req.after==="string" && !requested.has(req.after),"同一切点存在多个转场请求");
      requested.add(req.after);
      const a = byId.get(req.after), b = byId.get(req.before);
      let reason;
      if (req.resource!==flashBlack || !edits.resources?.includes(flashBlack)) reason="transition_resource_unavailable";
      else if (a?.role!=="program" || b?.role!=="program" || end(a.clip)!==b.clip.at) reason="transition_not_at_main_cut";
      else if (!integer(req.frames) || req.frames<=0 || req.frames%2!==0 || req.frames>=a.clip.frames ||
        req.frames>=b.clip.frames || a.asset.frames-a.clip.sourceIn-a.clip.frames<req.frames/2 ||
        b.clip.sourceIn<req.frames/2) reason="transition_insufficient_handles";
      if (reason) {manual.push({type:"transition",id:req.after,reason});continue;}
      a.item.transition = {resource:flashBlack,duration:frameUs(req.frames)};
      const cut = end(a.clip);
      applied.push({type:"transition",id:req.after,before:req.before,frames:req.frames,
        crossesOverlay:[...overlays.media,...overlays.text].flat().some(i=>across(i.time.start,i.time.start+i.time.duration,frameUs(cut)))});
    }
    requested.clear();
    for (const req of edits.fades??[]) {
      check(typeof req.clip==="string" && !requested.has(req.clip),"同一音频片段存在多个淡化请求");
      requested.add(req.clip);
      const entry = byId.get(req.clip);
      const fadeIn = req.inFrames??0, fadeOut = req.outFrames??0;
      if (entry?.role!=="music" || ![fadeIn,fadeOut].every(n=>integer(n) && n>=0) ||
        fadeIn+fadeOut<1 || fadeIn+fadeOut>=entry.clip.frames) {
        manual.push({type:"fade",id:req.clip,reason:"fade_target_or_duration_unverified"});continue;
      }
      entry.item.fade = {in:frameUs(fadeIn),out:frameUs(fadeOut)};
      applied.push({type:"fade",id:req.clip,inFrames:fadeIn,outFrames:fadeOut});
    }
  }

  return {canvas:m.canvas,programUs:frameUs(m.programFrames),tracks,applied,manual};
}

export function makeOverlayTracks(m,packageDir) {
  const result = {media:[],text:[]};
  const ordered = m.units.toSorted((a,b)=>a.z-b.z || a.program.in-b.program.in);
  for (const mode of ["flattened","native"]) {
    const layers = mode==="native"?result.text:result.media;
    let prevZ;
    for (const u of ordered.filter(u=>u.mode===mode || u.mode==="hybrid")) {
      const layer=u.layers[mode==="native" && u.mode==="hybrid"?1:0];
      const item = {time:u.targetUs,unitId:u.id,layerId:layer.id,editableFields:mode==="native"?u.editableFields??["position"]:["position"],
        ...(mode==="native"?{text:layer.text,box:layer.box,size:layer.style.sizePx}:
          {path:safe(packageDir,layer.file),sha256:layer.sha256})};
      const last = layers.at(-1)?.at(-1);
      if (!last || prevZ!==u.z || last.time.start+last.time.duration>item.time.start) layers.push([]);
      layers.at(-1).push(item);
      prevZ=u.z;
    }
  }
  return result;
}
