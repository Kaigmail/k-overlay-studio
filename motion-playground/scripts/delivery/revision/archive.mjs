import fs from "node:fs";
import { check,hashFile,safe } from "../package.mjs";

const reviewRoles=["final","timecodes","subtitles","rationale","manifest","version"];
const editableRoles=[...reviewRoles,"source","aroll","tools","fonts","relink-test"];
const isProxyValid=p=>Array.isArray(p?.rate) && p.rate.length===2 && p.rate.every(n=>Number.isFinite(n) && n>0) &&
  Number.isFinite(p.duration) && p.duration>0 && ["landscape","portrait"].includes(p.orientation) &&
  Number.isFinite(p.offset) && typeof p.audioChecked==="boolean";
export function archiveReport(input,root) {
  check(input.schema===1 && ["review","editable"].includes(input.mode) && Array.isArray(input.files),"选择复盘或可编辑归档");
  const seen=new Set();
  const entries=input.files.map(e=>{
    const file=safe(root,e.file), key=e.file.toLowerCase();
    check(!seen.has(key),"归档文件名重复或大小写碰撞");
    seen.add(key);
    if(e.role==="proxy") check(isProxyValid(e.proxy),"代理缺少帧率、时长、方向、偏移或声音核对");
    const permissions=["retain","external","unknown"].includes(e.permission)?e.permission:"unknown";
    const present=fs.existsSync(file) && fs.statSync(file).isFile();
    const verified=present && typeof e.sha256==="string" && hashFile(file)===e.sha256;
    const references=Array.isArray(e.references)?e.references.map(r=>["working","previous","other-project"].includes(r)?r:"unknown"):["unknown"];
    return {file:e.file,role:e.role,permission:permissions,references:[...new Set(references)].sort(),
      status:!present?"missing":!verified?"unverified":permissions!=="retain"?"external-or-unknown":"verified",
      ...(e.role==="proxy"?{proxy:e.proxy}:{})};
  }).sort((a,b)=>a.file.localeCompare(b.file));
  const missing=(input.mode==="review"?reviewRoles:editableRoles).filter(role=>{
    const required=entries.filter(e=>e.role===role);
    return !required.length || required.some(e=>e.status!=="verified");
  });
  return {schema:1,mode:input.mode,status:missing.length?"incomplete":"verified-inventory",missing,
    editableRecovery:input.mode==="editable"&&!missing.length?"evidence-present":"not-established",
    entries,operation:"report-only"};
}
