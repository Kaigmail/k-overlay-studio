import {existsSync,lstatSync} from "node:fs";
import {join,resolve,dirname} from "node:path";
import {fileURLToPath} from "node:url";
import {execFileSync} from "node:child_process";
import {check,hashFile,read,safe,verify,write} from "../delivery/package.mjs";
import {inputSignature,writeG3Binding} from "./binding.mjs";
import {makeOverlayTracks,planG3,resolveG3Media} from "./tracks.mjs";

export async function assembleG3(args) {
  check(args.length>=3 && args.length<=4,"需要：交付包、G3 合成源清单、新草稿目录、可选剪辑计划");
  const [packageDir,sourcePath,destination,editsPath] = args.map(v=>resolve(v));
  check(!existsSync(destination) && lstatSync(dirname(destination),{throwIfNoEntry:false})?.isDirectory(),"请指定全新草稿目录");
  const manifest = safe(packageDir,"manifest.json");
  const manifestSha256 = hashFile(manifest);
  const m = await verify(packageDir);
  const sourceSha256 = hashFile(sourcePath);
  const source = {...read(sourcePath),sourceSha256};
  check(source.kind==="K010-G3-synthetic" && source.schema===1,"需要合成源清单，不接受现有剪映工程");
  const editsSha256 = editsPath?hashFile(editsPath):null;
  const edits = editsPath?read(editsPath):null;
  const media = resolveG3Media(sourcePath,source,m.canvas);
  const expected = planG3(m,source,media,makeOverlayTracks(m,packageDir),edits);
  check(hashFile(manifest)===manifestSha256 && hashFile(sourcePath)===sourceSha256 &&
    (!editsPath || hashFile(editsPath)===editsSha256),"组装输入在读取期间变化");
  try {
    execFileSync("python",["-X","utf8",fileURLToPath(new URL("./draft.py",import.meta.url)),destination],
      {input:JSON.stringify(expected),windowsHide:true,stdio:["pipe","inherit","inherit"]});
  } catch {
    throw new Error("G3 草稿组装失败，保留中立包；核对 Python 与 pyJianYingDraft 0.3.1，重试使用新目录");
  }
  check(hashFile(manifest)===manifestSha256 && hashFile(sourcePath)===sourceSha256 &&
    (!editsPath || hashFile(editsPath)===editsSha256),"组装输入在写入期间变化");
  const binding = writeG3Binding(destination,m,manifestSha256,sourceSha256,expected);
  write(join(destination,"g3-review.json"),{key:inputSignature(m,sourceSha256,editsSha256),
    allowHostEvidenceOnlyAfterManualVerification:true,changes:binding.changes,manual:binding.manual,
    host:"pending-host",durationUs:binding.programUs});
  console.log(binding.manifestSha256,"G3 离线草稿已写入，待剪映实开");
  return binding;
}
