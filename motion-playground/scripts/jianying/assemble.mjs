// Synthetic acceptance only. Never register or replace an existing draft.
import {existsSync} from "node:fs";
import {resolve,join} from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {verify,check,read,write,hashFile,safe} from "../delivery/package.mjs";

if (process.argv[2] === '--g3') {
  const {assembleG3} = await import('./assemble-g3.mjs');
  await assembleG3(process.argv.slice(3));
} else {
  await assembleLegacy();
}

async function assembleLegacy() {
const [input,base,destination] = process.argv.slice(2).map(v=>resolve(v));
check(destination && !existsSync(destination),"请指定全新草稿目录");
const m = await verify(input);
const build = m.textPolicy?.build ?? m.g1?.build;
const g1 = m.projectId==="K010-G1" && m.programFrames===288 && m.units.length===2;
const g2 = m.projectId==="K010-G2" && m.programFrames===384 && m.units.length===8;
const g4 = m.projectId==="K010-G4" && m.programFrames===288 && m.units.length===1 && m.units[0].mode==="hybrid";
check((g1 || g2 || g4) && build==="11.9.3.14945" &&
  ["1080,1920","1920,1080"].includes(m.canvas.join()) && m.programRate.join()==="24,1" &&
  m.renderRate.join()==="24,1" && m.sounds.length===0 && !m.srt,"只接受 G1/G2/G4 合成测试包");
const duration = m.programFrames*1e6/24;
const binding = {projectId:m.projectId,cutId:m.cutId,revision:m.revision,
  manifestSha256:hashFile(join(input,"manifest.json")),build,baseSha256:hashFile(base)};
const tracks = [
  [{path:base,time:{start:0,duration}}],
  ...["flattened","native"].map(mode=>m.units.filter(u=>u.mode===mode || u.mode==="hybrid")
    .sort((a,b)=>a.program.in-b.program.in).map(u=>{
      const layer=u.layers.find(l=>l.type===(mode==="native"?"text":"media"));
      return {time:u.targetUs,unitId:u.id,layerId:layer.id,editableFields:mode==="native"?u.editableFields??["position"]:["position"],
        ...(mode==="native"?{text:layer.text,box:layer.box,size:layer.style.sizePx}:
          {path:safe(input,layer.file),sha256:layer.sha256})};
    }))
];
check(tracks[1].length===(g2?4:1) && tracks[2].length===(g2?4:1),"样本缺少目标文字或回退素材");
if(g4){
  binding.pair={unitId:m.units[0].id,layers:m.units[0].layers.map(l=>l.id),locked:false,
    instruction:"装饰和文字未锁定，请同时选中两轨移动，或回源交付整卡"};
  console.log(binding.pair.instruction);
}
const outputTracks=g4?tracks.map((items,i)=>({label:["底片","重点 · 装饰","重点 · 标题"][i],
  type:i===2?"text":"video",items})):tracks;
try {
  execFileSync("python",["-X","utf8",fileURLToPath(new URL("./draft.py",import.meta.url)),destination],
    {input:JSON.stringify({canvas:m.canvas,tracks:outputTracks}),windowsHide:true,stdio:["pipe","inherit","inherit"]});
} catch {throw new Error("组装失败，保留中立包。检查 Python 环境和 pyJianYingDraft 0.3.1，重试请使用新目录");}
const d = read(join(destination,"draft_content.json"));
check(d.fps===24 && d.duration===duration && d.tracks.length===3 &&
  d.materials.videos.length===1+tracks[1].length && d.materials.texts.length===tracks[2].length,"轨道或文字错误");
binding.layers = tracks.flatMap((items,i)=>{
  const track=d.tracks[i];
  check(track.type===(i===2?"text":"video") && track.segments.length===items.length,"轨道类型或数量异常");
  return items.map(({path,text,time,unitId,layerId,editableFields,sha256},j)=>{
    const s=track.segments[j];
    check(s.target_timerange.start===time.start && s.target_timerange.duration===time.duration,"轨道时间错误");
    if (path) check(d.materials.videos.some(v=>v.id===s.material_id && resolve(v.path)===path),"素材引用不符");
    else check(d.materials.texts.some(v=>v.id===s.material_id && JSON.parse(v.content).text===text),"文字引用不符");
    return {unitId,layerId,track:track.id,segment:s.id,time,sha256:sha256??(path && binding.baseSha256),editableFields};
  });
});
write(join(destination,"binding.json"),{...binding,status:"written"});
console.log(binding.manifestSha256,"草稿已写入，待实开");
}
