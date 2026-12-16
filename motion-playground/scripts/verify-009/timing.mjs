import assert from "node:assert/strict";
import { createServer } from "vite";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { mkdirSync, mkdtempSync, writeFileSync, copyFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fixture } from "./fixtures.mjs";
import { planDelivery } from "../../src/overlay/delivery/plan.ts";
import { hashFile } from "../delivery/package.mjs";
import { FFMPEG, FFPROBE } from "../media-binaries.mjs";

const run = promisify(execFile);
const cases = [];
for (const aspect of ["9:16","16:9"]) for (const resolution of ["720p","1080p"])
  for (const fps of [24,30,"30000/1001"]) {
    const {doc,job} = fixture(aspect);
    job.preset = {resolution,fps};
    if (typeof fps === "string" && (aspect !== "16:9" || resolution !== "1080p")) {
      assert.throws(()=>planDelivery(doc,job));
      continue;
    }
    const plan = planDelivery(doc,{...job,selection:{type:"all"}});
    const [n,d] = plan.renderRate;
    const [p,q] = plan.programRate;
    let max = 0;
    for (const u of plan.units) for (const [index,key] of ["in","out"].entries()) {
      const time = u.seconds[index];
      const offset = (u.program[key]*q/p-time)*p/q;
      assert(offset >= -1e-9 && offset < 1);
      assert.equal(u.render[key],Math.ceil(time*n/d));
      max = Math.max(max,offset);
    }
    cases.push({aspect,resolution,fps,max});
  }
assert.equal(cases.length,9);
console.log("PASS program and render clocks",Math.max(...cases.map(c=>c.max)));
if (process.argv.includes("--render")) {
  mkdirSync("exports",{recursive:true});
  const work = mkdtempSync(resolve("exports/009-matrix-"));
  console.log(work);
  const server = await createServer({server:{host:"127.0.0.1",port:0,strictPort:false,open:false,watch:null}});
  const results = [];
  try {
    await server.listen();
    const base = server.resolvedUrls.local[0].replace(/\/$/,"");
    for (const row of cases) {
      const {aspect,resolution,fps} = row;
      const {doc,job} = fixture(aspect,true);
      job.preset = {resolution,fps};
      job.selection = {type:"ids",ids:["title"]};
      const {units:[deliveryUnit],duration,canvas,renderRate} = planDelivery(doc,job);
      const label = [aspect.replace(":","x"),resolution,String(fps).replace("/","-")].join("-");
      const file = join(work,label+".json");
      writeFileSync(file,JSON.stringify({doc,deliveryUnit,stageOnly:true,duration,preset:job.preset,base}));
      const {stdout} = await run(process.execPath,["scripts/export-frames.mjs",file],
        {env:{...process.env,OVERLAY_DESKTOP_WORK:work},windowsHide:true});
      const result = JSON.parse(stdout.trim().split("\n").at(-1));
      const mov = join(work,label+".mov");
      copyFileSync(result.mov,mov);
      const {stdout:probe} = await run(FFPROBE,["-v","error","-count_frames","-show_streams","-of","json",mov]);
      const {streams:[v]} = JSON.parse(probe);
      assert.deepEqual([v.width,v.height],canvas);
      assert.equal(v.avg_frame_rate,renderRate.join("/"));
      assert.equal(v.profile,"4444");
      assert.equal(+v.nb_read_frames,deliveryUnit.render.out-deliveryUnit.render.in);
      const {stdout:a} = await run(FFMPEG,["-v","error","-i",mov,"-vf","alphaextract,scale=64:64,format=gray","-f","rawvideo","-"],{encoding:"buffer"});
      assert(a.some(x=>x>100) && a.some(x=>x===0));
      results.push({...row,label,frames:+v.nb_read_frames,sha256:hashFile(mov)});
      console.log("PASS",label,v.nb_read_frames);
      writeFileSync(join(work,"results.json"),JSON.stringify(results,null,2));
    }
  } finally { await server.close(); }
}
