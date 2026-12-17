import assert from "node:assert/strict";
import {createServer} from "vite";
import puppeteer from "puppeteer";

const server=await createServer({logLevel:"error",server:{host:"127.0.0.1",port:0,open:false,hmr:false,watch:null}});
let browser;
try {
  await server.listen();
  browser=await puppeteer.launch({pipe:true});
  for(const aspect of ["9:16","16:9"]){
    const page=await browser.newPage();
    await page.setViewport(aspect==="9:16"?{width:1080,height:1920}:{width:1920,height:1080});
    const cards=[];
    for(const variant of ["underline","frame"]){
      for(const [title,keyword] of [["效率",""],["效率提升看得见",""],["效率\n提升",""],["效率","效率"],["效率提升看得见","效率提升"]]){
        const i=cards.length;
        cards.push({id:"test"+i,kind:"kinetic-focus",start:i*3,end:i*3+3,
          params:{variant,title,keyword,label:"",subtitle:"",surface:true,decoration:true,sfx:"none"}});
      }
    }
    await page.evaluateOnNewDocument(doc=>{window.__EXPORT_DOC=JSON.stringify(doc)}, {version:1,aspect,cards});
    await page.goto(server.resolvedUrls.local[0]+"?export=1&fx=1&spd=1&videoScale=1",{waitUntil:"networkidle0",timeout:90000});
    await page.waitForFunction(()=>typeof window.__setExportT==="function");
    const rows=[];
    for(const c of cards) rows.push(await page.evaluate(async t=>{
      window.__setExportT(t);
      await document.fonts.ready;
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      const rect=selector=>{
        const el=document.querySelector(selector);
        if(!el)return null;
        const {x,y,width,height}=el.getBoundingClientRect();
        return [x,y,width,height].map(Math.round);
      };
      return {plate:rect(".kt-composition"),line:rect(".kt-focus-line"),mark:rect(".kt-title mark")};
    },c.start+1.5));
    for(const [i,variant] of [[0,"underline"],[5,"frame"]]){
      const [short,long,wrap,a,b]=rows.slice(i);
      console.log(aspect,variant,JSON.stringify({short,long,wrap,marks:[a.mark,b.mark]}));
      assert.ok(short.line[2]>0 && short.plate[3]>0);
      assert.deepEqual(short,long);
      assert.ok(wrap.plate[3]>short.plate[3]);
      assert.ok(b.mark[2]>a.mark[2]);
    }
    await page.close();
  }
}finally{await browser?.close();await server.close();}
