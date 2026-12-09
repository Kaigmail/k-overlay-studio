import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";
import {createHash} from "node:crypto";
import {execFile} from "node:child_process";
import {promisify} from "node:util";
const exec=promisify(execFile);
const nativeSrt=process.argv.includes("--native-srt");
const integrated=process.argv.includes("--integrated");
assert(!(nativeSrt&&integrated),"Run the same-draft flow in production-directory mode");
import {fixtures} from "./fixtures.mjs";
import puppeteer from "puppeteer";
fs.mkdirSync("exports",{recursive:true});
const out=fs.mkdtempSync(path.resolve("exports","007-editor-"));
const base=path.join(out,"Sample Windows path");
const durable=path.join(out,"Durable archives");
fs.mkdirSync(path.join(base,"Word"),{recursive:true});fs.mkdirSync(durable,{recursive:true});
const sub=path.join(base,...(nativeSrt?[]:["Word"]),"sample.srt");
const draft=path.join(base,"legacy.json");
fs.writeFileSync(sub,"1\r\n00:00:00,000 --> 00:00:02,000\r\n测试用字幕\r\n\r\n2\r\n00:00:02,000 --> 00:00:04,000\r\n第二行\r\n");
const fixture=fixtures().edited;
if(integrated){
 const label=path.basename(fs.mkdtempSync(path.resolve("public","007-chain-")));
 const img="tour.svg";
 fs.writeFileSync(path.resolve("public",label,img),'<svg xmlns="http://www.w3.org/2000/svg" width="480" height="240"><rect width="480" height="240" fill="#1499CE"/><rect x="100" y="50" width="175" height="110" fill="#EE9933"/></svg>');
 fixture.cards[0].seg="图表";
 fixture.cards.push({id:"tour",kind:"demo-tour",start:0.5,end:4,params:{
  mode:"classic",imgSrc:"/"+label+"/"+img,stops:"0,0,1\n-16,-6,1.55\n4,8,1.9",stopNames:"First\nSecond\nThird",
 }});
 fixture.refinement.paintOrder.push("tour");
}
fs.writeFileSync(draft,JSON.stringify(fixture));
const mark=(line)=>{console.log(line);fs.appendFileSync(path.join(out,"native-checks.log"),line+"\n")};
const cdp=process.env.OVERLAY_007_WEBVIEW;
if(nativeSrt)assert(process.platform==="win32"&&cdp&&/^\d+$/.test(process.env.OVERLAY_007_HOST_PID??""),"Native SRT checks need a dedicated Windows test host");
const baseUrl=process.env.OVERLAY_007_TEST_BASE??"http://127.0.0.1:5197/";
for(const url of [cdp,baseUrl].filter(Boolean)) {
 assert(["127.0.0.1","localhost"].includes(new URL(url).hostname),"Run against a local test instance only");
}
const browser=cdp
 ? await puppeteer.connect({browserURL:cdp,defaultViewport:null})
 : await puppeteer.launch({headless:true,args:process.argv.includes("--no-sandbox")?["--no-sandbox"]:[]});
let page;
try{
 if(!cdp){
   page=await browser.newPage();
   await page.goto(baseUrl,{waitUntil:"domcontentloaded"});
 }
 for(let i=0;i<40&&!page;i++){
  page=(await browser.pages()).find(p=>p.url().startsWith("http://localhost:5177"));
  if(!page)await new Promise(r=>setTimeout(r,250));
 }
 assert(page,"Desktop WebView target not found");
 page.on("dialog",async d=>{if(d.type()==="confirm")await d.accept();else await d.dismiss()});
 await page.reload({waitUntil:"domcontentloaded"});
 const waitText=async (s,sel="body")=>page.waitForFunction((s,sel)=>document.querySelector(sel)?.innerText.includes(s),{timeout:18000},s,sel);
 const click=async (label,sel="body")=>{
   await page.waitForFunction((label,sel)=>[...(document.querySelector(sel)?.querySelectorAll("button")??[])].some(e=>e.textContent.trim()===label&&!e.disabled&&e.getClientRects().length),{timeout:12000},label,sel);
   await page.evaluate((label,sel)=>[...document.querySelector(sel).querySelectorAll("button")].find(e=>e.textContent.trim()===label&&!e.disabled&&e.getClientRects().length).click(),label,sel);
 };
 const put=async(sel,value)=>{
   await page.$eval(sel,e=>e.select());await page.type(sel,value);
 };
 await waitText("准备这一期视频");
 mark(cdp?"PASS Windows app preparation in WebView2":"PASS Chromium preparation");
 if(nativeSrt) {
   // The repository's native dialog verifier is tied to the isolated app's PID.
   const driver=fileURLToPath(new URL("../verify-002/desktop.ps1",import.meta.url));
   const pick=()=>exec("powershell.exe",["-NoProfile","-ExecutionPolicy","Bypass","-File",driver,
    "-HostProcessId",process.env.OVERLAY_007_HOST_PID,"-Action","select","-ExpectedTitle","选择口播字幕","-Folder",sub],{timeout:30000});
   await Promise.all([page.locator("::-p-text(选择 SRT 文件)").click(),pick()]);
   await waitText("sample.srt");
   const aiFile=path.join(base,"sample-动效-Agent-01.json");
   const ids=["first","second","third"];
   const doc={version:1,aspect:"9:16",cards:ids.map((id,i)=>({id,kind:"stat-proof",start:i,end:i+1,params:{value:i+1,kickerZh:id}})),
      handoff:{srt:"sample.srt",srtSha256:createHash("sha256").update(fs.readFileSync(sub)).digest("hex"),missing:[]}};
   fs.writeFileSync(aiFile,JSON.stringify(doc),{flag:"wx"});
   await click("读取编排结果");
   await click("应用到时间轴");
 } else {
   await put(".production-path input:not([type=file])",base);
   await click("读取目录");
   await waitText("sample.srt");
   await (await page.$('input[accept=".json,application/json"]')).uploadFile(draft);
 }
 const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem("overlayStudioAutosave")??"null")?.overlay);
 const waitCard=async(id,predicate,value)=>page.waitForFunction((id,key,value)=>JSON.parse(localStorage.getItem("overlayStudioAutosave")??"null")?.overlay?.cards?.find(c=>c.id===id)?.[key]===value,{timeout:15000},id,predicate,value);
 if(integrated){
   await waitText("本机草稿已保存");
   await page.waitForSelector('button[data-card-id="card-6"]',{visible:true});
   await page.click('button[data-card-id="card-6"]');
   const before=(await saved()).cards.find(c=>c.id==="card-6");
   assert.deepEqual(await page.select(".kind-select","info-board"),["info-board"]);
   await waitCard("card-6","kind","info-board");
   const original=await page.evaluate(()=>[...document.querySelectorAll("button")].find(e=>e.textContent.trim().startsWith("恢复最初 ")&&!e.disabled)?.textContent.trim());
   assert(original);await click(original);
   await waitCard("card-6","kind","stat-proof");
   const restored=(await saved()).cards.find(c=>c.id==="card-6");
   assert.equal(restored.seg,before.seg);assert.deepEqual(restored.params,before.params);
   assert.deepEqual((await saved()).refinement.byCard["card-6"],fixture.refinement.byCard["card-6"]);
   mark("PASS same draft: swap and restore first card while preserving grouping and placement");
 }
 await click("AI 改稿");
 const dlg='dialog[aria-label="AI 改稿"]';
 await waitText("AI 往返改稿",dlg);
 mark(nativeSrt?"PASS native SRT picker and unchanged Spec 008 verified handoff":"PASS project directory with spaces and legacy JSON imported");
 const field="kickerZh";
 const ticket=()=>page.$eval("body",()=>Object.entries(localStorage).filter(([k])=>k.startsWith("overlayStudioRound:")).map(([,v])=>JSON.parse(v)).at(-1));
 for(let i=1;i<=2;i++){
   if(i>1)await click("AI 改稿");
   await put(dlg+" textarea:not([readonly])","Change just the first card title "+i);
   await click("同步给 AI",dlg);
   await waitText("已同步",dlg);
   const t=await ticket();
   const req=JSON.parse(fs.readFileSync(t.path,"utf8"));
   assert.deepEqual(req.identity,t.identity);
   const file=path.join(path.dirname(t.path),"base.json");
   const initial=JSON.parse(fs.readFileSync(file,"utf8"));
   assert.equal(initial.cards.length,integrated?4:3);
   if(i===2)assert.equal(initial.cards[0].params[field],"G5-round-1");
   const reply=structuredClone(initial);reply.cards[0].params[field]="G5-round-"+i;
   if(i===1){
     await waitText("本机草稿已保存");
     await page.reload({waitUntil:"domcontentloaded"});
     await waitText("准备这一期视频");
     const restore=await page.evaluate(()=>[...document.querySelectorAll("button")].find(e=>e.textContent.includes("恢复")&&e.textContent.includes("草稿"))?.textContent.trim());
     assert(restore,"Expected saved draft restoration button");
     await click(restore);
     await click("AI 改稿中");
   }
   const tmp=path.join(path.dirname(t.path),"reply.tmp");
   const target=path.join(path.dirname(t.path),"reply.json");
   const writeReply=(doc)=>{
     fs.writeFileSync(tmp,JSON.stringify({identity:req.identity,doc}));
     fs.renameSync(tmp,target);
   };
   if(integrated&&i===1){
     const invalid=structuredClone(reply);invalid.cards[0].seg=123;writeReply(invalid);
     await click("取回并查看差异",dlg);await waitText("分组（seg）应为字符串",dlg);
     assert.equal(await page.$eval(dlg,e=>[...e.querySelectorAll("button")].some(b=>b.textContent.includes("确认应用改稿")&&!b.disabled)),false);
     assert.equal((await saved()).cards[0].seg,"图表");
     mark("PASS same draft: malformed group is rejected in the UI; current group stays intact");
   }
   writeReply(reply);
   await click("取回并查看差异",dlg);
   await waitText("1 处变化",dlg);
   await page.screenshot({path:path.join(out,"diff-"+i+".png")});
   await click("确认应用改稿",dlg);
   await page.waitForFunction(s=>!document.querySelector(s)?.open,{timeout:10000},dlg);
   mark("PASS round "+i+" requested, read real filesystem reply, reviewed one difference, explicitly applied"+(i===1?" after page reload and draft recovery":""));
 }
 await click("AI 改稿");
 if(nativeSrt) {
   await click("归档本期",dlg);
   await waitText("持久归档目录",dlg);
   await put(dlg+" input",durable);
 }
 await click("归档本期",dlg);
 await waitText("已归档，可交给 AI 复盘",dlg);
 const archiveRoot=nativeSrt?durable:base;
 const archived=fs.readdirSync(archiveRoot,{recursive:true}).filter(x=>x.endsWith("review.json"));
 assert.equal(archived.length,1);
 const arc=JSON.parse(fs.readFileSync(path.join(archiveRoot,archived[0]),"utf8"));
 assert.equal(arc.rounds.length,2);
 assert.equal(arc.origin.source,nativeSrt?"原始编排":"首次同步稿");
 assert.equal(arc.final.cards[0].params[field],"G5-round-2");
 if(integrated)assert.deepEqual(arc.final.cards.find(c=>c.id==="card-8"),arc.origin.doc.cards.find(c=>c.id==="card-8"));
 else assert.equal(arc.final.cards[1].params[field],arc.origin.doc.cards[1].params[field]);
 await page.screenshot({path:path.join(out,"durable.png")});
 mark("PASS project archive written outside temp, with two rounds, legacy source labeled, and unchanged second card");
 await click("关闭",dlg);
 if(integrated){
   await page.waitForFunction(s=>!document.querySelector(s)?.open,{timeout:10000},dlg);
   await page.$eval('button[data-card-id="tour"]',e=>e.click());
   const route='section[aria-label="巡览路线"]';
   await page.waitForFunction(sel=>document.querySelector(sel+" img")?.naturalWidth===480,{timeout:15000},route);
   await click("↑",route);
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem("overlayStudioAutosave")??"null")?.overlay?.cards?.find(c=>c.id==="tour")?.params?.stopNames==="Second\nFirst\nThird",{timeout:15000});
   assert((await saved()).cards.find(c=>c.id==="tour").params.stops.startsWith("-16,-6,1.55\n0,0,1"));
   mark("PASS same draft: verified image and reordered named stops with precise zoom");
 }
 await click("导出透明 MOV");
 await waitText("导出透明动效","dialog[open]");
 const modal=await page.$eval("dialog[open]",e=>e.innerText);
 fs.writeFileSync(path.join(out,"export-dialog.txt"),modal);
 await page.screenshot({path:path.join(out,"export-option.png")});
 mark("PASS export options open");
 if(integrated){
   assert.equal(await page.$eval('[aria-label="附加 WebM"]',e=>e.checked),false);
   const response=page.waitForResponse(r=>new URL(r.url()).pathname==="/api/export"&&r.request().method()==="POST",{timeout:240000});
   await click("开始导出","dialog[open]");
   const done=await response, sent=JSON.parse(await done.request().fetchPostData()), result=await done.json();
   assert(result.ok,JSON.stringify(result));
   assert.equal(sent.doc.cards[0].params[field],"G5-round-2");
   assert(sent.doc.cards[0].history?.first);assert.equal(sent.doc.cards[0].seg,"图表");
   assert.equal(sent.doc.cards.find(c=>c.id==="tour").params.stopNames,"Second\nFirst\nThird");
   assert.equal(sent.includeWebm,false);assert(!result.webm);assert(fs.statSync(result.mov).size>0);
   const file=path.join(out,"Spec007-same-draft.mov");
   fs.copyFileSync(result.mov,file);
   const {stdout}=await exec("ffprobe",["-v","error","-show_streams","-of","json",file]);
   const streams=JSON.parse(stdout).streams;
   assert(streams.some(s=>s.codec_name==="prores"&&s.profile==="4444"&&s.height>s.width&&s.pix_fmt.startsWith("yuva")));
   fs.writeFileSync(path.join(out,"same-draft-result.json"),JSON.stringify({file,streams,updatedTitle:sent.doc.cards[0].params[field],route:sent.doc.cards.find(c=>c.id==="tour").params.stopNames}));
   mark("PASS same draft: actual MOV saved with swap history, revised card, reordered tour, no WebM; "+file);
 }
}catch(e){
 if(page){try{
 fs.writeFileSync(path.join(out,"native-failure-ui.txt"),await page.$eval("body",e=>e.innerText));
 await page.screenshot({path:path.join(out,"native-failure.png")});
 }catch{}}
 throw e;
}finally{if(cdp)await browser.disconnect();else await browser.close()}
