import assert from "node:assert/strict";
import {mkdirSync,cpSync,mkdtempSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {sample2} from "./four.mjs";
import {planDelivery} from "../delivery/planner.mjs";
import {write,read,verify,digest,tool,emptyPlateFallback} from "../delivery/package.mjs";
import {FFMPEG} from "../media-binaries.mjs";
import {makeOverlayTracks} from "../jianying/tracks.mjs";

for(const aspect of ["9:16","16:9"]){
  const {doc,job}=sample2(aspect);
  const c=doc.cards[0];
  doc.cards=[c];
  Object.assign(c,{id:"u-focus",start:1,end:4});
  Object.assign(c.params,{surface:true,decoration:true});
  Object.assign(job,{projectId:"K010-G4",programFrames:288});
  const policy=job.textPolicy;
  policy.accept=[c.id];
  policy.hybrid=[c.id];
  const plan=()=>planDelivery(doc,job).units[0];
  assert.equal(plan().mode,"hybrid");
  assert.equal(emptyPlateFallback(plan(),policy).mode,"native");
  assert.throws(()=>emptyPlateFallback(plan(),{...policy,requiredHybrid:[c.id]}));
  job.projectId="regular";
  assert.equal(plan().mode,"hybrid");
  job.projectId="K010-G4";
  if(process.argv[2]==="verify"){
    await verifyPair(join(process.argv[3],aspect==="9:16"?"V":"H","package"));
  }else if(process.argv[2]){
    const dir=join(process.argv[2],aspect==="9:16"?"V":"H");
    mkdirSync(dir,{recursive:true});
    write(join(dir,"overlay.json"),doc);
    write(join(dir,"job.json"),job);
    const size=aspect==="9:16"?"1080x1920":"1920x1080";
    tool(FFMPEG,["-v","error","-f","lavfi","-i","color=c=0x315475:s="+size+":r=24:d=12",
      "-vf","drawgrid=w=108:h=120:t=2:c=white@0.16","-an","-c:v","libx264","-preset","ultrafast",
      "-pix_fmt","yuv420p",join(dir,"grid.mp4")]);
  }
  for(const [k,v] of Object.entries({keyword:"效",title:"效率\n提升",variant:"frame",label:"标签",subtitle:"副题",offsetX:12,opacity:0,background:"#ffffff"})){
    const old=c.params[k];c.params[k]=v;
    assert.equal(plan().mode,"flattened",k);
    policy.required=[c.id];assert.throws(plan);policy.required=[];
    policy.requiredHybrid=[c.id];assert.throws(plan);policy.requiredHybrid=[];
    if(old===undefined)delete c.params[k];else c.params[k]=old;
  }
  c.params.title="效率提升看得见";
  assert.equal(plan().mode,"hybrid");
  c.params.title="效率提升看得见吗";
  assert.equal(plan().mode,"flattened");
  c.params.title="效率";
  Object.assign(c.params,{decoration:false,surface:false});
  assert.equal(plan().mode,"native");
  policy.requiredHybrid=[c.id];assert.throws(plan);
}
console.log("PASS G4 selection");

async function verifyPair(input){
  const original=await verify(input);
  const {media,text}=makeOverlayTracks(original,input);
  assert.equal(media.length,1);
  assert.equal(text.length,1);
  assert.deepEqual(media[0][0].time,text[0][0].time);
  assert.equal(media[0][0].unitId,text[0][0].unitId);
  const [plate,title]=original.units[0].layers;
  const [w,h]=original.canvas;
  const {box}=title;
  const crop=[box.w*w-8,box.h*h-8,box.x*w+4,box.y*h+4].map(Math.floor).join(":");
  // The test plate is dark. A single frame of the original white title is a failure.
  const pixels=tool(FFMPEG,["-v","error","-i",join(input,plate.file),"-vf",
    "crop="+crop+",format=gray","-f","rawvideo","-"],{encoding:"buffer"});
  assert.ok(pixels.length && !pixels.some(v=>v>80),"装饰底层含残字");
  const dir=mkdtempSync(join(tmpdir(),"g4-"));
  try{
    cpSync(input,dir,{recursive:true});
    const report=read(join(dir,"report.json"));
    for(const mutate of [
      layers=>layers.reverse(),layers=>layers.pop(),layers=>layers[1].order=0,
      layers=>layers[1].id=layers[0].id,layers=>layers[1].targetUs={start:1,duration:2},
      layers=>layers[1].text="错字",layers=>layers[0].frames--
    ]){
      const m=structuredClone(original);
      mutate(m.units[0].layers);
      writeFileSync(join(dir,"manifest.json"),JSON.stringify(m));
      writeFileSync(join(dir,"report.json"),JSON.stringify({...report,manifest:digest(m)}));
      await assert.rejects(verify(dir));
    }
  }finally{rmSync(dir,{recursive:true,force:true});}
  console.log("PASS paired tracks, title pixels and invalid layers",original.canvas);
}
