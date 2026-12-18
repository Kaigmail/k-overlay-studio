import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {createHash} from "node:crypto";
import puppeteer from "puppeteer";
import {FFMPEG} from "../media-binaries.mjs";

function ff(args,buffer=false){
  const r=spawnSync(FFMPEG,["-v","error",...args],{encoding:buffer?null:"utf8",timeout:180000,maxBuffer:32*1024*1024});
  assert.equal(r.status,0,r.stderr.toString());
  return r.stdout;
}
const raw=(file,frame)=>ff(["-i",file,"-vf","select=eq(n\\,"+frame+"),format=yuva444p12le",
  "-frames:v","1","-f","rawvideo","-"],true);
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const delta=(a,b)=>{
  assert.equal(a.length,b.length);
  const d=new Int16Array(a.length/2);
  for(let i=0;i<d.length;i++)d[i]=a.readUInt16LE(i*2)-b.readUInt16LE(i*2);
  return d;
};
function sameDelta(a,b){
  let same=true,reverse=true;
  for(let i=0;i<a.length&&(same||reverse);i++){
    if(a[i]!==b[i])same=false;
    if(a[i]!==-b[i])reverse=false;
  }
  return same||reverse;
}

export async function verifyColorControl({base,doc,root,full,unit,file,frame}){
  const dir=fs.mkdtempSync(path.join(root,"color-control-"));
  const actual=delta(raw(full,frame),raw(file,frame-unit.program.in));
  const pixels=1080*1920;
  assert.equal(actual.length,pixels*4);
  assert(actual.subarray(pixels*3).every(x=>x===0),"Alpha differs");
  const samples={full:new Map(),unit:new Map()};
  const browser=await puppeteer.launch({headless:"new",pipe:true,args:["--force-color-profile=srgb", "--disable-gpu",
    ...(path.basename(process.env.PUPPETEER_EXECUTABLE_PATH??"").toLowerCase()==="msedge.exe"?["--edge-skip-compat-layer-relaunch"]:[]),
    "--disable-background-timer-throttling","--disable-lcd-text"]});
  try{
    for(let round=0;round<8;round++){
      for(const mode of ["full","unit"]){
        const page=await browser.newPage();
        try{
          await page.setViewport({width:1080,height:1920});
          await page.evaluateOnNewDocument((d,ids)=>{window.__EXPORT_DOC=JSON.stringify(d);window.__DELIVERY_IDS=ids;window.__COMPOSITION_CAM=null;},
            doc,mode==="unit"?unit.cardIds:undefined);
          await page.goto(base.replace(/\/$/,"")+"/?export=1&fx=1&spd=1&videoScale=1",{waitUntil:"networkidle0",timeout:90000});
          await page.waitForFunction(()=>window.__setExportT);
          await page.evaluate(async t=>{window.__setExportT(t);await document.fonts.ready;
            await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));},frame/24);
          const png=Buffer.from(await page.screenshot({omitBackground:true,captureBeyondViewport:false}));
          const pngHash=sha(png);
          if(!samples[mode].has(pngHash)){
            const pngFile=path.join(dir,mode+round+".png"),mov=pngFile+".mov";
            fs.writeFileSync(pngFile,png,{flag:"wx"});
            ff(["-framerate","24","-i",pngFile,"-vf","premultiply=inplace=1","-c:v","prores_ks",
              "-profile:v","4444","-pix_fmt","yuva444p10le","-vendor","apl0",
              "-color_primaries","bt709","-color_trc","bt709","-colorspace","bt709","-movflags","+write_colr",mov]);
            samples[mode].set(pngHash,mov);
          }
        }finally{await page.close();}
      }
      const shared=[...samples.full.keys()].filter(k=>samples.unit.has(k));
      for(let i=0;i<shared.length;i++)for(let j=i+1;j<shared.length;j++){
        const a=raw(samples.full.get(shared[i]),0),b=raw(samples.full.get(shared[j]),0);
        if(!sameDelta(actual,delta(a,b)))continue;
        assert(a.equals(raw(samples.unit.get(shared[i]),0)));
        assert(b.equals(raw(samples.unit.get(shared[j]),0)));
        let affected=0,max=0;
        for(let n=0;n<pixels;n++){
          const v=Math.max(Math.abs(actual[n]),Math.abs(actual[n+pixels]),Math.abs(actual[n+2*pixels]));
          if(v){affected++;max=Math.max(max,v);}
        }
        return {frame,affected,max,sharedStates:shared.length,evidence:"identical signed or reversed decoded delta in full/full and unit/unit controls"};
      }
    }
    throw new Error("Unexplained frame color mismatch at "+frame);
  }finally{await browser.close();}
}

