import assert from "node:assert/strict";
import {planDelivery} from "../delivery/planner.mjs";
import {sample2} from "./four.mjs";
for (const aspect of ["9:16","16:9"]) {
  const {doc,job}=sample2(aspect);
  const [old,next]=doc.cards.slice(-2);
  assert.deepEqual([old.params.aValue,next.params.aValue],[70,75]);
  for(const {params:p} of [old,next]) {
    assert.equal(p.title,"高出 "+(p.aValue-p.bValue)+" 个百分点");
    assert.equal(p.suffix,"%");
  }
  for(const kind of ["compare-split","stat-proof","bar-race","fin-path","compare-bars"]) {
    const card={id:"data",start:0,end:2,kind,params:kind==="compare-split"?old.params:{}};
    const plan=()=>planDelivery({...doc,cards:[card]},job);
    job.textPolicy.accept=["data"];
    assert.equal(plan().units[0].mode,"flattened");
    job.textPolicy.required=["data"];assert.throws(plan);job.textPolicy.required=[];
  }
  job.textPolicy.accept=["focus"];
  doc.cards[0].renderDependencies=[{cardId:"keyword",type:"mask"}];
  const group=planDelivery(doc,job).units.find(u=>u.cardIds.includes("focus"));
  assert.equal(group.mode,"flattened");assert.equal(group.cardIds.length,2);
}
console.log("PASS G2 atomic groups");
