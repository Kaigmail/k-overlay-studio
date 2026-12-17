import {execFileSync} from "node:child_process";
import {cpSync,mkdirSync,mkdtempSync} from "node:fs";
import {join,resolve} from "node:path";
import {parseArgs} from "node:util";

const {values:{samples,render}}=parseArgs({options:{samples:{type:"string"},render:{type:"boolean"}}});
mkdirSync("exports",{recursive:true});
const out=mkdtempSync(resolve("exports/010-review-"));
console.log(out);
function run(...args){
  console.log("Checking",...args);
  execFileSync(process.execPath,args,{
    stdio:"inherit",windowsHide:true,
    env:{...process.env,TSX_TSCONFIG_PATH:resolve("tsconfig.app.json")},
  });
}
const check=(test,...args)=>run("scripts/verify-010/"+test+".mjs",...args);
check("package",...samples?[join(samples,"G1b/package")]:[]);
for(const test of ["text","groups","tracks","decor","hybrid"]) check(test);
check("panel",join(out,"panel"));
if(samples){
  for(const suffix of ["V","H"]){
    run("scripts/deliver.mjs","verify","--package",join(samples,"G2"+suffix+"2/package"));
    const dir=join(out,"G3"+suffix);
    mkdirSync(dir);
    for(const file of ["package","source.json","edits.json","edits-short.json","edits-missing-resource.json",
      "voice.wav","music.wav","left.mp4","right.mp4"]){
      cpSync(join(samples,"G3"+suffix,file),join(dir,file),{recursive:true});
    }
    check("tracks","verify",dir);
  }
  check("hybrid","verify",join(samples,"G4-final"));
}
for(const test of ["verify-stage-contract","verify-009/plan","verify-009/timing"]){
  run("--import","tsx","scripts/"+test+".mjs");
}
run("scripts/verify-009/cli.mjs",...render?["--render"]:[]);
if(render) run("--import","tsx","scripts/verify-009/visual.mjs","--backdrop","--legacy");
console.log("PASS 010 review", {samples:!!samples,render:!!render});
