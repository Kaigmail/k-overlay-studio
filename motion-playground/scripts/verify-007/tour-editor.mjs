import assert from "node:assert/strict";
import {execFileSync} from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import puppeteer from "puppeteer";

const cdp=process.env.OVERLAY_007_WEBVIEW;
const base=process.env.OVERLAY_007_TEST_BASE??"http://127.0.0.1:5197/";
for(const addr of [cdp,base].filter(Boolean)) assert(["localhost","127.0.0.1"].includes(new URL(addr).hostname));
const label=path.basename(fs.mkdtempSync(path.resolve("public","007-tour-")));
const media=path.resolve("public",label), out=path.resolve("exports",label);
fs.mkdirSync(out,{recursive:true});
const image="tile.svg", video="sample.webm";
fs.writeFileSync(path.join(media,image),'<svg xmlns="http://www.w3.org/2000/svg" width="480" height="240"><rect width="480" height="240" fill="#1499CE"/><rect x="100" y="50" width="175" height="110" fill="#EE9933"/></svg>');
const clip=path.join(media,video);
execFileSync("ffmpeg",["-v","error","-f","lavfi","-i","testsrc2=s=320x160:r=24:d=3","-c:v","libvpx-vp9","-y",clip]);
const browser=cdp?await puppeteer.connect({browserURL:cdp,defaultViewport:null}):await puppeteer.launch({headless:true,args:process.argv.includes("--no-sandbox")?["--no-sandbox"]:[]});
let page;
try {
 page=cdp?(await browser.pages()).find(p=>p.url().startsWith("http://localhost:5177/")):await browser.newPage();
 assert(page);
 page.on("dialog",async d=>{if(d.type()==="confirm")await d.accept();else await d.dismiss()});
 const prep=()=>page.waitForSelector(".production-prep:not([hidden]) .production-heading",{visible:true,timeout:15000});
 const click=async (label,sel="body")=>{
   await page.waitForFunction((label,sel)=>[...document.querySelector(sel).querySelectorAll("button")].some(e=>e.textContent.trim()===label&&!e.disabled&&e.getClientRects().length),{timeout:15000},label,sel);
   await page.evaluate((label,sel)=>[...document.querySelector(sel).querySelectorAll("button")].find(e=>e.textContent.trim()===label&&!e.disabled&&e.getClientRects().length).click(),label,sel);
 };
 const route='section[aria-label="巡览路线"]';
 const names=()=>page.$$eval(route+" input[aria-label]",es=>es.map(e=>e.value));
 const cardP=async()=> (await page.evaluate(()=>JSON.parse(localStorage.getItem("overlayStudioAutosave")))).overlay.cards[0].params;
 const waitSaved=async(expected)=>page.waitForFunction(e=>JSON.parse(localStorage.getItem("overlayStudioAutosave")??"null")?.overlay?.cards?.[0]?.params?.stopNames===e,{timeout:15000},expected);
 const results=[];
 for(const aspect of ["9:16","16:9"]){
  await page.goto(cdp?"http://localhost:5177/":base,{waitUntil:"domcontentloaded"});
  await prep();
  const isVideo=aspect==="16:9";
  const prefix="/"+label+"/";
  const file=path.join(out,aspect.replace(":","x")+".json");
  const input={version:1,aspect,cards:[{id:"tour",kind:"demo-tour",start:0,end:2,params:{
    mode:"classic",imgSrc:isVideo?"":prefix+image,videoSrc:isVideo?prefix+video:"",
    clipStart:isVideo?1:0,clipEnd:isVideo?2.8:0,
    stops:"0,0,1\n-16,-6,1.55\n4,8,1.9",stopNames:"First\nSecond\nThird",
  }}]};
  fs.writeFileSync(file,JSON.stringify(input));
  const pick=await page.$('input[accept=".json,application/json"]');
  await pick.uploadFile(file);
  await page.waitForSelector(route,{visible:true,timeout:12000});
  await waitSaved("First\nSecond\nThird");
  if(isVideo){
    await page.waitForFunction(s=>{const v=document.querySelector(s+" video");return v && v.readyState>=2 && Math.abs(v.currentTime-1)<0.08}, {timeout:15000},route);
  }else await page.waitForFunction(s=>document.querySelector(s+" img")?.naturalWidth===480,{timeout:15000},route);
  assert.deepEqual(await names(),["First","Second","Third"]);
  await click("↑",route);
  await waitSaved("Second\nFirst\nThird");
  assert((await cardP()).stops.startsWith("-16,-6,1.55\n0,0,1"));
  await click("删除",route);
  await waitSaved("First\nThird");
  await click("撤销");
  await waitSaved("Second\nFirst\nThird");
  await page.screenshot({path:path.join(out,aspect.replace(":","x")+"-tour.png")});
  await page.reload({waitUntil:"domcontentloaded"});
  await prep();
  const restore=await page.evaluate(()=>[...document.querySelectorAll("button")].find(e=>e.textContent.includes("恢复")&&e.textContent.includes("草稿"))?.textContent.trim());
  assert(restore);
  await click(restore);
  await page.waitForSelector(route,{visible:true});
  assert.deepEqual(await names(),["Second","First","Third"]);
  results.push({aspect,media:isVideo?"video at 1 second":"image",threeStops:true,reorder:true,deleteUndo:true,reopen:true});
 }
 fs.writeFileSync(path.join(out,"results.json"),JSON.stringify(results,null,2));
 console.log("PASS tour image, video at nonzero start, three named stops, order, undo and reopen",out);
}catch(error){
 if(page)await page.screenshot({path:path.join(out,"failure.png")}).catch(()=>{});
 throw error;
}finally{
 if(cdp)await browser.disconnect();else await browser.close();
}
