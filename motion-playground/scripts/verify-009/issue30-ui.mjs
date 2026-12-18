import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {spawnSync} from "node:child_process";
import {withEditor} from "../verify-002/editor.mjs";
import {openEditorPage} from "../verify-002/preview.mjs";
import {fixture30,mixedFixture30} from "./issue30.mjs";
import {read,write} from "../delivery/package.mjs";

fs.mkdirSync("exports",{recursive:true});
const evidenceDir=fs.mkdtempSync(path.resolve("exports/issue30-ui-"));
const {doc}=process.argv.includes("--mixed")?mixedFixture30():fixture30();
const file=path.join(evidenceDir,"overlay.json");
write(file,doc);
await withEditor({evidenceDir,signal:new AbortController().signal},editor=>openEditorPage(editor,async page=>{
  await (await page.waitForSelector('input[accept=".json,application/json"]')).uploadFile(file);
  await page.waitForFunction(()=>document.querySelector(".production-editactions button.production-primary")?.textContent.includes("导出透明"));
  await page.locator("button::-p-text(导出透明 MOV)").click();
  await page.select('select[aria-label="导出规格"]',"1080p:24");
  await page.click(".delivery-panel summary");
  const scope=await page.$eval(".delivery-panel select",e=>e.value);
  assert.equal(scope,"full");
  const selectors=await page.$$(".delivery-panel select");
  const selection=selectors[2];
  await page.click('.delivery-panel input[aria-label="确认无绑定"]');
  for(const [mode,expected] of [["all",doc.cards.map(c=>[c.id])],["ids",[["c0"]]]]){
    await selection.select(mode);
    if(mode==="ids"){
      await page.waitForSelector(".delivery-cards input");
      await page.evaluate(()=>{
        for(const label of document.querySelectorAll(".delivery-cards label")){
          const input=label.querySelector("input"),desired=label.textContent.trim().startsWith("c0 ·");
          if(input.checked!==desired)input.click();
        }
      });
    }
    const req=page.waitForRequest(r=>r.url().endsWith("/api/delivery"));
    await page.click(".delivery-panel fieldset > button");
    const data=JSON.parse((await req).postData());
    await page.waitForFunction(()=>document.querySelector(".delivery-panel output")?.textContent==="已规划，尚未渲染",{timeout:90000});
    const heading=await page.$eval(".delivery-panel h3",e=>e.textContent);
    assert(heading.includes(expected.length+" 个交付单元"));
    assert(heading.includes(expected.length+" 个 MOV"));
    const rows=await page.$$eval(".delivery-panel article",els=>els.map(e=>({text:e.textContent,ids:[...e.querySelectorAll("button")].map(b=>b.textContent.replace(/ ↗$/,""))})));
    assert.deepEqual(rows.map(r=>r.ids),expected);
    assert(rows.every(r=>r.text.includes("独立")&&!r.text.includes("连带")));
    const snapshot=mode+".snapshot.json";
    write(path.join(evidenceDir,snapshot),data.doc);
    const job=path.join(evidenceDir,mode+".job.json"),plan=path.join(evidenceDir,mode+".plan.json");
    write(job,{...data.job,source:snapshot,srt:null});
    const r=spawnSync(process.execPath,["scripts/deliver.mjs","plan","--job",job,"--out",plan],{encoding:"utf8",timeout:90000});
    assert.equal(r.status,0,r.stderr);
    const cli=read(plan).plan;
    assert.deepEqual(cli.units.map(u=>u.cardIds),expected);
    assert(cli.units.every((u,i)=>rows[i].text.includes(u.id)&&rows[i].text.includes(u.reason)));
    await page.screenshot({path:path.join(evidenceDir,mode+".png")});
  }
}),{isolateUploads:true});
console.log("PASS Workbench and CLI parity",evidenceDir);
