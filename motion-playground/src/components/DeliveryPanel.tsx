import { useEffect, useRef, useState } from "react";
import type { OverlayDoc } from "../overlay/types";
import type { Subtitle } from "../overlay/production";
import type { ExportPreset } from "../overlay/export-preset";
import { frameAtOrAfter } from "../overlay/export-preset";
import type { Selection, planDelivery } from "../overlay/delivery/plan";
import {variants,verifiedBuild} from "../overlay/delivery/capabilities";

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
  const [preferText,setPreferText] = useState(false);
  const [build,setBuild] = useState("");
  const [choices,setChoices] = useState(new Map<string,string>());
  useEffect(()=>setChoices(new Map()),[doc,build,preferText,mode,group,start,end]);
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
  },[mode,ids,group,start,end,rate,unbound,doc,destinationId,preset.fps,preset.resolution,includeWebm,includeSfx,props.parallelFrames,scale,speed,subtitle,duration,preferText,build,choices]);
  useEffect(()=>()=>controller.current?.abort(),[]);
  async function run(token?: string) {
    const abort = new AbortController();
    controller.current = abort;
    setBusy(true);
    setMessages([]);
    setStatus(token ? "正在复核计划…" : "正在校验快照…");
    try {
      const accepted=[...choices.keys()].filter(id=>mode!=="ids" || ids.includes(id));
      const job = {schema:1,projectId:project,cutId:subtitle?.relative || "manual",aspect:doc.aspect ?? "16:9",
        textPolicy:preferText ? {build,accept:accepted,
          hybrid:accepted.filter(id=>choices.get(id)?.startsWith("hybrid")),
          requiredHybrid:accepted.filter(id=>choices.get(id)==="hybrid-required"),
          required:accepted.filter(id=>choices.get(id)==="required")} : undefined,
        preset,scale,speed,programFrames:total,programRate:[numerator,denominator],selection,includeWebm,includeSfx,parallelFrames:props.parallelFrames,
        unboundReason:unbound && !subtitle ? "手工工程，无绑定字幕" : undefined};
      const response = await fetch("/api/delivery",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({doc,subtitle,job,destinationId,token}),signal:abort.signal});
      if (!response.ok || !response.body) throw new Error("请从本机工作台重试");
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      let failure: Error | undefined;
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
          // Wait for the server to release the export lock before enabling a retry.
          if (event.type === "error") failure ??= new Error([event.cardIds?.join("、"),event.message].filter(Boolean).join(" · "));
        }
      }
      if (failure) throw failure;
    } catch(e) {
      setPlan(undefined);
      setStatus(abort.signal.aborted ? "已请求取消" : String(e));
    } finally { setBusy(false); }
  }
  return <details className="delivery-panel">
    <summary>交给剪映 · 按卡或联动组</summary>
    <p>按当前快照交付，默认无声。整卡保真不等于整片合并：独立卡单独交付，存在渲染依赖才按实际规划合组。内部文字回工作台修改。</p>
    <fieldset disabled={busy}>
      <label>交付偏好<select value={preferText?"text":"full"} onChange={e=>setPreferText(e.target.value==="text")}>
        <option value="full">保真优先 · 独立卡或联动组</option><option value="text">文字优先 · 逐卡确认</option>
      </select></label>
      {preferText && <>
        <label>目标剪映版本<select value={build} onChange={e=>setBuild(e.target.value)}>
          <option value="">其他或未知 · 保留整卡</option><option value={verifiedBuild}>Windows {verifiedBuild}</option>
        </select></label>
        <p>只要主文字会舍弃动画、装饰和混色强调。系统字体可能缺字，长文需检查换行与位置。带署名、副标题或手调布局时保留整卡。</p>
        <p>文字写入交付清单，需另行组装。当前剪映写入器仅用于合成验收。</p>
        <p>单词重点可选装饰与文字分开。限默认下划线、无关键词、单行 1–7 个汉字、1080p 24 帧。文字居中先出现，底板渐显。移动时请同时选中两层。</p>
        <div className="delivery-cards text-choices">{doc.cards.filter(c=>variants.has(c.kind) && (mode!=="ids" || ids.includes(c.id))).map(c=>
          <label key={c.id}>{c.id} · {String(c.params[c.kind==="quote-lockup"?"quote":"title"]??"").slice(0,22)}
            <select value={choices.get(c.id)??""} onChange={e=>{
              const next=new Map(choices);
              if(e.target.value) next.set(c.id,e.target.value); else next.delete(c.id);
              setChoices(next);
            }}>
              <option value="">保留整卡</option><option value="prefer">只要主文字 · 可回退</option>
              <option value="required">只要主文字 · 必须可编辑</option>
              {c.kind==="kinetic-focus" && <>
                <option value="hybrid">装饰与文字分开 · 可回退</option>
                <option value="hybrid-required">装饰与文字分开 · 必须分层</option>
              </>}
            </select>
          </label>)}</div>
      </>}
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
        <h3>{plan.scope==="all" ? "全部" : "部分"} · {plan.units.length} 个交付单元 · {plan.units.filter(u=>u.mode!=="native").length} 个 MOV · {plan.units.filter(u=>u.mode!=="flattened").length} 层文字</h3>
        {plan.units.map(u=><article key={u.id}>
          <strong>{u.names.join(" + ")}</strong> · {u.reason} · 层 {u.z}
          <p>{u.mode==="hybrid" ? "装饰和文字分开，剪映可改主文字" : u.mode==="native" ? "剪映可改主文字和位置" : "整卡可移动，内部回源"}</p>
          {"fallbackReason" in u && u.fallbackReason && <p>{u.fallbackReason}</p>}
          {u.mode!=="flattened" && "losses" in u && u.losses && <p>{u.losses.join("、")}</p>}
          <p>节目帧 [{u.program.in}, {u.program.out}) · {u.id}</p>
          {u.cardIds.map(id=><button key={id} onClick={()=>props.onLocate(id)}>
            {u.expanded.includes(id) ? "连带 " : ""}{id} ↗</button>)}
        </article>)}
        <button className="production-primary" onClick={()=>run(plan.token)}>确认交付</button>
      </>}
    </fieldset>
    {busy && <button onClick={()=>controller.current?.abort()}>停止交付</button>}
    {messages.map((m,i)=><p key={i}>{m}</p>)}
    <output aria-live="polite">{status}</output>
  </details>;
}
