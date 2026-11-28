/** Null means legacy cps-only mode. Explicit times must cover every line, in order. */
export function timedTerminalLines(raw: string[], times: string | undefined, seconds: number, cps: number): string[] | null {
  if (!times?.trim()) return null;
  const ts = times.split('|').map(s => s.trim() ? Number(s) : NaN);
  if (ts.length !== raw.length || ts.some((t, i) => !Number.isFinite(t) || t < 0 || (i > 0 && t < ts[i - 1]))) return null;
  return raw.flatMap((line, i) => seconds < ts[i] ? [] : [Array.from(line).slice(0, Math.max(0, Math.floor((seconds - ts[i]) * cps + 1e-8))).join('')]);
}
