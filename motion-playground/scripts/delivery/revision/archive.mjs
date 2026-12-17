import fs from "node:fs";
import { check,hashFile,safe } from "../package.mjs";

const reviewRoles=["final","timecodes","subtitles","rationale","manifest","version"];
const editableRoles=[...reviewRoles,"source","aroll","tools","fonts","relink-test"];
const isProxyValid=p=>Array.isArray(p?.rate) && p.rate.length===2 && p.rate.every(n=>Number.isFinite(n) && n>0) &&
  Number.isFinite(p.duration) && p.duration>0 && ["landscape","portrait"].includes(p.orientation) &&
  Number.isFinite(p.offset) && typeof p.audioChecked==="boolean";
export function archiveReport(input,root) {
  check(input.schema===1 && ["review","editable"].includes(input.mode) && Array.isArray(input.files),"选择复盘或可编辑归档");
  const roles=input.mode==="review"?reviewRoles:editableRoles;
  const seen=new Set();
  const entries=input.files.map(e=>{
    const file=safe(root,e.file), key=e.file.toLowerCase();
    check(!seen.has(key),"归档文件名重复或大小写碰撞");
    seen.add(key);
    check(e.required===undefined || typeof e.required==="boolean","归档依赖的 required 必须为布尔值");
    if(e.role==="proxy") check(isProxyValid(e.proxy),"代理缺少帧率、时长、方向、偏移或声音核对");
    const permissions=["retain","external","unknown"].includes(e.permission)?e.permission:"unknown";
    const present=fs.existsSync(file) && fs.statSync(file).isFile();
    const verified=present && typeof e.sha256==="string" && hashFile(file)===e.sha256;
    const references=Array.isArray(e.references)?e.references.map(r=>["working","previous","other-project"].includes(r)?r:"unknown"):["unknown"];
    const required=roles.includes(e.role) || e.required===true || (input.mode==="editable" &&
      (references.some(ref=>ref==="working" || ref==="previous") || (permissions==="retain" && e.required!==false)));
    return {file:e.file,role:e.role,permission:permissions,required,references:[...new Set(references)].sort(),
      status:!present?"missing":!verified?"unverified":permissions!=="retain"?"external-or-unknown":"verified",
      ...(e.role==="proxy"?{proxy:e.proxy}:{})};
  }).sort((a,b)=>a.file.localeCompare(b.file));
  const missing=roles.filter(role=>{
    const required=entries.filter(e=>e.role===role);
    return !required.length || required.some(e=>e.status!=="verified");
  });
  const missingDependencies=entries.filter(e=>e.required && e.status!=="verified").map(e=>e.file);
  const complete=!missing.length && !missingDependencies.length;
  return {schema:1,mode:input.mode,status:complete?"verified-inventory":"incomplete",missing,missingDependencies,
    editableRecovery:input.mode==="editable"&&complete?"evidence-present":"not-established",
    entries,operation:"report-only"};
}
