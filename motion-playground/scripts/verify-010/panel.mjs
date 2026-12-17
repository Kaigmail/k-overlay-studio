// Render the real panel and exercise planning only. No export request.
import puppeteer from "puppeteer";
import {createServer} from "vite";
import assert from "node:assert/strict";
import {sample2} from "./four.mjs";
import {mkdirSync,mkdtempSync,writeFileSync,rmSync} from "node:fs";

mkdirSync("exports",{recursive:true});
const temp=mkdtempSync("exports/panel-");
const {doc,job}=sample2("9:16");
Object.assign(doc.cards[0].params,{decoration:true,surface:true});
const props={doc,selected:null,duration:16,preset:job.preset,project:job.projectId,
  scale:1,speed:1,parallelFrames:false,includeWebm:false};
writeFileSync(temp+"/index.html",`<meta charset="utf-8"><main class="production-editor" style="width:380px;padding:18px"></main>
<script type="module">
import React from "react";
import {createRoot} from "react-dom/client";
import {DeliveryPanel} from "/src/components/DeliveryPanel.tsx";
import "/src/Production.css";
createRoot(document.querySelector("main")).render(React.createElement(DeliveryPanel,${JSON.stringify(props)}));
</script>`);
const server=await createServer({logLevel:"error",server:{host:"127.0.0.1",port:0,open:false,hmr:false,watch:null}});
let browser;
try {
  await server.listen();
  browser=await puppeteer.launch({pipe:true,headless:true});
  const page=await browser.newPage();
  page.on("pageerror",e=>console.error(e.message));
  await page.setViewport({width:430,height:1100});
  await page.goto(server.resolvedUrls.local[0]+temp+"/index.html",{timeout:90000});
  await page.waitForSelector("summary");
  await page.click("summary");
  const pref="fieldset > label:first-child select";
  assert.equal(await page.$eval(pref,e=>e.value),"full");
  await page.select(pref,"text");
  await page.waitForSelector(".delivery-cards select");
  await page.select("fieldset > label:nth-child(2) select",job.textPolicy.build);
  const choose=async(i,value)=>{
    const fields=await page.$$(".delivery-cards select");
    await fields[i].select(value);
  };
  for(let i=0;i<4;i++) await choose(i,"prefer");
  await choose(4,"required");
  await page.click("input[aria-label=确认无绑定]");
  const submit=async()=>{
    await page.click("fieldset > button");
    await page.waitForFunction(()=>!document.querySelector("fieldset").disabled,{timeout:90000});
    return page.$eval("output",e=>e.textContent);
  };
  assert.match(await submit(),/必须可编辑/);
  assert.equal(await page.$("article"),null);
  await choose(4,"prefer");
  assert.match(await submit(),/已规划/);
  assert.match(await page.$eval("h3",e=>e.innerText),/4 个 MOV · 4 层文字/);
  assert.match(await page.$eval("fieldset",e=>e.innerText),/保留署名/);
  const prefix=process.argv[2]??"exports/010-panel";
  await page.screenshot({path:prefix+".png",fullPage:true});
  await choose(0,"hybrid-required");
  assert.match(await submit(),/已规划/);
  assert.match(await page.$eval("h3",e=>e.innerText),/5 个 MOV · 4 层文字/);
  assert.match(await page.$eval("article",e=>e.innerText),/装饰和文字分开/);
  await page.screenshot({path:prefix+"-g4.png",fullPage:true});
  await page.select(pref,"full");
  await page.waitForSelector("article",{hidden:true});
  console.log("PASS preference, blocking, fallback, invalidation");
} finally {
  await browser?.close();
  await server.close();
  rmSync(temp,{recursive:true,force:true});
}
