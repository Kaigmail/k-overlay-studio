import { check,safe,tool } from "../package.mjs";
import { FFMPEG } from "../../media-binaries.mjs";

const side=32;
const frameBytes=side*side*4;
const points=[0,.09,.18,.27,.36,.45,.5,.55,.64,.73,.82,.91,1];
const indices=frames=>points.map(x=>Math.round(x*(frames-1)));
const stream=(root,entry)=>{
  check(Number.isSafeInteger(entry.frames) && entry.frames>0,"预览缺少已校验的帧数",4);
  const sample=indices(entry.frames);
  const unique=[...new Set(sample)];
  const select=unique.map(x=>"eq(n\\,"+x+")").join("+");
  const raw=tool(FFMPEG,["-v","error","-nostdin","-i",safe(root,entry.file),"-vf",
    "select="+select+",scale="+side+":"+side+":flags=area,format=rgba","-threads","1",
    "-fps_mode","passthrough","-f","rawvideo","-"],{encoding:"buffer",maxBuffer:frameBytes*(unique.length+1)});
  check(raw.length===frameBytes*unique.length,"预览采样帧数不符",4);
  const thumbnail=new Map(unique.map((n,i)=>[n,raw.subarray(i*frameBytes,(i+1)*frameBytes)]));
  return {sample,frames:sample.map(n=>thumbnail.get(n))};
};
function metrics(a,b) {
  let alphaA=0,alphaB=0,shared=0,delta=0;
  for(let i=0;i<frameBytes;i+=4){
    const x=a?.[i+3]??0,y=b?.[i+3]??0,A=x/255,B=y/255;
    alphaA+=x; alphaB+=y; shared+=Math.min(x,y);
    delta+=Math.abs(x-y);
    for(let j=0;j<3;j++) delta+=Math.abs((a?.[i+j]??0)*A-(b?.[i+j]??0)*B);
  }
  const paired=!!a && !!b;
  return {rank:paired&&alphaA&&alphaB?2:alphaA||alphaB?1:0,value:paired?delta:alphaA+alphaB,shared};
}
export function previewFrames(before,after) {
  const a=before?stream(...before):null,b=after?stream(...after):null;
  if(!a&&!b) return {};
  const ranked=points.map((x,i)=>({i,x,...metrics(a?.frames[i],b?.frames[i])}))
    .sort((x,y)=>y.rank-x.rank||y.value-x.value||y.shared-x.shared||Math.abs(.5-x.x)-Math.abs(.5-y.x));
  const {i}=ranked[0];
  return {...(a&&{before:a.sample[i]}),...(b&&{after:b.sample[i]})};
}
export function makePreview(root,entry,stage,file,frame) {
  tool(FFMPEG,["-v","error","-nostdin","-i",safe(root,entry.file),"-vf","select=eq(n\\,"+frame+")",
    "-frames:v","1","-threads","1","-n",safe(stage,file)]);
}
