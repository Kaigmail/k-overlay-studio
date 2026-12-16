import assert from "node:assert/strict";
import {resolve} from "node:path";
import {FFMPEG,FFPROBE} from "../media-binaries.mjs";
import {tool} from "../delivery/package.mjs";

const [input,aspect] = process.argv.slice(2);
assert.ok(input && ["9:16","16:9"].includes(aspect),"Usage: export-check.mjs <file> <9:16|16:9>");
const path = resolve(input);
const probe = JSON.parse(tool(FFPROBE,["-v","error","-count_frames","-show_streams","-show_format","-of","json",path]));
const video = probe.streams.filter(s=>s.codec_type==="video");
const audio = probe.streams.filter(s=>s.codec_type==="audio");
assert.equal(video.length,1);
assert.equal(audio.length,1);
const [v] = video;
assert.deepEqual([v.width,v.height],aspect==="9:16"?[1080,1920]:[1920,1080]);
assert.equal(v.avg_frame_rate,"24/1");
assert.equal(+v.nb_read_frames,288);
assert.ok(Math.abs(+probe.format.duration-12)<1/24,"duration differs by at least one programme frame");

function measure(seconds) {
  const data = tool(FFMPEG,["-v","error","-ss",String(seconds),"-i",path,"-t","0.2","-vn","-ac","1","-ar","48000",
    "-f","f32le","-"],{encoding:"buffer"});
  const length = data.length/4;
  assert.ok(length>=9000,"audio window is incomplete");
  return [220,440].map(hz=>{
    let sin=0,cos=0;
    for (let i=0;i<length;i++) {
      const x=data.readFloatLE(i*4), angle=2*Math.PI*i*hz/48000;
      sin+=x*Math.sin(angle);
      cos+=x*Math.cos(angle);
    }
    return Math.hypot(sin,cos)*2/length;
  });
}

const early = measure(1.76), late = measure(11.76);
assert.ok(early.every(a=>a>0.0001),"missing music or voice test tone");
const [music,voice] = late.map((x,i)=>x/early[i]);
assert.ok(music<0.55,"music fade did not clearly attenuate the tail");
assert.ok(voice>0.65 && voice<1.35,"voice gain changed substantially at the tail");
console.log(JSON.stringify({aspect,frames:+v.nb_read_frames,duration:Number(probe.format.duration),
  musicTailRatio:music,voiceTailRatio:voice,visualFrameCuesPending:true}));
