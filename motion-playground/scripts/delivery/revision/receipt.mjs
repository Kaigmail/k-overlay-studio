import { check,write } from "../package.mjs";
const hash = value => typeof value==="string" && /^[a-f0-9]{64}$/u.test(value);

export function receipt(delta,prior,record) {
  const {operationKey,status,actual}=record;
  const action=delta.actions?.find(a=>a.operationKey===operationKey);
  check(delta.schema===1 && hash(delta.baseManifestSha256) && hash(operationKey) && action &&
    ["confirmed","withdrawn"].includes(status) && typeof delta.hostCopy==="string" && record.copy===delta.hostCopy,
  "确认须对应同一母版、操作和工程副本");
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
  const entry={operationKey,status,...(status==="confirmed"?{actual:{
    track:actual.track,segment:actual.segment,range:actual.range,sha256:actual.sha256??null,text:actual.text??null,
    ...Object.fromEntries(["sourceIn","duration","speed","scale","xy","crop","z","style"].filter(k=>Object.hasOwn(actual,k)).map(k=>[k,actual[k]])),
  }}:{})};
  return {schema:1,projectId:delta.projectId,cutId:delta.cutId,baseManifestSha256:delta.baseManifestSha256,
    nextRevision:delta.nextRevision,hostCopy:delta.hostCopy,history:[...history,entry]};
}
export function saveReceipt(out,delta,prior,record) { write(out,receipt(delta,prior,record)); }
