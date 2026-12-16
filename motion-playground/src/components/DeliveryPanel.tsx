import { useEffect, useRef, useState } from "react";
import type { OverlayDoc } from "../overlay/types";
import type { Subtitle } from "../overlay/production";
import type { ExportPreset } from "../overlay/export-preset";
import { frameAtOrAfter } from "../overlay/export-preset";
import type { Selection, planDelivery } from "../overlay/delivery/plan";

type Props = {
  doc: OverlayDoc; selected: string | null; duration: number; preset: ExportPreset;
  project: string; subtitle?: Subtitle | null; destinationId?: string; includeWebm: boolean;
  speed: number; scale: number; parallelFrames: boolean; onLocate: (id: string) => void;
};
type Preview = Pick<ReturnType<typeof planDelivery>,"units"|"scope"> & {token:string};

export function DeliveryPanel(props: Props) {
  const {doc,selected,subtitle,duration,preset,project,destinationId,scale,speed,includeWebm} = props;
  const [mode,setMode] = useState<Selection["type"]>(selected ? "ids" : "all");
  const [ids,setIds] = useState(selected ? [selected] : []);
  const [group,setGroup] = useState("");
  const [start,setStart] = useState(0);
  const [end,setEnd] = useState(1);
  const [rate,setRate] = useState(String(preset.fps));
  const [unbound,setUnbound] = useState(false);
  const [includeSfx,setIncludeSfx] = useState(false);
  const [plan,setPlan] = useState<Preview>();
  const [status,setStatus] = useState("");
  const [busy,setBusy] = useState(false);
  const [messages,setMessages] = useState<string[]>([]);
  const controller = useRef<AbortController | null>(null);
  const [numerator,denominator=1] = rate.split("/").map(Number);
  const total = frameAtOrAfter(duration,{numerator,denominator});
  const selection: Selection = mode === "ids" ? {type:mode,ids} : mode === "group" ? {type:mode,group} :
    mode === "range" ? {type:mode,in:start,out:end} : {type:"all"};
  useEffect(()=>{
    setPlan(undefined);
    setStatus("");
    setMessages([]);
  },[mode,ids,group,start,end,rate,unbound,doc,destinationId,preset.fps,preset.resolution,includeWebm,includeSfx,props.parallelFrames,scale,speed,subtitle,duration]);
  useEffect(()=>()=>controller.current?.abort(),[]);
  async function run(token?: string) {
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    setMessages([]);
    setStatus(token ? "正在复核计划…" : "正在校验快照…");
    try {
      const job = {schema:1,projectId:project,cutId:subtitle?.relative || "manual",aspect:doc.aspect ?? "16:9",
        preset,scale,speed,programFrames:total,programRate:[numerator,denominator],selection,includeWebm,includeSfx,parallelFrames:props.parallelFrames,
        unboundReason:unbound && !subtitle ? "手工工程，无绑定字幕" : undefined};
      const response = await fetch("/api/delivery",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({doc,subtitle,job,destinationId,token}),signal:abort.signal});
      if (!response.ok || !response.body) throw new Error("请从本机工作台重试");
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const {done,value} = await reader.read();
        if (done) break;
        buffer += value;
        const lines = buffer.split("\n");
        buffer = lines.pop()!;
        for (const line of lines) {
          const event = JSON.parse(line);
          if (event.type === "plan") { setPlan(event); setStatus("已规划，尚未渲染"); }
          if (event.type === "progress") setStatus(event.unit+" · "+event.done+"/"+event.frames+" 帧");
          if (event.type === "ready") { setPlan(undefined); setStatus("已交付至 "+event.directory); }
          if (event.type === "warning") setMessages(m=>[...m,event.message]);
          if (event.type === "error") throw new Error([event.cardIds?.join("、"),event.message].filter(Boolean).join(" · "));
        }
      }
    } catch(e) {
      setPlan(undefined);
      setStatus(abort.signal.aborted ? "已请求取消" : String(e));
    } finally { setBusy(false); }
  }
  return <details className="delivery-panel">
    <summary>交给剪映 · 按卡或联动组</summary>
    <p>以当前手调快照规划。整卡可移动，内部文字回工作台修改。默认无声。</p>
    <fieldset disabled={busy}>
      <label>节目帧率 · 共 {total} 帧<select value={rate} onChange={e=>setRate(e.target.value)}>
        {["24000/1001","24","25","30000/1001","30","50","60"].map(r=><option key={r}>{r}</option>)}
      </select></label>
      <label>交付范围<select value={mode} onChange={e=>setMode(e.target.value as Selection["type"])}>
        <option value="all">全部</option><option value="ids">所选卡</option>
        <option value="group">指定组</option><option value="range">节目帧范围</option>
      </select></label>
      {mode==="ids" && <div className="delivery-cards">{doc.cards.map(c=>
        <label className="export-option" key={c.id}><input type="checkbox" checked={ids.includes(c.id)}
          onChange={e=>setIds(e.target.checked ? [...ids,c.id] : ids.filter(id=>id!==c.id))}/>
          {c.id} · {c.kind} · {c.start}s</label>)}</div>}
      {mode==="group" && <label>联动组名<input value={group} onChange={e=>setGroup(e.target.value)}/></label>}
      {mode==="range" && <div className="production-actions">
        <label>入帧<input type="number" min={0} value={start} onChange={e=>setStart(+e.target.value)}/></label>
        <label>出帧（不含）<input type="number" min={1} value={end} onChange={e=>setEnd(+e.target.value)}/></label>
      </div>}
      <label className="export-option"><input type="checkbox" checked={includeSfx}
        onChange={e=>setIncludeSfx(e.target.checked)}/>单独附带卡内指定音效（不含自动音效）</label>
      {!subtitle && <label className="export-option"><input type="checkbox" aria-label="确认无绑定" checked={unbound}
        disabled={!!doc.handoff} onChange={e=>setUnbound(e.target.checked)}/>
        {doc.handoff ? "请先恢复字幕绑定" : "确认是无绑定字幕的手工工程"}</label>}
      <button disabled={!subtitle && !unbound} onClick={()=>run()}>生成快照与计划</button>
      {plan && <>
        <h3>{plan.scope==="all" ? "全部" : "部分"} · {plan.units.length} 个 MOV{includeWebm && "，另附 WebM"}</h3>
        {plan.units.map(u=><article key={u.id}>
          <strong>{u.names.join(" + ")}</strong> · {u.reason} · 层 {u.z}
          <p>节目帧 [{u.program.in}, {u.program.out}) · {u.id}</p>
          {u.cardIds.map(id=><button key={id} onClick={()=>props.onLocate(id)}>
            {u.expanded.includes(id) ? "连带 " : ""}{id} ↗</button>)}
        </article>)}
        <button className="production-primary" onClick={()=>run(plan.token)}>确认交付透明片段</button>
      </>}
    </fieldset>
    {busy && <button onClick={()=>controller.current?.abort()}>停止交付</button>}
    {messages.map((m,i)=><p key={i}>{m}</p>)}
    <output aria-live="polite">{status}</output>
  </details>;
}
