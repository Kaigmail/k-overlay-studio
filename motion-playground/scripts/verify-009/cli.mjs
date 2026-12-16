import assert from "node:assert/strict";
import { fork, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync, existsSync, copyFileSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { fixture } from "./fixtures.mjs";
import { digest, hashFile, sha, safe, verify } from "../delivery/package.mjs";
import { prepare } from "../delivery/input.mjs";

mkdirSync("exports",{recursive:true});
const dir = mkdtempSync(resolve("exports/009 异常验证 "));
const {doc,job} = fixture("9:16",true);
job.parallelFrames = true;
doc.cards.find(c=>c.id==="icon").renderDependencies = [{type:"mask",cardId:"a"}];
const file = name=>join(dir,name);
const put = (name,obj)=>writeFileSync(file(name),JSON.stringify(obj));
const call = (code,...args)=>{
  console.log("checking",args[0],code);
  const r = spawnSync(process.execPath,["scripts/deliver.mjs",...args],{encoding:"utf8",windowsHide:true,timeout:240000});
  assert.equal(r.status,code,r.stderr+" "+r.stdout);
  const events = r.stdout.trim().split(/\r?\n/).map(line=>JSON.parse(line));
  const last = events.at(-1);
  assert.equal(last.type,code?"error":"result");
  assert(!r.stdout.includes(dir));
  if (code) {
    assert.equal(last.stage,args[0]);
    assert.equal(last.code,code);
    assert(r.stderr.includes(last.message));
    assert(!r.stderr.includes(dir));
  }
  return last;
};
put("overlay.json",doc);
put("job.json",job);
const source = hashFile(file("overlay.json"));
const plan = ["plan","--job",file("job.json"),"--out",file("plan.json")];
const planned = call(0,...plan);
assert.equal(planned.units,2);
assert.deepEqual(planned.summary[1].cardIds,["a","b","icon"]);
const dangling = structuredClone(doc);
dangling.cards.at(-1).renderDependencies[0].cardId = "missing";
put("overlay.json",dangling);
assert.match(call(3,"plan","--job",file("job.json"),"--out",file("bad.json")).message,/icon.*missing/);
put("overlay.json",doc);
const original = hashFile(file("plan.json"));
call(5,...plan);
assert.equal(hashFile(file("plan.json")),original);
for (const name of ["../bad","C:/bad","/bad","a/CON.txt","folder/..","foo."]) assert.throws(()=>safe(dir,name));
put("overlay.json",{...doc,font:"missing-font-009"});
assert.throws(()=>prepare(job,dir),/缺失字体/);
assert.match(call(3,"plan","--job",file("job.json"),"--out",file("font.json")).message,/缺失字体/);
const broken = structuredClone(doc);
broken.cards[1].params.src = "/demo/missing-009.png";
put("overlay.json",broken);
assert.throws(()=>prepare(job,dir),/title 缺失素材/);
assert.match(call(3,"plan","--job",file("job.json"),"--out",file("media.json")).message,/title 缺失素材/);
put("overlay.json",{...doc,theme:"dark"});
const render = ["render","--plan",file("plan.json"),"--out",file("output")];
call(2,...render);
assert(!existsSync(file("output")));
const bytes = "1\n00:00:00,000 --> 00:00:01,000\n合成\n";
writeFileSync(file("test.srt"),bytes);
put("overlay.json",{...doc,handoff:{srt:"test.srt",srtSha256:sha(bytes),missing:[]}});
assert.throws(()=>prepare(job,dir),/字幕/);
const bound = {...job,srt:"test.srt"};
prepare(bound,dir);
writeFileSync(file("test.srt"),bytes+"\n");
assert.throws(()=>prepare(bound,dir),/字幕/);
put("bound.json",bound);
assert.match(call(2,"plan","--job",file("bound.json"),"--out",file("subtitle.json")).message,/字幕/);
put("overlay.json",doc);
assert.equal(hashFile(file("overlay.json")),source);
if (process.argv.includes("--render")) {
  const interrupted = fork("scripts/deliver.mjs",render,{silent:true});
  let log = "";
  let sent = false;
  interrupted.stdout.setEncoding("utf8").on("data",chunk=>{
    log += chunk;
    if (!sent && log.includes('"type":"progress"')) {
      sent = true;
      interrupted.send("cancel");
    }
  });
  interrupted.stderr.resume();
  assert.equal(await new Promise(r=>interrupted.on("close",r)),130,log);
  assert(!existsSync(file("output")));
  const failed = spawnSync(process.execPath,["scripts/deliver.mjs",...render],{
    env:{...process.env,PUPPETEER_EXECUTABLE_PATH:file("not-a-browser.exe")},windowsHide:true,encoding:"utf8"});
  assert.equal(failed.status,4,failed.stdout);
  assert.equal(JSON.parse(failed.stdout.trim().split("\n").at(-1)).cardIds[0],"title");
  assert(!existsSync(file("output")));
  const stages = readdirSync(dir).filter(n=>n.startsWith(".incomplete-"));
  assert.deepEqual(stages.map(n=>JSON.parse(readFileSync(join(dir,n,"incomplete.json"),"utf8")).code).sort((a,b)=>a-b),[4,130]);
  for (const n of stages) assert(!existsSync(join(dir,n,"work")));
  call(0,...render);
  call(0,"verify","--package",file("output"));
  call(5,...render);
  const m = await verify(file("output"));
  const report = JSON.parse(readFileSync(file("output/report.json"),"utf8"));
  for (const u of m.units) assert(report.warnings.some(w=>w.includes(u.id) && w.includes("串行")));
  for (const name of ["copy","copy/media","copy/source"]) mkdirSync(file(name));
  for (const name of ["manifest.json","report.json",m.source.file,...m.units.map(u=>u.layers[0].file)])
    copyFileSync(join(file("output"),name),join(file("copy"),name));
  const incomplete = structuredClone(m);
  incomplete.units[1].cardIds.pop();
  put("copy/manifest.json",incomplete);
  put("copy/report.json",{...report,manifest:digest(incomplete)});
  assert.match(call(4,"verify","--package",file("copy")).message,/依赖/);
  put("copy/manifest.json",m);
  put("copy/report.json",report);
  writeFileSync(join(file("copy"),m.units[0].layers[0].file),"broken");
  call(4,"verify","--package",file("copy"));
  assert.equal((await verify(file("output"))).revision,m.revision);
  assert.equal(sha(readFileSync(file("overlay.json"))),source);
}
console.log("PASS snapshot, path, fonts, media, SRT, stale plan, no overwrite",dir);
