import fs from "node:fs";
import path from "node:path";
import {check,hashFile,read,safe,verify,write} from "../package.mjs";
import {equal} from "./impact.mjs";
import {HOST_FIELDS,TEXT_FIELDS} from "./binding.mjs";
import {publish} from "./package.mjs";

const nonempty=v=>typeof v==="string" && !!v.trim();
const sha=v=>typeof v==="string" && /^[a-f0-9]{64}$/.test(v);
const buildOf=m=>m.textPolicy?.build??m.g1?.build??null;
const header=(m,hash)=>({schema:1,projectId:m.projectId,cutId:m.cutId,revision:m.revision,baseManifestSha256:hash,canvas:m.canvas,programRate:m.programRate,programFrames:m.programFrames,plannedBuild:buildOf(m)});
const fields=l=>l.type==="media"?HOST_FIELDS:TEXT_FIELDS;
const rowsOf=m=>m.units.flatMap(u=>u.layers.map(l=>({unit:u,layer:l})));
const idOf=r=>r.unitId+" / "+r.layerId;
const blank=keys=>Object.fromEntries(keys.map(k=>[k,null]));
const valuesOf=(row,l)=>Object.fromEntries(fields(l).filter(k=>row.actual?.[k]!=null).map(k=>[k,row.actual[k]]));
const expected=(u,l)=>({cardIds:u.cardIds,mode:u.mode,program:u.program,render:u.render,range:u.targetUs,z:u.z,order:l.order,
  ...(l.type==="media"?{file:l.file,sha256:l.sha256,frames:l.frames,alpha:l.alpha,sourceIn:0,duration:u.targetUs.duration,speed:1,scale:1,xy:[0,0],crop:"none"}:
    {text:l.text,style:l.style,box:l.box,losses:u.losses??[]})});
const doc=(title,paras)=>[title,"",...paras,""].join("\n");
const md=(stage,name,text)=>fs.writeFileSync(safe(stage,name),text,{flag:"wx"});
const outputFile=(stage,name,value)=>write(safe(stage,name),value);
const plannedBuild=m=>buildOf(m);
function validateHeader(record,m,hash){
  const h=header(m,hash);
  check(Object.keys(h).every(k=>equal(record?.[k],h[k])),"核对单与当前母版、节目时钟或画幅不符");
  check(record.evidence==="manual-reopen" && nonempty(record.hostCopy) && nonempty(record.backup) &&
    nonempty(record.observedBuild) && nonempty(record.observedAt) && record.reopened===true,
    "请填写实际剪映版本、工程副本、备份、核对时间，并确认已保存关闭再重开");
  check(plannedBuild(m)===null || plannedBuild(m)===record.observedBuild,
    "原生文字/分层交付版本与实际版本不符，须重新规划整卡或切换已验证版本");
  check(Array.isArray(record.layers), "缺少核对图层");
}

function observation(m,hash){
  return {...header(m,hash),evidence:"manual-reopen",hostCopy:null,backup:null,observedBuild:null,observedAt:null,reopened:false,
    protected:[],layers:rowsOf(m).map(({unit:u,layer:l})=>({unitId:u.id,layerId:l.id,type:l.type,expected:expected(u,l),
      actual:blank(fields(l)),missing:false,locked:false}))};
}
const protect=rows=>{
  check(Array.isArray(rows),"保护轨道须列为数组");
  return rows.map(r=>{
    check(nonempty(r.role)&&nonempty(r.sourceId)&&nonempty(r.track)&&nonempty(r.segment),"保护轨道需实际标识、轨道、片段");
    return {role:r.role,sourceId:r.sourceId,track:r.track,segment:r.segment,status:"manual"};
  });
};
const safeCopy=(v)=>JSON.parse(JSON.stringify(v));
function outside(root,out){
  const rel=path.relative(fs.realpathSync(root),path.join(fs.realpathSync(path.dirname(out)),path.basename(out)));
  check(rel.startsWith(".."+path.sep)||path.isAbsolute(rel),"人工核对输出不能写进原交付包");
}

export async function makeManualKit(packageDir,out){
  outside(packageDir,out);
  const m=await verify(packageDir),hash=hashFile(safe(packageDir,"manifest.json"));
  check(m.scope==="all","普通项目返修须从完整母版开始");
  const form=observation(m,hash);
  await publish(out,async stage=>{
    outputFile(stage,"observation.template.json",form);
    md(stage,"落轨核对.md",doc("# 剪映普通项目落轨单",[
      "母版："+m.revision+"；项目："+m.projectId+" / "+m.cutId+"；清单 SHA256："+hash,
      "画布："+m.canvas.join("×")+"；节目："+m.programFrames+" 帧 / "+m.programRate.join("/")+" fps；规划剪映："+(buildOf(m)??"整卡，不限定原生文字版本"),
      "先复制原剪辑工程；保留原片、字幕、音乐、转场及未列出的所有轨道。不要运行合成专用组装器。所有媒体仅导入副本。",
      "按下列节目入帧（含）/出帧（不含）落轨，时间单位为节目帧而非 MOV 内部帧。层序 z 从小到大由下往上。hybrid 的文字与装饰须同移；系统字体替代、主文字不保留原动画，手动核对排版。",
      "实际 z 使用从下到上的轨道序号（主轨 0）；非重叠片段可共用轨道，重叠片段保持清单相对层序。",
      ...form.layers.map(r=>"- "+idOf(r)+" | "+r.expected.mode+" | ["+r.expected.program.in+","+r.expected.program.out+") | 层 "+r.expected.z+" / "+r.expected.order+" | "+(r.type==="media"?r.expected.file+" | SHA256 "+r.expected.sha256:"原生文字："+JSON.stringify(r.expected.text)+"；样式和区域见 JSON")),
      "落轨后保存退出并重开，复制 observation.template.json 为 placed.json，仅在 actual 中填写实际看到的字段。expected 只是参考，不得复制来冒充实际。轨道和片段可用本项目唯一且可重新定位的人工别名；若核不准留 null，勿填猜测。protected 记录其他人工保护轨道。",
      "执行 manual-bind 建立初始记录。继续人工精修并另存手改备份，再从新的 reopened.template.json 记录实际值，执行 manual-host。字段不完整的目标将保持未知，不能自动替换。",
      "交付包及人工核对单不等于剪映工程；回退从真实手改备份另存。人工观察永远不是软件自动识别。"
    ]));
  });
  return {status:"manual-kit",layers:form.layers.length};
}

function checkedRows(m,record){
  const expectedRows=rowsOf(m);
  check(record.layers.length===expectedRows.length,"核对单须保留所有母版图层");
  return expectedRows.map(({unit:u,layer:l})=>{
    const matches=record.layers.filter(r=>r.unitId===u.id&&r.layerId===l.id&&r.type===l.type);
    check(matches.length===1,"核对单图层重复或缺失："+l.id);
    const row=matches[0];
    check(row.actual&&typeof row.actual==="object"&&!Array.isArray(row.actual)&&
      Object.keys(row.actual).every(k=>fields(l).includes(k)),"实际记录字段不合法："+l.id);
    const actual=valuesOf(row,l);
    return {u,l,row,actual};
  });
}

const validZ=a=>Number.isSafeInteger(a.z)&&a.z>=0;
export function validateRelativeOrder(rows){
  for(const [i,a] of rows.entries())for(const b of rows.slice(i+1)){
    const ar=a.actual.range,br=b.actual.range;
    if(!ar||!br||!validZ(a.actual)||!validZ(b.actual)||a.row.missing||b.row.missing||
       ar.start>=br.start+br.duration||br.start>=ar.start+ar.duration)continue;
    const order=a.u.z-b.u.z||a.l.order-b.l.order;
    check(order!==0&&a.actual.track!==b.actual.track&&Math.sign(order)===Math.sign(a.actual.z-b.actual.z),
      "Overlapping manual layers require the expected relative track order");
  }
}

export async function makeManualBinding(packageDir,recordFile,out){
  outside(packageDir,out);
  const m=await verify(packageDir),hash=hashFile(safe(packageDir,"manifest.json")),record=read(recordFile);
  validateHeader(record,m,hash);
  const rows=checkedRows(m,record),protectedRows=protect(record.protected);
  const seen=new Set(protectedRows.map(r=>r.segment));
  check(seen.size===protectedRows.length,"保护片段重复");
  validateRelativeOrder(rows);
  const bindings=rows.map(({u,l,row,actual:a})=>{
    const known=nonempty(a.identity)&&nonempty(a.track);
    if(known){check(!seen.has(a.identity),"片段标识重复："+l.id);seen.add(a.identity);}
    const matched=known&&validZ(a)&&!row.missing&&!row.locked&&equal(a.range,u.targetUs)&&
      (l.type==="media"?sha(a.media)&&a.media===l.sha256:a.text===l.text);
    return {unitId:u.id,layerId:l.id,track:a.track??null,segment:a.identity??null,time:a.range??null,
      ...(l.type==="media"?{sha256:a.media??null}:{}),status:matched?"verified":"unverified",evidence:"manual-reopen"};
  });
  await publish(out,async stage=>{
    outputFile(stage,"host-source.json",{...safeCopy(record),recordKind:"manual-initial-placement"});
    const sourceSha256=hashFile(safe(stage,"host-source.json"));
    outputFile(stage,"binding.json",{schema:1,projectId:m.projectId,cutId:m.cutId,revision:m.revision,manifestSha256:hash,
      sourceSha256,canvas:m.canvas,...(buildOf(m)!==null?{build:buildOf(m)}:{}),evidence:"manual-reopen",layers:[...bindings,...protectedRows]});
    const template=observation(m,hash);
    template.hostCopy=record.hostCopy;template.backup=record.backup;template.observedBuild=record.observedBuild;template.protected=protectedRows;
    outputFile(stage,"reopened.template.json",template);
  });
  return {status:"manual-bound",verified:bindings.filter(b=>b.status==="verified").length,unverified:bindings.filter(b=>b.status!=="verified").length};
}

export async function makeManualHost(packageDir,bindingFile,sourceFile,recordFile,out){
  outside(packageDir,out);
  const m=await verify(packageDir),hash=hashFile(safe(packageDir,"manifest.json")),binding=read(bindingFile),source=read(sourceFile),record=read(recordFile);
  validateHeader(record,m,hash);
  check(binding.evidence==="manual-reopen"&&binding.sourceSha256===hashFile(sourceFile)&&source.recordKind==="manual-initial-placement"&&
    binding.manifestSha256===hash&&binding.revision===m.revision&&binding.projectId===m.projectId&&binding.cutId===m.cutId&&
    source.hostCopy===record.hostCopy&&source.observedBuild===record.observedBuild,
    "现场副本、版本、初始人工落轨记录或母版不一致");
  const segments=Object.create(null),rows=checkedRows(m,record);
  for(const {u,l,row,actual:a} of rows){
    if(!nonempty(a.identity))continue;
    check(!Object.hasOwn(segments,a.identity),"现场片段标识重复："+l.id);
    segments[a.identity]={unitId:u.id,layerId:l.id,values:a,missing:row.missing===true,locked:row.locked===true};
  }
  write(out,{schema:1,projectId:m.projectId,cutId:m.cutId,copy:record.hostCopy,evidence:"manual-reopen",
    baseManifestSha256:hash,...(buildOf(m)!==null?{build:buildOf(m)}:{}),observedBuild:record.observedBuild,
    observedAt:record.observedAt,backup:record.backup,segments});
  return {status:"manual-host",recorded:Object.keys(segments).length};
}

export async function makeManualReview(deltaFile,out){
  outside(path.dirname(deltaFile),out);
  const delta=read(deltaFile);
  check(delta.schema===1&&sha(delta.baseManifestSha256)&&nonempty(delta.hostCopy)&&delta.hostWrites===false&&
    Array.isArray(delta.actions)&&Array.isArray(delta.unchanged),"须提供有明确副本的返修清单；没有现场记录时先暂停");
  for(const a of delta.actions)if(a.candidate)
    check(sha(a.candidate.sha256)&&hashFile(safe(path.dirname(deltaFile),a.candidate.file))===a.candidate.sha256,
      "候选媒体校验失败");
  await publish(out,async stage=>{
    const records=delta.actions.map(a=>({operationKey:a.operationKey,copy:delta.hostCopy,status:null,evidence:"manual-reopen",
      observedAt:null,backup:null,reopened:false,actual:blank(["track","segment","range",...(a.type==="media"?["sha256","sourceIn","duration","speed","scale","xy","crop","z"]:["text","style","xy","scale","z"] )])}));
    records.forEach((r,i)=>outputFile(stage,"receipt-"+(i+1)+".template.json",r));
    md(stage,"替换核对.md",doc("# 返修人工核对单",[
      "副本："+delta.hostCopy+"；母版："+delta.baseRevision+"；新版："+delta.nextRevision,
      "状态："+delta.status+"；现场依据："+(delta.hostEvidence??"未标识，人工复核必需")+"。候选不是执行许可，未提供完整现场、冲突或不唯一时保留原样。只操作副本，先保存手改备份。",
      ...delta.actions.map((a,i)=>"- "+(i+1)+". "+a.unitId+" / "+a.layerId+" | "+a.action+" | "+JSON.stringify(a.host)+" | 节目帧 "+JSON.stringify(a.program)+" | "+(a.previous?.sha256??"无旧媒体")+" → "+(a.candidate?.file??"无候选")+" "+(a.candidate?.sha256??"")+" | 前后预览 "+JSON.stringify(a.preview??{})+" | "+a.reason),
      "其余 "+delta.unchanged.length+" 个图层保留；原片、字幕、转场、音频及手改均保持。逐项核对位置、缩放、速度、源入点、裁剪、层序和文字。保存关闭并重开确认。确认过的目标重新核对，仍一致时不得再次替换。",
      "每项用对应 receipt-N.template.json 的副本填实际值。只有非冲突的完整实测记录可提交 confirm；撤销以手改备份为准。所有结果为人工核对，不能宣称自动识别。"
    ]));
  });
  return {status:"manual-review",actions:delta.actions.length};
}
