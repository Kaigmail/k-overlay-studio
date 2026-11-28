/** Numerical history only: no browser frames or screenshots are replayed. */
export function chapterFrameCalculator(starts: number[], end: number | undefined, start: number, fps: number, fill: boolean) {
  if (!Number.isFinite(fps) || fps <= 0 || !Number.isFinite(start) || !starts.length ||
      starts.some(value => !Number.isFinite(value)) || (end !== undefined && !Number.isFinite(end)))
    throw new Error("章节帧时钟参数无效");
  // Match the published t >= start - 0.05 comparison, including floating boundaries.
  let first = Math.max(0, Math.ceil((start - 0.05) * fps));
  if (!Number.isSafeInteger(first)) throw new Error("章节起点超出可渲染范围");
  while (first / fps < start - 0.05) first++;
  while (first > 0 && (first - 1) / fps >= start - 0.05) first--;
  const values: number[] = [];
  let previousActive = -1;
  return (frame: number) => {
    for (let index = first + values.length; index <= frame; index++) {
      const time = index / fps;
      let active = 0;
      for (let i = 0; i < starts.length; i++) if (time >= starts[i]) active = i;
      const cs = starts[active], ce = starts[active + 1] ?? end ?? cs + 30;
      const pct = Math.min(1, Math.max(0, (time - cs) / Math.max(ce - cs, 0.1)));
      const target = fill ? (active + pct) / starts.length * 100 : pct * 100;
      const previous = values.at(-1);
      const value = previous === undefined || (!fill && active !== previousActive)
        ? target : previous + (target - previous) * Math.min(1, 1000 / fps / 300);
      values.push(value);
      previousActive = active;
    }
    return { width: values[frame - first] ?? 0, entryMs: (frame - first) / fps * 1000 };
  };
}
