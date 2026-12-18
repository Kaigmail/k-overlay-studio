import assert from "node:assert/strict";
import { planDelivery } from "../../src/overlay/delivery/plan.ts";
import { parseOverlay } from "../../src/overlay/types.ts";

export const fixture30=()=>({
  doc:{version:1,aspect:"9:16",cards:["stat-proof","formula-pill","stat-proof"].map((kind,i)=>({
    id:"c"+i,kind,start:i*4,end:i*4+3,params:i===1?{text:"输入 → 输出",position:"left"}:{value:i+1,kickerZh:"测试"}
  }))},
  job:{schema:1,projectId:"test",cutId:"cut",source:"overlay.json",srt:null,
    unboundReason:"synthetic",aspect:"9:16",programRate:[24,1],programFrames:288,
    preset:{resolution:"1080p",fps:24},selection:{type:"all"}}
});
export const mixedFixture30=()=> {
  const {doc,job}=fixture30();
  const kinds=["stat-proof","formula-pill","stat-proof","formula-pill","stat-proof","formula-pill","formula-pill","bar-race"];
  return {doc:{...doc,cards:kinds.map((kind,i)=>({id:"c"+i,kind,start:i*4,end:i*4+3,
    params:kind==="formula-pill"?{text:"A + B = C",position:"left",sfx:"none"}:
    kind==="bar-race"?{kicker:"COMPARISON",kickerZh:"\u6d4b\u8bd5\u5bf9\u6bd4",rows:"A 12|B 48|C 96",unit:"%",stepMs:300,verdict:"C",position:"left",sfx:"none"}:
    {value:i===0?12.3:i+1,kicker:i===0?"DEMOX  \u00b7  2010\u20132015":"",kickerZh:i===0?"\u5e74\u5ea6\u5e73\u5747\u589e\u5e45":"\u6d4b\u8bd5",suffix:"%",position:"top-left",sfx:"none"}}))},job:{...job,programFrames:768}};
};
export const sgrFixture30=()=>{
  const mixed=mixedFixture30();
  const extra=["blur-text","info-board","term-card","punch-pill","pin-board","type-shift"];
  const cards=mixed.doc.cards.concat(extra.map((kind,i)=>({id:"c"+(i+8),kind,start:(i+8)*4,end:(i+8)*4+3,params:{sfx:"none"}})));
  return {doc:{...mixed.doc,cards},job:{...mixed.job,programFrames:cards.length*96}};
};
const sgr=sgrFixture30();
for(const count of [25,28]){
  const cards=Array.from({length:count},(_,i)=>({...structuredClone(sgr.doc.cards[i%sgr.doc.cards.length]),id:"sgr"+i,start:6*i,end:6*i+5}));
  assert.equal(planDelivery({...sgr.doc,cards},{...sgr.job,programFrames:4320}).units.length,count);
}
const overlap=structuredClone(sgr.doc);
overlap.cards[8].start=28; overlap.cards[8].end=31;
const overlapUnits=planDelivery(overlap,sgr.job).units;
assert.equal(overlapUnits.length,13);
assert(overlapUnits.some(u=>u.cardIds.includes("c7")&&u.cardIds.includes("c8")&&u.dependencies.some(e=>e.type==="localOverlap")));
const follow=structuredClone(sgr.doc);
follow.cam="preview.mp4";
follow.cards[7].params.followCardComposition=true;
assert.throws(()=>planDelivery(follow,sgr.job));
const {doc,job}=fixture30();
const mixed=mixedFixture30();
assert.equal(planDelivery({...mixed.doc,cards:mixed.doc.cards.slice(0,7)},mixed.job).units.length,7);
assert.equal(planDelivery(mixed.doc,mixed.job,"local-paint-v2").units.length,1);
const mixedUnits=planDelivery(mixed.doc,mixed.job).units;
assert.deepEqual(mixedUnits.map(u=>u.cardIds),mixed.doc.cards.map(c=>[c.id]));
assert.deepEqual(mixedUnits.map(u=>u.program),mixed.doc.cards.map((_,i)=>({in:i*96,out:i*96+72})));
assert.deepEqual(planDelivery(mixed.doc,{...mixed.job,selection:{type:"ids",ids:["c0"]}}).units.map(u=>u.cardIds),[["c0"]]);
for(const type of ["mask","sample","layout","continuation","transform"]){
  const linked=structuredClone(mixed.doc);
  linked.cards[7].renderDependencies=[{type,cardId:"c1"}];
  const units=planDelivery(linked,mixed.job).units;
  assert.equal(units.length,7);
  assert(units.some(u=>u.cardIds.length===2&&u.cardIds.includes("c1")&&u.cardIds.includes("c7")));
}
const unknownMixed=structuredClone(mixed.doc);
unknownMixed.cards[7].kind="frost-screen";
unknownMixed.cards[7].params={};
const uncertain=planDelivery(unknownMixed,mixed.job).units;
assert.equal(uncertain.length,1);
assert(uncertain[0].reason.includes("c7 -> c0"));
assert.throws(()=>planDelivery({...unknownMixed,cam:"preview.mp4"},mixed.job));
const mixedLong={...mixed.doc,cards:Array.from({length:45},(_,i)=>({...structuredClone(mixed.doc.cards[i%8]),id:"mixed"+i,start:i*4,end:i*4+3}))};
assert.equal(planDelivery(mixedLong,{...mixed.job,programFrames:4320}).units.length,45);

const all=(source=doc,overrides={})=>planDelivery(source,{...job,...overrides}).units;
const pick=(source=doc,id="c0")=>all(source,{selection:{type:"ids",ids:[id]}});
const before=all();
console.log("units",before.map(u=>[u.cardIds,u.program,u.reason]));
assert.deepEqual(before.map(u=>u.cardIds),[["c0"],["c1"],["c2"]]);
assert.deepEqual(before.map(u=>u.program),[{in:0,out:72},{in:96,out:168},{in:192,out:264}]);
assert.deepEqual(pick().map(u=>u.cardIds),[["c0"]]);
const reopen=parseOverlay(JSON.stringify(doc)).doc;
assert.deepEqual(all(reopen),before);
const cam={...doc,cam:"preview.mp4"};
assert.deepEqual(all(cam).map(u=>u.cardIds),before.map(u=>u.cardIds));
for(const type of ["mask","sample","layout","continuation","transform"]){
  const linked=structuredClone(doc);
  linked.cards[1].renderDependencies=[{type,cardId:"c0"}];
  assert.deepEqual(pick(linked)[0].cardIds,["c0","c1"]);
  assert.deepEqual(pick(linked)[0].expanded,["c1"]);
  assert(pick(linked)[0].dependencies.some(e=>e.type===type));
}
const grouped=structuredClone(doc);
grouped.cards[0].seg=grouped.cards[1].seg="group";
assert.deepEqual(pick(grouped)[0].cardIds,["c0","c1"]);
const unknown=structuredClone(doc);
unknown.cards[1].kind="frost-screen";
unknown.cards[1].params={};
assert.equal(pick(unknown)[0].cardIds.length,3);
assert.throws(()=>pick({...unknown,cam:"preview.mp4"}),/底片|整片导出/);
const camera=structuredClone(doc);
camera.cards[1].kind="focus-card";
camera.cards[1].params={};
assert.throws(()=>all({...camera,cam:"preview.mp4"}),/口播画面|整片导出/);
const long={...doc,cards:Array.from({length:45},(_,i)=>({...structuredClone(doc.cards[i%3]),id:"long"+i,start:i*4,end:i*4+3}))};
assert.equal(all(long,{programFrames:4320}).length,45);
assert.deepEqual(all(long,{programFrames:4320,selection:{type:"ids",ids:["long44"]}})[0].program,{in:4224,out:4296});
const legacy=planDelivery(doc,job,"legacy-v1").units;
assert.deepEqual(legacy.map(u=>u.cardIds),[["c1","c0","c2"]].map(ids=>ids.sort()));
assert.match(legacy[0].reason,/无法证明独立/);
console.log("PASS Issue 30: exact frame ranges, old draft, camera, explicit dependency and 180-second mixed sequence");
