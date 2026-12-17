import type {OverlayCard} from "../types";
import type {Request} from "./plan";

export const verifiedBuild = "11.9.3.14945";
export const variants = new Map([
  ["kinetic-focus","underline"],["kinetic-keyword","pop"],
  ["kinetic-reveal","rise"],["quote-lockup","right"],
]);
export type TextPolicy = {build:string; accept:string[]; required:string[]; hybrid?:string[]; requiredHybrid?:string[]};

export function decideText(job:Request,cards:OverlayCard[],raw:OverlayCard[],manual:boolean) {
  const policy=job.textPolicy;
  if (!policy) return mainTitle(job,cards);
  const [card]=cards, {id,kind,params:p}=card;
  const quote=kind==="quote-lockup";
  const sourceField=quote?"quote":"title";
  const split=cards.some(c=>policy.hybrid?.includes(c.id));
  const fallback=(reason:string)=>{
    if(cards.some(c=>policy.requiredHybrid?.includes(c.id))) throw new Error(id+" 必须分层，已阻止交付："+reason);
    if (cards.some(c=>policy.required.includes(c.id))) throw new Error(id+" 必须可编辑，已阻止交付："+reason);
    return {mode:"flattened",requestedMode:split?"hybrid":"native",fallbackReason:reason,losses:["内部文字回源修改"],
      editableFields:["position"],reviewRequired:true};
  };
  for(const c of cards) {
    if (!variants.has(c.kind)) continue;
    const value=raw.find(r=>r.id===c.id)?.params?.[c.kind==="quote-lockup"?"quote":"title"];
    if(typeof value!=="string" || !value.trim() || (c.kind==="quote-lockup" && !value.replace(/\|/g,"").trim()))
      throw new Error(c.id+" 缺少显式主文案，请先填写");
  }
  if(cards.length!==1) return fallback("联动组不能拆分");
  if(!variants.has(kind)) return fallback("此卡未开放拆字，数据和图形须一起更新");
  if(policy.build!==verifiedBuild || job.preset.resolution!=="1080p" ||
     (job.scale??1)!==1 || (job.speed??1)!==1) return fallback("版本、分辨率或倍率未验证");
  if(variants.get(kind)!==(quote?p.side:p.variant)) return fallback("此变体未验证");
  if(manual || p.offsetX || p.offsetY || p.rotation || (p.scale??1)!==1 ||
     (p.position??"center")!=="center" || p.centerOnStage) return fallback("需保留手调布局");
  if(!quote && p.fontSize!==82) return fallback("字号未验证，保留原排版");
  if(quote ? p.author : p.label || p.subtitle) return fallback("保留署名、标签或副标题");
  const value=String(p[sourceField]);
  const text=quote ? value.split("|").map(s=>s.trim()).filter(Boolean)
    .map(s=>s.replace(/\*([^*]+)\*|~([^~]+)~/g,(_,a,b)=>a??b)).join("\n") : value;
  if(!text.trim() || /[\r\n]/.test(value) || text.split("\n").length>2 ||
     text.split("\n").some(s=>Array.from(s).length>10)) return fallback("换行或宽度需人工复核，请缩短文案");
  if(!policy.accept.includes(id)) return fallback("未确认只要主文字，保留原动画和样式");
  if(split){
    if(kind!=="kinetic-focus" || p.keyword || !/^[\u4e00-\u9fff]{1,7}$/u.test(text) ||
       p.opacity!==1 || p.entrance!=="signature" || p.exit!=="fade" || p.easing!=="soft" ||
       job.programRate.join()!=="24,1" || job.preset.fps!==24 || card.end-card.start<2)
      return fallback("分层仅验证 24 帧、默认动画、无关键词的单行一至七个汉字");
    const info={requestedMode:"hybrid",sourceField,text,editableFields:["text","position"],reviewRequired:true};
    if((!p.decoration && !p.surface) || p.__minimalMode){
      if(policy.requiredHybrid?.includes(id)) return fallback("没有可见装饰");
      return {...info,mode:"native",fallbackReason:"无装饰，改交原生文字",losses:["系统字体替代，文字动画不保留"]};
    }
    if(p.decoration!==true || p.surface!==true || p.background!=="#17191d" || p.accentColor!=="#dfff60" ||
       p.color!=="#f6f5ef" || p.font || p.followCardComposition)
      return fallback("需启用默认背景与装饰，保留自定义配色、字体或运镜时请用整卡");
    return {...info,mode:"hybrid",fallbackReason:null,
      losses:["主文字居中，系统字体替代，文字动画不保留。限单行七个汉字，改字后复核边界。两层未锁定，须同时移动或改用整卡"]};
  }
  return {mode:"native",requestedMode:"native",sourceField,text,editableFields:["text","position"],
    losses:["仅主文字，取消逐字或渐显动画、装饰和混色强调，系统字体替代，可能向内移位，字号、位置与换行需复核"],
    reviewRequired:true,fallbackReason:null};
}

// Experimental G1 only. Never simplify a linked unit or infer consent.
export function mainTitle(job: Request, cards: OverlayCard[]) {
  if (!cards.some(c=>job.modeByCard?.[c.id]==="native")) return {};
  const [c] = cards, p = c.params;
  if (job.projectId!=="K010-G1" || job.g1?.build!=="11.9.3.14945" ||
      job.g1.mainTextOnly!==true || job.aspect!=="9:16" || cards.length!==1 ||
      c.kind!=="kinetic-focus" || p.variant!=="underline" || p.decoration!==false ||
      p.label!=="" || p.subtitle!=="" || p.keyword!=="" ||
      typeof p.title!=="string" || !p.title.trim() || /[\r\n]/.test(p.title))
    throw new Error("G1 仅允许明确选择仅主文案的独立测试标题");
  return {mode:"native",requestedMode:"native",text:p.title,editableFields:["text","position"],
    losses:["仅主文案，动画不保留，宿主字体和字号需复核"],reviewRequired:true,fallbackReason:null};
}
