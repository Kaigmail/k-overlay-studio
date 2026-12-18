import fs from "node:fs";
import path from "node:path";
import { check,digest,hashFile,read,safe,verify } from "../package.mjs";
import { prepare } from "../input.mjs";
import { bind } from "./binding.mjs";
import { equal,impact } from "./impact.mjs";
import { compare } from "./diff.mjs";

const srtText = bytes=>bytes?.toString("utf8").replace(/^\uFEFF/,"").replace(/\r\n?/g,"\n").trim()??null;
export async function revisionInput(baseFile,planFile,bindingFile,hostFile,hostSourceFile){
  const root=path.dirname(baseFile);
  check(path.basename(baseFile)==="manifest.json","请选择已交付包的 manifest.json");
  const hash=hashFile(safe(root,"manifest.json"));
  const base=await verify(root);
  check(hashFile(baseFile)===hash,"母版清单在校验期间变化");
  check(base.scope==="all","只接受完整母版作为返修基线");
  const old=read(safe(root,base.source.file));
  const proposed=read(planFile);
  check(proposed.plan?.schema===1 && typeof proposed.jobFile==="string","请使用现有 plan 命令生成计划");
  const jobFile=path.resolve(path.dirname(planFile),proposed.jobFile);
  const job=read(jobFile);
  const input=prepare(job,path.dirname(jobFile));
  check(digest(input.plan)===digest(proposed.plan),"新版计划已变更，请重新生成");
  check([job.projectId,job.cutId].join("\0")===[base.projectId,base.cutId].join("\0") &&
    equal(input.plan.canvas,base.canvas) && equal(input.plan.programRate,base.programRate) &&
    input.plan.programFrames===base.programFrames,"项目、母版、时钟或画幅不一致，请重建映射");
  const oldSrt=base.srt?fs.readFileSync(safe(root,base.srt.file)):null;
  const srtKey=srtText(oldSrt);
  check(srtKey===srtText(input.srt),"节目字幕内容改变，请核对剪辑版本后重建映射");
  const binding=bindingFile?read(bindingFile):null;
  const hostSourceHash=hostSourceFile?hashFile(hostSourceFile):null;
  check(!hostSourceFile || binding,"剪映源清单须与初始绑定一起提供");
  const snapshot=hostFile?read(hostFile):null;
  const hostSource=binding?.evidence==="manual-reopen"&&hostSourceFile?read(hostSourceFile):null;
  const host=bind(base,hash,binding,snapshot,hostSourceHash,hostSource);
  const actions=compare(impact({...base,srtKey},old,{...input.plan,srtKey},input.doc),host);
  return {base,hash,host,snapshot,actions,input,jobFile,job,jobRoot:path.dirname(jobFile)};
}
