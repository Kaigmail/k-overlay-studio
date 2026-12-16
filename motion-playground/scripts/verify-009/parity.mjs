import assert from "node:assert/strict";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { writeFile, readFile } from "node:fs/promises";
import { backdropFixture, fixture } from "./fixtures.mjs";

export async function verifyDelivery(page, evidence) {
  const input = join(evidence,"手调 009.json");
  const backdrop = process.argv.includes("--backdrop");
  const {doc} = backdrop ? backdropFixture() : fixture();
  const linked = process.argv.includes("--linked");
  if (linked) doc.cards.at(-1).renderDependencies = [{type:"sample",cardId:"b"}];
  await writeFile(input,JSON.stringify(doc));
  page.on("dialog",dialog=>dialog.accept());
  page.on("pageerror",e=>console.error(e.message));
  const json = await page.waitForSelector('input[accept=".json,application/json"]');
  await json.uploadFile(input);
  await page.waitForFunction(()=>document.querySelector(".production-editactions button.production-primary")?.textContent.includes("导出透明"));
  await page.locator("button::-p-text(导出透明 MOV)").click();
  await page.select('select[aria-label="导出规格"]',"1080p:24");
  await page.click(".delivery-panel summary");
  await page.select(".delivery-panel select","24000/1001");
  await page.waitForFunction(()=>document.querySelector(".delivery-cards")?.textContent.includes("icon"));
  await page.evaluate(()=>{
    for (const label of document.querySelectorAll(".delivery-cards label")) {
      const input = label.querySelector("input");
      if (input.checked !== /^(title|a) ·/.test(label.textContent.trim())) input.click();
    }
  });
  await page.click('.delivery-panel input[aria-label="确认无绑定"]');
  const request = page.waitForRequest(req=>req.url().endsWith("/api/delivery"));
  await page.click(".delivery-panel fieldset > button");
  const data = JSON.parse((await request).postData());
  assert.deepEqual(data.job.selection.ids,["title","a"]);
  await page.waitForFunction(()=>document.querySelector(".delivery-panel output")?.textContent !== "正在校验快照…",{timeout:90000});
  const state = () => page.$eval(".delivery-panel output",el=>el.textContent);
  assert.match(await state(),/已规划/);
  const units = await page.$$eval(".delivery-panel article",nodes=>nodes.map(n=>n.textContent));
  assert.equal(units.length,2);
  assert.match(units[1],/2398, 2446.*连带 b/);
  if (linked) assert.match(units[1],/相互采样.*连带 icon/);
  if (backdrop) assert.match(units[1],/底幕可能采样.*连带 icon/);
  await writeFile(join(evidence,"snapshot.json"),JSON.stringify(data.doc));
  const job = join(evidence,"job.json");
  const plan = join(evidence,"plan.json");
  await writeFile(job,JSON.stringify({...data.job,source:"snapshot.json",srt:null}));
  execFileSync(process.execPath,["scripts/deliver.mjs","plan","--job",job,"--out",plan],{windowsHide:true});
  const cli = JSON.parse(await readFile(plan,"utf8")).plan;
  assert.deepEqual(cli.units.map((u,i)=>units[i].includes(u.id)),[true,true]);
  for (const selection of [{type:"all"},{type:"group",group:"proof"},{type:"range",in:2398,out:2400},{type:"ids",ids:["bad"]}]) {
    const alt = {...data.job,selection};
    const api = await page.evaluate(async payload=>{
      const res = await fetch("/api/delivery",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
      return (await res.text()).trim().split("\n").map(s=>JSON.parse(s))[0];
    },{...data,job:alt});
    const file = join(evidence,selection.type+".json");
    const output = file+".plan.json";
    await writeFile(file,JSON.stringify({...alt,source:"snapshot.json",srt:null}));
    try {
      execFileSync(process.execPath,["scripts/deliver.mjs","plan","--job",file,"--out",output],{windowsHide:true});
    } catch (e) {
      assert.equal(selection.type,"ids");
      assert.equal(api.message,JSON.parse(e.stdout.toString()).message);
      continue;
    }
    assert.equal(api.type,"plan");
    assert.deepEqual(api.units,JSON.parse(await readFile(output,"utf8")).plan.units);
  }
  await page.$eval(".delivery-panel h3",el=>el.scrollIntoView({block:"center"}));
  await page.screenshot({path:join(evidence,"plan.png")});
  await page.click(".delivery-panel button.production-primary");
  await page.waitForFunction(()=>/已交付至|Error/.test(document.querySelector(".delivery-panel output")?.textContent),
    {timeout:360000});
  assert.match(await state(),/^已交付至 /);
  const dir = (await state()).slice(5);
  const manifest = JSON.parse(await readFile(join(dir,"manifest.json"),"utf8"));
  assert.deepEqual(manifest.units.map(({layers,...rest})=>rest),cli.units);
  execFileSync(process.execPath,["scripts/deliver.mjs","verify","--package",dir],{windowsHide:true});
  assert.deepEqual(manifest.units.map(u=>u.cardIds),[["title"],linked || backdrop ? ["a","b","icon"] : ["a","b"]]);
  assert.deepEqual(manifest.units.map(u=>u.layers[0].frames),[72,48]);
  await page.screenshot({path:join(evidence,"delivered.png")});
  console.log("PASS WebView2 delivery",evidence,dir);
}
