import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {execFile,spawnSync} from "node:child_process";
import {promisify} from "node:util";
import {createServer} from "vite";
import {verifyColorControl} from "./issue30-color-control.mjs";
import {fixture30,mixedFixture30,sgrFixture30} from "./issue30.mjs";
import {hashFile,read,write} from "../delivery/package.mjs";
import {FFMPEG,FFPROBE} from "../media-binaries.mjs";

const {doc,job}=process.argv.includes("--sgr")?sgrFixture30():process.argv.includes("--mixed")?mixedFixture30():fixture30();
const total=job.programFrames;
fs.mkdirSync("exports",{recursive:true});
const root=fs.mkdtempSync(path.resolve("exports/issue30-"));
const at=name=>path.join(root,name);
const run=promisify(execFile);
const cli=(...args)=>{
  const r=spawnSync(process.execPath,["scripts/deliver.mjs",...args],{encoding:"utf8",timeout:600000});
  assert.equal(r.status,0,r.error?.message??r.stderr??r.stdout);
  return r;
};
const plan=(name,j)=>{
  write(at(name+".job.json"),j);
  cli("plan","--job",at(name+".job.json"),"--out",at(name+".plan.json"));
};
const render=(name)=>cli("render","--plan",at(name+".plan.json"),"--out",at(name));
const hashes=(file,alpha=false)=>{
  const r=spawnSync(FFMPEG,["-v","error","-i",file,...(alpha?["-vf","alphaextract"]:[]),"-an","-f","framemd5","-"],
    {encoding:"utf8",timeout:180000,maxBuffer:4e6});
  assert.equal(r.status,0,r.stderr);
  return r.stdout.trim().split(/\r?\n/).filter(l=>!l.startsWith("#")).map(l=>l.split(",").at(-1).trim());
};
write(at("overlay.json"),doc);
plan("base",job);
render("base");
cli("verify","--package",at("base"));
const base=read(at("base/manifest.json"));
assert.equal(base.units.length,doc.cards.length);
const server=await createServer({server:{host:"127.0.0.1",port:0,strictPort:false,open:false,watch:null,hmr:false}});
try{
  await server.listen();
  write(at("whole.json"),{doc,duration:total/24,preset:job.preset,base:server.resolvedUrls.local[0],stageOnly:true});
  const {stdout}=await run(process.execPath,["scripts/export-frames.mjs",at("whole.json")],
    {env:{...process.env,OVERLAY_DESKTOP_WORK:root},timeout:600000,maxBuffer:4e6,windowsHide:true});
  const full=JSON.parse(stdout.trim().split("\n").at(-1)).mov;
  const refs=[hashes(full),hashes(full,true)];
  assert.equal(refs[0].length,total);
  const covered=new Set();
  const report=[];
  for(const u of base.units){
    const file=at("base/"+u.layers[0].file);
    const probe=JSON.parse((await run(FFPROBE,["-v","error","-show_streams","-of","json",file])).stdout).streams[0];
    assert.deepEqual([probe.width,probe.height,probe.r_frame_rate,probe.profile],[1080,1920,"24/1","4444"]);
    const h=hashes(file),a=hashes(file,true);
    assert.equal(h.length,u.program.out-u.program.in);
    const mismatches=[],alphaMismatches=[];
    for(let i=0;i<h.length;i++){
      const f=u.program.in+i;
      assert(!covered.has(f));
      covered.add(f);
      if(h[i]!==refs[0][f])mismatches.push(f);
      if(a[i]!==refs[1][f])alphaMismatches.push(f);
    }
    report.push({ids:u.cardIds,range:u.program,frames:h.length,mismatches,alphaMismatches});
  }
  const blank=refs[1][total-1];
  assert.equal(covered.size,doc.cards.length*72);
  assert([...covered].some(f=>refs[1][f]!==blank));
  for(let f=0;f<total;f++) if(!covered.has(f))assert.equal(refs[1][f],blank);
  console.log(JSON.stringify(report));
  assert(report.every(r=>!r.alphaMismatches.length));
  for(const [i,r] of report.entries()) for(const frame of r.mismatches) {
    const unit=base.units[i];
    console.log(JSON.stringify(await verifyColorControl({base:server.resolvedUrls.local[0],doc,root,full,unit,file:at("base/"+unit.layers[0].file),frame})));
  }
}finally{await server.close();}
const header={schema:1,projectId:base.projectId,cutId:base.cutId};
const manifestSha256=hashFile(at("base/manifest.json"));
write(at("host-source.json"),{schema:1,kind:"synthetic"});
const segments={};
const layers=base.units.map((u,i)=>{
  const l=u.layers[0],track="t"+i,segment="s"+i;
  segments[segment]={unitId:u.id,layerId:l.id,values:{identity:segment,track,media:l.sha256,range:u.targetUs,
    sourceIn:0,duration:u.targetUs.duration,speed:1,scale:1,xy:[0,0],crop:"none",z:u.z}};
  return {unitId:u.id,layerId:l.id,track,segment,time:u.targetUs,status:"verified",sha256:l.sha256};
});
write(at("binding.json"),{...header,revision:base.revision,manifestSha256,sourceSha256:hashFile(at("host-source.json")),canvas:base.canvas,layers});
write(at("host.json"),{...header,copy:"copy-1",evidence:"synthetic-manual-check",baseManifestSha256:manifestSha256,segments});
const changed=structuredClone(doc);
if(process.argv.includes("--mixed")||process.argv.includes("--sgr")) changed.cards[0].params.kickerZh="\u5e74\u5ea6\u5e73\u5747\u589e\u957f\u7387";
else changed.cards[0].params.value=75;
write(at("v2.json"),changed);
plan("v2",{...job,source:"v2.json"});
cli("diff","--base",at("base/manifest.json"),"--plan",at("v2.plan.json"),"--binding",at("binding.json"),
  "--host-source",at("host-source.json"),"--host",at("host.json"),"--out",at("delta"));
const delta=read(at("delta/delta.json"));
const candidates=delta.actions.filter(a=>a.candidate);
assert.equal(candidates.length,1);
assert.equal(candidates[0].unitId,base.units[0].id);
assert.equal(candidates[0].candidate.frames,72);
assert.equal(delta.actions.length,1);
assert.deepEqual(delta.unchanged.map(a=>a.unitId).sort(),base.units.slice(1).map(u=>u.id).sort());
assert.equal(fs.readdirSync(at("delta/candidate/media")).filter(f=>f.endsWith(".mov")).length,1);
assert.notEqual(candidates[0].candidate.sha256,base.units[0].layers[0].sha256);
assert.equal(hashFile(at("base/manifest.json")),manifestSha256);
console.log("PASS",total,"whole-reference frames,",doc.cards.length*72,"delivered; only c0 rerendered",root);
