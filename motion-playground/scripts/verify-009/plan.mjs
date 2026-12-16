import assert from "node:assert/strict";
import { backdropFixture, fixture } from "./fixtures.mjs";
import { planDelivery, validateCandidate } from "../../src/overlay/delivery/plan.ts";
import { parseOverlay } from "../../src/overlay/types.ts";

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
const pick = (source,id) => plan({type:"ids",ids:[id]},source).units;
const glass = backdropFixture().doc;
const pane = glass.cards.at(-1);
pane.seg = "separate";
assert(glass.cards.every(c=>c.renderDependencies===undefined));
const [merged] = pick(glass,"a");
assert.deepEqual(merged.cardIds,["a","b","icon"]);
assert.match(merged.reason,/底幕/);
assert.equal(pick(glass,"icon")[0].id,merged.id);
assert.deepEqual(pick(glass,"bar")[0].cardIds,["bar"]);
assert.throws(()=>pick({...glass,cam:"test.mp4"},"b"),e=>e.code===3 && /icon.*关闭模糊/.test(e.message));
pane.params.blur = 0;
assert.deepEqual(pick(glass,"a")[0].cardIds,["a","b"]);
assert.deepEqual(pick(glass,"icon")[0].cardIds,["icon"]);
pane.kind = "frost-screen";
pane.params = {};
const [fallback] = pick(glass,"a");
assert.match(fallback.reason,/无法证明独立/);
assert.equal(fallback.cardIds.length,glass.cards.length);
assert.throws(()=>pick({...glass,cam:"test.mp4"},"a"),/icon.*整片导出/);
const subtitle = "a".repeat(64);
const candidate = {version:1, aspect:"9:16",handoff:{srt:"test.srt",srtSha256:subtitle,missing:[]},
  cards:["one","two"].map(id=>({id,kind:"stat-proof",start:1,end:2,params:{}}))};
candidate.cards[0].renderDependencies = [{type:"sample",cardId:"two"}];
const accept = () => validateCandidate(candidate,"test.srt",subtitle,"9:16").result.doc;
assert.deepEqual(pick(accept(),"one")[0].cardIds,["one","two"]);
candidate.cards[0].renderDependencies[0].cardId = "gone";
assert.throws(accept,/one.*gone/);
for (const type of ["mask","sample","layout","continuation","transform"]) {
  const linked = structuredClone(doc);
  linked.cards.at(-1).seg = "second";
  linked.cards.at(-1).renderDependencies = [{type,cardId:"a"}];
  const reopened = parseOverlay(JSON.stringify(linked)).doc;
  const [unit] = pick(reopened,"b");
  assert.deepEqual(unit.cardIds,["a","b","icon"]);
  assert.deepEqual(unit.expanded,["a","icon"]);
  assert(unit.dependencies.some(edge=>edge.type===type && edge.from==="icon" && edge.to==="a"));
  assert.equal(pick(reopened,"icon")[0].id,unit.id);
  assert.equal(plan({type:"group",group:"second"},linked).units[0].id,unit.id);
  assert.equal(plan({type:"all"},linked).units[0].reason,"独立");
}
const cycle = structuredClone(doc);
const link = (from,to) => cycle.cards.find(c=>c.id===from).renderDependencies = [{type:"continuation",cardId:to}];
link("title","focus");
link("focus","icon");
assert.deepEqual(pick(cycle,"title")[0].cardIds,["title","focus","a","b","icon"]);
link("icon","title");
const loop = pick(cycle,"icon")[0];
assert.deepEqual(loop.render,{in:24,out:2448});
assert.match(loop.reason,/跨层/);
assert.deepEqual(plan({type:"range",in:30,out:31},cycle).units[1].cardIds,loop.cardIds);
const interleaved = structuredClone(doc);
interleaved.refinement.paintOrder = ["bar","title","focus","a","icon","b"];
assert.deepEqual(pick(interleaved,"a")[0].cardIds,["a","icon","b"]);
const free = structuredClone(doc);
free.refinement.byCard.b = structuredClone(free.refinement.byCard.title);
assert.deepEqual(pick(free,"a")[0].cardIds,["a"]);
assert.deepEqual(pick(free,"b")[0].cardIds,["b"]);
const regrouped = structuredClone(doc);
regrouped.refinement.byCard.icon = {frames:{"9:16":{current:{mode:"auto",group:"proof"}}}};
assert.deepEqual(pick(regrouped,"a")[0].cardIds,["a","b","icon"]);
for (const value of [null,{},[null],[{type:"other",cardId:"a"}],[{type:"sample",cardId:"gone"}],
  [{type:"mask",cardId:"icon"}],[{type:"layout",cardId:"a",unknown:true}]]) {
  const invalid = structuredClone(doc);
  invalid.cards.at(-1).renderDependencies = value;
  assert.throws(()=>pick(invalid,"a"),e=>e.code===3 && e.message.includes("icon"));
}
const camera = structuredClone(doc);
camera.cam = "test.mp4";
camera.cards.at(-1).kind = "focus-card";
camera.cards.at(-1).renderDependencies = [{type:"sample",cardId:"a"}];
assert.throws(()=>pick(camera,"b"),/icon.*口播/);
camera.cards.at(-1).renderDependencies = [];
camera.cards[1].params.followCardComposition = true;
assert(plan(job.selection,camera).cameraActions.includes("title"));
console.log("PASS selection, stable IDs, closure, timing and invalid requests");
