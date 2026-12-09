// Run from motion-playground: node --import tsx scripts/verify-007/draft-order.mjs
import assert from "node:assert/strict";
import {parseOverlay} from "../../src/overlay/types.ts";
import {readRoundSource,fingerprint,review} from "../../src/overlay/round.ts";

import {parseDraft} from "../../src/overlay/useLocalDraft.ts";

const card=(id,start)=>({id,kind:"info-board",start,end:start+10,params:{}});
const original=parseOverlay({version:1,aspect:"9:16",cards:[card("a",4),card("b",5)]}).doc;
assert(original);
const base={...original,cards:[{...original.cards[0],start:6},original.cards[1]]};
const saved=JSON.parse(JSON.stringify(base));
assert.deepEqual(parseOverlay(saved).doc.cards.map(c=>c.id),["b","a"]); // Ordinary imports stay unchanged.
const reopened=parseOverlay(saved,{preserveCardOrder:true}).doc;
assert.deepEqual(reopened.cards.map(c=>c.id),["a","b"]);
assert.equal(await fingerprint(reopened),await fingerprint(base));
const edited={...reopened,cards:[{...reopened.cards[0],start:7},reopened.cards[1]]};
assert.notEqual(await fingerprint(edited),await fingerprint(base));
const identity={round:"007-regression"};
const run=doc=>review(base,{identity},{reply:{identity,doc}});
assert.deepEqual(run(structuredClone(base)).diff,[]);
assert(run({...base,cards:[...base.cards].reverse()}).diff.some(line=>line.startsWith("卡片顺序：")));
console.log("Draft reopen keeps the pending round valid; real edits and order changes remain detectable");

const modified=structuredClone(base);
modified.cards[0].params.unregisteredEffect=true;
assert.throws(()=>run(modified),/不支持的参数/);
assert.throws(()=>run({...base,garbage:true}),/无法识别的编排字段/);

const source={root:"D:/Sample footage",subtitle:"D:/Sample footage/Word/captions.srt",sha256:"a".repeat(64),srtOnly:false};
const record=parseDraft(JSON.stringify({project:{id:"12345678",name:"Sample",roundSource:source,verifiedOriginal:true},overlay:base,origin:original,revision:4}));
assert.deepEqual(record.project.roundSource,source);
assert.equal(record.project.verifiedOriginal,true);
assert.deepEqual(record.origin,JSON.parse(JSON.stringify(original)));
assert.equal(parseDraft(JSON.stringify({project:{id:"legacy"},overlay:base})).project.roundSource,undefined);
assert.equal(parseDraft(JSON.stringify({project:{id:"12345678",roundSource:{...source,sha256:"wrong"}},overlay:base})).project.roundSource,undefined);
assert.deepEqual(readRoundSource({...source,destinationId:"stale-native-token"}),source);
console.log("Round source and verified origin survive disk reload without restoring stale desktop destination tokens");

// A malformed reply must not silently clear grouping or lint exceptions.
const grouped={...base,cards:[{...base.cards[0],seg:"图表",lintOff:["example"]},base.cards[1]]};
const reviewGrouped=doc=>review(grouped,{identity},{reply:{identity,doc}});
for(const [field,values] of [["seg",[123,null,{}]],["lintOff",["example",[1],null]]]){
  for(const value of values){
    const reply=structuredClone(grouped);reply.cards[0][field]=value;
    assert.throws(()=>reviewGrouped(reply),new RegExp(field));
  }
}
const valid=structuredClone(grouped);valid.cards[0].seg="新分组";valid.cards[0].lintOff=["updated"];
assert.equal(reviewGrouped(valid).doc.cards[0].seg,"新分组");
assert.deepEqual(reviewGrouped(valid).doc.cards[0].lintOff,["updated"]);
const cleared=structuredClone(grouped);delete cleared.cards[0].seg;cleared.cards[0].lintOff=false;
assert.equal(reviewGrouped(cleared).doc.cards[0].seg,undefined);
assert.equal(reviewGrouped(cleared).doc.cards[0].lintOff,undefined);
assert.equal(parseOverlay({...grouped,cards:[{...grouped.cards[0],seg:123},grouped.cards[1]]}).doc.cards[0].seg,undefined);
console.log("Malformed round grouping and lint exceptions are rejected; valid edits and legacy import still work");
