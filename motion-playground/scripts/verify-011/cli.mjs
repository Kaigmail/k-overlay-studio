import assert from "node:assert/strict";
import {fork,spawnSync} from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {fixture} from "../verify-009/fixtures.mjs";
import {digest,hashFile,read,tool,write} from "../delivery/package.mjs";
import {FFMPEG} from "../media-binaries.mjs";

const root=fs.mkdtempSync(path.join(os.tmpdir(),"overlay-011-short-"));
const at=name=>path.join(root,name);
const cli=(code,...args)=>{
  const r=spawnSync(process.execPath,["scripts/deliver.mjs",...args],{encoding:"utf8",timeout:240000});
  assert.equal(r.status,code,r.error?.message??r.stderr??r.stdout);
  return r;
};
const plan=(job,name)=>{
  write(at(name+".job.json"),job);
  cli(0,"plan","--job",at(name+".job.json"),"--out",at(name+".plan.json"));
};
const head=dir=>read(at(dir+"/manifest.json"));
const compareFrames=file=>tool(FFMPEG,["-v","error","-i",file,"-an","-f","framemd5","-"]);
try {
  const {doc,job}=fixture("9:16",true);
  doc.cards=doc.cards.filter(c=>["title","a","b"].includes(c.id));
  doc.cards.find(c=>c.id==="title").end=.35;
  doc.refinement.paintOrder=doc.cards.map(c=>c.id);
  Object.assign(job,{selection:{type:"all"},preset:{resolution:"720p",fps:24},programRate:[24,1],programFrames:36});
  write(at("overlay.json"),doc);
  plan(job,"base");
  cli(0,"render","--plan",at("base.plan.json"),"--out",at("base"));
  const base=head("base");
  assert.equal(base.units.length,2);
  const [u]=base.units.filter(u=>u.cardIds.includes("a"));
  const layer=u.layers[0];
  const v={identity:"s4",track:"t4",media:layer.sha256,range:u.targetUs,sourceIn:0,
    duration:u.targetUs.duration,speed:1,scale:1,xy:[0,0],crop:"none",z:u.z};
  const hash=hashFile(at("base/manifest.json"));
  write(at("host-source.json"),{schema:1,kind:"K010-G3-synthetic"});
  const hostSourceSha=hashFile(at("host-source.json"));
  assert.notEqual(hash,digest(base));
  assert.notEqual(hostSourceSha,base.source.sha256);
  const header={schema:1,projectId:base.projectId,cutId:base.cutId};
  write(at("binding.json"),{...header,revision:base.revision,manifestSha256:hash,sourceSha256:hostSourceSha,canvas:base.canvas,
    layers:[{unitId:u.id,layerId:layer.id,track:"t4",segment:"s4",time:u.targetUs,status:"verified",sha256:layer.sha256}]});
  write(at("host.json"),{...header,copy:"copy-1",evidence:"synthetic-manual-check",baseManifestSha256:hash,
    segments:{s4:{unitId:u.id,layerId:layer.id,values:v}}});
  const change=structuredClone(doc);
  change.cards.find(c=>c.id==="a").params.value=75;
  write(at("v2.json"),change);
  plan({...job,source:"v2.json"},"v2");
  const args=["diff","--base",at("base/manifest.json"),"--plan",at("v2.plan.json"),
    "--binding",at("binding.json"),"--host-source",at("host-source.json"),"--host",at("host.json")];
  const before=[at("host.json"),at("base/manifest.json"),at("base/"+layer.file)].map(file=>[file,hashFile(file)]);
  const interrupted=fork("scripts/deliver.mjs",[...args,"--out",at("cancelled")],{silent:true,timeout:240000});
  let log="",sent=false;
  interrupted.stdout.setEncoding("utf8").on("data",chunk=>{
    log+=chunk;
    if(!sent && log.includes('"type":"progress"')){
      sent=true;
      interrupted.send("cancel");
    }
  });
  interrupted.stderr.resume();
  assert.equal(await new Promise(resolve=>interrupted.on("close",resolve)),130,log);
  assert.equal(fs.existsSync(at("cancelled")),false);
  const failed=spawnSync(process.execPath,["scripts/deliver.mjs",...args,"--out",at("failed")],{
    env:{...process.env,PUPPETEER_EXECUTABLE_PATH:at("absent-browser")},encoding:"utf8",timeout:240000});
  assert.equal(failed.status,4,failed.stdout);
  assert.equal(fs.existsSync(at("failed")),false);
  for(const name of ["damaged","missing","unsupported"]){
    fs.cpSync(at("base"),at(name),{recursive:true});
    if(name==="unsupported") fs.writeFileSync(at(name+"/manifest.json"),JSON.stringify({...base,schema:999}));
    else if(name==="missing") fs.unlinkSync(at(name+"/"+base.source.file));
    else fs.writeFileSync(at(name+"/"+layer.file),"broken");
    cli(4,"diff","--base",at(name+"/manifest.json"),...args.slice(3),"--out",at(name+"-output"));
    assert.equal(fs.existsSync(at(name+"-output")),false);
  }
  for(const [file,sha] of before) assert.equal(hashFile(file),sha);
  cli(0,...args,"--out",at("delta"));
  const delta=read(at("delta/delta.json"));
  assert.equal(delta.actions.length,1);
  const action=delta.actions[0];
  assert.equal(action.unitId,u.id);
  assert.equal(action.action,"rerender");
  assert.equal(action.candidate.frames,u.render.out-u.render.in);
  assert.equal(fs.readdirSync(at("delta/candidate/media")).filter(f=>f.endsWith(".mov")).length,1);
  for(const key of ["before","after"]) assert.ok(fs.statSync(at("delta/"+action.preview[key])).size>0);
  cli(0,"render","--plan",at("v2.plan.json"),"--out",at("full-reference"));
  const reference=head("full-reference").units.find(r=>r.id===u.id);
  assert.equal(compareFrames(at("delta/"+action.candidate.file)),compareFrames(at("full-reference/"+reference.layers[0].file)));
  assert.equal(hashFile(at("base/"+layer.file)),layer.sha256);
  cli(5,...args,"--out",at("delta"));
  assert.equal(read(at("delta/delta.json")).actions[0].candidate.sha256,action.candidate.sha256);
  cli(2,...args,"--out",at("base/do-not-write"));
  assert.equal(fs.existsSync(at("base/do-not-write")),false);
  assert.equal(fs.existsSync(at("full-reference/manifest.json")),true);
} finally {
  if(process.env.KEEP_VERIFY_011==="1") console.log("Artifacts:",root);
  else fs.rmSync(root,{recursive:true,force:true});
}
console.log("PASS Spec 011 CLI: exactly one changed MOV, whole-reference frames, preview and protected parent");
