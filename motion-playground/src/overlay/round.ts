import {parseOverlay, type OverlayDoc} from "./types";
import {swapKind} from "./swap";

export function stable(value: unknown): string {
  return JSON.stringify(value, (_,v) => v && typeof v === "object" && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])) : v);
}
export async function fingerprint(doc: OverlayDoc) {
  const bytes = new TextEncoder().encode(stable(doc));
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)), n=>n.toString(16).padStart(2,"0")).join("");
}
export interface Ticket {
  project:string; round:string; root:string; subtitle:string; sha256:string;
  identity:Record<string,string>; fingerprint:string; path:string;
}
export interface ResponseFile {reply?:{identity:unknown;doc:OverlayDoc};digest?:string}

export function review(base:OverlayDoc, ticket:Ticket, data:ResponseFile) {
  if(!data.reply || stable(data.reply.identity)!==stable(ticket.identity)) throw Error("本期、轮次、字幕或基准不匹配。");
  const raw = data.reply.doc;
  if(raw?.version!==1 || !Array.isArray(raw.cards) || (raw.aspect!==undefined && !["9:16","16:9"].includes(raw.aspect)))
    throw Error("回稿缺少有效的版本、画幅或卡片列表。");
  const ids=new Set<string>();
  for(const c of raw.cards){
    if(typeof c?.id!=="string" || !c.id.trim() || ids.has(c.id) || !Number.isFinite(c.start) || c.start<0 || !Number.isFinite(c.end) || c.end<=c.start)
      throw Error("卡片标识重复、缺失或时段不正确。");
    if(!c.params || typeof c.params!=="object" || Array.isArray(c.params)) throw Error("缺少有效的卡片参数："+c.id);
    ids.add(c.id);
  }
  const result=parseOverlay({...raw,cards:raw.cards.map(c=>({...c,history:undefined}))}, { preserveCardOrder: true });
  if(!result.doc || result.dropped?.length || result.warnings?.length)
    throw Error(result.error || result.warnings?.join("，") || "回稿包含未知卡片。");
  const doc=result.doc;
  const diff:string[]=[];
  const old=new Map(base.cards.map(c=>[c.id,c]));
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
