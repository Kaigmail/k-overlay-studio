/** Card defaults are stored in params, so an explicit pick needs its own marker. */
export function localTextColor(
  params: Record<string, unknown>,
  defaults: Record<string, unknown>,
  globalColor?: string,
  globalRevision = 0,
): string | undefined {
  const key = typeof params.textColor === "string" ? "textColor" : "color";
  const color = params[key];
  if (typeof color !== "string" || !/^#[0-9a-fA-F]{3,8}$/.test(color)) return undefined;
  if (typeof defaults[key] !== "string") return undefined;
  if (params.__localTextColor !== true && !params.__textColorRev && color === defaults[key]) return undefined;
  const localRevision = Number(params.__textColorRev) || 0;
  return globalColor && globalRevision > localRevision ? undefined : color;
}
