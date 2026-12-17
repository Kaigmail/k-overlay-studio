import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {sample} from "../verify-010/fixtures.mjs";
import {prepare} from "../delivery/input.mjs";
import {digest,hashFile,read,write} from "../delivery/package.mjs";

const dir=fs.mkdtempSync(path.join(os.tmpdir(),"overlay-011-text-"));
const at=file=>path.join(dir,file);
const cli=(code,...args)=>{
  const result=spawnSync(process.execPath,["scripts/deliver.mjs",...args],{encoding:"utf8",timeout:15000});
  assert.ifError(result.error);
  assert.equal(result.status,code,result.stderr||result.stdout);
};
const plan=(job,name)=>{
  write(at(name+".job.json"),job);
  cli(0,"plan","--job",at(name+".job.json"),"--out",at(name+".plan.json"));
};
try {
  const {doc,job}=sample();
  doc.cards=doc.cards.filter(c=>c.id==="title");
  doc.refinement.paintOrder=["title"];
  job.selection={type:"all"};
  fs.mkdirSync(at("base"));
  write(at("overlay.json"),doc);
  fs.copyFileSync(at("overlay.json"),at("base/overlay.json"));
  const {plan:p}=prepare(job,dir);
  const [unit]=p.units;
  assert.equal(unit.mode,"native");
  const l={id:unit.id+"-text",type:"text",order:0,sourceField:{cardId:"title",field:"title"},text:unit.text,
    box:{x:.1,y:.2,w:.7,h:.1},style:{sizePx:60,font:"Noto Sans SC"}};
  const base={schema:1,status:"ready",projectId:job.projectId,cutId:job.cutId,revision:"v1",scope:p.scope,selection:p.selection,
    canvas:p.canvas,g1:job.g1,modeByCard:job.modeByCard,programFrames:p.programFrames,
    programRate:p.programRate,renderRate:p.renderRate,engine:p.engine,srt:null,
    source:{file:"overlay.json",sha256:hashFile(at("base/overlay.json"))},units:[{...unit,layers:[l]}]};
  write(at("base/manifest.json"),base);
  const hash=digest(base);
  write(at("base/report.json"),{manifest:hash});
  const header={schema:1,projectId:job.projectId,cutId:job.cutId,build:job.g1.build};
  write(at("binding.json"),{...header,revision:base.revision,manifestSha256:hash,sourceSha256:base.source.sha256,canvas:base.canvas,
    layers:[{unitId:unit.id,layerId:l.id,status:"verified",track:"text-t",segment:"title-s",time:unit.targetUs}]});
  const host={...header,baseManifestSha256:hash,copy:"synthetic-edit",evidence:"核对",
    segments:{"title-s":{unitId:unit.id,layerId:l.id,values:{
      identity:"title-s",track:"text-t",range:unit.targetUs,text:l.text,style:l.style,xy:null,scale:null,z:null}}}};
  write(at("host.json"),host);
  plan(job,"original");
  const args=(name,hostName)=>["diff","--base",at("base/manifest.json"),"--plan",at(name+".plan.json"),
    "--binding",at("binding.json"),"--host",at(hostName??"host.json")];
  cli(0,...args("original"),"--out",at("nochange"));
  assert.equal(read(at("nochange/delta.json")).actions.length,0);
  doc.cards[0].params.title="真正的效率";
  write(at("v2.json"),doc);
  plan({...job,source:"v2.json"},"new");
  cli(0,...args("new"),"--out",at("delta"));
  const delta=read(at("delta/delta.json"));
  assert.equal(delta.hostWrites,false);
  assert.equal(delta.actions.length,1);
  assert.equal(delta.actions[0].action,"rerender");
  assert.equal(delta.actions[0].candidate,null);
  assert.equal(delta.actions[0].text.next,"真正的效率");
  assert.equal(fs.existsSync(at("delta/candidate")),false);
  const userEdit=structuredClone(host);
  userEdit.segments["title-s"].values.text="我的手改标题";
  write(at("changed.json"),userEdit);
  cli(5,...args("new","changed.json"),"--out",at("conflict"));
  const conflict=read(at("conflict/delta.json"));
  assert.equal(conflict.status,"needs-review");
  assert.equal(conflict.actions[0].text.host,"我的手改标题");
  assert.equal(conflict.actions[0].text.next,"真正的效率");
  cli(5,...args("new"),"--out",at("delta"));
  assert.equal(read(at("delta/delta.json")).status,"ready");
  cli(2,...args("new"),"--out",at("base/not-allowed"));
  assert.equal(fs.existsSync(at("base/not-allowed")),false);
  assert.equal(digest(read(at("base/manifest.json"))),hash);
} finally {fs.rmSync(dir,{recursive:true,force:true});}
console.log("PASS Spec 011 CLI: unchanged, native text, manual conflict, output isolation");
