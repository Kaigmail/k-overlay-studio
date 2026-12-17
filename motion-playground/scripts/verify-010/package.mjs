import assert from "node:assert/strict";
import {cpSync,mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {digest,hashFile,read,verify,write} from "../delivery/package.mjs";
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
const nativeJob = {...job,selection:{type:"ids",ids:["title"]}};
const nativePlan = planDelivery(doc,nativeJob);
const [native] = nativePlan.units;
assert.equal(nativePlan.units.length,1);
assert.equal(native.mode,"native");
const synthetic = mkdtempSync(join(tmpdir(),"g1-native-"));
try {
  const {projectId,cutId,g1,modeByCard} = nativeJob;
  const {canvas,scope,selection,programRate,renderRate,programFrames} = nativePlan;
  const id = "u-"+digest([projectId,cutId,native.id]).slice(0,24);
  const text = {id:id+"-text",type:"text",order:0,text:native.text,
    sourceField:{cardId:"title",field:"title"},box:{x:.1,y:.2,w:.7,h:.1},style:{sizePx:60,font:"Noto Sans SC"}};
  write(join(synthetic,"overlay.json"),doc);
  const manifest = {schema:1,status:"ready",projectId,cutId,g1,modeByCard,canvas,scope,
    selection,programRate,renderRate,programFrames,
    source:{file:"overlay.json",sha256:hashFile(join(synthetic,"overlay.json"))},
    units:[{...native,id,layers:[text]}]};
  const save = m => {
    writeFileSync(join(synthetic,"manifest.json"),JSON.stringify(m));
    writeFileSync(join(synthetic,"report.json"),JSON.stringify({manifest:digest(m)}));
  };
  save(manifest);
  assert.deepEqual(await verify(synthetic),JSON.parse(JSON.stringify(manifest)));
  for (const [mutate,error] of [
    [m=>m.units[0].layers[0].text="文字不符",/原生文字或布局不符/],
    [m=>m.units[0].layers[0].order=1,/原生文字或布局不符/],
    [m=>m.units[0].layers[0].box.w=2,/原生文字或布局不符/],
    [m=>m.units[0].program.out++,/与源快照不符/],
  ]) {
    const invalid = structuredClone(manifest);
    mutate(invalid);
    save(invalid);
    await assert.rejects(verify(synthetic),error);
  }
} finally {rmSync(synthetic,{recursive:true,force:true});}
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
console.log("PASS G1",input??"planner and synthetic native package");
