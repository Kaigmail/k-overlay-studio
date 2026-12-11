// Run from motion-playground: node scripts/verify-008-settings.mjs
// Add --browser with a local Vite on port 5198 using K_OVERLAY_SKILL_SETTINGS_FILE, set to a scratch path.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import {spawnSync} from "node:child_process";
import {fileURLToPath,pathToFileURL} from "node:url";
import {register} from "tsx/esm/api";
import {readSkillSettings,setSkillPreferenceSync} from "./skill-settings.mjs";
const root=fileURLToPath(new URL("../",import.meta.url));
register({tsconfig:path.join(root,"tsconfig.app.json")});
const {handoffPrompt}=await import(pathToFileURL(path.join(root,"src/overlay/handoff.ts")));
const sandbox=fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()),"k-overlay-008-settings-"));
const serverSettings=process.env.K_OVERLAY_SKILL_SETTINGS_FILE;
const restoreEnv=()=>{if(serverSettings===undefined)delete process.env.K_OVERLAY_SKILL_SETTINGS_FILE;else process.env.K_OVERLAY_SKILL_SETTINGS_FILE=serverSettings;};
const selected={name:"sample.srt",relative:"Word/sample.srt",path:"fixture/Word/sample.srt",sha256:"a".repeat(64),start:0,end:2,count:1};
const context={directory:{root:"fixture",agent:"fixture/overlay.json",rules:["/skill/SKILL.md","/skill/我的偏好.default.md","/skill/我的偏好.md","C:\\skill\\经验规则.md"]},subtitle:selected};
const readRules=(msg)=>msg.split("\n").slice(msg.split("\n").indexOf("规则及偏好文件：")+2).filter(line=>/^(?:\/|[A-Z]:)/.test(line));
try{
  const on=handoffPrompt(context,"9:16","本期清淡风格","");
  const off=handoffPrompt(context,"9:16","本期清淡风格","",false,false);
  assert.match(on,/本期应用我的偏好：开启/);
  assert.match(off,/本期应用我的偏好：关闭/);
  assert.match(off,/本期清淡风格/);
  assert.match(off,/默认按精编流程/);
  assert.match(off,/K 安全区、可信内容和交稿协议照常生效/);
  assert(readRules(on).some(p=>p.endsWith("/我的偏好.md")));
  assert(!readRules(off).some(p=>p.endsWith("/我的偏好.md")||p.endsWith("\\经验规则.md")));
  assert(readRules(off).some(p=>p.endsWith("/我的偏好.default.md")));

  process.env.K_OVERLAY_SKILL_SETTINGS_FILE=path.join(sandbox,"local","settings.json");
  assert.deepEqual(readSkillSettings(),{syncPersonalPreferences:true});
  assert.throws(()=>setSkillPreferenceSync("false"),/布尔/);
  const wk=path.join(sandbox,"fake-repo");
  const pathFor=(entry,name)=>path.join(wk,entry,"skills","overlay-fx-generator",name);
  function write(e,n,v){let file=pathFor(e,n);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,v);}
  const read=(e,n)=>fs.readFileSync(pathFor(e,n),"utf8");
  const personal="我的偏好.md", main=".claude";
  write(main,"SKILL.md","public-v1");write(main,personal,"canonical");write(main,"经验规则.md","never propagate");
  const run=(...args)=>spawnSync(process.execPath,[path.join(root,"scripts","sync-agent-skills.mjs"),wk,...args],{encoding:"utf8",env:process.env});
  const expect=(status,...args)=>{const r=run(...args);assert.equal(r.status,status,r.stderr+r.stdout);};
  expect(0);
  for(const e of [".agents",".codebuddy",".workbuddy"]){
    assert.equal(read(e,personal),"canonical");
    assert(!fs.existsSync(pathFor(e,"经验规则.md")));
    write(e,personal,e+" custom");
  }
  assert.deepEqual(setSkillPreferenceSync(false),{syncPersonalPreferences:false});
  expect(0,"--check");
  write(main,"SKILL.md","public-v2");
  expect(1,"--check");
  expect(0);
  for(const e of [".agents",".codebuddy",".workbuddy"]){
    assert.equal(read(e,personal),e+" custom");
    assert.equal(read(e,"SKILL.md"),"public-v2");
  }
  assert.equal(read(main,personal),"canonical");
  assert.deepEqual(setSkillPreferenceSync(true),{syncPersonalPreferences:true});
  expect(0,"--check");
  expect(1,"--check","--check-personal");
  expect(0);
  expect(0,"--check","--check-personal");
  fs.writeFileSync(process.env.K_OVERLAY_SKILL_SETTINGS_FILE,"invalid machine-local settings");
  expect(0,"--check");
  assert.deepEqual(setSkillPreferenceSync(true),{syncPersonalPreferences:true});
  console.log("008 application defaults and machine-local sync/skip/re-enable passed with isolated files.");

  if(process.argv.includes("--browser")){
    assert(serverSettings,"Isolate the Vite settings path before browser testing");
    restoreEnv();
    const {default:puppeteer}=await import("puppeteer");
    const url=new URL(process.env.OVERLAY_008_TEST_BASE??"http://127.0.0.1:5198");
    assert(url.protocol==="http:"&&["localhost","127.0.0.1","[::1]"].includes(url.hostname));
    const project=path.join(sandbox,"demo");
    fs.mkdirSync(path.join(project,"Word"),{recursive:true});
    const bytes=Buffer.from("1\n00:00:00,000 --> 00:00:02,000\n编排测试。\n");
    fs.writeFileSync(path.join(project,"Word","sample.srt"),bytes);
    const hash=crypto.createHash("sha256").update(bytes).digest("hex");
    const browser=await puppeteer.launch({pipe:true,headless:true,args:process.argv.includes("--no-sandbox")?["--no-sandbox"]:[]});
    try{
      const page=await browser.newPage();
      const prep='input[placeholder="粘贴本期目录的完整路径"]';
      const apply='label::-p-text(本期应用我的偏好)';
      const sync='label::-p-text(同步偏好到其他 Agent)';
      await page.goto(url.href);await page.waitForSelector(prep);
      await page.type(prep,project);await page.locator('button::-p-text(读取目录)').click();
      await page.locator('button::-p-text(查看指令)').click();
      const prompt=()=>page.$eval('textarea[aria-label="Agent 指令"]',el=>el.value);
      assert.match(await prompt(),/本期应用我的偏好：开启/);assert((await prompt()).includes(hash));
      await page.locator(apply).click();
      assert.match(await prompt(),/本期应用我的偏好：关闭/);
      await page.locator('summary::-p-text(全局设置)').click();
      await page.waitForFunction(()=>Array.from(document.querySelectorAll("label")).some(el=>el.textContent.includes("同步偏好到其他 Agent")&&el.querySelector('input:checked:not(:disabled)')));
      await page.locator(sync).click();
      await page.waitForFunction(()=>Array.from(document.querySelectorAll("label")).some(el=>el.textContent.includes("同步偏好到其他 Agent")&&el.querySelector('input:not(:checked):not(:disabled)')));
      assert.equal(JSON.parse(fs.readFileSync(serverSettings,"utf8")).syncPersonalPreferences,false);
      await page.locator(apply).click();assert.match(await prompt(),/本期应用我的偏好：开启/);
      await page.reload();await page.waitForSelector(prep);
      await page.locator('summary::-p-text(全局设置)').click();
      await page.waitForFunction(()=>Array.from(document.querySelectorAll("label")).some(el=>el.textContent.includes("同步偏好到其他 Agent")&&el.querySelector('input:not(:checked):not(:disabled)')));
      assert.equal(JSON.parse(fs.readFileSync(serverSettings,"utf8")).syncPersonalPreferences,false);
      await page.type(prep,project);
      await page.locator('button::-p-text(读取目录)').click();
      await page.locator('button::-p-text(查看指令)').click();
      assert.match(await prompt(),/本期应用我的偏好：开启/);
      await page.locator('button::-p-text(手动编排)').click();
      await page.locator('button::-p-text(⚙ 全局设置)').click();
      const editorSync='.tb-prefs-pop label::-p-text(同步偏好到其他 Agent)';
      await page.locator(editorSync).click();
      await page.waitForFunction(()=>!!document.querySelector(".tb-prefs-pop input[type=checkbox]:checked:not(:disabled)"));
      assert.equal(readSkillSettings().syncPersonalPreferences,true);
      await page.locator('button::-p-text(准备页)').click();
      await page.waitForFunction(()=>!!document.querySelector("main details input[type=checkbox]:checked:not(:disabled)"));
      console.log("Preparation applied/neutral prompt; global setting persisted and synced across editor and preparation views.");
    }finally{await browser.close();}
  }
}finally{
  restoreEnv();
  fs.rmSync(sandbox,{recursive:true,force:true});
}
