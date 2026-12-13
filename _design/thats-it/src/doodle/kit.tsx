// Shared doodle-world pieces: the app's icons, the pointer, pen strokes that draw on, handwriting,
// click ticks, sparkles, and the "thinking dots" that carry answers onto the charter.
import React from "react";
import { C, F } from "../lib/theme";
import { E, blobPath, boil, cbez, clamp, lerp, prog, rnd, smoothPath } from "../lib/motion";

type P = [number, number];

export const Ic: React.FC<{ name: string; style?: React.CSSProperties; className?: string }> = ({ name, style, className }) => (
  <svg className={className ?? "ic"} style={style} aria-hidden="true"><use href={`#pp-${name}`} /></svg>
);

/** Absolutely-placed app UI, authored at app size and scaled as one object. */
export const Place: React.FC<{
  x: number; y: number; s: number; rot?: number; o?: number; origin?: string; w?: number; z?: number; children: React.ReactNode; style?: React.CSSProperties;
}> = ({ x, y, s, rot = 0, o = 1, origin = "0 0", w, z, children, style }) => (
  <div className="ui" style={{ position: "absolute", left: 0, top: 0, width: w, transformOrigin: origin, opacity: o, zIndex: z,
    transform: `translate(${x}px, ${y}px) scale(${s}) rotate(${rot}deg)`, ...style }}>
    {children}
  </div>
);

/** A pen stroke that draws on from 0..1, re-inked on threes. */
export const Stroke: React.FC<{ d: string; p: number; w?: number; color?: string; cap?: "round" | "butt"; o?: number; dash?: string }> = ({ d, p, w = 6, color = C.ink, cap = "round", o = 1, dash }) => {
  if (p <= 0) return null;
  return (
    <path d={d} fill="none" stroke={color} strokeWidth={w} strokeLinecap={cap} strokeLinejoin="round" opacity={o}
      pathLength={1} strokeDasharray={dash ?? "1 1"} strokeDashoffset={dash ? 0 : 1 - clamp(p)} />
  );
};

/** A hand-drawn ellipse around a box (the "circled it with a pen" mark). Two loops, overshooting. */
export function scribbleCircle(cx: number, cy: number, rx: number, ry: number, f: number, seed: number): string {
  const pts: P[] = [];
  const n = 40;
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const a = -2.2 + t * Math.PI * 2 * 1.12;
    const wob = 1 + (rnd(seed, i) - 0.5) * 0.04 + t * 0.05;
    pts.push([cx + Math.cos(a) * rx * wob + boil(f, seed, i, 1.2), cy + Math.sin(a) * ry * wob + boil(f, seed, i + 99, 1.2)]);
  }
  return smoothPath(pts);
}

/** The pointer: a hand-drawn arrow with press squish and a ring of ink ticks on click. */
export const Cursor: React.FC<{ f: number; x: number; y: number; press?: number | null; o?: number; s?: number; grab?: boolean }> = ({ f, x, y, press = null, o = 1, s = 1, grab = false }) => {
  const dt = press === null ? 999 : f - press;
  const squish = dt >= 0 && dt < 14 ? 1 - 0.16 * Math.sin((dt / 14) * Math.PI) : 1;
  const ring = dt >= 0 && dt < 18 ? dt / 18 : -1;
  const j = (i: number) => boil(f, 404, i, 0.8);
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`} opacity={o}>
      {ring >= 0 && (
        <g>
          {Array.from({ length: 7 }, (_, i) => {
            const a = (i / 7) * Math.PI * 2 - 1.2;
            const r0 = 26 + E.outCubic(ring) * 30, r1 = r0 + 18 * (1 - ring);
            return <line key={i} x1={Math.cos(a) * r0} y1={Math.sin(a) * r0} x2={Math.cos(a) * r1} y2={Math.sin(a) * r1} stroke={C.ink} strokeWidth={5} strokeLinecap="round" opacity={1 - ring} />;
          })}
        </g>
      )}
      <g transform={`scale(${squish}) rotate(-8)`}>
        {grab ? (
          <path d={`M-6 -2 C-8 -20 6 -22 8 -10 C10 -24 24 -22 24 -8 C26 -20 40 -16 38 -2 C46 -6 52 4 46 16 C40 34 30 42 14 42 C-4 42 -14 30 -16 16 C-18 6 -10 0 -6 -2Z`}
            fill={C.card} stroke={C.ink} strokeWidth={5} strokeLinejoin="round" />
        ) : (
          <path d={`M${0 + j(1)} ${0 + j(2)} L${2 + j(3)} 62 L17 48 L29 74 L40 69 L28 43 L48 42 Z`} fill={C.card} stroke={C.ink} strokeWidth={5.5} strokeLinejoin="round" />
        )}
      </g>
    </g>
  );
};

/** Handwriting (Caveat) revealed left-to-right by a pen, with the nib riding the edge. */
export const HandText: React.FC<{ f: number; text: string; x: number; y: number; size: number; start: number; dur: number; color?: string; rot?: number; anchor?: "start" | "middle"; w?: number }> = ({ f, text, x, y, size, start, dur, color = C.ink, rot = 0, anchor = "start", w }) => {
  const p = E.inOutSine(prog(f, start, start + dur));
  if (p <= 0) return null;
  const width = w ?? text.length * size * 0.42;
  const x0 = anchor === "middle" ? -width / 2 : 0;
  const id = `ht-${start}-${Math.round(x)}`;
  return (
    <g transform={`translate(${x} ${y}) rotate(${rot})`}>
      <defs>
        <clipPath id={id}><rect x={x0 - 20} y={-size * 1.2} width={(width + 40) * p} height={size * 1.8} /></clipPath>
      </defs>
      <text x={0} y={0} textAnchor={anchor} clipPath={`url(#${id})`} style={{ font: `600 ${size}px ${F.hand}`, fill: color }}>{text}</text>
    </g>
  );
};

/** Four-point sparkle (the app's spark glyph, drawn as a doodle). */
export const Spark: React.FC<{ x: number; y: number; r: number; p: number; color?: string; rot?: number }> = ({ x, y, r, p, color = C.butterInk, rot = 0 }) => {
  if (p <= 0 || p >= 1) return null;
  const k = Math.sin(p * Math.PI);
  const rr = r * (0.4 + 0.6 * E.outBack(Math.min(1, p * 1.8)));
  return (
    <path transform={`translate(${x} ${y}) rotate(${rot + p * 40}) scale(${rr / 12})`} opacity={k}
      d="M0 -12 C1 -4 4 -1 12 0 C4 1 1 4 0 12 C-1 4 -4 1 -12 0 C-4 -1 -1 -4 0 -12Z" fill={color} />
  );
};

/** Thinking dots that leave a source, flock along a curve, and pour into a target. */
export const Dots: React.FC<{ f: number; start: number; from: P; to: P; n?: number; seed?: number; dur?: number; color?: string; color2?: string; bend?: number; size?: number }> = ({
  f, start, from, to, n = 14, seed = 1, dur = 26, color = C.ink, color2, bend = 120, size = 9,
}) => {
  if (f < start || f > start + dur + n * 1.4 + 4) return null;
  const mx = (from[0] + to[0]) / 2, my = (from[1] + to[1]) / 2;
  const nx = -(to[1] - from[1]), ny = to[0] - from[0];
  const nl = Math.hypot(nx, ny) || 1;
  return (
    <g>
      {Array.from({ length: n }, (_, i) => {
        const t0 = start + i * 1.3;
        const t = (f - t0) / dur;
        if (t <= 0 || t >= 1) return null;
        const e = E.inOutCubic(t);
        const off = bend * (0.6 + rnd(seed, i) * 0.8) * (rnd(seed, i + 50) > 0.5 ? 1 : -0.5);
        const c1: P = [lerp(from[0], mx, 0.6) + (nx / nl) * off, lerp(from[1], my, 0.6) + (ny / nl) * off];
        const c2: P = [lerp(mx, to[0], 0.4) + (nx / nl) * off * 0.4, lerp(my, to[1], 0.4) + (ny / nl) * off * 0.4];
        const [px, py] = cbez(from, c1, c2, to, e);
        const wob = Math.sin((f + i * 7) * 0.4) * 3 * (1 - e);
        const r = size * (0.5 + rnd(seed, i + 9) * 0.7) * (t < 0.15 ? t / 0.15 : t > 0.85 ? (1 - t) / 0.15 : 1);
        return <circle key={i} cx={px + wob} cy={py - wob} r={Math.max(0, r)} fill={color2 && i % 3 === 0 ? color2 : color} />;
      })}
    </g>
  );
};

/** Hand-drawn wobbly rectangle outline path (for doodle cards). */
export function wobblyRect(x: number, y: number, w: number, h: number, r: number, f: number, seed: number, amp = 1.2): string {
  const pts: P[] = [];
  const corner = (cx: number, cy: number, a0: number) => {
    for (let k = 0; k <= 3; k++) {
      const a = a0 + (k / 3) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
  };
  corner(x + w - r, y + r, -Math.PI / 2);
  corner(x + w - r, y + h - r, 0);
  corner(x + r, y + h - r, Math.PI / 2);
  corner(x + r, y + r, Math.PI);
  return smoothPath(pts.map((q, i) => [q[0] + boil(f, seed, i, amp), q[1] + boil(f, seed, i + 40, amp)] as P), true);
}

export { blobPath };
