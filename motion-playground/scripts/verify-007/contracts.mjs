import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {randomUUID,createHash} from "node:crypto";
import {mkdtempSync,writeFileSync,readFileSync,existsSync,mkdirSync} from "node:fs";
import {resolve,dirname,join} from "node:path";
import {createPngStream} from "../png-stream.mjs";
import {roundTrip,publishExport} from "../production-api.ts";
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
assert.equal(JSON.parse(readFileSync(archive.path)).rounds.length,2);
await assert.rejects(roundTrip(root,{...input,op:"send",round:"../escape"}));
console.log("rounds, malformed reply, stale SRT, traversal, archive OK");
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