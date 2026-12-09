import puppeteer from 'puppeteer';
import {fixtures} from './fixtures.mjs';
import fs from 'node:fs';
import assert from 'node:assert/strict';
const {edited,horizontal,sampleTimes}=fixtures();
const browser=await puppeteer.launch({headless:true});
try {
 fs.mkdirSync('exports/007',{recursive:true});
 for(const [name,doc,width,height] of [['vertical',edited,1080,1920],['horizontal',horizontal,1920,1080]]){
 const page=await browser.newPage();
 page.on('pageerror',console.error);
 await page.setViewport({width,height});
 await page.evaluateOnNewDocument(doc=>window.__EXPORT_DOC=JSON.stringify(doc),doc);
 await page.goto('http://localhost:5197/?export=1');
 await page.waitForFunction(()=>window.__setExportT!==undefined,{timeout:15000});
 for(const t of sampleTimes){
 await page.evaluate(async t=>{window.__setExportT(t);await document.fonts.ready;await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))},t);
 const png=await page.screenshot({omitBackground:true});
 const file='exports/007/'+name+t+'.png';
 if(process.argv.includes('--compare'))assert.deepEqual(Buffer.compare(png,fs.readFileSync(file)),0,file);
 else fs.writeFileSync(file,png);
 console.log(file,png.length);
 }
 await page.close();
 }
}finally{await browser.close()}