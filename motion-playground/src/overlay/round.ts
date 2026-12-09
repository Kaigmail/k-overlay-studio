import {parseOverlay, type OverlayDoc} from "./types";
import {EFFECTS} from "../effects/registry";
import {swapKind} from "./swap";

export function stable(value: unknown): string {
  return JSON.stringify(value, (_,v) => v && typeof v === "object" && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])) : v);
}
export async function fingerprint(doc: OverlayDoc) {
  const bytes = new TextEncoder().encode(stable(doc));
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), n=>n.toString(16).padStart(2,"0")).join("");
}
export interface RoundSource {
  root: string; subtitle: string; sha256: string; srtOnly?: boolean;
}

export function readRoundSource(value: unknown): RoundSource | undefined {
  if (!value || typeof value !== "object") return;
  const {root, subtitle, sha256, srtOnly} = value as Partial<RoundSource>;
  if (typeof root !== "string" || !root || typeof subtitle !== "string" || !subtitle ||
      typeof sha256 !== "string" || !/^[a-f0-9]{64}$/i.test(sha256)) return;
  return {root, subtitle, sha256, ...(typeof srtOnly === "boolean" ? {srtOnly} : {})};
}

export interface Ticket extends RoundSource {
  project:string; round:string;
  identity:Record<string,string>; fingerprint:string; path:string;
}
export interface ResponseFile {reply?:{identity:unknown;doc:OverlayDoc};digest?:string}

export function review(base:OverlayDoc, ticket:Ticket, data:ResponseFile) {
  if(!data.reply || stable(data.reply.identity)!==stable(ticket.identity)) throw Error("本期、轮次、字幕或基准不匹配。");
  const raw = data.reply.doc;
  if(raw?.version!==1 || !Array.isArray(raw.cards) || (raw.aspect!==undefined && !["9:16","16:9"].includes(raw.aspect)))
    throw Error("回稿缺少有效的版本、画幅或卡片列表。");
  const ids=new Set<string>();
  const old=new Map(base.cards.map(c=>[c.id,c]));
  const rootFields=new Set(["version","aspect","theme","glow","breath","cam","font","inkColor","cards","refinement","handoff"]);
  if(Object.keys(raw).some(key=>!rootFields.has(key))) throw Error("回稿包含无法识别的编排字段。");
  if(raw.theme!==undefined && raw.theme!=="dark" && raw.theme!=="light") throw Error("回稿主题无效。");
  for(const key of ["glow","breath"] as const) if(raw[key]!==undefined && typeof raw[key]!=="boolean") throw Error("回稿全局字段无效："+key);
  for(const key of ["cam","font","inkColor"] as const) if(raw[key]!==undefined && typeof raw[key]!=="string") throw Error("回稿全局字段无效："+key);
  const cardFields=new Set(["id","kind","start","end","seg","lintOff","params","history"]);
  const common=["theme","accent","scale","speed","offsetX","offsetY","manualX","manualY","dimAt","dimMode","breath","sfx","sfxVolume","followCardComposition","vTier","vCamX","vCamY","vCamW","vCamH"];
  for(const c of raw.cards){
    if(typeof c?.id!=="string" || !c.id.trim() || ids.has(c.id) || !Number.isFinite(c.start) || c.start<0 || !Number.isFinite(c.end) || c.end<=c.start)
      throw Error("卡片标识重复、缺失或时段不正确。");
    if(!c.params || typeof c.params!=="object" || Array.isArray(c.params)) throw Error("缺少有效的卡片参数："+c.id);
    if(Object.keys(c).some(key=>!cardFields.has(key))) throw Error("回稿包含无法识别的卡片字段："+c.id);
    if(c.seg!==undefined && typeof c.seg!=="string") throw Error("卡片 "+c.id+" 的分组（seg）应为字符串。");
    if(c.lintOff!==undefined && typeof c.lintOff!=="boolean" &&
      !(Array.isArray(c.lintOff) && c.lintOff.every(rule=>typeof rule==="string")))
      throw Error("卡片 "+c.id+" 的免检项（lintOff）应为布尔值或字符串列表。");
    const def=EFFECTS.find(effect=>effect.id===c.kind);
    if(!def) throw Error("回稿包含未知卡片："+c.kind);
    const allowed=new Set([...Object.keys(def.defaults),...def.controls.map(control=>control.key),...common]);
    const prior=old.get(c.id);
    for(const [key,value] of Object.entries(c.params)) {
      if(!allowed.has(key) && !(prior?.kind===c.kind && Object.hasOwn(prior.params,key) && stable(prior.params[key])===stable(value)))
        throw Error(`卡片 ${c.id} 包含不支持的参数：${key}`);
    }
    ids.add(c.id);
  }
  const result=parseOverlay({...raw,cards:raw.cards.map(c=>({...c,history:undefined}))}, { preserveCardOrder: true });
  if(!result.doc || result.dropped?.length || result.warnings?.length)
    throw Error(result.error || result.warnings?.join("，") || "回稿包含未知卡片。");
  const doc=result.doc;
  const diff:string[]=[];
  const changes=(a:object,b:object,label:string)=>{
    for(const key of new Set([...Object.keys(a),...Object.keys(b)])){
      if((a===base && (key==="cards" || key==="handoff")) || (key==="history" && "kind" in a && "params" in a))continue;
      const x=Reflect.get(a,key),y=Reflect.get(b,key);
      if(stable(x)!==stable(y))diff.push(label+" · "+key+"　"+(stable(x)??"未设")+" → "+(stable(y)??"未设"));
    }
  };
  changes(base,doc,"全局");
  const prior=base.cards.filter(c=>ids.has(c.id)).map(c=>c.id);
  const after=doc.cards.filter(c=>old.has(c.id)).map(c=>c.id);
  if(stable(prior)!==stable(after))diff.push("卡片顺序："+prior.join("、")+" → "+after.join("、"));
  for(const c of base.cards)if(!ids.has(c.id))diff.push("删除 "+c.id+" · "+c.kind);
  for(const c of doc.cards){
    const before=old.get(c.id);
    if(!before){diff.push("新增 "+c.id+" · "+c.kind);continue}
    c.history=before.kind===c.kind ? before.history : swapKind(base,c.id,c.kind).cards.find(v=>v.id===c.id)?.history;
    changes({...before,params:null},{...c,params:null},c.id);
    changes(before.params,c.params,c.id);
  }
  doc.handoff=base.handoff;
  return {doc,diff};
}
