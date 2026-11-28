import { useContext, useLayoutEffect, useRef } from "react";
import type { ReactNode } from "react";
import { useCardElapsed } from "../hud/useTimelineTime";
import { useMotionStyle } from "./context";
import { FxSpeedContext } from "../useAnimation";

// 只选内部内容单元。已有计数、进度、素材运动仍由原组件控制。
const PARTS = ".shd-row,.shd-zh,.shd-sub,.dtt-kick,.dtt-l,.dtt-note,.qc-text,.qc-foot,.ql-quote,.ql-by,.tc-en,.tc-term,.tc-def,.ck-item,.rb-row,.cp-row,.etc-chip,.pn-item,.st-chip,.sp-node,.fc-node,.isw-chip,.stsd-layer,.fst-pill,.pbd-chip,.ibd-head,.ibd-item,.vs-side,.sf-before,.sf-after,.dcw-sub1,.dcw-sub2,.od-value,.rm-num,.tgt-row,.stb-row,.mpg-col,.cpb-col,.dpa-num,.cct-row,.ccl-row,.ql-text,.pp-pill,.fpl-pill,.kw-key,.kl-line,.ws-word,.acb-line,.th-item,.cv-core,.cc-item,.eh-node,.mb-cell,.qmp-cell,.mpt-item,.cs-card,.uc-tag,.icp-icon,.bt-line,.dt-line,.tf-word,.ca-char,.ts-line,.wfk-word,.rpl-cell,.sbd-chip,.dtr-step,.fto-item,.b3s-t,.pw-name";
const MOTION: Record<string, [number, number, number]> = {
  minimal: [0, 8, .14], clinical: [0, 16, .1], editorial: [0, 24, .18],
  ribbon: [65, 0, .09], bubble: [0, 30, .11], blueprint: [18, 0, .13],
  modular: [42, 0, .12], paper: [36, -54, .16], soft3d: [0, 22, .07],
  organic: [18, 22, .12], "type-stage": [0, 65, .16],
};
/** 行内 translate 会盖掉呼吸层(hud.css 末尾)的 translate,所以把呼吸变量一起加进来;没开呼吸时变量为空 = 0 */
const withBreath = (x: string, y: string) =>
  `calc(${x} + var(--br-x, 0px) + var(--br-hx, 0px)) calc(${y} + var(--br-y, 0px) + var(--br-hy, 0px))`;
type DesignProps = { kind: string; params: { __t?: number; __start?: number; __end?: number }; playToken: number; children: ReactNode };
export function DesignMotion(props: DesignProps) {
  const style = useMotionStyle();
  return style ? <ActiveDesignMotion {...props} style={style} /> : <div data-fx-kind={props.kind} style={{ display: "contents" }}>{props.children}</div>;
}
function ActiveDesignMotion({ kind, params, playToken, children, style }: DesignProps & { style: NonNullable<ReturnType<typeof useMotionStyle>> }) {
  const ref = useRef<HTMLDivElement>(null);
  const elapsed = useCardElapsed(params, playToken);
  const speed = useContext(FxSpeedContext);
  const t = elapsed * speed;
  useLayoutEffect(() => {
    if (!style || !ref.current) return;
    const selector = style.value === "paper" ? '[data-fx-role="label"],[data-fx-role="excerpt"],[data-fx-role="item"],[data-fx-role="reading"],[data-fx-role="warning"],[data-fx-role="icon"]' : style.value === "ribbon" ? PARTS.replace(".qc-foot,", ".qc-author,.qc-source,.qc-avatar,") : PARTS;
    const candidates = [...ref.current.querySelectorAll<HTMLElement>(selector)];
    const nodes = style.value === "paper" ? candidates.filter(el => !el.parentElement?.closest(selector)) : candidates;
    const [dx, dy, stagger] = MOTION[style.value];
    const span = params.__end == null ? Infinity : params.__end - (params.__start ?? 0);
    nodes.forEach((el, i) => {
      const x = Math.max(0, Math.min(1, (t - Math.min(i, 10) * stagger) / .6));
      const smooth = 1 - (1 - x) ** 3;
      const p = style.value === "blueprint" ? Math.floor(smooth * 12) / 12 : smooth;
      const depthStyle = style.value === "soft3d";
      const organicStyle = style.value === "organic";
      const exit = Math.max(0, Math.min(1, (elapsed - span + .42) / .42));
      const sign = style.value === "ribbon" || style.value === "paper" ? i % 2 ? -1 : 1 : 1;
      el.style.translate = withBreath(`${sign * (1 - p + exit) * dx}px`, `${(1 - p - exit) * dy}px`);
      if (depthStyle) {
        // 先浮出，再轻微越过落点；使用独立 scale，保留原组件 transform。
        el.style.scale = `${1 - .22 * (1 - p) + Math.sin(x * Math.PI) * .07 - exit * .12}`;
        el.style.rotate = `x ${(1 - p + exit) * 28}deg`;
      }
      if (organicStyle) {
        el.style.translate = withBreath(`${Math.sin(x * Math.PI) * (i % 2 ? -24 : 24)}px`, `${(1 - p - exit) * 35}px`);
        el.style.rotate = `${(i % 2 ? -1 : 1) * (1 - p + exit) * 7}deg`;
        el.style.scale = `${1 - .12 * (1 - p + exit)}`;
      }
      if (style.value === "type-stage") el.style.scale = `${.84 + p * .16 - exit * .1} 1`;
      if (style.value === "bubble") {
        const pop = x === 1 ? 1 : 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2;
        el.style.scale = `${.7 + pop * .3 - exit * .2}`;
      }
      // 遮罩独立于原组件的透明度/transform；不提前显示延迟出现的内容。
      if (style.value === "paper") el.style.rotate = `${sign * (1 - p + exit) * 12}deg`;
      el.style.clipPath = ["paper", "minimal", "bubble"].includes(style.value) || depthStyle || organicStyle ? "none" : style.value === "ribbon"
        ? `inset(0 ${sign > 0 ? (1 - p + exit) * 100 : 0}% 0 ${sign < 0 ? (1 - p + exit) * 100 : 0}%)`
        : style.value === "minimal" || style.value === "blueprint" || style.value === "clinical"
        ? `inset(0 ${(1 - p + exit) * 100}% 0 0)` : `inset(${(1 - p) * 100}% 0 ${exit * 100}% 0)`;
    });
    return () => nodes.forEach(el => { el.style.removeProperty("translate"); el.style.removeProperty("clip-path"); if (["paper", "soft3d", "organic"].includes(style.value)) el.style.removeProperty("rotate"); if (["soft3d", "organic", "type-stage", "bubble"].includes(style.value)) el.style.removeProperty("scale"); });
  }, [style, t, elapsed, kind, params.__end, params.__start, playToken]);
  return <div ref={ref} data-fx-kind={kind} data-fx-design={style?.value} style={{ display: "contents" }}>{children}</div>;
}
