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
const {doc,job}=fixture30();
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
