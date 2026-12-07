import type { Box, CardLayout } from "../overlay/placement";

export type LayoutSelection = { id: string | null; layout: CardLayout | undefined };

// DOM transforms produced <0.0004 stage-pixel jitter in the failing fixture.
// 0.01 stage pixel absorbs that noise while bounding the displayed box error.
const POSITION_EPSILON = 0.01;
// Scale/fit are dimensionless, so do not use the position tolerance for them.
const SCALE_EPSILON = 0.000001;
const near = (a: number, b: number, tolerance: number) =>
  a === b || (Number.isFinite(a) && Number.isFinite(b) && Math.abs(a - b) <= tolerance);
const sameBox = (a: Box, b: Box) =>
  near(a.x, b.x, POSITION_EPSILON) && near(a.y, b.y, POSITION_EPSILON) &&
  near(a.w, b.w, POSITION_EPSILON) && near(a.h, b.h, POSITION_EPSILON);

export function sameLayoutSelection(previous: LayoutSelection, next: LayoutSelection): boolean {
  if (previous.id !== next.id) return false;
  const a = previous.layout, b = next.layout;
  if (!a || !b) return a === b;
  if (!sameBox(a.box, b.box) || !near(a.scale, b.scale, SCALE_EPSILON)) return false;
  const ag = a.group, bg = b.group;
  if (!ag || !bg) return ag === bg;
  return ag.name === bg.name && ag.visibleCount === bg.visibleCount &&
    ag.order.length === bg.order.length && ag.order.every((id, index) => id === bg.order[index]) &&
    sameBox(ag.box, bg.box) &&
    near(ag.frame.x, bg.frame.x, POSITION_EPSILON) &&
    near(ag.frame.y, bg.frame.y, POSITION_EPSILON) &&
    near(ag.frame.fit, bg.frame.fit, SCALE_EPSILON);
}
