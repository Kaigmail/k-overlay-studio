import assert from "node:assert/strict";
import {existsSync,mkdirSync,writeFileSync} from "node:fs";
import {isAbsolute,join,resolve} from "node:path";
import {pathToFileURL} from "node:url";
import {hashFile,read,tool,write} from "../delivery/package.mjs";
import {FFMPEG} from "../media-binaries.mjs";
import {sample2} from "./four.mjs";
import {assembleG3} from "../jianying/assemble-g3.mjs";
import {inspectBinding} from "../jianying/binding.mjs";
import {flashBlack,g3Build,planG3} from "../jianying/tracks.mjs";

const programFrames = 288;
const build = g3Build;
const manifestStub = {projectId:"K010-G3",cutId:"cut-01",canvas:[1080,1920],programFrames,
  programRate:[24,1],renderRate:[24,1],textPolicy:{build},sounds:[]};
const empty = {media:[],text:[]};
const clip = (id,file,at,frames,sourceIn=0,gain=1) => ({id,file,at,frames,sourceIn,gain});
const cue = (id,at,frames,text) => ({id,at,frames,text});
function timeline(canvas) {
  return {schema:1,kind:"K010-G3-synthetic",projectId:"K010-G3",cutId:"cut-01",programFrames,canvas,
    video:[clip("opening","left.mp4",0,144,12),clip("closing","right.mp4",144,144,24)],
    voice:[clip("voice","voice.wav",0,288,0,0.5)],music:[clip("music","music.wav",0,288,0,0.25)],
    captions:[cue("first",0,36,"原字幕 A"),cue("last",240,48,"原字幕 B")],
    importCaptions:[cue("duplicate",0,36,"原字幕 A"),cue("fresh",168,24,"新字幕 C"),cue("fresh-duplicate",168,24,"新字幕 C")]};
}
function requests(sourceSha256) {
  return {schema:1,projectId:"K010-G3",cutId:"cut-01",sourceSha256,build,resources:[flashBlack],
    transitions:[{after:"opening",before:"closing",resource:flashBlack,frames:12}],
    fades:[{clip:"music",outFrames:24}]};
}

function verifyPlans() {
  const m = manifestStub, source = {...timeline(m.canvas),sourceSha256:"fixture"};
  const media = new Map(source.video.concat(source.voice,source.music).map(c=>
    [c.file,{type:c.file.endsWith(".mp4")?"video":"audio",frames:300,path:c.file,sha256:c.file}]));
  const plan = edits=>planG3(m,source,media,empty,edits);
  const blank = plan(null);
  assert.deepEqual(blank.tracks.map(t=>[t.role,t.items.length]),[["program",2],["voice",1],["music",1],["captions",3]]);
  assert.deepEqual(blank.tracks.at(-1).items.map(i=>i.sourceId),["first","fresh","last"]);
  assert.ok(blank.tracks.flatMap(t=>t.items).every(i=>!i.transition && !i.fade));
  assert.equal(blank.programUs,12_000_000);
  const edited = plan(requests("fixture"));
  assert.equal(edited.tracks[0].items[0].transition.duration,500000);
  assert.equal(edited.tracks[0].items[1].transition,undefined);
  assert.equal(edited.tracks[1].items[0].fade,undefined);
  assert.equal(edited.tracks[1].items[0].gain,0.5);
  assert.equal(edited.tracks[2].items[0].gain,0.25);
  assert.deepEqual(edited.tracks[2].items[0].fade,{in:0,out:1_000_000});
  assert.equal(edited.programUs,blank.programUs);
  const missing = requests("fixture");
  missing.resources = [];
  assert.deepEqual(plan(missing).manual,[{type:"transition",id:"opening",reason:"transition_resource_unavailable"}]);
  const short = requests("fixture");
  short.transitions[0].frames=144;
  assert.equal(plan(short).manual[0].reason,"transition_insufficient_handles");
  const noHandle = structuredClone(source);
  noHandle.video[1].sourceIn=0;
  assert.equal(planG3(m,noHandle,media,empty,requests("fixture")).manual[0].reason,"transition_insufficient_handles");
  const overlap = structuredClone(source);
  overlap.importCaptions.push(cue("conflict",10,12,"不是同一句"));
  assert.throws(()=>planG3(m,overlap,media,empty),/重叠/);
  const gap = structuredClone(source);
  gap.video[0].frames=120;
  assert.throws(()=>planG3(m,gap,media,empty),/留空/);
  assert.throws(()=>planG3(m,source,new Map(),empty),/素材/);
  assert.throws(()=>plan(requests("wrong")),/未绑定/);
  const dup = requests("fixture");
  dup.transitions.push(dup.transitions[0]);
  assert.throws(()=>plan(dup),/多个/);
  const voiceFade = requests("fixture");
  voiceFade.fades[0].clip="voice";
  assert.equal(plan(voiceFade).manual[0].reason,"fade_target_or_duration_unverified");
}

function generate(dir,aspect) {
  assert.ok(["9:16","16:9"].includes(aspect),"Expected 9:16 or 16:9");
  mkdirSync(dir);
  const canvas = aspect==="9:16"?[1080,1920]:[1920,1080];
  const {doc,job} = sample2(aspect);
  doc.cards = [doc.cards[0],doc.cards.find(c=>c.id==="old")];
  Object.assign(doc.cards[0],{start:2,end:4});
  Object.assign(doc.cards[1],{start:5,end:7});
  job.textPolicy.accept=["focus"];
  Object.assign(job,{projectId:"K010-G3",programFrames,srt:null});
  write(join(dir,"overlay.json"),doc);
  write(join(dir,"job.json"),job);
  for (const [name,tone] of [["left","0x183146"],["right","0x69454c"]]) {
    tool(FFMPEG,["-v","error","-f","lavfi","-i","color=c="+tone+":s="+canvas.join("x")+":r=24:d=8",
      "-vf","drawgrid=w=108:h=120:t=2:c=white@0.12,drawtext=fontfile=arial.ttf:text='K010 G3 "+name+"    %{n}':x=52:y=h-90:fontsize=34:fontcolor=white",
      "-an","-c:v","libx264","-preset","veryfast","-pix_fmt","yuv420p",resolve(dir,name+".mp4")],
      {cwd:join(process.env.SystemRoot,"Fonts")});
  }
  for (const [name,frequency] of [["voice",440],["music",220]]) {
    tool(FFMPEG,["-v","error","-f","lavfi","-i","sine=frequency="+frequency+":sample_rate=48000:duration=12",
      "-af",name==="voice"?"volume='if(lt(mod(t,1),0.65),1,0.2)':eval=frame":"anull",
      "-c:a","pcm_s16le",resolve(dir,name+".wav")]);
  }
  const source = timeline(canvas);
  for (const c of [...source.video,...source.voice,...source.music]) c.sha256=hashFile(join(dir,c.file));
  const file = join(dir,"source.json");
  write(file,source);
  const normal = requests(hashFile(file));
  write(join(dir,"edits.json"),normal);
  write(join(dir,"edits-missing-resource.json"),{...normal,resources:[]});
  write(join(dir,"edits-short.json"),{...normal,transitions:[{...normal.transitions[0],frames:144}]});
}

async function verifyDrafts(dir) {
  const src = join(dir,"source.json"), pkg = join(dir,"package");
  const root = prefix=>join(dir,"draft-"+prefix);
  for (const [name,plan] of [["plain"],["normal","edits.json"],["missing-resource","edits-missing-resource.json"],["short","edits-short.json"]]) {
    await assembleG3([pkg,src,root(name),...(plan?[join(dir,plan)]:[])]);
    const draft = read(join(root(name),"draft_content.json"));
    const bind = read(join(root(name),"binding.json"));
    assert.equal(bind.programUs,12000000);
    assert.equal(bind.stages.opened.status,"pending-host");
    assert.equal(bind.stages.reopened.status,"pending-host");
    assert.ok(bind.layers.every(l=>l.status==="verified"));
    assert.deepEqual(bind.layers.filter(l=>l.role==="captions").map(l=>l.sourceId),["first","fresh","last"]);
    assert.equal(bind.layers.filter(l=>l.role==="program").length,2);
    assert.equal(bind.layers.filter(l=>l.role==="overlay").length,1);
    assert.equal(bind.layers.filter(l=>l.role==="editable").length,1);
    assert.equal(draft.materials.audios.length,2);
    assert.equal(draft.materials.videos.length,3);
    if (process.platform==="win32") {
      for (const {path: mediaPath} of [...draft.materials.videos,...draft.materials.audios]) {
        assert.ok(isAbsolute(mediaPath) && !mediaPath.includes("\\") && existsSync(mediaPath), "Invalid Jianying media path");
      }
    }
    assert.equal(draft.materials.transitions.length,name==="normal"?1:0);
    assert.equal(draft.materials.audio_fades.length,name==="plain"?0:1);
    if (name==="normal") assert.ok(bind.changes.find(c=>c.type==="transition").crossesOverlay);
    if (name==="missing-resource") assert.equal(bind.manual[0].reason,"transition_resource_unavailable");
    if (name==="short") assert.equal(bind.manual[0].reason,"transition_insufficient_handles");
  }
  await assert.rejects(assembleG3([pkg,src,root("normal")]),/全新/);
  const missing = read(src);
  missing.music[0].file="does-not-exist.wav";
  write(join(dir,"source-missing.json"),missing);
  await assert.rejects(assembleG3([pkg,join(dir,"source-missing.json"),root("missing-media")]),/素材缺失/);
  assert.equal(existsSync(root("missing-media")),false);

  const fixture = {fps:24,duration:100,canvas_config:{width:1,height:1},
    tracks:[{type:"text",name:"Caption",segments:[{material_id:"material",target_timerange:{start:0,duration:100}}]}],
    materials:{texts:[{id:"material",content:'{"text":"字幕"}'}]}};
  const [binding] = inspectBinding(fixture,{programUs:100,canvas:[1,1],tracks:[
    {type:"text",label:"Caption",items:[{text:"字幕",time:{start:0,duration:100}}]}]});
  assert.equal(binding.status,"unverified");
  assert.equal(binding.segment,null);
  assert.equal(binding.locator.trackLabel,"Caption");
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href===import.meta.url) {
  const [command,dir,aspect] = process.argv.slice(2);
  verifyPlans();
  if (command==="generate") generate(dir,aspect);
  else if (command==="verify") await verifyDrafts(dir);
  else assert.equal(command,undefined);
  console.log("PASS G3",command??"planner");
}
