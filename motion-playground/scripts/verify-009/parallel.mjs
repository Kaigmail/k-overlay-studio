import { createServer } from "vite";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { resolve, join } from "node:path";
import { mkdtempSync, mkdirSync, writeFileSync, readdirSync } from "node:fs";
import { fixture } from "./fixtures.mjs";
import { planDelivery } from "../../src/overlay/delivery/plan.ts";
import { hashFile } from "../delivery/package.mjs";
import { videoCacheIdentity } from "../video-frame-cache.mjs";
import assert from "node:assert/strict";

const run = promisify(execFile);
const { doc, job } = fixture("9:16",true);
doc.cards = [doc.cards[0]];
delete doc.refinement;
const plan = planDelivery(doc,{...job,selection:{type:"all"}});
mkdirSync("exports",{recursive:true});
const root = mkdtempSync(resolve("exports/009-parallel-"));
const test = join(root,"same.mp4");
writeFileSync(test,"one");
const old = videoCacheIdentity(test,"24","test");
writeFileSync(test,"second");
assert.notEqual(old,videoCacheIdentity(test,"24","test"));
const server = await createServer({server:{host:"127.0.0.1",port:0,strictPort:false,open:false,hmr:false}});
try {
  await server.listen();
  let hashes;
  for (const parallelFrames of [false,true,true]) {
    const file = join(root,"job.json");
    writeFileSync(file,JSON.stringify({doc,deliveryUnit:plan.units[0],parallelFrames,stageOnly:true,
      keepFrames:true,duration:plan.duration,preset:job.preset,base:server.resolvedUrls.local[0].replace(/\/$/,"")}));
    const {stdout} = await run(process.execPath,["scripts/export-frames.mjs",file],
      {env:{...process.env,OVERLAY_DESKTOP_WORK:root},windowsHide:true});
    const result = JSON.parse(stdout.trim().split("\n").at(-1));
    assert.equal(result.optimizations.parallel.requested,parallelFrames);
    assert.equal(result.optimizations.parallel.workers,1);
    if (parallelFrames) assert.match(result.optimizations.parallel.reason,/串行/);
    const frames = readdirSync(result.dir).filter(f=>f.endsWith(".png")).sort().map(f=>hashFile(join(result.dir,f)));
    assert.equal(frames.length,36);
    if (hashes) assert.deepEqual(frames,hashes);
    hashes = frames;
    console.log("PASS",result.optimizations.parallel,frames.length);
  }
} finally { await server.close(); }
