// Run from motion-playground against its local Vite dev server. Uses synthetic audio
// and demo cards only; outputs and diagnostic logs are kept in exports/007-matrix-*.
import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import {mkdtempSync,mkdirSync,readdirSync,rmSync,writeFileSync} from "node:fs";
import {join,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {fixtures} from "./fixtures.mjs";

const base = process.env.OVERLAY_007_TEST_BASE ?? "http://127.0.0.1:5197";
const url = new URL(base);
assert(["localhost","127.0.0.1","[::1]"].includes(url.hostname) && url.protocol === "http:", "Use a local Vite dev server");
const root = fileURLToPath(new URL("../../",import.meta.url));
mkdirSync(join(root,"exports"),{recursive:true});
const work = mkdtempSync(join(root,"exports","007-matrix-"));
const audioDir = mkdtempSync(join(root,"public","sfx","007-matrix-"));
const audio = resolve(audioDir,"tone.mp3");
const audioKey = audioDir.split(/[\\/]/).at(-1)+"/tone";
const verify = (file, aspect, webm) => {
  const {streams}=JSON.parse(execFileSync("ffprobe",["-v","error","-count_frames","-show_streams","-of","json",file]));
  const v=streams.find(s=>s.codec_type==="video");
  assert(v);
  assert.equal(v.codec_name,webm?"vp9":"prores");
  assert.deepEqual([v.width,v.height],aspect==="9:16"?[1080,1920]:[1920,1080]);
  assert.equal(v.r_frame_rate,"30/1");
  assert.equal(v.nb_read_frames,"12");
  assert.equal(streams.some(s=>s.codec_type==="audio"),!webm);
  if(!webm)assert.equal(v.profile,"4444");
  const data=execFileSync("ffmpeg",["-v","error",...(webm?["-c:v","libvpx-vp9"]:[]),"-i",file,
    "-vf","alphaextract,scale=64:64,format=gray","-f","rawvideo","-threads","1","-"],{maxBuffer:256*1024});
  assert.equal(data.length,12*64*64);
  assert(data.some(v=>v<=8)&&data.some(v=>v>=128),"Decoded frames must contain transparent and visible pixels");
  return {width:v.width,height:v.height,frames:Number(v.nb_read_frames),fps:v.r_frame_rate,audio:!webm};
};

const results=[];
try {
  execFileSync("ffmpeg",["-v","error","-f","lavfi","-i","sine=frequency=450:duration=0.08","-y",audio]);
  const {edited,horizontal,duration,preset}=fixtures();
  const old=horizontal.cards.find(c=>c.kind==="stat-proof")??edited.cards[0];
  const rowDoc={
    "9:16":{...edited,cards:edited.cards.map((card,i)=>({...card,params:{...card.params,sfx:i===0?audioKey:"none"}}))},
    "16:9":{version:1,aspect:"16:9",cards:[{...old,id:"horizontal-test",start:0,end:2,params:{...old.params,sfx:audioKey}}]},
  };
  for(const aspect of ["9:16","16:9"])for(const streamFrames of [false,true])for(const includeWebm of [false,true]){
    const label=[aspect.replace(":","x"),streamFrames?"stream":"normal",includeWebm?"both":"mov"].join("-");
    const dest=join(work,label);mkdirSync(dest);
    const job=join(dest,"job.json");
    writeFileSync(job,JSON.stringify({doc:rowDoc[aspect],preset,duration,base,streamFrames,includeWebm,stageOnly:true}));
    const start=Date.now();
    let log;
    try {
      log=execFileSync(process.execPath,[join(root,"scripts","export-frames.mjs"),job,...(process.argv.includes("--no-sandbox")?["--no-sandbox"]:[])],{
        cwd:root,env:{...process.env,OVERLAY_DESKTOP_WORK:dest},encoding:"utf8",timeout:120000,maxBuffer:4*1024*1024});
    } catch(error) {
      writeFileSync(join(dest,"process.log"),String(error.stdout??"")+"\n"+String(error.stderr??""));
      throw new Error("Export failed: "+label+"; see "+join(dest,"process.log"));
    }
    writeFileSync(join(dest,"process.log"),log);
    const result=JSON.parse(log.trim().split("\n").at(-1));
    assert(result.ok&&result.mov&&!result.webmWarning,label);
    assert.equal(Boolean(result.webm),includeWebm,label);
    assert.equal(result.sfxBaked,1,label);
    assert.equal(readdirSync(resolve(result.mov,"..")).filter(file=>/\.(mov|webm)$/.test(file)).length,includeWebm?2:1,label);
    const evidence={label,seconds:(Date.now()-start)/1000,mov:verify(result.mov,aspect,false),...(includeWebm?{webm:verify(result.webm,aspect,true)}:{})};
    results.push(evidence);
    writeFileSync(join(work,"results.json"),JSON.stringify(results,null,2));
    console.log(JSON.stringify(evidence));
  }
} finally { rmSync(audioDir,{recursive:true,force:true}); }
