import { check } from "../package.mjs";
import { equal } from "./impact.mjs";

export const HOST_FIELDS = ["identity","track","media","range","sourceIn","duration","speed","scale","xy","crop","z"];
export const TEXT_FIELDS = ["identity","track","range","text","style","xy","scale","z"];
const textStyle = {style:null,xy:null,scale:null,z:null};
export function bind(base,hash,binding,host,hostSourceHash=null,hostSource=null){
  if(binding){
    check(binding.schema===1 && binding.projectId===base.projectId && binding.cutId===base.cutId &&
      binding.revision===base.revision && binding.manifestSha256===hash &&
      /^[a-f0-9]{64}$/u.test(binding.sourceSha256??"") && equal(binding.canvas,base.canvas) &&
      binding.build===(base.textPolicy?.build??base.g1?.build) &&
      Array.isArray(binding.layers),"绑定项目、母版、画幅或剪映版本不符");
  }
  if(hostSourceHash!==null) check(binding && binding.sourceSha256===hostSourceHash,"剪映源清单指纹与初始绑定不符");
  if(host){
    check(host.schema===1 && host.projectId===base.projectId && host.cutId===base.cutId &&
      host.baseManifestSha256===hash && typeof host.copy==="string" && host.copy.trim() &&
      typeof host.evidence==="string" && host.evidence.trim() &&
      host.build===(base.textPolicy?.build??base.g1?.build) && host.segments && !Array.isArray(host.segments) &&
      typeof host.segments==="object","现场记录未绑定同一母版、构建或副本");
  }
  const manual=binding?.evidence==="manual-reopen";
  const manualRows=manual&&hostSource?.recordKind==="manual-initial-placement"&&hostSource.hostCopy===host?.copy&&
    hostSource.baseManifestSha256===hash&&Array.isArray(hostSource.layers)?hostSource.layers:[];
  return {
    copy:host?.copy??null,
    evidence:host?.evidence==="manual-reopen"?"manual-reopen":null,
    protected:(binding?.layers??[]).filter(l=>!l.unitId).map(l=>({role:l.role,sourceId:l.sourceId,track:l.track,segment:l.segment})),
    layer(unit,layer){
      const all=binding?.layers??[];
      const matches=all.filter(l=>l.unitId===unit.id && l.layerId===layer.id && l.status==="verified");
      const b=matches.length===1?matches[0]:null;
      const location=b?.track && b?.segment && all.filter(l=>l.segment===b.segment).length===1 &&
        equal(b.time,unit.targetUs) && (layer.type!=="media" || b.sha256===layer.sha256) ?
        {track:b.track,segment:b.segment} : null;
      const record=hostSourceHash!==null && location && Object.hasOwn(host?.segments??{},location.segment)?host.segments[location.segment]:null;
      const checks=layer.type==="text"?TEXT_FIELDS:HOST_FIELDS;
      const first=manualRows.filter(r=>r.unitId===unit.id&&r.layerId===layer.id&&r.actual?.identity===b?.segment&&r.actual?.track===b?.track);
      const initialZ=first.length===1&&Number.isSafeInteger(first[0].actual.z)&&first[0].actual.z>=0?first[0].actual.z:null;
      const baseline=layer.type==="text"?{...textStyle,style:layer.style,text:layer.text,range:unit.targetUs,track:b?.track,identity:b?.segment}:
        {identity:b?.segment,track:b?.track,media:layer.sha256,range:unit.targetUs,sourceIn:0,duration:unit.targetUs.duration,
          speed:1,scale:1,xy:[0,0],crop:"none",z:unit.z};
      if(manual)baseline.z=initialZ;
      if(!record || record.layerId!==layer.id || record.unitId!==unit.id)
        return {state:"unknown",location,unknown:checks,changed:[],values:null};
      if(record.missing===true) return {state:"changed",location,unknown:[],changed:["missing"],values:null};
      const verified=record.values && typeof record.values==="object"?record.values:{};
      const unknown=checks.filter(k=>!Object.hasOwn(verified,k)||(manual&&k==="z"&&initialZ===null));
      const changed=checks.filter(k=>Object.hasOwn(verified,k) && !(manual&&k==="z"&&initialZ===null) && !equal(verified[k],baseline[k]));
      return {state:changed.length || record.locked===true?"changed":unknown.length?"unknown":"verified-unchanged",
        location,unknown,changed:record.locked===true?[...changed,"locked"]:changed,values:verified};
    },
  };
}
