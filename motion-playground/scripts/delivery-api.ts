import { fork } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { IncomingMessage, ServerResponse } from "node:http";
import { localRequest } from "./production-api.ts";

export function deliveryApi(root: string, destination: (id?: string) => Promise<string>,
  acquire: () => boolean, release: () => void) {
  return async (req: IncomingMessage, res: ServerResponse) => {
    res.setHeader("Content-Type","application/x-ndjson");
    const send = (data: object) => res.write(JSON.stringify(data)+"\n");
    if (req.method !== "POST" || !localRequest(req)) { res.writeHead(403).end(); return; }
    if (!acquire()) { send({type:"error",message:"工作台正在导出"}); res.end(); return; }
    let temp: string | undefined;
    try {
      let text = "";
      req.setEncoding("utf8");
      for await (const chunk of req) {
        text += chunk;
        if (text.length > 16*1024*1024) throw new Error("快照过大");
      }
      const input = JSON.parse(text);
      const { doc, subtitle, destinationId, token, job } = input;
      const dir = await destination(destinationId);
      temp = await fs.mkdtemp(path.join(os.tmpdir(),"k-delivery-"));
      const planFile = path.join(temp,"plan.json");
      const jobFile = path.join(temp,"job.json");
      const snapshot = Buffer.from(JSON.stringify(doc));
      await fs.writeFile(path.join(temp,"overlay.json"),snapshot);
      if (subtitle) {
        if (!/\.srt$/i.test(subtitle.path) || !(await fs.lstat(subtitle.path)).isFile())
          throw new Error("无效字幕");
        const bytes = await fs.readFile(subtitle.path);
        if (createHash("sha256").update(bytes).digest("hex") !== subtitle.sha256)
          throw new Error("字幕已变化，请重新关联");
        await fs.writeFile(path.join(temp,"program.srt"),bytes);
      }
      await fs.writeFile(jobFile,JSON.stringify({...job,source:"overlay.json",
        srt:subtitle ? "program.srt" : null,subtitleName:subtitle?.relative}));
      const run = (args: string[]) => new Promise<void>((resolve,reject)=>{
        const child = fork(path.join(root,"scripts/deliver.mjs"),args,{cwd:root,silent:true});
        const abort = () => { if (child.connected) child.send("cancel"); };
        res.once("close",abort);
        let buf = "";
        child.stdout!.setEncoding("utf8").on("data",s=>{
          buf += s;
          const lines = buf.split("\n");
          buf = lines.pop()!;
          for (const line of lines) {
            try {
              const event = JSON.parse(line);
              if (event.type !== "result") send(event);
            } catch { continue; }
          }
        });
        child.stderr!.resume();
        child.on("error",reject);
        child.on("close",code=>{
          res.off("close",abort);
          if (code) reject(new Error("交付中止，请检查上述原因"));
          else resolve();
        });
      });
      await run(["plan","--job",jobFile,"--out",planFile]);
      const data = await fs.readFile(planFile);
      const key = createHash("sha256").update(data).update(dir).digest("hex");
      const { plan } = JSON.parse(data.toString());
      if (!token) {
        send({type:"plan",token:key,units:plan.units,scope:plan.scope});
      } else {
        if (token !== key) throw new Error("工程、目录或环境已变化，请重新规划");
        if (res.destroyed) return;
        const out = path.join(await destination(destinationId),"K-交付-"+randomUUID().slice(0,12));
        await run(["render","--plan",planFile,"--out",out]);
        send({type:"ready",directory:out});
      }
    } catch(e) {
      send({type:"error",message:e instanceof Error && !("path" in e) ? e.message : "无法读取快照或交付目录"});
    } finally {
      if (temp) await fs.rm(temp,{force:true,recursive:true}).catch(()=>{});
      release();
      res.end();
    }
  };
}
