import {useEffect,useRef,useState} from "react";
import {productionRequest,type ProductionContext} from "../overlay/production";
import type {OverlayDoc} from "../overlay/types";
import {fingerprint,review,type ResponseFile,type Ticket} from "../overlay/round";

interface Props {
  project:string; context:ProductionContext|null; origin:OverlayDoc|null;
  current:()=>OverlayDoc|null; apply:(doc:OverlayDoc)=>void; disabled:boolean;
}
function restore(key:string):Ticket|undefined{
  try{return JSON.parse(localStorage.getItem(key)??"null")??undefined}catch{return}
}
export function RoundPanel({project,context,origin,current,apply,disabled}:Props){
  const key="overlayStudioRound:"+project;
  const [ticket,setTicket]=useState(()=>restore(key));
  const [scope,setScope]=useState("");
  const [archiveDirectory,setArchiveDirectory]=useState("");
  const [status,setStatus]=useState("");
  const [busy,setBusy]=useState(false);
  const [ready,setReady]=useState(false);
  const [candidate,setCandidate]=useState<{digest:string;diff:string[];doc:OverlayDoc}>();
  const dialog=useRef<HTMLDialogElement>(null);
  const info=context?.subtitle ? {root:context.directory.root,subtitle:context.subtitle.path,sha256:context.subtitle.sha256} : ticket;
  const ask=(op:string,data:object)=>productionRequest<ResponseFile & Pick<Ticket,"path"|"identity">>("round",{...data,op});
  const instruction=ticket ? "读取 "+ticket.path+" 和同目录 base.json，按 scope 修改。保留未涉及的字段与卡片 ID。将 {identity,doc} 写入同目录 reply.tmp 后改名为 reply.json，identity 原样复制，doc 为完整编排。仅写本轮回稿。" : "";
  function clear(){
    localStorage.removeItem(key);setTicket(undefined);setCandidate(undefined);setReady(false);setStatus("");
  }
  useEffect(()=>{
    if(!ticket || ready)return;
    let stopped=false;
    let timer=0;
    async function poll(){
      try{
        const data=await ask("read",ticket!);
        if(stopped)return;
        if(data.reply){setReady(true);setStatus("有新回稿，请核对差异。");return}
      }catch(e){if(!stopped)setStatus(String(e))}
      if(!stopped)timer=window.setTimeout(poll,3000);
    }
    void poll();
    return ()=>{stopped=true;clearTimeout(timer)};
  },[ticket,ready]);
  async function run(op:"send"|"archive"|"read"|"apply"){
    const base=current();
    if(!base||!info)return;
    setBusy(true);
    try{
      if(op==="send"||op==="archive"){
        const round=crypto.randomUUID();
        const source={project,round,root:info.root,subtitle:info.subtitle,sha256:info.sha256};
        const {identity,path}=await ask(op,{...source,base,scope,origin:origin?.cards.length?origin:null,
          ...(op==="archive" && archiveDirectory.trim() ? {archiveDirectory:archiveDirectory.trim()} : {})});
        if(op==="archive"){setStatus("已归档，可交给 AI 复盘："+path);return}
        const next={...source,identity,path,fingerprint:await fingerprint(base)};
        localStorage.setItem(key,JSON.stringify(next));
        setTicket(next);setReady(false);setCandidate(undefined);setStatus("已同步。请复制下方指令给 AI。");return;
      }
      if(!ticket || localStorage.getItem(key)!==JSON.stringify(ticket))throw Error("轮次已失效，请重新同步。");
      const data=await ask("read",ticket);
      if(!data.digest)throw Error("尚未收到完整回稿。");
      if(await fingerprint(base)!==ticket.fingerprint || current()!==base || localStorage.getItem(key)!==JSON.stringify(ticket))
        throw Error("本地稿或轮次已变化，请重新同步。");
      const result=review(base,ticket,data);
      if(op==="read"){setCandidate({...result,digest:data.digest});setStatus("已核对回稿。");return}
      if(data.digest!==candidate?.digest)throw Error("回稿已更新，请重新查看差异。");
      clear();apply(result.doc);dialog.current?.close();
    }catch(e){setStatus(String(e));setCandidate(undefined)}
    finally{setBusy(false)}
  }
  return <>
    <button disabled={disabled} onClick={()=>dialog.current?.showModal()}>{ready?"取回 AI 改稿":ticket?"AI 改稿中":"AI 改稿"}</button>
    <dialog ref={dialog} className="production-export-dialog" style={{width:"min(580px,90vw)",maxHeight:"80vh",overflow:"auto"}} aria-label="AI 改稿">
      <h2>AI 往返改稿</h2>
      {!info && <p>请在准备页关联本期目录和 SRT，或手动导入 JSON。</p>}
      <textarea className="ctrl-input" rows={3} placeholder="只修改第 8 张卡的文案，其他内容保持原样" value={scope} onChange={e=>setScope(e.target.value)}/>
      {info && (context?.directory.temporary || !context) && <label>归档目录（仅 SRT 导入时必填）
        <input className="ctrl-input" value={archiveDirectory} onChange={e=>setArchiveDirectory(e.target.value)}
          placeholder="填入已存在的本机文件夹完整路径" />
      </label>}
      <div className="production-actions">
        <button disabled={!info||busy||!scope.trim()} onClick={()=>void run("send")}>{ticket?"用当前稿重新同步":"同步给 AI"}</button>
        <button disabled={!info||busy} onClick={()=>void run("archive")}>归档本期</button>
      </div>
      {ticket && <>
        <textarea className="ctrl-input" readOnly rows={4} value={instruction}/>
        <div className="production-actions">
          <button onClick={()=>void navigator.clipboard.writeText(instruction).then(()=>setStatus("已复制指令"),()=>setStatus("请手动复制上方指令"))}>复制指令</button>
          <button disabled={busy} onClick={()=>void run("read")}>取回并查看差异</button>
          <button disabled={busy} onClick={clear}>取消本轮</button>
        </div>
      </>}
      <p role="status" style={{overflowWrap:"anywhere"}}>{status}</p>
      {candidate && <><strong>{candidate.diff.length} 处变化</strong>
        <ol style={{maxHeight:220,overflow:"auto",overflowWrap:"anywhere"}}>{candidate.diff.map((line,i)=><li key={i}>{line}</li>)}</ol>
        <button disabled={busy||!candidate.diff.length} onClick={()=>void run("apply")}>确认应用改稿</button></>}
      <button disabled={busy} onClick={()=>dialog.current?.close()}>关闭</button>
    </dialog>
  </>
}
