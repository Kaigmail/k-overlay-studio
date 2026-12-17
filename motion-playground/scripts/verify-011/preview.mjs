import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { hashFile,tool } from "../delivery/package.mjs";
import { FFMPEG } from "../media-binaries.mjs";
import { makePreview,previewFrames } from "../delivery/revision/preview.mjs";

const dir=fs.mkdtempSync(path.join(os.tmpdir(),"overlay-011-preview-"));
try {
  const frames=8,bytes=16*16*4;
  for(const [name,color] of [["before.mov",[0,0,255,255]],["after.mov",[0,255,0,255]]]){
    const input=Buffer.alloc(frames*bytes);
    for(let f=3;f<frames;f++) for(let i=0;i<bytes;i+=4)
      input.set(f===4||f===5?color:[10,10,10,255], f*bytes+i);
    tool(FFMPEG,["-v","error","-f","rawvideo","-pixel_format","bgra","-video_size","16x16","-framerate","24",
      "-i","-","-c:v","prores_ks","-profile:v","4","-pix_fmt","yuva444p10le","-threads","1",path.join(dir,name)],{input});
  }
  const old={file:"before.mov",frames},next={file:"after.mov",frames};
  const selected=previewFrames([dir,old],[dir,next]);
  assert.equal(selected.before,selected.after);
  assert.ok([4,5].includes(selected.before));
  assert.ok(previewFrames(null,[dir,next]).after>=3);
  makePreview(dir,old,dir,"before.png",selected.before);
  makePreview(dir,next,dir,"after.png",selected.after);
  assert.notEqual(hashFile(path.join(dir,"before.png")),hashFile(path.join(dir,"after.png")));
} finally {fs.rmSync(dir,{recursive:true,force:true});}
console.log("PASS Spec 011: transparent lead-in skipped and shared visible comparison frame differs");
