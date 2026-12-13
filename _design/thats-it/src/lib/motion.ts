// Motion kit. Every value is a pure function of the frame — no state between frames.
import { spring } from "remotion";
import { mulberry32 } from "./timeline.js";

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const prog = (f: number, a: number, b: number) => (b === a ? (f >= b ? 1 : 0) : clamp((f - a) / (b - a)));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export const E = {
  outQuint: (x: number) => 1 - Math.pow(1 - x, 5),
  outQuart: (x: number) => 1 - Math.pow(1 - x, 4),
  outCubic: (x: number) => 1 - Math.pow(1 - x, 3),
  inCubic: (x: number) => x * x * x,
  inQuad: (x: number) => x * x,
  inQuart: (x: number) => x * x * x * x,
  inOutCubic: (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  inOutQuint: (x: number) => (x < 0.5 ? 16 * x ** 5 : 1 - Math.pow(-2 * x + 2, 5) / 2),
  inOutSine: (x: number) => -(Math.cos(Math.PI * x) - 1) / 2,
  outBack: (x: number, c = 1.7) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2)),
  inBack: (x: number, c = 1.7) => (c + 1) * x * x * x - c * x * x,
};

/** Springs, keyed on the product's own settle (cubic-bezier(.16,.9,.3,1.02)). */
export const sp = (f: number, start: number, cfg: { k?: number; d?: number; m?: number } = {}) =>
  spring({ frame: f - start, fps: 60, config: { stiffness: cfg.k ?? 170, damping: cfg.d ?? 16, mass: cfg.m ?? 1 } });
/** Snappy pop with overshoot. */
export const pop = (f: number, start: number) => sp(f, start, { k: 260, d: 13 });
/** Soft, heavy settle for big things. */
export const glide = (f: number, start: number) => sp(f, start, { k: 90, d: 22 });
/** Bouncy, for characters. */
export const boing = (f: number, start: number) => sp(f, start, { k: 220, d: 9 });

/** A damped oscillation that starts at `start`: impact wobble, ringing lines. */
export const wobble = (f: number, start: number, freq = 0.32, decay = 0.07) => {
  const t = f - start;
  if (t < 0) return 0;
  return Math.sin(t * freq) * Math.exp(-t * decay);
};

// ---------- seeded noise ----------
const hash = (n: number) => {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
};
/** Smooth 1D value noise in [-1, 1]. */
export const noise1 = (seed: number, t: number) => {
  const i = Math.floor(t), fr = t - i;
  const a = hash(i + seed * 1013), b = hash(i + 1 + seed * 1013);
  const u = fr * fr * (3 - 2 * fr);
  return (a + (b - a) * u) * 2 - 1;
};
/** Stable per-index random in [0,1). */
export const rnd = (seed: number, i = 0) => hash(seed * 7919 + i * 104729 + 0.5);

/** "Boil": hand-drawn line jitter that changes on threes (20 fps), like re-inked cels. */
export const boilFrame = (f: number) => Math.floor(f / 3);
export const boil = (f: number, seed: number, i: number, amp = 1) => (rnd(seed + boilFrame(f) * 31, i) - 0.5) * 2 * amp;

export { mulberry32 };

export const hex2rgb = (h: string) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export const mixColor = (a: string, b: string, t: number) => {
  const A = hex2rgb(a), Bc = hex2rgb(b);
  return `rgb(${Math.round(lerp(A[0], Bc[0], t))},${Math.round(lerp(A[1], Bc[1], t))},${Math.round(lerp(A[2], Bc[2], t))})`;
};

/** Caret: solid while keys land, then blinks. */
export const caretOn = (f: number, lastKeyF: number | null) => {
  if (lastKeyF !== null && f - lastKeyF < 20) return true;
  return Math.floor(f / 18) % 2 === 0;
};

/** Smooth polyline -> SVG path (Catmull-Rom to cubic Bézier). */
export function smoothPath(pts: [number, number][], closed = false): string {
  if (pts.length < 2) return "";
  const p = closed ? [pts[pts.length - 1], ...pts, pts[0], pts[1]] : [pts[0], ...pts, pts[pts.length - 1]];
  let d = `M${p[1][0].toFixed(1)} ${p[1][1].toFixed(1)}`;
  for (let i = 1; i < p.length - 2; i++) {
    const [x0, y0] = p[i - 1], [x1, y1] = p[i], [x2, y2] = p[i + 1], [x3, y3] = p[i + 2];
    const c1x = x1 + (x2 - x0) / 6, c1y = y1 + (y2 - y0) / 6;
    const c2x = x2 - (x3 - x1) / 6, c2y = y2 - (y3 - y1) / 6;
    d += ` C${c1x.toFixed(1)} ${c1y.toFixed(1)} ${c2x.toFixed(1)} ${c2y.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
  }
  return closed ? d + "Z" : d;
}

/** A wobbly hand-drawn closed blob around a centre (boiled). */
export function blobPath(cx: number, cy: number, rx: number, ry: number, f: number, seed: number, amp = 1.4, n = 18): string {
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const j = 1 + (rnd(seed, i) - 0.5) * 0.03;
    pts.push([cx + Math.cos(a) * rx * j + boil(f, seed, i * 2, amp), cy + Math.sin(a) * ry * j + boil(f, seed, i * 2 + 1, amp)]);
  }
  return smoothPath(pts, true);
}

/** Bezier point helper. */
export const qbez = (a: [number, number], c: [number, number], b: [number, number], t: number): [number, number] => [
  (1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0],
  (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1],
];
export const cbez = (a: [number, number], c1: [number, number], c2: [number, number], b: [number, number], t: number): [number, number] => {
  const u = 1 - t;
  return [
    u * u * u * a[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * b[0],
    u * u * u * a[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * b[1],
  ];
};

/** Hop arc between two points: returns [x, y] with a parabolic lift. */
export const arc = (a: [number, number], b: [number, number], t: number, lift: number): [number, number] => [
  lerp(a[0], b[0], t),
  lerp(a[1], b[1], t) - Math.sin(Math.PI * t) * lift,
];
