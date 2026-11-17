/**
* 画布尺寸的唯一源头。
*
* 原版写死 16:9(1920×1080),竖屏口播(抖音/视频号)用不了。
* 现在画布由编排文件的 aspect 决定:
* - "16:9" 或缺省 → 1920×1080(与原版行为完全一致,旧编排不受影响)
* - "9:16" → 1080×1920
*
* STAGE 仍是同一个对象、原地改 w/h 不换引用:全仓读 STAGE 的地方(Canvas、
* ExportView、各卡组件)都是在渲染时读 STAGE.w/h,改完触发一次重渲染即可全场生效。
* 谁负责改:编辑台在编排载入/切换画布时调 setStage(App 的 effect),导出视图在
* 渲染前调(ExportView),导出脚本不走这里(它按 job.doc.aspect 自己算,见
* scripts/export-frames.mjs)。
*/
export type Aspect = "16:9" | "9:16";

export const STAGES: Record<Aspect, { w: number; h: number}> = {
"16:9": { w: 1920, h: 1080},
"9:16": { w: 1080, h: 1920},
};

export const STAGE = { w: 1920, h: 1080};

let currentAspect: Aspect = "16:9";

export function setStage(aspect: Aspect): void {
const s = STAGES[aspect]?? STAGES["16:9"];
STAGE.w = s.w;
STAGE.h = s.h;
currentAspect = aspect;
}

export function getAspect(): Aspect {
return currentAspect;
}

/** 从编排文件取画布:只有明确写了 "9:16" 才是竖屏,其余(缺省/非法值)一律横屏 */
export function aspectOfDoc(doc?: { aspect?: string} | null): Aspect {
return doc?.aspect === "9:16"? "9:16": "16:9";
}

/**
* 抖音/视频号竖屏安全区(Kai 定版,源自他给的参考图与成片被截断的教训):
* 1080×1920 画布上,关键文字/数字/卡片整体须落在 x 70–990、y 275–1470
* (宽约 6%–92%、高约 14%–77%);顶部平台栏、底部标题/互动区、右侧按钮列不放关键信息。
* 编辑台在竖屏时把它画成参考框(Canvas),卡片落位改造(P2)按此框设计。
*/
/**
 * 当前画布的落位几何(Kai fork · P2):各卡内部原本写死的 1920/1080/人脸线
 * 700/1220/锚点边距 120 都从这里取,横版返回值与原版常量逐一相等(零回归),
 * 竖版换成安全区口径:
 *   - edge 锚点离边:横 120 → 竖 80(与 hud.css 的竖屏锚点覆盖一致)
 *   - maxRightX 左锚卡右缘上限:横 700(人脸线)→ 竖 990(安全区右缘)
 *   - minLeftX 右锚卡左缘下限:横 1220(人脸线)→ 竖 70(安全区左缘)
 *   - topEdge 顶部锚点 y:横 96 → 竖 300(安全区顶 275 之下、章节条之下)
 * 渲染时现读(不要在模块顶层缓存):STAGE 由 setStage 原地改值,读晚了才是新画布。
 */
export interface StageGeom {
  sw: number;
  sh: number;
  vertical: boolean;
  edge: number;
  maxRightX: number;
  minLeftX: number;
  topEdge: number;
}

export function stageGeom(): StageGeom {
  const vertical = STAGE.h > STAGE.w;
  return vertical
    ? { sw: STAGE.w, sh: STAGE.h, vertical, edge: 80, maxRightX: 990, minLeftX: 70, topEdge: 300 }
    : { sw: STAGE.w, sh: STAGE.h, vertical, edge: 120, maxRightX: 700, minLeftX: 1220, topEdge: 96 };
}

export const SAFE_ZONE_916 = { x: 70, y: 275, w: 990 - 70, h: 1470 - 275 };
