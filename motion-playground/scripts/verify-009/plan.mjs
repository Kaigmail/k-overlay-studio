import assert from "node:assert/strict";
import { fixture } from "./fixtures.mjs";
import { planDelivery } from "../../src/overlay/delivery/plan.ts";

const { doc, job } = fixture();
const plan = (selection = job.selection, source = doc, overrides = {}) =>
  planDelivery(source, { ...job, selection, ...overrides });
const first = plan();
assert.deepEqual(first, plan());
assert.deepEqual(first.units.map(u => u.cardIds), [["title"], ["a","b"]]);
const group = first.units[1];
assert.deepEqual(group.program, { in: 2398, out: 2446 });
assert.deepEqual(group.render, { in: 2400, out: 2448 });
for (const selection of [{type:"group", group:"proof"}, {type:"ids",ids:["b"]}]) {
  assert.deepEqual(plan(selection).units, [{ ...group, expanded: selection.type === "group" ? [] : ["a"] }]);
}
assert.deepEqual(plan({type:"range",in:2398,out:2399}).units.flatMap(u=>u.cardIds), ["bar","a","b","icon"]);
const other = structuredClone(doc);
other.cards.reverse();
other.cards.find(c=>c.id==="a").params.title = "新版";
other.cards.find(c=>c.id==="b").start += 0.2;
assert.equal(plan(undefined,other).units[1].id, group.id);
for (const selection of [{type:"ids",ids:[]},{type:"ids",ids:["a","a"]},{type:"ids",ids:["missing"]},
  {type:"all",ids:["a"]},{type:"range",in:5,out:5},{type:"range",in:3,out:2}]) assert.throws(()=>plan(selection));
assert.throws(()=>plan(undefined,{...doc,cards:[...doc.cards,doc.cards[0]]}));
assert.throws(()=>plan(undefined,doc,{preset:{resolution:"1080p",fps:"30000/1001"}}));
assert.throws(()=>plan(undefined,{...doc,cards:doc.cards.map(c=>c.id==="title"?{...c,start:1.001,end:1.002}:c)}));
assert.deepEqual(doc,fixture().doc);
console.log("PASS selection, stable IDs, closure, timing and invalid requests");
