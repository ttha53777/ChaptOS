/**
 * The things you can add, drawn as the small paper objects they'd be: an ink outline, a
 * pastel fill, a slight tilt. Used where a choice is offered or carried (Create's slips,
 * the heading of the form it opens, the card that flies home); lists and bars keep the
 * line icons (~/icons/Icon).
 *
 * Like sticky notes they stay light paper with dark ink in both themes. Drawn on 40 × 40.
 */
import type { ReactNode } from "react";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";
import { alpha, type Palette, type Tone } from "~/theme/palette";
import { useTheme } from "~/theme/PaperProvider";

const pen = (c: Palette, tone: Tone) => {
  const ink = c.note.ink, fill = c.note.fill[tone], print = c.note.print[tone];
  return {
    /** outline only · paper · pastel · printed ink */
    o: {}, p: { fill: c.thermal.paper }, f: { fill }, d: { fill: print, stroke: "none" },
    /** a pin's head · a marked tick · a firmer line · faint writing · stitching · a perforation · days · a shine */
    r: { fill: c.note.print.peach },
    m: { stroke: print, strokeWidth: 2.7 },
    c: { strokeWidth: 1.9 },
    l: { strokeOpacity: 0.5 },
    s: { strokeOpacity: 0.45, strokeDasharray: "1.5 3" },
    ds: { strokeDasharray: "0.1 3.2", strokeWidth: 1.9 },
    dot: { strokeWidth: 2.8, strokeOpacity: 0.38 },
    hi: { stroke: alpha(c.thermal.paper, 0.8), strokeWidth: 1.5 },
    root: { stroke: ink, strokeWidth: 1.7, strokeLinecap: "round", strokeLinejoin: "round", fill: "none" },
  } as const;
};
type Pen = ReturnType<typeof pen>;

export type ArtName = "event" | "task" | "note" | "ig" | "expense" | "revenue" | "reimburse" | "excuse" | "checkin";

const ART: Record<ArtName, (s: Pen) => ReactNode> = {
  event: s => (
    <>
      <G transform="rotate(-4 20 20)">
        <Rect {...s.p} x="6" y="8" width="28" height="27" rx="5" />
        <Path {...s.f} d="M6 16.5V13a5 5 0 0 1 5-5h18a5 5 0 0 1 5 5v3.5Z" />
        <Path {...s.o} d="M14 4.8v6M26 4.8v6" />
        <Path {...s.dot} d="M12.5 22.3h.01M20 22.3h.01M12.5 29h.01" />
        <Rect {...s.d} x="23" y="24.6" width="7" height="6.6" rx="2" />
      </G>
    </>
  ),
  task: s => (
    <>
      <G transform="rotate(4 20 20)">
        <Path {...s.f} d="M7 9a4 4 0 0 1 4-4h18a4 4 0 0 1 4 4v18.5L25.5 35H11a4 4 0 0 1-4-4Z" />
        <Path {...s.p} d="M33 27.5h-4.5a3 3 0 0 0-3 3V35Z" />
        <Rect {...s.p} x="11" y="11" width="9.5" height="9.5" rx="2.6" />
        <Path {...s.m} d="m13.2 15.4 2.7 2.8 6.6-8.4" />
        <Path {...s.l} d="M25 16h4M12 26h9.5" />
      </G>
    </>
  ),
  note: s => (
    <>
      <G transform="rotate(-5 20 22)">
        <Path {...s.f} d="M6 13.5A2.5 2.5 0 0 1 8.5 11h23a2.5 2.5 0 0 1 2.5 2.5V28l-7.5 7.5h-18A2.5 2.5 0 0 1 6 33Z" />
        <Path {...s.p} d="M34 28h-5a2.5 2.5 0 0 0-2.5 2.5v5Z" />
        <Path {...s.l} d="M12 23h15M12 28.5h9" />
      </G>
      <Path {...s.o} d="m20 12 -2.3 6.3" />
      <Circle {...s.r} cx="21" cy="8.8" r="5.3" />
      <Path {...s.hi} d="M18.7 7.6c.4-1 1.2-1.6 2.2-1.7" />
    </>
  ),
  ig: s => (
    <>
      <G transform="rotate(5 20 20)">
        <Rect {...s.p} x="6.5" y="4.5" width="27" height="31" rx="3.5" />
        <Rect {...s.f} x="10.5" y="8.5" width="19" height="16.5" rx="1.8" />
        <Circle {...s.d} cx="24.8" cy="13.3" r="2.2" />
        <Path {...s.o} d="m11 23.5 5.2-6.2 4 4.3 2.6-2.4 6.2 5" />
        <Path {...s.d} d="M20 33.3c-2.3-1.3-3.5-2.5-3.5-3.9 0-2 2.5-2.3 3.5-.6 1-1.7 3.5-1.4 3.5.6 0 1.4-1.2 2.6-3.5 3.9Z" />
      </G>
    </>
  ),
  expense: s => (
    <>
      <G transform="rotate(-8 20 14)">
        <Rect {...s.p} x="9" y="4.5" width="21" height="17" rx="2.5" />
        <Circle {...s.o} cx="19.5" cy="10.5" r="2.6" />
      </G>
      <Path {...s.f} d="M4.5 18a4 4 0 0 1 4-4h23a4 4 0 0 1 4 4v13a4 4 0 0 1-4 4h-23a4 4 0 0 1-4-4Z" />
      <Path {...s.s} d="M8.5 18.3h15" />
      <Path {...s.p} d="M35.5 20.8h-7a3.7 3.7 0 0 0 0 7.4h7Z" />
      <Circle {...s.d} cx="28.8" cy="24.5" r="1.5" />
    </>
  ),
  revenue: s => (
    <>
      <Path {...s.f} d="M4.5 28v4c0 2.2 4.7 4 10.5 4s10.5-1.8 10.5-4v-4" />
      <Path {...s.f} d="M4.5 22.5v5.3c0 2.2 4.7 4 10.5 4s10.5-1.8 10.5-4v-5.3" />
      <Ellipse {...s.p} cx="15" cy="22.5" rx="10.5" ry="4.2" />
      <Circle {...s.f} cx="26.5" cy="12" r="8.6" />
      <Path {...s.c} d="M29.3 9.6c-1-1.7-5.5-1.5-5.4.7.1 2.5 5.5 1.3 5.5 3.9 0 2.3-4.7 2.4-5.8.4M26.5 6.7v10.6" />
    </>
  ),
  reimburse: s => (
    <>
      <G transform="rotate(-4 18 20)">
        <Path {...s.p} d="M6 7a3 3 0 0 1 3-3h16a3 3 0 0 1 3 3v28l-3.7-2.7L20.7 35 17 32.3 13.3 35l-3.6-2.7L6 35Z" />
        <Path {...s.l} d="M11 10.5h12M11 16h8M11 21.5h5" />
      </G>
      <Circle {...s.f} cx="27.5" cy="26" r="8.3" />
      <Path {...s.c} d="M31.6 28.8c.3-3.4-1.9-4.8-7-4.5m0 0 2.9-2.8m-2.9 2.8 2.9 2.8" />
    </>
  ),
  excuse: s => (
    <>
      <G transform="rotate(-4 18 20)">
        <Path {...s.f} d="M6 8.5a4 4 0 0 1 4-4h17a4 4 0 0 1 4 4V31a4 4 0 0 1-4 4H10a4 4 0 0 1-4-4Z" />
        <Path {...s.l} d="M11.5 11.5h14M11.5 17h11M11.5 22.5h6" />
      </G>
      <Path {...s.p} d="m18.8 34.3 1.2-5.5L32 16.6a2.9 2.9 0 0 1 4.2 4.1L24.2 33Z" />
      <Path {...s.o} d="m29.5 19.2 4.2 4.1" />
      <Path {...s.d} d="m18.8 34.3.6-2.9 2.3 2.2Z" />
    </>
  ),
  checkin: s => (
    <>
      <G transform="rotate(-8 20 20)">
        <Path {...s.f} d="M4 13.5a3 3 0 0 1 3-3h26a3 3 0 0 1 3 3v3a3.6 3.6 0 0 0 0 7v3a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3v-3a3.6 3.6 0 0 0 0-7Z" />
        <Path {...s.ds} d="M27.5 13.5v13" />
        <Path {...s.m} d="m11 20.3 3.6 3.7 7-8.3" />
      </G>
    </>
  ),
};

export function PaperArt({ name, tone, size = 40 }: { name: ArtName; tone: Tone; size?: number }) {
  const { c } = useTheme();
  const s = pen(c, tone);
  return (
    <Svg width={size} height={size} viewBox="0 0 40 40" style={{ overflow: "visible" }}>
      <G {...s.root}>{ART[name](s)}</G>
    </Svg>
  );
}
