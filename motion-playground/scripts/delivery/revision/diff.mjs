import { equal } from "./impact.mjs";

const duration=u=>u.program.out-u.program.in;
export function compare(slots,host) {
  return slots.flatMap(slot=>{
    const {base,next,oldIds,newIds}=slot;
    const unit=next??base;
    const planned=next?(next.mode==="native"?[{id:unit.id+"-text",type:"text"}]:
      next.mode==="hybrid"?[{id:unit.id+"-plate",type:"media"},{id:unit.id+"-text",type:"text"}]:
      [{id:unit.id+"-plate",type:"media"}]):[];
    const old=base?.layers??[];
    const layers=[...old,...planned.filter(l=>!old.some(b=>b.id===l.id))];
    const evidence=layers.map(layer=>old.includes(layer)?host.layer(base,layer):{state:"unknown",unknown:["identity"],changed:[],location:null});
    const pairedRisk=evidence.some(e=>e.state!=="verified-unchanged");
    return layers.map((l,index)=>{
      const h=evidence[index];
      const textOnly=l.type==="text" && base && next &&
        base.mode===next.mode && equal(base.program,next.program) && base.text!==next.text;
      const unchangedText=l.type==="text" && base && next && base.mode===next.mode &&
        base.text===next.text && equal(base.program,next.program) && slot.action==="rerender" && next.mode==="hybrid";
      const action=unchangedText?"unchanged":slot.action;
      const modeChanged=!!(base && next && base.mode!==next.mode);
      const movedOrUnknown=pairedRisk || modeChanged || (base && next && duration(base)!==duration(next));
      const conflict=["retime","rerender"].includes(action) && movedOrUnknown;
      return {unitId:unit.id,layerId:l.id,type:l.type,oldIds,newIds,action:conflict?"conflict":action,proposed:action,
        reason:conflict?"保留现场，先核对再手动处理":({add:"新增或组重建，须人工绑定",retire:"旧版本停止使用，不删除",unchanged:"沿用原交付及人工修改",rerender:"K 内容或渲染依赖有变化",retime:"仅移动可独立复用的片段"})[action],
        conflicts:conflict?[...new Set([...evidence.flatMap(e=>[...e.changed,...e.unknown]),...(base&&next&&duration(base)!==duration(next)?["duration"]:[]),...(modeChanged?["layer-mode"]:[])])]:[],
        hostState:h.state,host:h.location?{...h.location,range:h.values?.range??null}:null,
        program:{previous:base?.program??null,next:next?.program??null},
        targetUs:{previous:base?.targetUs??null,next:next?.targetUs??null},
        previous:l.file?{file:l.file,sha256:l.sha256,frames:l.frames}:null,
        candidate:null,text:l.type==="text"?{base:l.text??null,host:h.values?.text??null,next:next?.text??null}:null,
        needsMedia:l.type==="media" && planned.some(a=>a.id===l.id) && ["add","rerender"].includes(action) && !textOnly,
        preserve:["字幕","转场","声音","其余轨道及人工调整"],
        checks:["在剪映工程副本确认目标","核对位置、变换与源入出点","保存关闭再重新打开"],
        rollback:{restoreHandEditedCopy:true,file:l.file??null,sha256:l.sha256??null}};
    });
  });
}
