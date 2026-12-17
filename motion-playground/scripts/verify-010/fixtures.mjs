import {fixture} from "../verify-009/fixtures.mjs";
import {mkdirSync} from "node:fs";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {write,tool} from "../delivery/package.mjs";
import {FFMPEG} from "../media-binaries.mjs";

export function sample() {
  const {doc,job} = fixture();
  doc.cards = doc.cards.filter(c=>["title","a","b"].includes(c.id));
  doc.refinement.paintOrder = ["a","b","title"];
  const [title,a,b] = doc.cards;
  Object.assign(title.params,{title:"效率",label:"",keyword:"",subtitle:"",decoration:false,variant:"underline"});
  Object.assign(doc.refinement.byCard.title.frames["9:16"].current,{x:450,y:150,scale:0.72});
  Object.assign(a,{start:2,end:5});
  Object.assign(b,{start:2.25,end:5});
  for (const c of [a,b]) c.params.footEn = "010";
  Object.assign(job,{projectId:"K010-G1",programRate:[24,1],programFrames:288,
    modeByCard:{title:"native"},g1:{build:"11.9.3.14945",mainTextOnly:true}});
  return {doc,job};
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const dir = process.argv[2];
  mkdirSync(dir);
  const {doc,job} = sample();
  write(join(dir,"overlay.json"),doc);
  write(join(dir,"job.json"),job);
  tool(FFMPEG,["-v","error","-f","lavfi","-i","color=c=0x183146:s=1080x1920:r=24:d=12",
    "-vf","drawbox=x=540:y=0:w=540:h=ih:color=0x62859a:t=fill,drawgrid=w=108:h=120:t=2:c=white@0.15,drawtext=fontfile=arial.ttf:text='K010   G1      %{n}':x=64:y=1750:fontsize=48:fontcolor=white",
    "-an","-c:v","libx264","-preset","veryfast","-pix_fmt","yuv420p",resolve(dir,"grid.mp4")],
    {cwd:join(process.env.SystemRoot,"Fonts")});
}
