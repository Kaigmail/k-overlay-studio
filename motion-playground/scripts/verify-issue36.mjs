import assert from "node:assert/strict";
import {createServer} from "vite";
import puppeteer from "puppeteer";
import fs from "node:fs";
import path from "node:path";
import {execFile} from "node:child_process";
import {promisify} from "node:util";

const server=await createServer({server:{host:"127.0.0.1",port:0,open:false,watch:null,hmr:false}});
const cases=[
  ["tiny","AI","DATA"],
  ["short","DEMOX  \u00b7  2010\u20132015","\u5e74\u5ea6\u5e73\u5747\u589e\u5e45"],
  ["reported","DEMOX  \u00b7  2010\u20132015","\u5e74\u5ea6\u5e73\u5747\u589e\u957f\u7387"],
  ["mixed","REVENUE AND PRODUCTIVITY 2010\u20132015","\u5e74\u5ea6\u5e73\u5747\u589e\u957f\u7387\u4e0e\u5168\u7403\u884c\u4e1a\u6bd4\u8f83"],
  ["word","SUPERCALIFRAGILISTICEXPIALIDOCIOUSABCDEFGHIJKLMNOPQRSTUVWXYZ","\u589e\u957f\u7387"],
  ["unbroken","ABCDEFGHIJKLMNOPQRSTUVWXYZ".repeat(4),"DATA"],
];
const errors=[];
let browser;
fs.mkdirSync("exports",{recursive:true});
const evidence=fs.mkdtempSync(path.resolve("exports/issue36-"));
try{
  await server.listen();
  browser=await puppeteer.launch({headless:true,args:process.argv.includes("--no-sandbox")?["--no-sandbox"]:[]});
  for(const aspect of ["9:16","16:9"]){
    for(const [name,kicker,kickerZh] of cases){
      const page=await browser.newPage();
      await page.setViewport(aspect==="9:16"?{width:1080,height:1920}:{width:1920,height:1080});
      const params={theme:"dark",position:"top-left",glass:"none",accent:"orange",offsetX:0,offsetY:0,kicker,kickerZh,value:12.3,suffix:"%",footEn:"",footZh:"",sfx:"none"};
      const doc={version:1,aspect,theme:"dark",cards:[{id:"case",kind:"stat-proof",start:0,end:5.5,params}]};
      await page.evaluateOnNewDocument(d=>window.__EXPORT_DOC=JSON.stringify(d),doc);
      await page.goto(server.resolvedUrls.local[0]+"?export=1",{waitUntil:"networkidle0"});
      await page.waitForFunction(()=>window.__setExportT);
      const result=await page.evaluate(async()=>{
        window.__setExportT(4);
        await document.fonts.ready;
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        const root=document.querySelector(".spfx");
        const group=root.querySelector('[data-fx-role="group"]');
        const label=root.querySelector('[data-fx-role="label"]');
        const reading=root.querySelector('[data-fx-role="reading"]');
        if(!label)throw new Error("missing label");
        const box=group.getBoundingClientRect(),content=label.parentElement.getBoundingClientRect(),nr=reading.getBoundingClientRect();
        const glyphs=[...label.querySelectorAll("span")].filter(s=>s.textContent).map(s=>({t:s.textContent,x:s.getBoundingClientRect().left,r:s.getBoundingClientRect().right,y:s.getBoundingClientRect().top,b:s.getBoundingClientRect().bottom,opacity:+getComputedStyle(s).opacity}));
        return {text:glyphs.map(g=>g.t).join(""),lineCount:label.children.length,margin:box.right-Math.max(...glyphs.map(g=>g.r)),contentMargin:content.right-Math.max(...glyphs.map(g=>g.r)),minMargin:Math.min(...glyphs.map(g=>g.x))-box.left,readingGap:nr.top-Math.max(...glyphs.map(g=>g.b)),minOpacity:Math.min(...glyphs.map(g=>g.opacity)),font:getComputedStyle(label).fontFamily,fontSize:getComputedStyle(label).fontSize};
      });
      console.log(JSON.stringify({aspect,name,...result}));
      const compact=x=>x.replace(/\s|\u00b7/g,"");
      assert.equal(compact(result.text),compact(kicker+kickerZh));
      if(result.contentMargin < -1 || result.margin < 10 || result.readingGap < 0 || result.minMargin < 8 || result.minOpacity<0.99)errors.push({aspect,name,...result});
      if(name==="reported"||name==="mixed")await page.screenshot({path:path.join(evidence,aspect.replace(":","x")+"-"+name+".png")});
      await page.close();
    }
  }
  if(process.argv.includes("--baseline"))console.log("BASELINE FAILURES",JSON.stringify(errors));
  else assert.deepEqual(errors,[]);
  if(process.argv.includes("--guard")){
    const job=path.join(evidence,"overflow.json");
    const params={theme:"dark",position:"top-left",kicker:"A".repeat(1800),kickerZh:"DATA",value:12.3,suffix:"%",sfx:"none"};
    const doc={version:1,aspect:"9:16",cards:[{id:"oversize",kind:"stat-proof",start:0,end:0.5,params}]};
    fs.writeFileSync(job,JSON.stringify({doc,duration:0.5,preset:{resolution:"720p",fps:24},stageOnly:true,base:server.resolvedUrls.local[0]}));
    await assert.rejects(promisify(execFile)(process.execPath,["scripts/export-frames.mjs",job],{timeout:120000,env:{...process.env,OVERLAY_DESKTOP_WORK:evidence}}),e=>String(e.stderr).includes("StatProof (oversize)"));
    console.log("PASS oversized title rejected before frame export");
  }
  console.log(evidence);
}finally{await browser?.close();await server.close();}
