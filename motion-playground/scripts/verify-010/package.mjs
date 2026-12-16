import assert from "node:assert/strict";
import {cpSync,mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {digest,read,verify} from "../delivery/package.mjs";
import {spawnSync} from "node:child_process";
import {sample} from "./fixtures.mjs";
import {planDelivery} from "../delivery/planner.mjs";
const {doc,job} = sample();
const plan = planDelivery(doc,job);
assert.equal(plan.units.length,2);
assert.equal(plan.units.find(u=>u.mode==="native").text,"效率");
assert.ok(planDelivery(doc,{...job,modeByCard:undefined,g1:undefined}).units.every(u=>u.mode==="flattened"));
assert.throws(()=>planDelivery(doc,{...job,g1:undefined}));
assert.throws(()=>planDelivery(doc,{...job,modeByCard:{a:"native"}}));
assert.throws(()=>planDelivery(doc,{...job,g1:{...job.g1,mainTextOnly:false}}));
assert.throws(()=>planDelivery(doc,{...job,g1:{...job.g1,build:"unknown"}}));
const input = process.argv[2];
if (input) {
  const original = await verify(input);
  const dir = mkdtempSync(join(tmpdir(),"g1-"));
  try {
    cpSync(input,dir,{recursive:true});
    const report = read(join(dir,"report.json"));
    for (const mutate of [
      (m,t)=>t.layers=[],
      (m,t,l)=>l.text="替换",
      (m,t,l)=>l.id=m.units[0].layers[0].id,
      (m,t,l)=>l.box.w=2,
      (m,t)=>t.program.out=300,
      m=>m.units[0].layers[0].file="../escape",
      m=>m.source.sha256="0".repeat(64),
      m=>m.g1.mainTextOnly=false,
    ]) {
      const m = structuredClone(original);
      const t = m.units.find(u=>u.mode==="native");
      mutate(m,t,t.layers[0]);
      writeFileSync(join(dir,"manifest.json"),JSON.stringify(m));
      writeFileSync(join(dir,"report.json"),JSON.stringify({...report,manifest:digest(m)}));
      await assert.rejects(verify(dir));
    }
    const result = spawnSync(process.execPath,["scripts/jianying/assemble.mjs",input,"grid.mp4",dir],{encoding:"utf8"});
    assert.match(result.stderr,/请指定全新草稿目录/);
  } finally {rmSync(dir,{recursive:true,force:true});}
}
console.log("PASS G1",input??"plan only");
