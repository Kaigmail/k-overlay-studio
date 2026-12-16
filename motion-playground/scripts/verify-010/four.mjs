import {mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {sample} from "./fixtures.mjs";
import {write,tool} from "../delivery/package.mjs";
import {FFMPEG} from "../media-binaries.mjs";

export function sample2(aspect) {
  const {job}=sample();
  delete job.modeByCard;delete job.g1;
  const cards=[];
  function add(id,kind,params) {
    const start=cards.length*2;
    cards.push({id,kind,start,end:start+2,params:{...params,sfx:"none"}});
  }
  const kinetic={label:"",subtitle:"",keyword:"",decoration:false};
  add("focus","kinetic-focus",{...kinetic,title:"效率",variant:"underline"});
  add("keyword","kinetic-keyword",{...kinetic,title:"重点",keyword:"重",variant:"pop"});
  add("reveal","kinetic-reveal",{...kinetic,title:"逐字出现",variant:"rise"});
  add("quote","quote-lockup",{quote:"时间/价值|*值得*思考",author:"",side:"right"});
  add("signed","quote-lockup",{quote:"保留署名",author:"测试作者",side:"right"});
  add("preserve","kinetic-reveal",{...kinetic,title:"保留逐字动画",variant:"rise"});
  for (const n of [70,75]) add(n===70?"old":"new","compare-split",
    {title:"高出 "+(n-50)+" 个百分点",aLabel:"本期",bLabel:"基准",aValue:n,bValue:50,suffix:"%",note:"",side:"right"});
  Object.assign(job,{projectId:"K010-G2",aspect,selection:{type:"all"},programFrames:384,
    textPolicy:{build:"11.9.3.14945",accept:["focus","keyword","reveal","quote","signed","old","new"],required:[]}});
  return {doc:{version:1,aspect,cards},job};
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const dir=process.argv[2],vertical=process.argv[3]==="9:16";
  const {doc,job}=sample2(process.argv[3]);
  mkdirSync(dir);
  write(join(dir,"overlay.json"),doc);write(join(dir,"job.json"),job);
  tool(FFMPEG,["-v","error","-f","lavfi","-i","color=c=0x183146:s="+(vertical?"1080x1920":"1920x1080")+":r=24:d=16",
    "-vf","drawgrid=w=108:h=120:t=2:c=white@0.12,drawtext=fontfile=arial.ttf:text='K010 G2    %{n}':x=52:y=h-90:fontsize=34:fontcolor=white",
    "-an","-c:v","libx264","-preset","veryfast","-pix_fmt","yuv420p",resolve(dir,"grid.mp4")],
    {cwd:join(process.env.SystemRoot,"Fonts")});
}
