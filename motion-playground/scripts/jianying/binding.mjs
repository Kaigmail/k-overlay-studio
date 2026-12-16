import {resolve,join} from "node:path";
import {check,digest,hashFile,read,write} from "../delivery/package.mjs";

export function inspectBinding(draft,expected) {
  check(draft.fps===24 && draft.duration===expected.programUs &&
    draft.canvas_config.width===expected.canvas[0] && draft.canvas_config.height===expected.canvas[1] &&
    draft.tracks.length===expected.tracks.length,"草稿画幅、时长或轨道数不符");
  const ids = new Set();
  let transitionCount = 0;
  let fadeCount = 0;
  const layers = expected.tracks.flatMap((track,i)=>{
    const actual = draft.tracks[i];
    check(actual.type===track.type && actual.name===track.label &&
      actual.segments.length===track.items.length,"轨道名称、类型或片段数不符");
    return track.items.map((item,j)=>{
      const segment = actual.segments[j];
      const ts = segment.target_timerange;
      check(ts.start===item.time.start && ts.duration===item.time.duration,"读回节目区间与计划不符");
      const table = {video:"videos",audio:"audios",text:"texts"}[track.type];
      const material = draft.materials[table].find(m=>m.id===segment.material_id);
      check(material,"绑定缺少媒体或文字 ID");
      if (item.path) {
        check(resolve(material.path)===item.path && hashFile(item.path)===item.sha256,"绑定的媒体路径或指纹不符");
        if (item.sourceTime) {
          const s = segment.source_timerange;
          check(s.start===item.sourceTime.start && s.duration===item.sourceTime.duration &&
            segment.volume===item.gain,"读回源区间或音量不符");
        }
      } else {
        check(JSON.parse(material.content).text===item.text,"绑定的原生文本不符");
      }
      const references = segment.extra_material_refs??[];
      const transitions = (draft.materials.transitions??[]).filter(t=>references.includes(t.id));
      const fades = (draft.materials.audio_fades??[]).filter(t=>references.includes(t.id));
      if (item.transition) transitionCount++;
      if (item.fade) fadeCount++;
      check(transitions.length===Number(!!item.transition) &&
        (!item.transition || (transitions[0].resource_id===item.transition.resource &&
          transitions[0].duration===item.transition.duration)),"转场挂载位置、资源或时长不符");
      check(fades.length===Number(!!item.fade) &&
        (!item.fade || (fades[0].fade_in_duration===item.fade.in && fades[0].fade_out_duration===item.fade.out)) &&
        !(segment.common_keyframes??[]).length,"出现重复增益或音频淡化读回不符");
      const verified = Boolean(actual.id && segment.id);
      if (verified) {
        check(!ids.has(segment.id),"片段绑定 ID 重复");
        ids.add(segment.id);
      }
      return {unitId:item.unitId??null,layerId:item.layerId??null,sourceId:item.sourceId??null,
        track:actual.id??null,segment:segment.id??null,role:track.role,time:{start:ts.start,duration:ts.duration},
        sha256:item.sha256??null,editableFields:item.editableFields,status:verified?"verified":"unverified",
        ...(!verified && {locator:{trackLabel:track.label,position:j+1,time:item.time}})};
    });
  });
  check((draft.materials.transitions??[]).length===transitionCount &&
    (draft.materials.audio_fades??[]).length===fadeCount,"存在未绑定的转场或音频淡化");
  return layers;
}

export function writeG3Binding(dir,m,manifestSha256,sourceSha256,expected) {
  const file = join(dir,"draft_content.json");
  const draft = read(file);
  const layers = inspectBinding(draft,expected);
  const binding = {schema:1,projectId:m.projectId,cutId:m.cutId,revision:m.revision,
    manifestSha256,sourceSha256,build:m.textPolicy.build,
    programUs:expected.programUs,canvas:expected.canvas,layers,
    changes:expected.applied,manual:expected.manual,pairedClipMovement:"manual",
    stages:{
      package:{status:"verified",sha256:manifestSha256},
      written:{status:"verified",sha256:hashFile(file)},
      opened:{status:"pending-host"},
      reopened:{status:"pending-host"}
    }};
  write(join(dir,"binding.json"),binding);
  return binding;
}

export const inputSignature = (m,sourceSha256,editsSha256) => digest([m.projectId,m.cutId,m.revision,sourceSha256,editsSha256]);
