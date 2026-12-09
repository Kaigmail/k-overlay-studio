// TSX_TSCONFIG_PATH=tsconfig.app.json node --import tsx scripts/verify-007/swap-history.mjs
import assert from "node:assert/strict";
import {parseOverlay} from "../../src/overlay/types.ts";
import {swapKind} from "../../src/overlay/swap.ts";
import {collectVideoUses} from "../collect-video-uses.ts";
import {fixtures} from "./fixtures.mjs";
const parse=doc=>{
  const result=parseOverlay(JSON.stringify(doc),{preserveCardOrder:true});
  assert(result.doc,result.error);
  return result.doc;
};
const draft=parse(fixtures().edited);
const id="card-6";
const get=doc=>doc.cards.find(card=>card.id===id);
const initial=get(draft);
const sibling=draft.cards[1];
const layout=draft.refinement.byCard[id];
const target=swapKind(draft,id,"demo-tour");
const media="/_media/not-a-real-source.mp4";
const withVideo={...target,cards:target.cards.map(card=>card.id===id?{
  ...card,params:{...card.params,videoSrc:media,clipStart:1.25},
}:card)};
assert.equal(collectVideoUses(withVideo,4)[0][1][0].start,1.25);
const back=swapKind(withVideo,id,initial.kind);
assert.deepEqual(collectVideoUses(back,4),[]);
const handEdited={...back,cards:back.cards.map(card=>card.id===id?{
  ...card,end:card.end+0.25,params:{...card.params,sfx:"none"},
}:card)};
const reopened=parse(handEdited);
const restoredB=swapKind(reopened,id,"demo-tour");
assert.equal(get(restoredB).params.videoSrc,media);
assert.equal(get(restoredB).params.clipStart,1.25);
const restoredA=swapKind(restoredB,id,initial.kind,true);
assert.deepEqual(get(restoredA).params,initial.params);
assert.equal(get(restoredA).start,initial.start);
assert.equal(get(restoredA).end,initial.end+0.25);
assert.deepEqual(restoredA.refinement.byCard[id],layout);
assert.deepEqual(restoredA.refinement.paintOrder,draft.refinement.paintOrder);
assert.deepEqual(restoredA.cards[1],sibling);
for (const state of Object.values(get(restoredA).history.saved)) {
  assert(!Object.hasOwn(state,"history"));
}
console.log("Swap A → B → A, JSON reopen, media scan and per-card layout/history OK");
