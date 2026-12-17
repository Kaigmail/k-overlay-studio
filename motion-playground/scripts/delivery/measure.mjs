import puppeteer from "puppeteer";
import {check} from "./package.mjs";

export async function measureTitle(base,doc,u,[width,height],preview) {
  const browser = await puppeteer.launch({headless:true,pipe:true});
  try {
    const page = await browser.newPage();
    await page.setViewport({width,height});
    await page.evaluateOnNewDocument((data,ids)=>{
      window.__EXPORT_DOC = data;
      window.__DELIVERY_IDS = ids;
    },JSON.stringify(doc),u.cardIds);
    await page.goto(base+"/?export=1&fx=1&spd=1&videoScale=1",{waitUntil:"networkidle0",timeout:90000});
    await page.waitForFunction(()=>typeof window.__setExportT==="function");
    await page.evaluate(t=>{window.__setExportT(t)},(u.seconds[0]+u.seconds[1])/2);
    const selector=u.sourceField==="quote"?"[data-quote-line]":".kt-title";
    await page.waitForSelector(selector,{visible:true});
    const measured = await page.evaluate(async (selector,split)=>{
      await document.fonts.ready;
      await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
      const lines = [...document.querySelectorAll(selector)];
      const el = lines.at(-1);
      const range = document.createRange();
      range.setStart(lines[0],0);
      range.setEnd(el,el.childNodes.length);
      const bounds=el.getBoundingClientRect();
      const glyphs=range.getBoundingClientRect();
      if(split && (el.querySelector("mark") || glyphs.width>bounds.width ||
          bounds.height>parseFloat(getComputedStyle(el).lineHeight)*bounds.width/el.offsetWidth+1))
        throw new Error("分层标题超出单行范围，请回退整卡");
      const {x,y,width:w,height:h} = split ? bounds : glyphs;
      const s = getComputedStyle(el);
      return {text:lines.map(line=>line.textContent).join("\n"),box:{x:x/innerWidth,y:y/innerHeight,w:w/innerWidth,h:h/innerHeight},
        style:{font:s.fontFamily,weight:Number(s.fontWeight),align:split?"center":s.textAlign,color:s.color,
          sizePx:parseFloat(s.fontSize)*el.getBoundingClientRect().width/el.offsetWidth}};
    },selector,u.mode==="hybrid");
    check(measured.text===u.text,"标题断行或内容不符");
    await page.screenshot({path:preview,omitBackground:true});
    return {id:u.id+"-text",type:"text",order:u.mode==="hybrid"?1:0,...measured,
      sourceField:{cardId:u.cardIds[0],field:u.sourceField??"title"},overflow:"review"};
  } finally { await browser.close(); }
}
