import { createServer } from "vite";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { resolve, join } from "node:path";
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs";
import { fixture } from "./fixtures.mjs";
import { planDelivery } from "../../src/overlay/delivery/plan.ts";
import assert from "node:assert/strict";

const run = promisify(execFile);
const short = process.argv.includes("--short");
const { doc, job } = fixture("9:16",short);
const plan = planDelivery(doc,job);
mkdirSync("exports",{recursive:true});
const root = mkdtempSync(resolve("exports/009-试剪 "));
console.log(root);
const server = await createServer({server:{host:"127.0.0.1",port:0,strictPort:false,open:false}});
try {
  await server.listen();
  for (const [i, deliveryUnit] of plan.units.entries()) {
    const file = join(root,i+".json");
    writeFileSync(file,JSON.stringify({doc,deliveryUnit,stageOnly:true,keepFrames:true,duration:plan.duration,
      preset:job.preset,base:server.resolvedUrls.local[0].replace(/\/$/,"")}));
    const { stdout } = await run(process.execPath,["scripts/export-frames.mjs",file],
      {env:{...process.env,OVERLAY_DESKTOP_WORK:root},windowsHide:true});
    const result = JSON.parse(stdout.trim().split("\n").at(-1));
    writeFileSync(file+".report.json",JSON.stringify(result));
    const { stdout: probe } = await run("ffprobe",["-v","error","-show_streams","-of","json",result.mov]);
    const { streams } = JSON.parse(probe);
    assert.equal(streams.length,1);
    assert.equal(streams[0].profile,"4444");
    assert.equal(+streams[0].nb_frames,deliveryUnit.render.out-deliveryUnit.render.in);
    const {stdout: alpha} = await run("ffmpeg",["-v","error","-i",result.mov,"-vf",
      "alphaextract,scale=128:128,format=gray","-f","rawvideo","-"],{encoding:"buffer",maxBuffer:4e6});
    assert(alpha.some(v=>v>100) && alpha.some(v=>v===0));
    console.log(deliveryUnit.cardIds, result.mov, streams[0].nb_frames, streams[0].pix_fmt);
  }
} finally {
  await server.close();
}
