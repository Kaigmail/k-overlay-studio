import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {randomUUID,createHash} from "node:crypto";
import {mkdtempSync,writeFileSync,readFileSync,existsSync,mkdirSync,rmSync,realpathSync} from "node:fs";
import {resolve,dirname,join} from "node:path";
import {createPngStream} from "../png-stream.mjs";
import {importSubtitleBytes,roundTrip,publishExport} from "../production-api.ts";
mkdirSync("exports",{recursive:true});
const root=mkdtempSync(resolve("exports","007-tests-"));
const subtitle=join(root,"test.srt");
writeFileSync(subtitle,"1\n00:00:00,000 --> 00:00:02,000\n测试\n");
const base={version:1,aspect:"9:16",cards:[]};
const input={subtitle,sha256:createHash("sha256").update(readFileSync(subtitle)).digest("hex"),project:randomUUID(),base};
for(let i=0;i<2;i++){
  const round=randomUUID();
  const request=await roundTrip(root,{...input,round,op:"send",scope:"仅改标题"});
  const read=()=>roundTrip(root,{...input,round,op:"read"});
  assert.deepEqual(await read(),{});
  const path=join(dirname(request.path),"reply.json");
  writeFileSync(path,"{");
  await assert.rejects(read);
  writeFileSync(path,JSON.stringify({identity:request.identity,doc:base}));
  assert.deepEqual((await read()).reply.doc,base);
  await assert.rejects(roundTrip(root,{...input,round,op:"read",sha256:"stale"}));
}
const archive=await roundTrip(root,{...input,op:"archive",round:randomUUID()});
const historical = JSON.parse(readFileSync(archive.path));
assert.equal(historical.rounds.length,2);
assert.deepEqual(historical.origin,{source:"首次同步稿",doc:base});
const nextArchive=await roundTrip(root,{...input,op:"archive",round:randomUUID()});
assert.deepEqual(JSON.parse(readFileSync(nextArchive.path)).rounds,historical.rounds,
  "Archiving twice must not count the first archive as another AI request.");
const initial = {...base,cards:[{id:"original",kind:"stat-proof",start:0,end:2,params:{}}]};
const fresh = {...input,project:randomUUID(),origin:initial};
await roundTrip(root,{...fresh,round:randomUUID(),op:"send"});
const subsequent = await roundTrip(root,{...fresh,origin:{...initial,cards:[]},op:"archive",round:randomUUID()});
const retained = JSON.parse(readFileSync(subsequent.path));
assert.deepEqual(retained.origin,{source:"原始编排",doc:initial});
assert.deepEqual(retained.final,base);
await assert.rejects(roundTrip(root,{...input,op:"send",round:"../escape"}));
console.log("rounds, malformed reply, stale SRT, traversal, archive OK");
const originArea = join(root,"Projects","overlay-studio","agent","rounds");
const rival={...input,project:randomUUID()};
const rivalOrigin=join(originArea,rival.project,"origin.json");
const variants=[{...base,aspect:"9:16"},{...base,aspect:"16:9"}];
await Promise.all(variants.map(doc=>roundTrip(root,{...rival,op:"send",round:randomUUID(),base:doc})));
const winner=readFileSync(rivalOrigin,"utf8");
assert(variants.some(doc=>JSON.stringify(JSON.parse(winner).doc)===JSON.stringify(doc)));
assert.deepEqual((await roundTrip(root,{...rival,op:"archive",round:randomUUID() })).path.endsWith("review.json"),true);
assert.equal(readFileSync(rivalOrigin,"utf8"),winner);
writeFileSync(rivalOrigin,"{");
await assert.rejects(roundTrip(root,{...rival,op:"send",round:randomUUID()}),/origin.json.*损坏/);
assert.equal(readFileSync(rivalOrigin,"utf8"),"{");
const limit=16*1024*1024, large={...input,project:randomUUID(),round:randomUUID()};
const launched=await roundTrip(root,{...large,op:"send"});
const f=join(dirname(launched.path),"reply.json");
const json=JSON.stringify({identity:launched.identity,doc:base});
writeFileSync(f,json+" ".repeat(limit-Buffer.byteLength(json)));
assert.deepEqual((await roundTrip(root,{...large,op:"read"})).reply.doc,base);
writeFileSync(f,json+" ".repeat(limit-Buffer.byteLength(json)+1));
await assert.rejects(roundTrip(root,{...large,op:"read"}),/文件太大/);
console.log("Atomic exclusive first origin, preserving damaged origin, and exact reply size ceiling OK");

// Use a scoped temp root plus a separate location selected by the user.
const isolatedTemp=join(root,"system-temp");
const durable=join(root,"selected-archive");
mkdirSync(isolatedTemp); mkdirSync(durable);
const envKeys=["TMPDIR","TMP","TEMP"];
const priorEnv=Object.fromEntries(envKeys.map(key=>[key,process.env[key]]));
try {
  for(const key of envKeys)process.env[key]=isolatedTemp;
  const imported=await importSubtitleBytes("archive.srt",readFileSync(subtitle),root);
  const selected=imported.subtitles[0];
  const importedInput={...input,subtitle:selected.path,sha256:selected.sha256};
  const sent=await roundTrip(imported.root,{...importedInput,round:randomUUID(),op:"send"});
  const arch={...importedInput,round:randomUUID(),op:"archive"};
  await assert.rejects(roundTrip(imported.root,arch),/持久归档目录/);
  await assert.rejects(roundTrip(imported.root,{...arch,archiveDirectory:isolatedTemp}),/系统临时目录/);
  await assert.rejects(roundTrip(imported.root,{...arch,archiveDirectory:join(durable,"missing")}));
  const other = { ...input, project:randomUUID(), op:"archive", round:randomUUID(), srtOnly:true };
  await assert.rejects(roundTrip(root,other),/持久归档目录/);
  const nativeFile = await roundTrip(root,{...other,archiveDirectory:durable});
  assert(nativeFile.path.startsWith(realpathSync(durable)));
  const saved=await roundTrip(imported.root,{...arch,archiveDirectory:durable});
  const expected=join(realpathSync(durable),"Projects","overlay-studio","agent","rounds",input.project,arch.round,"review.json");
  assert.equal(saved.path,expected);
  assert(existsSync(sent.path));
  rmSync(imported.root,{recursive:true});
  const verified=JSON.parse(readFileSync(saved.path,"utf8"));
  assert.deepEqual(verified.final,base);
  assert.deepEqual(verified.origin.doc,base);
  assert.equal(verified.rounds.length,1);
} finally {
  for(const key of envKeys)if(priorEnv[key]===undefined)delete process.env[key];else process.env[key]=priorEnv[key];
}
console.log("SRT-only archive requires a durable directory and survives temp workspace removal");
const png=execFileSync("ffmpeg",["-v","error","-f","lavfi","-i","color=black@0:s=128x96,format=rgba","-frames:v","1","-f","image2pipe","-c:v","png","-"]);
for(const mode of ["single","both","badWebM","badMOV"]){
  const mov=join(root,mode+".mov"),webm=join(root,mode+".webm");
  const formats={MOV:["-c:v",mode==="badMOV"?"bad_codec":"prores_ks","-profile:v","4","-pix_fmt","yuva444p10le",mov]};
  if(mode!=="single")formats.WebM=["-c:v",mode==="badWebM"?"bad_codec":"libvpx-vp9","-pix_fmt","yuva420p","-auto-alt-ref","0",webm];
  const enc=createPngStream({fps:"30",formats,frames:12});
  const processFrames=async()=>{for(let i=0;i<12;i++)await enc.write(png);return enc.finish()};
  if(mode==="badMOV"){await assert.rejects(processFrames());await enc.abort();continue}
  const warning=await processFrames();
  assert.equal(!!warning,mode==="badWebM",warning);
  assert.equal(existsSync(webm),mode==="both");
  const probe=JSON.parse(execFileSync("ffprobe",["-v","error","-show_streams","-of","json",mov])).streams[0];
  assert.equal(probe.nb_frames,"12");assert.equal(probe.codec_name,"prores");
  const files=await publishExport({mov,webm:mode==="both"?webm:null},root,async()=>{},mode!=="single");
  assert.ok(files.mov.path);
  assert.equal(!!files.webm?.error,mode==="badWebM");
}
console.log("12-frame FFmpeg MOV / dual / failed WebM / failed MOV OK");