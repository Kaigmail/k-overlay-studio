// Run from motion-playground: node --import tsx scripts/verify-007/draft-order.mjs
import assert from "node:assert/strict";
import {parseOverlay} from "../../src/overlay/types.ts";
import {fingerprint,review} from "../../src/overlay/round.ts";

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
