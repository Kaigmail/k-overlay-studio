import assert from "node:assert/strict";
import {execFile} from "node:child_process";
import {mkdtemp,writeFile} from "node:fs/promises";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {promisify} from "node:util";
import {verifyDesktop} from "../verify-002/desktop.mjs";
import {isolateWorkspace} from "../verify-002/editor.mjs";
import {verify} from "../delivery/package.mjs";
import {sample2} from "./four.mjs";

const evidenceDir=await mkdtemp(join(tmpdir(),"010-webview-"));
console.log(evidenceDir);
await verifyDesktop({
  evidenceDir,signal:new AbortController().signal,
  isolateWorkspace:()=>isolateWorkspace(evidenceDir),
  command:async(...args)=>(await promisify(execFile)(...args)).stdout,
  skip:(_,reason)=>{throw new Error(reason)},
  async check(name,fn){
    try {
      const result=await fn();
      console.log("PASS",name);
      return result??true;
    } catch(error){
      console.error(name,error);
      process.exitCode=1;
      return false;
    }
  },
},async page=>{
  const {doc,job}=sample2("9:16");
  doc.cards=doc.cards.slice(0,2);
  Object.assign(doc.cards[0].params,{decoration:true,surface:true});
  const file=join(evidenceDir,"synthetic.json");
  await writeFile(file,JSON.stringify(doc));
  try {
    const input=await page.waitForSelector('.production-heading input[accept=".json,application/json"]');
    await input.uploadFile(file);
    await page.locator("button::-p-text(导出透明 MOV)").click();
    await page.select('select[aria-label="导出规格"]',"1080p:24");
    await page.click(".delivery-panel summary");
    const rate=await page.waitForSelector(".delivery-panel ::-p-xpath(.//label[contains(., '节目帧率')]/select)");
    await rate.select("24");
    await page.select('.delivery-panel select:has(option[value="all"])',"all");
    await page.select(".delivery-panel fieldset > label:first-child select","text");
    await page.waitForSelector(".delivery-panel .text-choices select");
    await page.select(".delivery-panel fieldset > label:nth-child(2) select",job.textPolicy.build);
    const [focus,keyword]=await page.$$(".delivery-panel .text-choices select");
    await focus.select("hybrid-required");
    await keyword.select("required");
    await page.click(".delivery-panel input[aria-label=确认无绑定]");
    const submit=async selector=>{
      await page.click(".delivery-panel "+selector);
      await page.waitForFunction(()=>!document.querySelector(".delivery-panel fieldset").disabled,{timeout:360000});
      return page.$eval(".delivery-panel output",e=>e.textContent);
    };
    assert.match(await submit("fieldset > button"),/已规划/);
    assert.match(await page.$eval(".delivery-panel h3",e=>e.innerText),/1 个 MOV · 2 层文字/);
    await page.screenshot({path:join(evidenceDir,"plan.png")});
    const result=await submit("button.production-primary");
    assert.match(result,/^已交付至 /);
    const manifest=await verify(result.slice("已交付至 ".length));
    assert.deepEqual(manifest.units.map(u=>u.mode),["hybrid","native"]);
  } finally {
    await page.screenshot({path:join(evidenceDir,"result.png")});
  }
});
