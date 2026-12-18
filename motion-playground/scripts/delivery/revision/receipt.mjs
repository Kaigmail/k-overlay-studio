import { check,write } from "../package.mjs";
const hash = value => typeof value==="string" && /^[a-f0-9]{64}$/u.test(value);

export function receipt(delta,prior,record) {
  const {operationKey,status,actual}=record;
  const action=delta.actions?.find(a=>a.operationKey===operationKey);
  check(delta.schema===1 && hash(delta.baseManifestSha256) && hash(operationKey) && action &&
    ["confirmed","withdrawn"].includes(status) && typeof delta.hostCopy==="string" && record.copy===delta.hostCopy,
  "确认须对应同一母版、操作和工程副本");
  const manual=record.evidence==="manual-reopen";
  check(delta.hostEvidence!=="manual-reopen"||manual,"人工现场记录只能生成明确标识的人工回执");
  if(manual){
    const complete=v=>v!==null&&v!==undefined;
    check(record.reopened===true&&typeof record.observedAt==="string"&&record.observedAt.trim()&&
      typeof record.backup==="string"&&record.backup.trim(),"人工回执须有关闭重开、核对时间及手改备份");
    if(status==="confirmed"){
      const fields=action.type==="media"?["sha256","sourceIn","duration","speed","scale","xy","crop","z"]:["text","style","xy","scale","z"];
      check(actual&&fields.every(k=>complete(actual[k]))&&actual.track===action.host?.track,
        "人工确认须实测全部变换且核对原目标轨");
      check(Number.isFinite(actual.scale)&&actual.scale>0&&Number.isSafeInteger(actual.z)&&
        Array.isArray(actual.xy)&&actual.xy.length===2&&actual.xy.every(Number.isFinite),"人工核对变换格式不符");
      if(action.type==="media") check(Number.isSafeInteger(actual.sourceIn)&&actual.sourceIn>=0&&
        Number.isSafeInteger(actual.duration)&&actual.duration>0&&Number.isFinite(actual.speed)&&actual.speed>0&&
        actual.sha256===(action.candidate?.sha256??action.previous?.sha256),
        "人工确认须实测目标素材摘要");
    }
  }
  const history=prior?.history??[];
  check(!prior || (prior.schema===1 && prior.projectId===delta.projectId && prior.cutId===delta.cutId &&
    prior.baseManifestSha256===delta.baseManifestSha256 && prior.nextRevision===delta.nextRevision && prior.hostCopy===delta.hostCopy &&
    Array.isArray(history)),"确认记录与返修包不符");
  const last=history.filter(e=>e.operationKey===operationKey).at(-1);
  if(last?.status===status) return prior;
  if(status==="confirmed") {
    check(!["conflict","retire","add"].includes(action.action),"有冲突或重绑项须先人工核对并重新生成替换单");
    check(typeof actual?.track==="string" && actual.track && typeof actual.segment==="string" && actual.segment &&
      actual.range?.start===action.targetUs.next.start && actual.range?.duration===action.targetUs.next.duration &&
      (action.candidate?.sha256==null || actual.sha256===action.candidate.sha256) &&
      (action.text?.next==null || actual.text===action.text.next),"须记录实际新定位、区间及内容");
  } else check(last?.status==="confirmed","没有可撤回的确认");
  const entry={operationKey,status,...(manual?{evidence:"manual-reopen",observedAt:record.observedAt,backup:record.backup}:{}),...(status==="confirmed"?{actual:{
    track:actual.track,segment:actual.segment,range:actual.range,sha256:actual.sha256??null,text:actual.text??null,
    ...Object.fromEntries(["sourceIn","duration","speed","scale","xy","crop","z","style"].filter(k=>Object.hasOwn(actual,k)).map(k=>[k,actual[k]])),
  }}:{})};
  return {schema:1,projectId:delta.projectId,cutId:delta.cutId,baseManifestSha256:delta.baseManifestSha256,
    nextRevision:delta.nextRevision,hostCopy:delta.hostCopy,history:[...history,entry]};
}
export function saveReceipt(out,delta,prior,record) { write(out,receipt(delta,prior,record)); }
