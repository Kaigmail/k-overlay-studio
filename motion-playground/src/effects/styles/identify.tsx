import type { EffectDef } from "../types";
import { DesignMotion } from "./designMotion";
import { Breath } from "./breath";
import { EmphScope, type EmphParam } from "./emph";
/** 给预览、导出和定制包相同的样式边界，不增加布局盒子。 */
export function identifyEffect<P>(def: EffectDef<P>): EffectDef<P> {
  const Original = def.Component;
  return { ...def, Component: function StyledEffect(props) {
    return <Breath kind={def.id} params={props.params as { __t?: number; __start?: number; live?: boolean; breath?: boolean }} playToken={props.playToken}><DesignMotion kind={def.id} params={props.params as { __t?: number; __start?: number; __end?: number }} playToken={props.playToken}><EmphScope param={(props.params as { emph?: EmphParam }).emph}><Original {...props} /></EmphScope></DesignMotion></Breath>;
  } };
}
