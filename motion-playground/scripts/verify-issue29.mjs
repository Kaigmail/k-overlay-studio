import assert from 'node:assert/strict';
import {createServer} from 'vite';
import puppeteer from 'puppeteer';

const server = await createServer({server:{host:'127.0.0.1',port:0,open:false,watch:null,hmr:false}});
const cases = [
  {kind:'formula-pill',selector:'.fpl-pill',params:{icon:'',text:'测试甲方 → 处理步骤 → 结果项',resAccent:'orange',accent:'orange'}},
  {kind:'info-board',selector:'.ibd',params:{rows:'head|测试信息板|重点|TEST\nkv|数据|42|小注',times:'0.1|0.8',grow:false,live:false,bold:false}},
];
const near = (a,b,tolerance=1) => a.every((value,i)=>Math.abs(value-b[i])<=tolerance);
let browser;
const failures=[];
try {
  await server.listen();
  browser = await puppeteer.launch({headless:true,args:process.argv.includes('--no-sandbox')?['--no-sandbox']:[]});
  for(const {kind,selector,params} of cases) {
    let baseline;
    for(const scale of [1,2.01,0.65]) {
      const page = await browser.newPage();
      await page.setViewport({width:1080,height:1920});
      const card={id:'case',kind,start:0,end:5,params:{theme:'dark',position:'left',offsetX:0,offsetY:0,...params}};
      const doc={version:1,aspect:'9:16',theme:'dark',glow:false,cards:[card],refinement:{schema:1,byCard:{case:{frames:{'9:16':{base:{mode:'auto',placement:{position:'left',offsetX:0,offsetY:0}},current:{mode:'free',x:74,y:295,scale}}}}}}};
      await page.evaluateOnNewDocument(d=>{window.__EXPORT_DOC=JSON.stringify(d)},doc);
      await page.goto(server.resolvedUrls.local[0]+'?export=1',{waitUntil:'networkidle0'});
      await page.waitForFunction(()=>window.__setExportT);
      const sample=async f=>page.evaluate(async (f,selector)=>{
        window.__setExportT(f/24);
        await document.fonts.ready;
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
        const r=document.querySelector(selector).getBoundingClientRect();
        return [r.x,r.y,r.width,r.height];
      },f,selector);
      let off=0; const boxes=[];
      for(let f=0;f<120;f++){
        const box=await sample(f); boxes.push(box);
        if(!box.every(Number.isFinite)||box[0]>=1080||box[1]>=1920||box[0]+box[2]<=0||box[1]+box[3]<=0)off++;
      }
      const stable=boxes[72];
      if(scale===1)baseline=stable;
      const expected=[74,295,baseline[2]*scale,baseline[3]*scale];
      console.log(JSON.stringify({kind,scale,off,stable,expected,frames:[1,12,24,48,119].map(f=>[f,boxes[f]])}));
      if(off)failures.push(`${kind} scale ${scale}: ${off} offscreen`);
      if(!near(stable,expected,2))failures.push(`${kind} scale ${scale}: wrong position or scale`);
      for(const f of [48,72,96])if(!near(boxes[f],stable,2))failures.push(`${kind} scale ${scale}: unstable frame ${f}`);
      for(const f of [48,96,24,72,48])if(!near(await sample(f),boxes[f],2))failures.push(`${kind} scale ${scale}: unstable seeking frame ${f}`);
      await page.reload({waitUntil:'networkidle0'});
      await page.waitForFunction(()=>window.__setExportT);
      if(!near(await sample(72),stable,2))failures.push(`${kind} scale ${scale}: unstable reopen`);
      await page.close();
    }
  }
  assert.deepEqual(failures,[]);
}finally{await browser?.close();await server.close()}
