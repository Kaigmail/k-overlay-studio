import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {sample2} from "../verify-010/four.mjs";
import {planDelivery} from "../delivery/planner.mjs";
import {read,write,hashFile,verify,tool} from "../delivery/package.mjs";
import {receipt} from "../delivery/revision/receipt.mjs";
import {FFMPEG,FFPROBE} from "../media-binaries.mjs";
import {validateRelativeOrder} from "../delivery/revision/manual.mjs";
import {bind} from "../delivery/revision/binding.mjs";
import {revisionInput} from "../delivery/revision/input.mjs";

export function ordinary(aspect="9:16",build="11.9.3.14945"){
  const {job}=sample2(aspect);
  const title={label:"",subtitle:"",keyword:"",decoration:false,surface:false,variant:"underline",sfx:"none"};
  const cards=[
    {id:"title",kind:"kinetic-focus",start:0,end:4,params:{...title,title:"测试标题"}},
    {id:"data",kind:"stat-proof",start:16,end:20,params:{value:42,kickerZh:"第一数据",sfx:"none"}},
    {id:"target",kind:"stat-proof",start:85,end:90.5,params:{value:70,kickerZh:"原说明",sfx:"none"}},
    {id:"hybrid",kind:"kinetic-focus",start:142,end:148,params:{...title,title:"阶段总结",decoration:true,surface:true}},
    {id:"last",kind:"stat-proof",start:160,end:167,params:{value:88,kickerZh:"末卡",sfx:"none"}},
  ];
  Object.assign(job,{projectId:"ordinary-031",cutId:"cut-ordinary",aspect,source:"overlay.json",srt:"program.srt",
    programFrames:4320,programRate:[24,1],preset:{resolution:"1080p",fps:24},selection:{type:"all"},
    textPolicy:{build,accept:["title","hybrid"],required:[],hybrid:["hybrid"],requiredHybrid:[]}});
  return {doc:{version:1,aspect,cards},job};
}
for(const aspect of ["9:16","16:9"]){
  const {doc,job}=ordinary(aspect);
  const p=planDelivery(doc,job);
  assert.deepEqual(p.units.map(u=>u.mode),["native","flattened","flattened","hybrid","flattened"]);
  assert.deepEqual(p.units.map(u=>u.program),[{in:0,out:96},{in:384,out:480},{in:2040,out:2172},{in:3408,out:3552},{in:3840,out:4008}]);
  assert.equal(planDelivery(doc,{...job,textPolicy:{...job.textPolicy,build:"12.0.0.15020"}}).units.every(u=>u.mode==="flattened"),true);
}
console.log("PASS ordinary project 180s vertical/horizontal planning; 12.0 unverified text falls back");
const op="1".repeat(64),sha="2".repeat(64),range={start:85000000,duration:5500000};
const sampleDelta={schema:1,projectId:"ordinary-031",cutId:"cut-ordinary",hostCopy:"test-copy",hostEvidence:"manual-reopen",baseManifestSha256:"3".repeat(64),nextRevision:"r-test",
  actions:[{operationKey:op,action:"rerender",type:"media",host:{track:"overlay"},targetUs:{next:range},candidate:{sha256:sha}}]};
const sampleRecord={operationKey:op,copy:"test-copy",status:"confirmed",evidence:"manual-reopen",reopened:true,observedAt:"synthetic",backup:"backup",
  actual:{track:"overlay",segment:"new-target",range,sha256:sha,sourceIn:0,duration:range.duration,speed:1,scale:1,xy:[0,0],crop:"none",z:2}};
const firstReceipt=receipt(sampleDelta,null,sampleRecord);
assert.equal(firstReceipt.history[0].evidence,"manual-reopen");
assert.equal(receipt(sampleDelta,firstReceipt,sampleRecord),firstReceipt);
for(const bad of [
  {...sampleRecord,evidence:undefined},{...sampleRecord,reopened:false},{...sampleRecord,backup:null},
  {...sampleRecord,actual:{...sampleRecord.actual,track:"other"}},
  {...sampleRecord,actual:{...sampleRecord.actual,scale:null}},
  {...sampleRecord,actual:{...sampleRecord.actual,speed:0}},
  {...sampleRecord,actual:{...sampleRecord.actual,sha256:"4".repeat(64)}}])
  assert.throws(()=>receipt(sampleDelta,null,bad));
const manualUnit={id:"u",z:14,targetUs:range}, manualLayer={id:"plate",type:"media",sha256:sha};
const manualActual={identity:"s",track:"overlay-1",media:sha,range,sourceIn:0,duration:range.duration,speed:1,scale:1,xy:[0,0],crop:"none",z:1};
const manualBase={projectId:"p",cutId:"c",revision:"r",canvas:[1080,1920],textPolicy:{build:"12"}};
const h="a".repeat(64), sh="b".repeat(64);
const manualBinding={schema:1,projectId:"p",cutId:"c",revision:"r",manifestSha256:h,sourceSha256:sh,canvas:manualBase.canvas,build:"12",
  evidence:"manual-reopen",layers:[{unitId:"u",layerId:"plate",track:"overlay-1",segment:"s",time:range,sha256:sha,status:"verified"}]};
const initial={recordKind:"manual-initial-placement",hostCopy:"copy",baseManifestSha256:h,layers:[{unitId:"u",layerId:"plate",actual:manualActual}]};
const manualHost={schema:1,projectId:"p",cutId:"c",baseManifestSha256:h,copy:"copy",evidence:"manual-reopen",build:"12",segments:{s:{unitId:"u",layerId:"plate",values:manualActual}}};
assert.equal(bind(manualBase,h,manualBinding,manualHost,sh,initial).layer(manualUnit,manualLayer).state,"verified-unchanged");
assert.equal(bind(manualBase,h,manualBinding,manualHost,sh,null).layer(manualUnit,manualLayer).state,"unknown");
const shifted=structuredClone(manualHost);shifted.segments.s.values.z=2;
assert.equal(bind(manualBase,h,manualBinding,shifted,sh,initial).layer(manualUnit,manualLayer).state,"changed");
const orderRow=(z,order,track,actualZ,start)=>({u:{z},l:{order},row:{},actual:{track,z:actualZ,range:{start,duration:10}}});
assert.doesNotThrow(()=>validateRelativeOrder([orderRow(12,0,"overlay",1,0),orderRow(14,0,"overlay",1,20)]));
assert.doesNotThrow(()=>validateRelativeOrder([orderRow(15,0,"plate",1,0),orderRow(15,1,"text",2,0)]));
assert.throws(()=>validateRelativeOrder([orderRow(15,0,"plate",2,0),orderRow(15,1,"text",1,0)]));
assert.throws(()=>validateRelativeOrder([orderRow(15,0,"overlay",1,0),orderRow(15,1,"overlay",1,0)]));
const withdrawn=receipt(sampleDelta,firstReceipt,{...sampleRecord,status:"withdrawn"});
assert.equal(withdrawn.history.at(-1).status,"withdrawn");
console.log("PASS explicit manual evidence, incomplete and drifted confirmation rejected");

if(process.argv.includes("--prepare")){
  const i=process.argv.indexOf("--prepare"),where=process.argv[i+1];
  assert(where&&!where.startsWith("--"),"Specify new fixture directory");
  const aspect=process.argv.includes("--horizontal")?"16:9":"9:16";
  const build=process.argv.includes("--12")?"12.0.0.15020":"11.9.3.14945";
  const {doc,job}=ordinary(aspect,build),dir=path.resolve(where);
  fs.mkdirSync(dir);
  write(path.join(dir,"overlay.json"),doc);write(path.join(dir,"job.json"),job);
  fs.writeFileSync(path.join(dir,"program.srt"),"1\n00:00:00,000 --> 00:00:04,000\n测试标题\n\n2\n00:01:25,000 --> 00:01:30,500\n目标说明\n\n3\n00:02:40,000 --> 00:02:47,000\n结束\n",{flag:"wx"});
  const movie=path.join(dir,"grid.mp4");
  tool(FFMPEG,["-v","error","-f","lavfi","-i","color=c=0x315475:s="+(aspect==="9:16"?"1080x1920":"1920x1080")+":r=24:d=180",
    "-vf","drawgrid=w=108:h=120:t=2:c=white@0.15,drawbox=x=0:y=0:w=iw:h=ih/12:color=yellow@0.4:t=fill:enable='between(t,85,90.5)'",
    "-an","-c:v","libx264","-preset","ultrafast","-pix_fmt","yuv420p",movie]);
  const v=JSON.parse(tool(FFPROBE,["-v","error","-show_streams","-of","json",movie])).streams[0];
  assert.equal(+v.nb_frames,4320);assert.equal(v.r_frame_rate,"24/1");
  console.log("Prepared ordinary local acceptance fixture (not host evidence)",dir);
  process.exit(0);
}
if (!process.argv.includes("--render")) process.exit(0);

const aspect=process.argv.includes("--horizontal")?"16:9":"9:16";
const build=process.argv.includes("--12")?"12.0.0.15020":"11.9.3.14945";
const {doc,job}=ordinary(aspect,build);
fs.mkdirSync("exports",{recursive:true});
const dir=fs.mkdtempSync(path.resolve("exports/issue31-"));
const at=name=>path.join(dir,name);
const cli=(code,...args)=>{
  const result=spawnSync(process.execPath,["scripts/deliver.mjs",...args],{encoding:"utf8",timeout:900000,maxBuffer:8e6});
  assert.ifError(result.error);
  assert.equal(result.status,code,result.stderr+" "+result.stdout.slice(-2000));
  console.log("PASS",args[0],code,path.basename(args.at(-1)));
  return result;
};
write(at("overlay.json"),doc);
fs.writeFileSync(at("program.srt"),"1\n00:00:00,000 --> 00:00:04,000\n测试标题\n\n2\n00:01:25,000 --> 00:01:30,500\n目标说明\n\n3\n00:02:40,000 --> 00:02:47,000\n结束\n",{flag:"wx"});
write(at("job.json"),job);
cli(0,"plan","--job",at("job.json"),"--out",at("base.plan.json"));
cli(0,"render","--plan",at("base.plan.json"),"--out",at("base"));
const base=await verify(at("base")),hash=hashFile(at("base/manifest.json"));
assert.equal(base.units.length,5);
cli(0,"manual-kit","--package",at("base"),"--out",at("kit"));
const template=read(at("kit/observation.template.json"));
assert.equal(template.layers.length,build==="11.9.3.14945"?6:5);
assert(template.layers.every(r=>Object.values(r.actual).every(v=>v===null)));
cli(2,"manual-kit","--package",at("base"),"--out",at("base/illegal"));
cli(2,"manual-bind","--package",at("base"),"--record",at("kit/observation.template.json"),"--out",at("unobserved"));
const placed=structuredClone(template);
Object.assign(placed,{hostCopy:"ordinary-synthetic-copy",backup:"synthetic-initial",observedBuild:build,observedAt:"synthetic-protocol-test",reopened:true,
  protected:[{role:"subtitle",sourceId:"SRT",track:"subtitle",segment:"sub-01"}]});
for(const [i,r] of placed.layers.entries()){
  const e=r.expected;
  const actualZ=r.type==="text"&&e.mode==="hybrid"?2:1;
  Object.assign(r.actual,{identity:"segment-"+i,track:"overlay-"+actualZ,range:e.range});
  if(r.type==="media")Object.assign(r.actual,{media:e.sha256,sourceIn:e.sourceIn,duration:e.duration,speed:1,scale:1,xy:[0,0],crop:"none",z:actualZ});
  else Object.assign(r.actual,{text:e.text,style:e.style,xy:[0,0],scale:1,z:actualZ});
}
if(build==="11.9.3.14945"){
  const reversed=structuredClone(placed);
  const hybridText=reversed.layers.find(r=>r.type==="text"&&r.expected.mode==="hybrid");
  hybridText.actual.track="overlay-0";hybridText.actual.z=0;
  write(at("bad-order.json"),reversed);
  cli(2,"manual-bind","--package",at("base"),"--record",at("bad-order.json"),"--out",at("bad-order"));
}
write(at("placed.json"),placed);
cli(0,"manual-bind","--package",at("base"),"--record",at("placed.json"),"--out",at("binding"));
const binding=read(at("binding/binding.json")),source=at("binding/host-source.json");
assert.equal(binding.layers.filter(x=>x.status==="verified").length,placed.layers.length);
assert.equal(binding.sourceSha256,hashFile(source));
const reopened=structuredClone(placed);reopened.backup="synthetic-hand-edited";
const targetId=base.units.find(u=>u.cardIds.includes("target")).id;
const dataId=base.units.find(u=>u.cardIds.includes("data")).id;
const hybridId=base.units.find(u=>u.cardIds.includes("hybrid")).id;
const lastId=base.units.find(u=>u.cardIds.includes("last")).id;
for(const r of reopened.layers){
  if(r.unitId===dataId||r.unitId===hybridId)r.actual.range={...r.actual.range,start:r.actual.range.start+500000};
  if(r.unitId===lastId)r.actual.scale=.85;
  if(r.expected.cardIds.includes("title")&&r.type==="text")r.actual.text="人工片头";
}
const host=(record,name)=>{
  write(at(name+".record.json"),record);
  cli(0,"manual-host","--package",at("base"),"--binding",at("binding/binding.json"),"--host-source",source,"--record",at(name+".record.json"),"--out",at(name+".json"));
};
host(reopened,"host");
const changed=structuredClone(doc);
changed.cards.find(c=>c.id==="target").params.kickerZh="新说明";
write(at("new.json"),changed);
write(at("new.job.json"),{...job,source:"new.json"});
cli(0,"plan","--job",at("new.job.json"),"--out",at("new.plan.json"));
const noHost=await revisionInput(at("base/manifest.json"),at("new.plan.json"),null,null,null);
assert.equal(noHost.actions.filter(a=>a.unitId===targetId)[0].action,"conflict");
if(process.argv.includes("--no-host")){
  cli(5,"diff","--base",at("base/manifest.json"),"--plan",at("new.plan.json"),"--out",at("without-host"));
  const unknown=read(at("without-host/delta.json"));
  assert.equal(unknown.status,"needs-review");assert.equal(unknown.hostWrites,false);
  assert.equal(unknown.actions.find(a=>a.unitId===targetId).candidate.frames,132);
  cli(2,"manual-review","--delta",at("without-host/delta.json"),"--out",at("without-host-review"));
}
const input=(h)=>revisionInput(at("base/manifest.json"),at("new.plan.json"),at("binding/binding.json"),at(h+".json"),source);
const r=await input("host");
assert.equal(r.actions.filter(a=>a.needsMedia).length,1);
assert.equal(r.actions.find(a=>a.needsMedia).unitId,targetId);
for(const [k,v] of Object.entries({scale:.85,speed:2,z:3,range:{start:85000001,duration:5500000},media:null})){
  const conflict=structuredClone(reopened);
  conflict.layers.find(x=>x.unitId===targetId).actual[k]=v;
  host(conflict,"bad-"+k);
  assert.equal((await input("bad-"+k)).actions.find(a=>a.unitId===targetId).action,"conflict");
}
const diff=["diff","--base",at("base/manifest.json"),"--plan",at("new.plan.json"),"--binding",at("binding/binding.json"),"--host-source",source,"--host",at("host.json")];
cli(0,...diff,"--out",at("delta"));
const delta=read(at("delta/delta.json"));
assert.equal(delta.actions.length,1);
const [a]=delta.actions;
assert.equal(a.unitId,targetId);assert.equal(a.candidate.frames,132);
assert.equal(delta.hostWrites,false);
assert.equal(delta.hostEvidence,"manual-reopen");
assert.equal(hashFile(at("base/manifest.json")),hash);
cli(0,"manual-review","--delta",at("delta/delta.json"),"--out",at("review"));
const record=read(at("review/receipt-1.template.json"));
assert(Object.values(record.actual).every(v=>v===null));
const row=reopened.layers.find(r=>r.unitId===targetId);
const actual={...row.actual,segment:"replacement",sha256:a.candidate.sha256};
delete actual.identity;delete actual.media;
Object.assign(record,{status:"confirmed",actual,reopened:true,backup:reopened.backup,observedAt:"synthetic-protocol-reopen"});
write(at("confirmation.json"),record);
cli(0,"confirm","--delta",at("delta/delta.json"),"--record",at("confirmation.json"),"--out",at("receipt.json"));
assert.equal(read(at("receipt.json")).history[0].evidence,"manual-reopen");
const updated=structuredClone(reopened);
Object.assign(updated.layers.find(x=>x.unitId===targetId).actual,{identity:"replacement",media:a.candidate.sha256});
host(updated,"applied");
const replay=[...diff.slice(0,-1),at("applied.json"),"--previous-delta",at("delta/delta.json"),"--prior",at("receipt.json")];
cli(0,...replay,"--out",at("skip"));
assert.equal(read(at("skip/delta.json")).actions.length,0);
const drift=structuredClone(updated);drift.layers.find(x=>x.unitId===targetId).actual.scale=.9;
host(drift,"drift");
cli(5,...replay.map((v,i)=>i===10?at("drift.json"):v),"--out",at("drift-delta"));
assert.equal(read(at("drift-delta/delta.json")).actions[0].action,"conflict");
console.log("PASS ordinary project synthetic protocol, NOT Jianying host acceptance",dir);
