/**
 * Convert a `#rrggbb` color to an `rgba()` string.
 *
 * OverlayPlugin's CEF 95 does not support `color-mix()`, and job colors are
 * stored as plain hex values, so alpha blending happens in JS at render time.
 * Non-hex inputs are returned unchanged so the caller still gets valid CSS.
 */
export function hexToRgba(color: string, alpha: number): string {
  const match = /^#([0-9a-f]{6})$/i.exec(color.trim());
  if (!match?.[1]) return color;

  const value = Number.parseInt(match[1], 16);
  const red = (value >> 16) & 0xff;
  const green = (value >> 8) & 0xff;
  const blue = value & 0xff;

  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}
