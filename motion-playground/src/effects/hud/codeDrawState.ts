const clamp = (n: number) => Math.max(0, Math.min(1, n));
/** Continuous drawing gesture; independent of wall-clock time and seek order. */
export function codeDrawState(elapsed: number, startAt = 1.234, drawMs = 1150) {
  const p = clamp((elapsed - startAt) / Math.max(0.1, drawMs / 1000));
  return {enter:clamp(elapsed/.2),sun:clamp(p/.35),mountain:clamp((p-.28)/.44),fill:clamp((p-.70)/.30),progress:p};
}
