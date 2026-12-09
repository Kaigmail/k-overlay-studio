import {RouteSelection} from "./RouteSelection";
import {useContext,useState} from "react";
import {RouteEditor} from "../effects/hud/DemoTour";
import {formatStops,parseStopInput} from "../effects/hud/demoTourRoute";

export type RouteChange = (key:string,value:unknown)=>void;
export function TourPanel({params,onRoute}: {params:Record<string,unknown>;onRoute:RouteChange}){
  const raw=String(params.stops??"");
  const stops=parseStopInput(raw);
  const names=String(params.stopNames??"").split("\n");
  const src=String(params.imgSrc||params.videoSrc||"");
  const [failed,setFailed]=useState("");
  const selected=useContext(RouteSelection);
  const setSelected=(i:number)=>onRoute("routeSelect",i);
  const save=()=>onRoute("routePatch",{stops:formatStops(stops),stopNames:stops.map((_,i)=>names[i]??"").join("\n")});
  function move(index:number,delta:number){
    const to=index+delta;
    [stops[to],stops[index]]=[stops[index],stops[to]];
    [names[to],names[index]]=[names[index],names[to]];
    setSelected(to);save();
  }
  if(raw.split(/\n/).filter(l=>l.trim()).some(l=>{
    const parts=l.trim().split(/[,，\s]+/);
    return parts.length!==3 || parts.some(v=>!v || !Number.isFinite(Number(v))) || Number(parts[2])<=0;
  }))return <p role="alert">请先修正路线文本，每行填写横偏、纵偏和倍率。</p>;
  return <section className="ctrl" aria-label="巡览路线">
    <strong>巡览路线 · {stops.length} 站</strong>
    {!src||src===failed ? <p>请选择可用的图片或视频，原路线已保留。</p> :
      <div data-library-card="demo-tour" className="tour-preview" style={{position:"relative",margin:"12px 0"}}>
        {params.imgSrc ? <img alt="巡览素材" src={src} onError={()=>setFailed(src)} style={{width:"100%",display:"block"}}/> :
          <video key={src+String(params.clipStart)} muted src={src} onLoadedMetadata={e=>e.currentTarget.currentTime=Number(params.clipStart)||0} onError={()=>setFailed(src)} style={{width:"100%",display:"block"}}/>}
        <RouteEditor editStops={stops} markZoom={Number(params.markZoom)} onParamChange={onRoute}/>
      </div>}
    <small>点图加站，拖动定位。开启画面标记后也可在暂停画布上调整。</small>
    {stops.map((stop,i)=><div key={i} style={{marginTop:8,display:"grid",gridTemplateColumns:"auto 1fr auto auto auto",gap:4}}>
      <button aria-pressed={selected===i} onClick={()=>setSelected(i)}>{i+1}</button>
      <input aria-label={"站名"+(i+1)} className="ctrl-input" value={names[i]??""} onChange={e=>{names[i]=e.target.value;save()}}/>
      <button disabled={!i} onClick={()=>move(i,-1)}>↑</button>
      <button disabled={i===stops.length-1} onClick={()=>move(i,1)}>↓</button>
      <button onClick={()=>onRoute("routeDelete",i)}>删除</button>
      <label style={{gridColumn:"1 / -1"}}>倍率 {stop.z}× <input type="range" min="1" max="3" step=".1" value={stop.z}
        onPointerDown={()=>onRoute("routeBegin",i)} onPointerUp={()=>onRoute("routeEnd",true)} onPointerCancel={()=>onRoute("routeEnd",false)}
        onChange={e=>{stop.z=Number(e.target.value);save()}}/></label>
    </div>)}
  </section>
}
