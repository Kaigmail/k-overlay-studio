import fs from "node:fs";
import path from "node:path";
import { check,digest,hashFile,safe,write } from "../package.mjs";
import { makePreview,previewFrames } from "./preview.mjs";
import { equal,fingerprint } from "./impact.mjs";
import { HOST_FIELDS,TEXT_FIELDS } from "./binding.mjs";

export async function publish(out,work) {
  const dir=path.dirname(out);
  safe(dir,path.basename(out));
  check(!fs.existsSync(out),"目标已存在",5);
  const lock=safe(dir,".publish-"+digest(path.basename(out).toLowerCase()).slice(0,24));
  const fd=fs.openSync(lock,"wx");
  fs.closeSync(fd);
  let stage;
  try { stage=fs.mkdtempSync(path.join(dir,".incomplete-011-")); }
  catch(error) { fs.unlinkSync(lock); throw error; }
  return Promise.resolve().then(()=>work(stage)).then(result=>{
    check(!fs.existsSync(out),"目标已存在",5);
    fs.renameSync(stage,out);
    return result;
  }).catch(error=>{
    if(fs.existsSync(stage)) {
      try {write(path.join(stage,"incomplete.json"),{status:"incomplete",code:Number.isInteger(error.code)?error.code:4});} catch {}
    }
    throw error;
  }).finally(()=>fs.unlinkSync(lock));
}
export function addMedia(stage,beforeRoot,base,rendered,actions) {
  const seen=new Set();
  for(const a of actions){
    const key=a.layerId.toLowerCase();
    check(!seen.has(key),"图层大小写碰撞",4); seen.add(key);
    if(a.needsMedia){
      const unit=rendered?.units?.find(u=>u.id===a.unitId);
      const layer=unit?.layers.find(l=>l.id===a.layerId && l.type==="media");
      if(!layer && unit?.mode==="native") {
        a.needsMedia=false;
        a.action="conflict";
        a.conflicts.push("native-fallback");
        a.reason="装饰层回退为原生文字，保留人工版";
      } else {
        check(layer,"缺少应交付的替换片段",4);
        const file="candidate/"+layer.file;
        check(hashFile(safe(stage,file))===layer.sha256 && layer.frames===unit.render.out-unit.render.in,"候选摘要或帧数不符",4);
        a.candidate={file,sha256:layer.sha256,frames:layer.frames,alpha:layer.alpha,program:unit.program};
      }
    }
    if(a.action!=="unchanged" && (a.previous || a.candidate)){
      fs.mkdirSync(path.join(stage,"review"),{recursive:true});
      const samples=previewFrames(a.previous?[beforeRoot,a.previous]:null,a.candidate?[stage,a.candidate]:null);
      a.previewFrames=samples;
      a.preview=Object.fromEntries([["before",a.previous,beforeRoot],["after",a.candidate,stage]].flatMap(([side,entry,root])=>{
        if(!entry) return [];
        const file="review/"+side+"-"+a.layerId+".png";
        makePreview(root,entry,stage,file,samples[side]);
        return [[side,file]];
      }));
    }
  }
}
export const revisionKey = input=>fingerprint([input.doc,input.plan.units,input.plan.engine,input.plan.srtHash]);
const nonempty = value=>typeof value==="string" && value.trim().length>0;
const positive = value=>Number.isFinite(value) && value>0;
const described = value=>nonempty(value) || (value && typeof value==="object" && Object.keys(value).length>0);

// A receipt is historical evidence. Only a unique live match can settle the operation.
function matchesReceipt(action,prior,actual,records) {
  if(!action.host || !prior.host || prior.host.segment!==action.host.segment || prior.host.track!==action.host.track ||
    !["rerender","retime"].includes(prior.action) || prior.type!==action.type ||
    !nonempty(actual?.segment) || !nonempty(actual.track) || !Object.hasOwn(records??{},actual.segment)) return false;
  const row=records[actual.segment], live=row?.values;
  if(!live || row.missing || row.locked || row.unitId!==action.unitId || row.layerId!==action.layerId ||
    Object.values(records).some(other=>other!==row && !other?.missing &&
      (other?.values?.identity===actual.segment || (other?.unitId===row.unitId && other.layerId===row.layerId)))) return false;
  const range=actual.range;
  if(!Number.isSafeInteger(range?.start) || range.start<0 || !Number.isSafeInteger(range.duration) || range.duration<=0 ||
    !equal(range,prior.targetUs?.next) || !equal(range,action.targetUs.next) ||
    !positive(actual.scale) || !Number.isSafeInteger(actual.z) ||
    !Array.isArray(actual.xy) || actual.xy.length!==2 || !actual.xy.every(Number.isFinite)) return false;

  if(action.type==="media"){
    const expected=prior.action==="retime"?prior.previous?.sha256:prior.candidate?.sha256;
    if(!/^[a-f0-9]{64}$/u.test(expected) || actual.sha256!==expected ||
      !Number.isSafeInteger(actual.sourceIn) || actual.sourceIn<0 || !Number.isSafeInteger(actual.duration) ||
      actual.duration<=0 || !positive(actual.speed) || !described(actual.crop)) return false;
  } else if(action.type!=="text" || typeof actual.text!=="string" || actual.text!==prior.text?.next ||
    actual.text!==action.text?.next || !described(actual.style)) return false;

  const fields=action.type==="media"?HOST_FIELDS:TEXT_FIELDS;
  const confirmed={...actual,identity:actual.segment,media:actual.sha256};
  return fields.every(key=>Object.hasOwn(live,key) && equal(live[key],confirmed[key]));
}

export function applyReceipt(r,previous,receipt,hostRecords) {
  check([previous,receipt].every(d=>d.schema===1 && d.projectId===r.base.projectId && d.cutId===r.base.cutId) && r.host.copy && previous.hostCopy===r.host.copy &&
    receipt.hostCopy===r.host.copy && previous.baseManifestSha256===r.hash && receipt.baseManifestSha256===r.hash &&
    previous.nextRevision==="r-"+revisionKey(r.input).slice(0,24) &&
    receipt.nextRevision===previous.nextRevision && Array.isArray(receipt.history),"确认与本次返修不匹配");
  for(const a of r.actions){
    const p=previous.actions.find(x=>x.unitId===a.unitId && x.layerId===a.layerId);
    if(!p) continue;
    const settled=receipt.history.filter(e=>e.operationKey===p.operationKey).at(-1);
    if(settled?.status!=="confirmed") continue;
    const manual=settled.evidence==="manual-reopen";
    const preserved=(!manual || r.snapshot?.evidence==="manual-reopen")&&matchesReceipt(a,p,settled.actual,hostRecords);
    a.action=preserved?"unchanged":"conflict";
    a.reason=preserved?(manual?"人工重开确认与本次人工现场核对一致，跳过重复操作":"已确认并复核，跳过重复操作"):"已确认操作的现场有偏移或无法复核";
    a.conflicts=preserved?[]:["receipt-drift"];
    a.needsMedia=false;
  }
}
export function replacement(record,actions) {
  const {base,hash,host,input}=record;
  const revised=revisionKey(input);
  const actionable=actions.filter(a=>a.action!=="unchanged");
  for(const a of actionable) a.operationKey=digest([hash,host.copy,revised,a.unitId,a.layerId,a.action,a.targetUs,a.candidate?.sha256??null]);
  return {schema:1,status:actionable.some(a=>a.action==="conflict")?"needs-review":"ready",projectId:base.projectId,
    cutId:base.cutId,baseRevision:base.revision,baseManifestSha256:hash,nextRevision:"r-"+revised.slice(0,24),
    hostCopy:host.copy,...(host.evidence==="manual-reopen"?{hostEvidence:"manual-reopen"}:{}),protected:host.protected,actions:actionable,
    unchanged:actions.filter(a=>a.action==="unchanged").map(a=>({unitId:a.unitId,layerId:a.layerId})),
    rollback:{base:"manifest.json",sha256:hash,restoreHandEditedCopy:true},hostWrites:false};
}
