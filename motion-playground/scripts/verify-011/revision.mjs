import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {spawnSync} from "node:child_process";
import { digest,hashFile,read } from "../delivery/package.mjs";
import { HOST_FIELDS,bind } from "../delivery/revision/binding.mjs";
import { equal,impact } from "../delivery/revision/impact.mjs";
import { compare } from "../delivery/revision/diff.mjs";
import { applyReceipt,publish,replacement } from "../delivery/revision/package.mjs";
import { receipt } from "../delivery/revision/receipt.mjs";
import { archiveReport } from "../delivery/revision/archive.mjs";

const f=read(new URL("../../../specs/011-revision-relink/revision-case.json",import.meta.url));
const expected=read(new URL("../../../specs/011-revision-relink/delta-example.json",import.meta.url));
const toRange=([start,end])=>({in:start,out:end});
const toTime=([start,end])=>({start,duration:end-start});
const canvas=[1080,1920], build="11.9.3.14945";
const hash=f.base.manifestSha256, sourceSha="a".repeat(64);
const base={...f.base,scope:"all",source:{sha256:sourceSha},canvas,textPolicy:{build},
  units:f.base.units.map(u=>({id:u.id,cardIds:u.cardIds,text:u.text,mode:u.id==="u-title"?"native":u.id==="u-focus"?"hybrid":"flattened",
    program:toRange(u.range),render:toRange(u.range),targetUs:toTime(u.range),z:0,dependencies:[],dependsOn:[],
    layers:u.layers.map(([id])=>id.endsWith("text")?{id,type:"text",text:u.text,style:null}:{id,type:"media",file:u.media,sha256:u.sha256})}))};
const binding={schema:1,projectId:base.projectId,cutId:base.cutId,revision:base.revision,manifestSha256:hash,sourceSha256:sourceSha,canvas,build,
  layers:[...f.base.units.flatMap((u,i)=>u.layers.map(([id,track,segment],j)=>({unitId:u.id,layerId:id,
    track,segment,status:"verified",time:toTime(u.range),sha256:base.units[i].layers[j].sha256}))),
  {sourceId:"music",role:"backing-music",track:f.base.audio.track,segment:f.base.audio.segment}]};
const [hostTitle,hostProof]=f.base.units.filter(u=>u.id!=="u-focus");
const [,proofTrack,proofSegment]=hostProof.layers[0];
const verified={identity:proofSegment,track:proofTrack,media:hostProof.sha256,range:toTime(hostProof.range),
  sourceIn:0,duration:hostProof.range[1]-hostProof.range[0],speed:1,scale:1,xy:[0,0],crop:"none",z:0};
assert.deepEqual(Object.keys(verified),HOST_FIELDS);
const host={schema:1,projectId:base.projectId,cutId:base.cutId,baseManifestSha256:hash,build,copy:"edit-1",evidence:"人工核对",
  segments:{[proofSegment]:{unitId:"u-proof",layerId:"u-proof-plate",values:verified},
    s1:{unitId:"u-title",layerId:"u-title-text",values:{text:f.host.changes.s1.text}}}};
const old={cards:f.base.units.flatMap(u=>u.cardIds.map(id=>({id,params:{text:u.text,value:u.value}})))};
const nextDoc=structuredClone(old);
nextDoc.cards.find(c=>c.id==="k3").params.value=f.revision.changes["u-proof"].value;
const get=(h=host,b=binding,d=nextDoc,n=base)=>compare(impact(base,old,n,d),bind(base,hash,b,h,b?sourceSha:null));
const main=get();
assert.deepEqual(main.filter(a=>a.needsMedia).map(a=>a.unitId),f.expected.rerender);
const selected=main.find(a=>a.unitId==="u-proof");
assert.equal(selected.action,expected.actions[0].action);
assert.deepEqual(selected.host.range,toTime(f.expected.manualReplace.range));
assert.deepEqual(selected.host.track,f.expected.manualReplace.track);
assert.deepEqual(main.filter(a=>a.action==="conflict"),[]);
assert.equal(bind(base,hash,binding,host,sourceSha).protected[0].sourceId,"music");
assert.throws(()=>bind(base,hash,{...binding,cutId:"other"},host));
assert.throws(()=>bind(base,hash,binding,host,"b".repeat(64)),/源清单指纹/);
assert.equal(bind(base,hash,binding,host).layer(base.units[2],base.units[2].layers[0]).state,"unknown");
const moved=structuredClone(host);
moved.segments.s4.values.range=toTime(f.variants[0].replaceHostS4CheckWith.range);
moved.segments.s4.values.speed=f.variants[0].replaceHostS4CheckWith.speed;
assert.deepEqual(get(moved).find(a=>a.action==="conflict").conflicts,f.variants[0].expected.fields);
const both=structuredClone(nextDoc), n=structuredClone(base);
both.cards[0].params.text=f.variants[1].addRevisionChange["u-title"].text;
n.units[0].text=both.cards[0].params.text;
const changedText=get(host,binding,both,n).find(a=>a.unitId===hostTitle.id);
assert.equal(changedText.action,"conflict");
assert.equal(changedText.text.host,f.variants[1].expected.keep);
assert.equal(changedText.needsMedia,false);
assert.equal(get(host,null).find(a=>a.unitId==="u-proof").hostState,"unknown");
assert.equal(get(host,{...binding,layers:[...binding.layers,binding.layers[3]]}).find(a=>a.unitId==="u-proof").hostState,"unknown");
assert.equal(get({...host,segments:{s4:{...host.segments.s4,values:{}}}}).find(a=>a.unitId==="u-proof").action,"conflict");
assert.equal(equal({b:2,a:1},{a:1,b:2}),true);
assert.equal(equal(undefined,1),false);
assert.equal(get(host,binding,old).every(a=>a.action==="unchanged"),true);
const partial={...base,scope:"partial",units:[base.units[2]]};
assert.equal(get(host,binding,nextDoc,partial).length,1);
const renamed={...base,units:[...base.units.slice(0,2),{...base.units[2],id:"u-proof-merged"}]};
assert.deepEqual(get(host,binding,nextDoc,renamed).filter(a=>a.action==="add").map(a=>a.oldIds),[["u-proof"]]);
for(const patch of [{missing:true},{values:{...verified,track:"another"}},{values:{...verified,identity:"split"}}]){
  const changed=structuredClone(host);
  Object.assign(changed.segments.s4,patch);
  assert.equal(get(changed).find(a=>a.unitId==="u-proof").action,"conflict");
}
const withAsset=structuredClone(old);
withAsset.cards.find(c=>c.id==="k3").params.image="same.png";
const context=(asset,fonts)=>({...base,engine:{assets:{"same.png":asset},fonts}});
const affected=next=>impact(context("a","font1"),withAsset,next,withAsset)
  .filter(s=>s.action!=="unchanged").map(s=>s.next.id);
assert.deepEqual(affected(context("b","font1")),["u-proof"]);
assert.deepEqual(affected(context("a","font2")),base.units.map(u=>u.id).sort());
const layout=structuredClone(base);
layout.units[1].dependsOn=["persistent-bar"];
layout.units[1].z=3;
assert.deepEqual(impact(base,old,layout,old).filter(s=>s.action!=="unchanged").map(s=>s.next.id),["u-focus"]);
const split={...base,units:base.units.slice(0,2).concat(["k3","k4"].map(id=>({...base.units[2],id,cardIds:[id]})))};
assert.deepEqual(impact(base,old,split,old).find(s=>s.action==="retire").newIds,["k3","k4"]);
assert.deepEqual(impact(split,old,base,old).find(s=>s.action==="add").oldIds,["k3","k4"]);
const solo={...base.units[2],cardIds:["k3"]};
const shifted={...solo,program:{in:2410,out:2458},render:{in:2410,out:2458},targetUs:{start:2410,duration:48}};
const movement=doc=>impact({...base,units:[solo]},doc,{...base,units:[shifted]},doc)[0].action;
assert.equal(movement(old),"retime");
assert.equal(movement({...old,cam:{global:true}}),"rerender");
const record={base,hash,host:bind(base,hash,binding,host,sourceSha),input:{doc:nextDoc,plan:{units:base.units}},actions:main};
selected.candidate={file:f.expected.manualReplace.candidate,sha256:"9".repeat(64)};
const delta=replacement(record,main);
const handoff=JSON.stringify({base:f.base,edits:f.host.changes,delta,unbound:get(host,null)});
const input={operationKey:delta.actions[0].operationKey,status:"confirmed",copy:"edit-1",
  actual:{track:proofTrack,segment:"new-s4",range:verified.range,sha256:selected.candidate.sha256,
    sourceIn:0,duration:verified.duration,speed:1,scale:1,xy:[0,0],crop:"none",z:0}};
const saved=receipt(delta,null,input);
assert.equal(receipt(delta,saved,input),saved);
assert.throws(()=>receipt(delta,null,{...input,copy:"wrong"}));
assert.throws(()=>receipt(delta,null,{...input,actual:{...input.actual,sha256:"1".repeat(64)}}));
assert.equal(receipt(delta,saved,{...input,status:"withdrawn"}).history.length,2);
const withNew={"new-s4":{layerId:selected.layerId,unitId:selected.unitId,
  values:{...verified,identity:"new-s4",media:selected.candidate.sha256}}};
const multiple=get(host,binding,both,n);
const multiRecord={...record,input:{doc:both,plan:{units:n.units}},actions:multiple};
multiple.find(a=>a.unitId===selected.unitId).candidate=selected.candidate;
const batch=replacement(multiRecord,structuredClone(multiple));
const one=receipt(batch,null,{...input,operationKey:batch.actions.find(a=>a.unitId===selected.unitId).operationKey});
const pending=structuredClone(multiple.find(a=>a.unitId===hostTitle.id));
applyReceipt(multiRecord,batch,one,withNew);
assert.deepEqual(multiple.find(a=>a.unitId===hostTitle.id),pending);
assert.equal(multiple.find(a=>a.unitId===selected.unitId).action,"unchanged");
// Always start from a fresh diff, including after withdrawal.
function replay(edit,confirmation=saved) {
  const rows=structuredClone(withNew), prior=structuredClone(confirmation);
  const actions=get(), action=actions.find(a=>a.unitId===selected.unitId);
  edit(rows["new-s4"],prior.history[0].actual,rows,action);
  applyReceipt({...record,actions},delta,prior,rows);
  return action;
}
function drift(edit,label){
  const result=replay(edit);
  assert.equal(result.action,"conflict",label);
  assert.deepEqual(result.conflicts,["receipt-drift"],label);
  assert.equal(result.needsMedia,false);
}
for(const [field,value] of Object.entries({identity:"other",track:"other",range:{...verified.range,start:1},
  media:verified.media,sourceIn:1,duration:1,speed:2,scale:2,xy:[20,0],crop:"changed",z:5})){
  const key=({identity:"segment",media:"sha256"})[field]??field;
  drift(row=>{row.values[field]=value;},field);
  drift(row=>{delete row.values[field];},"missing live "+field);
  drift((row,actual)=>{delete actual[key];},"partial receipt "+key);
  drift((row,actual)=>{row.values[field]=actual[key]=null;},"null "+field);
}
drift((row,actual)=>{delete actual.speed;row.values.speed=2;},"legacy receipt and speed change");
for(const flag of ["locked","missing"]) drift(row=>{row[flag]=true;},flag);
drift((row,actual,rows)=>{rows.duplicate=structuredClone(row);},"ambiguous");
drift((row,actual,rows)=>{delete rows["new-s4"];},"absent");
drift((row,actual,rows,action)=>{action.host=null;},"lost binding");
const withdrawn=receipt(delta,saved,{...input,status:"withdrawn"});
assert.equal(replay(()=>{},withdrawn).action,"rerender");
assert.equal(replay(()=>{}).action,"unchanged");
applyReceipt({...record,actions:main},delta,saved,withNew);
assert.equal(selected.action,"unchanged");
assert.equal(selected.needsMedia,false);
withNew["new-s4"].values.speed=2;
applyReceipt({...record,actions:main},delta,saved,withNew);
assert.equal(selected.action,"conflict");
const dir=fs.mkdtempSync(path.join(os.tmpdir(),"011-tests-"));
try {
  // Reconstruct the synthetic handoff from the isolated copy before any confirmation.
  const packet=path.join(dir,"handoff.json");
  fs.writeFileSync(packet,handoff);
  const copy=read(packet), sheet=copy.delta;
  assert.deepEqual([sheet.projectId,sheet.cutId,sheet.baseRevision,sheet.baseManifestSha256],
    [copy.base.projectId,copy.base.cutId,copy.base.revision,copy.base.manifestSha256]);
  assert.deepEqual(copy.edits,f.expected.preserve);
  assert.deepEqual(sheet.actions.map(a=>a.unitId),f.expected.rerender);
  const [target]=sheet.actions;
  assert.deepEqual(target.candidate,expected.actions[0].candidate);
  assert.equal(sheet.rollback.restoreHandEditedCopy,true);
  assert.equal(sheet.rollback.sha256,copy.base.manifestSha256);
  assert.equal(sheet.baseRevision+"/"+target.rollback.file,expected.actions[0].rollback);
  assert.equal(target.rollback.sha256,expected.actions[0].previous.sha256);
  const unknown=copy.unbound.find(a=>a.unitId===target.unitId);
  assert.equal(unknown.hostState,"unknown");
  assert.equal(unknown.action,"conflict");
  assert.doesNotMatch(handoff,/[A-Za-z]:[\\/]|"\/|Bearer |node_modules|\.ttf|\.otf/i);
  const basic=path.join(dir,"review.txt"); fs.writeFileSync(basic,"synthetic");
  const e={file:"review.txt",sha256:hashFile(basic),role:"proxy",permission:"retain",proxy:{
    rate:[24,1],duration:1,orientation:"portrait",offset:0,audioChecked:false},references:["other-project"]};
  const roles=["final","timecodes","subtitles","rationale","manifest","version","source","aroll","tools","fonts","relink-test","aroll"];
  const files=roles.map((role,i)=>{
    const file=role+i+".txt", full=path.join(dir,file);
    fs.writeFileSync(full,"fixture "+i);
    return {role,file,sha256:hashFile(full),permission:"retain"};
  });
  const report=(mode,items=files)=>archiveReport({schema:1,mode,files:items},dir);
  assert.equal(report("editable").editableRecovery,"evidence-present");
  assert.deepEqual(report("review",files.slice(1)).missing,["final"]);
  for(const patch of [{file:"missing.txt"},{sha256:"0".repeat(64)},{permission:"unknown"},{permission:"external"}]){
    const items=[...files.slice(0,-1),{...files.at(-1),...patch}];
    const result=report("editable",items);
    assert.deepEqual(result.missing,["aroll"]);
    assert.equal(result.editableRecovery,"not-established");
    assert.equal(result.operation,"report-only");
    assert.equal(report("review",items).status,"verified-inventory");
  }
  const dependency={file:"old-overlay.mov",role:"evidence",permission:"retain",
    references:["working","previous"],sha256:hashFile(basic)};
  const preview={...dependency,file:"preview.png",references:[],required:false};
  const inventory=(name,items,mode="editable")=>{
    const input=path.join(dir,name+".json"), out=path.join(dir,name+".report.json");
    fs.writeFileSync(input,JSON.stringify({schema:1,mode,files:[...files,...items]}),{flag:"wx"});
    const result=spawnSync(process.execPath,["scripts/deliver.mjs","archive-check","--input",input,"--out",out],
      {encoding:"utf8",timeout:15000});
    assert.ifError(result.error);
    assert.equal(result.status,0,result.stderr);
    return {report:read(out),summary:JSON.parse(result.stdout.trim())};
  };
  const missingMedia=inventory("missing-media",[dependency,preview]);
  assert.equal(missingMedia.report.status,"incomplete");
  assert.equal(missingMedia.report.editableRecovery,"not-established");
  assert.deepEqual(missingMedia.report.missingDependencies,[dependency.file]);
  assert.deepEqual(missingMedia.summary.missingDependencies,[dependency.file]);
  assert.equal(missingMedia.report.entries.find(x=>x.file===preview.file).status,"missing");
  assert.equal(inventory("review-only",[dependency,preview],"review").report.status,"verified-inventory");
  assert.equal(inventory("referenced-not-optional",[{...dependency,required:false}]).report.status,"incomplete");
  assert.equal(inventory("retain-by-default",[{...dependency,references:undefined}]).report.status,"incomplete");
  assert.equal(inventory("explicitly-required",[{...preview,required:true}],"review").report.status,"incomplete");
  fs.copyFileSync(basic,path.join(dir,dependency.file));
  assert.equal(inventory("restored-media",[dependency,preview]).report.editableRecovery,"evidence-present");
  assert.equal(inventory("wrong-media-hash",[{...dependency,sha256:"0".repeat(64)}]).report.status,"incomplete");
  assert.equal(inventory("external-media",[{...dependency,permission:"external"}]).report.status,"incomplete");
  assert.throws(()=>report("review",[{...e,proxy:{...e.proxy,rate:[24,0]}}]),/代理/);
  for(const item of files) assert.equal(hashFile(path.join(dir,item.file)),item.sha256);
  assert.deepEqual(archiveReport({schema:1,mode:"editable",files:[e]},dir).entries[0].references,["other-project"]);
  assert.equal(archiveReport({schema:1,mode:"editable",files:[e]},dir).editableRecovery,"not-established");
  assert.throws(()=>archiveReport({schema:1,mode:"review",files:[e,{...e,file:"REVIEW.TXT"}]},dir),/碰撞/);
  assert.throws(()=>archiveReport({schema:1,mode:"review",files:[{...e,file:"../exit"}]},dir),/路径/);
  const link=path.join(dir,"link");
  fs.mkdirSync(path.join(dir,"other"));
  fs.symlinkSync(path.join(dir,"other"),link,process.platform==="win32"?"junction":"dir");
  assert.throws(()=>report("review",[{...e,file:"link/exit.txt"}]),/链接/);
  fs.unlinkSync(link);
  const out=path.join(dir,"deliverable");
  await assert.rejects(publish(out,()=>{throw Error("hypothetical encoder failure")}));
  assert.equal(fs.existsSync(out),false);
  assert.equal(fs.readdirSync(dir).filter(x=>x.startsWith(".incomplete-")).length,1);
  await publish(out,stage=>fs.writeFileSync(path.join(stage,"delta.json"),"{}"));
  assert.equal(fs.readFileSync(path.join(out,"delta.json"),"utf8"),"{}");
  await assert.rejects(publish(out,()=>assert.fail("must not overwrite")),/已存在/);
  assert.equal(fs.readFileSync(basic,"utf8"),"synthetic");
} finally {fs.rmSync(dir,{recursive:true,force:true});}
console.log("PASS Spec 011: comparison, conflict, replay, archive, publish");
