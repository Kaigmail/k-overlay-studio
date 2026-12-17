import { digest } from "../package.mjs";

const ordered = value => Array.isArray(value) ? value.map(ordered) :
  value && typeof value === "object" ? Object.fromEntries(Object.keys(value).sort().map(k=>[k,ordered(value[k])])) : value;
export const fingerprint = value => digest([ordered(value)]);
export const equal = (a,b) => fingerprint(a) === fingerprint(b);
const orderedIds = xs => [...xs].sort();
const omitted = (o,keys) => Object.fromEntries(Object.entries(o).filter(([key])=>!keys.includes(key)));
const signature = (unit,doc,context,{withoutTime=false}={}) => {
  const cards = unit.cardIds.map(id=>doc.cards.find(c=>c.id===id));
  const contextFields = {
    canvas:context.canvas,programRate:context.programRate,renderRate:context.renderRate,
    renderer:context.engine?.renderer, version:context.engine?.version,
    fonts:context.engine?.fonts,
    assets:Object.fromEntries(Object.entries(context.engine?.assets??{}).filter(([name])=>
      cards.some(card=>{try{return decodeURIComponent(JSON.stringify(card?.params??{})).includes(name)}catch{return true}}))),
    sounds:(context.sounds??[]).filter(s=>unit.cardIds.includes(s.cardId)).map(s=>omitted(s,["file"])),
    tuning:[context.scale??context.job?.scale??1,context.speed??context.job?.speed??1],
    srt:context.srtKey,
  };
  return fingerprint([contextFields,omitted(doc,["cards","handoff","ui","updatedAt","createdAt","savedAt"]),
    cards.map(c=>omitted(c??{},withoutTime?["start","end"]:[])),
    omitted(unit,["layers","fingerprints","expanded","reason","fallbackReason","names",
      ...(withoutTime?["program","render","targetUs","seconds"]:[])])]);
};
const duration = ({in:i,out:o})=>o-i;
export function impact(base,previous,next,doc) {
  const old = new Map(base.units.map(u=>[u.id,u]));
  const upcoming = new Map(next.units.map(u=>[u.id,u]));
  const partial = next.scope !== "all";
  const slots = [];
  for(const n of next.units){
    const b=old.get(n.id);
    const overlaps = base.units.filter(u=>u.cardIds.some(id=>n.cardIds.includes(id))).map(u=>u.id);
    if(!b){
      slots.push({action:"add",next:n,oldIds:orderedIds(overlaps),newIds:[n.id]});
      continue;
    }
    const same = signature(b,previous,base) === signature(n,doc,next);
    const retime = !same && n.mode==="flattened" && n.cardIds.length===1 &&
      Array.isArray(n.dependencies) && n.dependencies.length===0 && !(n.dependsOn??[]).length &&
      !doc.cam && !previous.cam && !Object.keys(next.engine?.assets??{}).length &&
      !(next.sounds??[]).some(s=>n.cardIds.includes(s.cardId)) &&
      duration(b.program)===duration(n.program) && duration(b.render)===duration(n.render) &&
      b.program.in!==n.program.in &&
      signature(b,previous,base,{withoutTime:true})===signature(n,doc,next,{withoutTime:true});
    slots.push({action:same?"unchanged":retime?"retime":"rerender",base:b,next:n,oldIds:[b.id],newIds:[n.id]});
  }
  for (const b of base.units) if(!upcoming.has(b.id)) {
    const overlaps=next.units.filter(u=>u.cardIds.some(id=>b.cardIds.includes(id))).map(u=>u.id);
    if(partial && !overlaps.length) continue;
    slots.push({action:"retire",base:b,oldIds:[b.id],newIds:orderedIds(overlaps)});
  }
  return slots.sort((a,b)=>(a.next??a.base).id.localeCompare((b.next??b.base).id));
}
