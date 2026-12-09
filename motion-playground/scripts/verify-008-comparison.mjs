// Run after npm run verify:008. Optional --browser expects Vite on local port 5198.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import {fileURLToPath,pathToFileURL} from "node:url";
import {validateSkillHandoff} from "./check-skill-handoff.mjs";
const root=fileURLToPath(new URL("../",import.meta.url));
const out=path.join(root,"exports","verify-008");
const srt=fs.readFileSync(path.join(out,"sample.srt"));
const candidate=JSON.parse(fs.readFileSync(path.join(out,"sample.json"),"utf8"));
const {parseHandoff}=await import(pathToFileURL(path.join(root,"src/overlay/handoff.ts")));
const {srtSha256:sha256,srt:relative}=candidate.handoff;
const base=candidate.cards.map(card=>{
  // Controlled reference based on the legacy numeric examples. Keep shared
  // specialist cards when the older rules already permit a good answer.
  if(card.kind==="donut-split")return {...card,kind:"ring-metric",params:{
    value:60,max:100,unit:"%",decimals:0,kicker:"收入构成",label:"产品 60 元 · 服务 40 元",accent:"blue",
  }};
  if(card.kind==="waterfall-bridge")return {...card,kind:"stat-proof",params:{
    value:110,suffix:"元",kicker:"收入变化",kickerZh:"100 + 20 − 10",footEn:"",footZh:"来源：本段口播",accent:"blue",
  }};
  return card;
});
const legacy={...candidate,cards:base};
const pair=[legacy,candidate];
for(const doc of pair) {
  assert.deepEqual(validateSkillHandoff(doc,{sha256,relative},"9:16"),doc);
  const parsed=parseHandoff(JSON.stringify(doc),{sha256,relative},"9:16").doc;
  assert.deepEqual(parsed.cards.map(({id,kind,start,end})=>({id,kind,start,end})),doc.cards.map(({id,kind,start,end})=>({id,kind,start,end})));
}
assert.deepEqual(pair[0].cards.map(c=>c.start),pair[1].cards.map(c=>c.start));
assert.equal(pair[0].cards.length,pair[1].cards.length);
console.log(JSON.stringify({synthetic:true,controlledReference:true,variants:pair.map(d=>d.cards.map(c=>c.kind))},null,2));

if(process.argv.includes("--browser")){
  const baseUrl=new URL(process.env.OVERLAY_008_TEST_BASE??"http://127.0.0.1:5198");
  assert(baseUrl.protocol==="http:"&&["localhost","127.0.0.1","[::1]"].includes(baseUrl.hostname),"Use a local Vite server");
  const {default:puppeteer}=await import("puppeteer");
  const dir=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"k-overlay-008-"));
  const subtitleRel="Word/sample.srt";
  const dest=path.join(dir,"Projects","overlay-studio","agent","overlay.json");
  let browser;
  function write(doc){fs.writeFileSync(dest,JSON.stringify({...doc,handoff:{...doc.handoff,srt:subtitleRel}}));}
  try{
    fs.mkdirSync(path.join(dir,"Word"));fs.writeFileSync(path.join(dir,subtitleRel),srt);
    fs.mkdirSync(path.dirname(dest),{recursive:true});
    browser=await puppeteer.launch({headless:true,pipe:true,args:process.argv.includes("--no-sandbox")?["--no-sandbox"]:[]});
    for(const [i,doc] of pair.entries()){
      const page=await browser.newPage();
      page.on('pageerror',error=>console.error(error));
      await page.goto(baseUrl.href);
      await page.waitForSelector('input[placeholder="粘贴本期目录的完整路径"]');
      await page.type('input[placeholder="粘贴本期目录的完整路径"]',dir);
      await page.locator('button::-p-text(读取目录)').click();
      await page.waitForFunction(value=>document.body.innerText.includes(value),{},path.basename(dir));
      await page.locator('button::-p-text(查看指令)').click();
      const prompt=await page.$eval('textarea[aria-label="Agent 指令"]',el=>el.value);
      assert.match(prompt,/默认按精编流程/);
      assert(prompt.includes(sha256)&&prompt.includes(subtitleRel));
      const read=async()=>page.locator('button::-p-text(读取编排结果)').click();
      if(i===1){
        for (const [field, invalid] of [
          ["emph", {...doc,emph:"plate"}],
          ["description", {...doc,cards:[{...doc.cards[0],description:"unknown"},...doc.cards.slice(1)]}],
          ["nonexistentAnimation", {...doc,cards:[{...doc.cards[0],params:{...doc.cards[0].params,nonexistentAnimation:true}},...doc.cards.slice(1)]}],
        ]) {
          write(invalid);
          await read();
          await page.waitForFunction(name=>document.body.innerText.includes("不支持的字段："+name),{},field);
          assert.equal(await page.$(".production-result"),null);
        }
      }
      write(doc);
      await read();
      await page.waitForSelector(".production-result");
      const summary=await page.$eval(".production-result",el=>el.innerText);
      assert(summary.includes(doc.cards.length+" 张动效卡"));
      await page.locator('button::-p-text(应用到时间轴)').click();
      await page.waitForFunction(()=>Array.from(document.querySelectorAll("button")).some(b=>b.textContent.trim()==="准备页"));
      await page.close();
    }
    console.log("Both reference and 008 result reached the editor through Preparation; unsupported uncompilable draft was rejected.");
  }finally{if(browser)await browser.close();fs.rmSync(dir,{recursive:true,force:true});}
}
