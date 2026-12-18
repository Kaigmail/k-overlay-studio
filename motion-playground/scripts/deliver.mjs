import fs from "node:fs";
import path from "node:path";
import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { check, digest, emptyPlateFallback, hashFile, hasVisibleFrame, read, safe, verify, write } from "./delivery/package.mjs";

const [action,...args] = process.argv.slice(2);
const send = (type,data) => console.log(JSON.stringify({type,...data}));
const arg = flag => {
  const i = args.indexOf(flag);
  check(i >= 0 && args[i+1], "缺少 "+flag);
  return path.resolve(args[i+1]);
};
const output = () => {
  const out = arg("--out");
  check(!path.basename(out).startsWith(".incomplete-"),"目标名称与暂存目录冲突",5);
  safe(path.dirname(out),path.basename(out));
  check(!fs.existsSync(out),"目标已存在，请更换版本目录或计划名",5);
  return out;
};
const optional = flag => args.includes(flag)?arg(flag):null;
let unit, stage, server, worker, cancelled = false;
function cancel() {
  cancelled = true;
  worker?.kill();
}
process.on("SIGINT",cancel);
process.on("SIGTERM",cancel);
process.on("message",m=>{if(m==="cancel") cancel()});

async function render({root,soundPath,prepare},input,out,jobFile,loadJob=()=>read(jobFile),quiet=false) {
  const {doc,source,srt,plan} = input;
  const {job,engine,units,canvas,programRate,renderRate,programFrames,scope,selection} = plan;
  const warnings = [...plan.warnings];
  const {createServer} = await import("vite");
  server = await createServer({root,logLevel:"error",server:{host:"127.0.0.1",port:0,strictPort:false,open:false,hmr:false,watch:null}});
  await server.listen();
  const base = server.resolvedUrls.local[0].replace(/\/$/,"");
  const revision = randomUUID();
  stage = fs.mkdtempSync(path.join(path.dirname(out),".incomplete-"));
  for (const dir of ["source","media","work"]) fs.mkdirSync(path.join(stage,dir));
  const work = path.join(stage,"work");
  fs.writeFileSync(path.join(stage,"source/overlay.json"),source);
  if (srt) fs.writeFileSync(path.join(stage,"source/program.srt"),srt);
  const manifest = {schema:1,dependencyPolicy:"local-paint-v3",projectId:job.projectId,cutId:job.cutId,revision,parent:null,status:"ready",scope,selection,
    source:{file:"source/overlay.json",sha256:plan.sourceHash},
    srt:srt ? {file:"source/program.srt",sha256:plan.srtHash} : null,unboundReason:job.unboundReason,
    engine,canvas,programRate,renderRate,programFrames,cameraActions:plan.cameraActions,units:[]};
  if (job.textPolicy) {
    Object.assign(manifest,{textPolicy:job.textPolicy,scale:job.scale,speed:job.speed});
    for (const u of units) if (u.fallbackReason) warnings.push(u.id+" 回退："+u.fallbackReason);
  } else if (units.some(u=>u.mode==="native")) {
    check((job.scale??1)===1 && (job.speed??1)===1,"G1 仅支持默认比例和速度");
    manifest.g1 = job.g1;
    manifest.modeByCard = job.modeByCard;
  }
  for (const u of units) {
    unit = u;
    check(!cancelled,"已取消",130);
    let title;
    if (u.mode==="native" || u.mode==="hybrid") {
      const {measureTitle} = await import("./delivery/measure.mjs");
      title = await measureTitle(base,doc,u,canvas,path.join(stage,u.id+".png"));
      warnings.push(u.id+" "+u.losses.join("、"));
      if(u.mode==="native"){
        manifest.units.push({...u,layers:[title]});
        continue;
      }
    }
    const file = path.join(work,u.id+".json");
    write(file,{doc,preset:job.preset,scale:job.scale,speed:job.speed,duration:plan.duration,stageOnly:true,
      includeWebm:job.includeWebm === true,parallelFrames:job.parallelFrames === true,base,deliveryUnit:u});
    const frames = u.render.out-u.render.in;
    send("progress",{unit:u.id,frames,done:0});
    const result = await new Promise((resolve,reject)=>{
      worker = spawn(process.execPath,["scripts/export-frames.mjs",file],{cwd:root,windowsHide:true,
        env:{...process.env,OVERLAY_DESKTOP_WORK:work}});
      let log = "",errors = "";
      worker.stdout.setEncoding("utf8").on("data",s=>{
        log = (log+s).slice(-1024*1024);
        for (const m of s.matchAll(/progress (\d+)\/(\d+)/g)) send("progress",{unit:u.id,done:+m[1],frames});
      });
      worker.stderr.setEncoding("utf8").on("data",s=>{errors = (errors+s).slice(-4096)});
      worker.on("error",reject);
      worker.on("close",code=>{
        worker = null;
        if (code !== 0) return reject(new Error(errors.split("\n").find(l=>l.includes("Error:")) || "渲染器退出 "+code));
        try { resolve(JSON.parse(log.trim().split("\n").at(-1))); } catch(e) { reject(e); }
      });
    });
    check(result.ok && result.mov && result.frames === frames,"渲染或编码不完整",4);
    if(title && !hasVisibleFrame(result.mov,frames)){
      const fallback=emptyPlateFallback(u,job.textPolicy);
      manifest.units.push({...fallback,layers:[{...title,order:0}]});
      warnings.push(u.id+" "+fallback.fallbackReason);
      continue;
    }
    const parallel = result.optimizations.parallel;
    if (parallel?.reason) warnings.push(u.id+" "+parallel.reason);
    const save = ext => {
      const file = "media/"+u.id+"."+ext;
      const dest = path.join(stage,file);
      fs.copyFileSync(result[ext],dest,fs.constants.COPYFILE_EXCL);
      return {file,sha256:hashFile(dest),bytes:fs.statSync(dest).size};
    };
    const layer = {id:u.id+"-plate",type:"media",order:0,...save("mov"),frames,sourceIn:0,alpha:"premultiplied",color:"bt709"};
    if (result.webm) layer.webm = save("webm");
    else if (job.includeWebm) warnings.push(u.id+" WebM 编码失败，请使用 MOV");
    manifest.units.push({...u,layers:title?[layer,title]:[layer]});
  }
  unit = null;
  manifest.sounds = plan.sounds.map((sound,index)=>{
    const file = "media/sfx-"+index+".mp3";
    fs.copyFileSync(soundPath(sound.name),path.join(stage,file),fs.constants.COPYFILE_EXCL);
    return {...sound,file};
  });
  await server.close();
  server = null;
  check(!cancelled,"已取消",130);
  fs.rmSync(work,{recursive:true});
  write(path.join(stage,"manifest.json"),manifest);
  write(path.join(stage,"report.json"),{manifest:digest(manifest),warnings,
    rebuild:"需匹配 K、渲染环境及清单所列外部字体与素材，未包含外部依赖",
    timing:units.map(u=>({id:u.id,deltaUs:Math.round((u.render.out-u.render.in)*1e6*renderRate[1]/renderRate[0])-u.targetUs.duration}))});
  await verify(stage,true);
  check(digest(prepare(loadJob(),path.dirname(jobFile)).plan)===digest(plan),"渲染期间输入或依赖发生变化，请重新规划");
  for (let attempt = 0; ; attempt++) {
    check(!cancelled,"已取消",130);
    check(!fs.existsSync(out),"目标已存在",5);
    try {
      fs.renameSync(stage,out);
      break;
    } catch(e) {
      if (attempt >= 5 || !["EPERM","EBUSY","EACCES"].includes(e.code)) throw e;
      await new Promise(resolve=>setTimeout(resolve,100 * (attempt+1)));
    }
  }
  stage = null;
  if (!quiet) {
    for (const message of warnings) send("warning",{message});
    send("result",{status:"ready",manifest:"manifest.json",units:units.length,revision});
  }
  return manifest;
}

try {
  if (["manual-kit","manual-bind","manual-host","manual-review"].includes(action)) {
    const m=await import("./delivery/revision/manual.mjs");
    const out=output();
    const result=action==="manual-kit"?await m.makeManualKit(arg("--package"),out):
      action==="manual-bind"?await m.makeManualBinding(arg("--package"),arg("--record"),out):
      action==="manual-host"?await m.makeManualHost(arg("--package"),arg("--binding"),arg("--host-source"),arg("--record"),out):
      await m.makeManualReview(arg("--delta"),out);
    send("result",result);
  } else if (action === "diff") {
    const {revisionInput}=await import("./delivery/revision/input.mjs");
    const {publish,addMedia,replacement,applyReceipt}=await import("./delivery/revision/package.mjs");
    const out=output(), baseFile=arg("--base"), planFile=arg("--plan");
    const params=[baseFile,planFile,optional("--binding"),optional("--host"),optional("--host-source")];
    const relative=path.relative(fs.realpathSync(path.dirname(baseFile)),path.join(fs.realpathSync(path.dirname(out)),path.basename(out)));
    check(relative.startsWith(".."+path.sep) || path.isAbsolute(relative),"返修输出不能写进原包");
    const r=await revisionInput(...params);
    const baselineActions=digest(r.actions);
    const prior=optional("--prior"),previous=optional("--previous-delta");
    check(Boolean(prior)===Boolean(previous),"确认记录和前一替换单须成对提供");
    if(prior) {
      check(params[3] && params[4],"重放核对需要剪映现场记录和原始源清单");
      applyReceipt(r,read(previous),read(prior),r.snapshot.segments);
    }
    const api=await import("./delivery/input.mjs");
    const target=r.actions.filter(a=>a.needsMedia);
    const summary=await publish(out,async dir=>{
      check(!cancelled,"已取消",130);
      let rendered;
      if(target.length) {
        const ids=new Set(target.map(x=>x.unitId));
        const cardIds=r.input.plan.units.filter(u=>ids.has(u.id)).flatMap(u=>u.cardIds);
        const loadJob=()=>({...read(r.jobFile),includeSfx:false,selection:{type:"ids",ids:cardIds}});
        const input=api.prepare(loadJob(),r.jobRoot);
        check(input.plan.units.length===ids.size && input.plan.units.every(u=>ids.has(u.id)),
          "增量范围与完整计划不一致，请复核依赖");
        try {
          rendered=await render(api,input,path.join(dir,"candidate"),r.jobFile,loadJob,true);
        } catch(error) {
          if(stage && stage.startsWith(dir+path.sep)) {
            // Keep the render failure code when handing cleanup back to publish().
            if(!Number.isInteger(error.code) && error.code!=="EEXIST") error.code=cancelled?130:4;
            write(path.join(stage,"incomplete.json"),{status:"incomplete"});
            stage=null;
          }
          throw error;
        }
      }
      check(!cancelled,"已取消",130);
      const latest=await revisionInput(...params);
      check(digest(latest.snapshot)===digest(r.snapshot) && digest(latest.actions)===baselineActions && digest(latest.input.plan)===digest(r.input.plan) && latest.hash===r.hash,
        "返修期间输入发生变化，请重新规划");
      addMedia(dir,path.dirname(baseFile),r.base,rendered,r.actions);
      const delta=replacement(r,r.actions);
      check(!cancelled,"已取消",130);
      write(path.join(dir,"delta.json"),delta);
      return delta;
    });
    send("result",{status:summary.status,manifest:"delta.json",actions:summary.actions.length,rendered:new Set(target.map(a=>a.unitId)).size});
    if(summary.status==="needs-review") process.exitCode=5;
  } else if (action === "confirm") {
    const {saveReceipt}=await import("./delivery/revision/receipt.mjs");
    const prior=optional("--prior");
    saveReceipt(output(),read(arg("--delta")),prior?read(prior):null,read(arg("--record")));
    send("result",{status:"receipt-saved"});
  } else if (action === "archive-check") {
    const {archiveReport}=await import("./delivery/revision/archive.mjs");
    const input=arg("--input");
    const report=archiveReport(read(input),path.dirname(input));
    write(output(),report);
    send("result",{status:report.status,missing:report.missing,missingDependencies:report.missingDependencies});
  } else if (action === "verify") {
    const m = await verify(arg("--package"));
    send("result",{status:m.status,manifest:"manifest.json",units:m.units.length});
  } else {
    check(action === "plan" || action === "render","使用 plan、render、verify、diff、confirm、archive-check 或 manual-kit/manual-bind/manual-host/manual-review");
    const out = output();
    const api = await import("./delivery/input.mjs");
    const {prepare} = api;
    if (action === "plan") {
      const file = arg("--job");
      const {plan} = prepare(read(file),path.dirname(file));
      write(out,{jobFile:path.relative(path.dirname(out),file),plan});
      for (const message of plan.warnings) send("warning",{message});
      send("result",{status:"planned",units:plan.units.length,summary:plan.units,scope:plan.scope});
    } else {
      const file = arg("--plan");
      const {jobFile,plan} = read(file);
      const job = path.resolve(path.dirname(file),jobFile);
      const input = prepare(read(job),path.dirname(job));
      check(digest(input.plan)===digest(plan),"输入或环境已变化，请重新规划");
      await render(api,input,out,job);
    }
  }
} catch(e) {
  const code = cancelled ? 130 : e.code === "EEXIST" ? 5 : Number.isInteger(e.code) ? e.code : stage || action==="verify" ? 4 : 2;
  const message = cancelled ? "已取消" : e.path ? e.syscall+" "+e.code+" 文件不可用："+path.basename(e.path) :
    e.message.replace(/(?:[A-Za-z]:[\\/]|\/)[^\n]+/g,"[路径]");
  if (stage) {
    try {
      fs.rmSync(path.join(stage,"work"),{recursive:true,force:true});
      write(path.join(stage,"incomplete.json"),{status:"incomplete",unit:unit?.id,code,message});
    } catch {}
  }
  console.error([action,unit?.id,code,message].filter(Boolean).join(" "));
  send("error",{stage:action,unit:unit?.id,cardIds:unit?.cardIds,code,message});
  process.exitCode = code;
} finally {
  await server?.close();
  if(process.connected) process.disconnect();
}
