import assert from "node:assert/strict";
import {planDelivery} from "../delivery/planner.mjs";
import {sample2} from "./four.mjs";
import {prepare} from "../delivery/input.mjs";
import {mkdtempSync,writeFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";

for (const aspect of ["9:16","16:9"]) {
  const {doc,job}=sample2(aspect);
  const units=()=>planDelivery(doc,job).units;
  const get=id=>units().find(u=>u.cardIds.includes(id));
  assert.deepEqual(units().filter(u=>u.mode==="native").map(u=>u.text),
    ["效率","重点","逐字出现","时间/价值\n值得思考"]);
  for (const id of ["signed","preserve","old","new"]) assert.ok(get(id).fallbackReason);
  const c=doc.cards[0], p=c.params;
  const policy=job.textPolicy;
  for(const [key,value] of Object.entries({title:"长".repeat(99),variant:"frame",label:"标签",subtitle:"副标题",offsetX:42,scale:1.5,fontSize:115})){
    const prev=p[key]; p[key]=value;
    assert.equal(get(c.id).mode,"flattened");
    policy.required=[c.id]; assert.throws(units); policy.required=[];
    if(prev===undefined) delete p[key]; else p[key]=prev;
  }
  for(const v of ["",undefined,"   "]) {p.title=v;assert.throws(units);}
  p.title="效率";
  policy.build="unknown";assert.equal(get(c.id).mode,"flattened");policy.build="11.9.3.14945";
  policy.accept=[];assert.ok(units().every(u=>u.mode==="flattened"));
  policy.required=["signed"];assert.throws(units);policy.required=[];
  policy.accept=[c.id];p.keyword="效";
  assert.match(get(c.id).losses.join(),/色/);
  doc.refinement={schema:1,byCard:{focus:{frames:{[aspect]:{current:{mode:"free",x:80,y:160,scale:1}}}}}};
  assert.equal(get(c.id).mode,"flattened");
  c.kind="unknown";assert.throws(units);c.kind="kinetic-focus";
  const temp=mkdtempSync(join(tmpdir(),"K010-test-"));
  try {
    p.font="Missing-G2-Font";
    writeFileSync(join(temp,job.source),JSON.stringify(doc));
    assert.throws(()=>prepare(job,temp),/缺失字体/);
  } finally {rmSync(temp,{recursive:true,force:true});}
}
console.log("PASS G2 text and fallback");
