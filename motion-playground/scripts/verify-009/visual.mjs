import assert from "node:assert/strict";
import { createServer } from "vite";
import puppeteer from "puppeteer";
import { backdropFixture, fixture } from "./fixtures.mjs";
import { planDelivery } from "../../src/overlay/delivery/plan.ts";

const {doc,job} = process.argv.includes("--backdrop") ? backdropFixture() : fixture();
if (process.argv.includes("--linked")) {
  doc.cards.at(-1).renderDependencies = [{type:"layout",cardId:"a"}];
  assert.deepEqual(planDelivery(doc,job).units[1].cardIds,["a","b","icon"]);
}
const {units} = planDelivery(doc,{...job,selection:{type:"all"}});
const server = await createServer({server:{host:"127.0.0.1",port:0,strictPort:false,open:false,watch:null}});
let browser;
try {
  await server.listen();
  browser = await puppeteer.launch({pipe:true,args:["--disable-lcd-text","--force-color-profile=srgb"]});
  const pages = new Map();
  const open = async ids => {
    const p = await browser.newPage();
    await p.setViewport({width:1080,height:1920});
    await p.evaluateOnNewDocument((d,paint)=>{
      window.__EXPORT_DOC = JSON.stringify(d);
      window.__DELIVERY_IDS = paint;
    },doc,ids);
    await p.goto(server.resolvedUrls.local[0]+"?export=1",{waitUntil:"networkidle0",timeout:90000});
    await p.waitForFunction(()=>window.__setExportT);
    return p;
  };
  const page = await open(process.argv.includes("--legacy") ? undefined : doc.cards.map(c=>c.id));
  const failures = [];
  for(const frame of [24,25,48,95,96,2400,2406,2424,2447,2448]){
    const time = frame/24;
    const capture = async ids => {
      if (ids && !pages.has(ids)) pages.set(ids,await open(ids));
      const p = ids ? pages.get(ids) : page;
      await p.bringToFront();
      await p.evaluate(async t=>{
        window.__setExportT(t);
        await document.fonts.ready;
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      },time);
      return p.screenshot({encoding:"base64",omitBackground:true,captureBeyondViewport:false});
    };
    const ref = await capture(null);
    const layers = [];
    for(const u of units.filter(u=>frame>=u.render.in && frame<u.render.out))
      layers.push(await capture(u.cardIds));
    const repeat = await capture(null);
    const diff = await page.evaluate(async (ref,layers,repeat)=>{
      const canvas=document.createElement("canvas");
      canvas.width=1080;
      canvas.height=1920;
      const ctx=canvas.getContext("2d",{willReadFrequently:true});
      const draw=async src=>{
        const img = new Image();
        img.src="data:image/png;base64,"+src;
        await img.decode();
        ctx.drawImage(img,0,0);
      };
      const pixels=()=>ctx.getImageData(0,0,1080,1920).data;
      await draw(ref);
      const expected=pixels();
      const actual=new Uint8ClampedArray(expected.length);
      for(const layer of layers) {
        ctx.clearRect(0,0,1080,1920);
        await draw(layer);
        const top=pixels();
        for(let i=0;i<top.length;i+=4) {
          const a=top[i+3], b=actual[i+3];
          if(!a) continue;
          const alpha=a+Math.round(b*(255-a)/255);
          for(let k=i;k<i+3;k++) {
            actual[k]=Math.round(top[k]*a/255)+Math.round(actual[k]*(255-a)/255);
          }
          actual[i+3]=alpha;
        }
      }
      ctx.clearRect(0,0,1080,1920);
      await draw(repeat);
      const control=pixels();
      let count=0,max=0,unstable=0;
      const examples=[];
      for(let i=0;i<actual.length;i+=4) {
        let delta=0;
        for(let j=i;j<i+4;j++) {
          const premultiplied = j===i+3 ? expected[j] : Math.round(expected[j]*expected[i+3]/255);
          delta=Math.max(delta,Math.abs(actual[j]-premultiplied));
        }
        if(delta) {
          count++;
          if(examples.length<2) examples.push([i/4%1080,Math.floor(i/4320),...expected.slice(i,i+4),...actual.slice(i,i+4)]);
        }
        if(expected[i]!==control[i] || expected[i+1]!==control[i+1] || expected[i+2]!==control[i+2] || expected[i+3]!==control[i+3]) unstable++;
        max=Math.max(max,delta);
      }
      const sample = [];
      if(examples.length) for(const layer of layers) {
        ctx.clearRect(0,0,1080,1920);
        await draw(layer);
        sample.push([...ctx.getImageData(examples[0][0],examples[0][1],1,1).data]);
      }
      return {count,max,unstable,examples,sample};
    },ref,layers,repeat);
    console.log(frame,diff);
    if (diff.count || diff.unstable) failures.push(frame);
  }
  assert.deepEqual(failures,[]);
} finally {
  await browser?.close();
  await server.close();
}
