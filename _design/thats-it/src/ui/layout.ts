// Flex-wrap layout done by hand (so dots, the pointer and doodles know where chips are).
import { F, measure } from "../lib/theme";

export type Box = { x: number; y: number; w: number; h: number };

export function flow(widths: number[], maxW: number, gap: number, rowH: number, rowGap = gap): Box[] {
  const out: Box[] = [];
  let x = 0, y = 0;
  for (const w of widths) {
    if (x > 0 && x + w > maxW) { x = 0; y += rowH + rowGap; }
    out.push({ x, y, w, h: rowH });
    x += w + gap;
  }
  return out;
}

/** .opt chip width at app size. */
export const optW = (t: string, extra = 0) => measure(t, "Inter", 0.86 * 16, 600) + 28 + 3 + extra;
/** charter .chip (with icon) width. */
export const chipW = (t: string) => measure(t, "Inter", 0.76 * 16, 550) + 20 + 3 + 12 + 5;
export const OPT_H = 0.86 * 16 * 1.55 + 16 + 3;
export const CHIP_H = 0.76 * 16 * 1.55 + 6 + 3;
export { F };
