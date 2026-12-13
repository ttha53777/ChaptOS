// Motion kit: every value is a pure function of the frame.
import { spring } from "remotion";

export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const prog = (f: number, a: number, b: number) => (b === a ? (f >= b ? 1 : 0) : clamp((f - a) / (b - a)));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export const E = {
  outQuint: (x: number) => 1 - Math.pow(1 - x, 5),
  outQuart: (x: number) => 1 - Math.pow(1 - x, 4),
  outCubic: (x: number) => 1 - Math.pow(1 - x, 3),
  inCubic: (x: number) => x * x * x,
  inQuart: (x: number) => x * x * x * x,
  inOutCubic: (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  inOutQuint: (x: number) => (x < 0.5 ? 16 * x ** 5 : 1 - Math.pow(-2 * x + 2, 5) / 2),
  inOutSine: (x: number) => -(Math.cos(Math.PI * x) - 1) / 2,
  outBack: (x: number, c = 1.7) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2)),
};

/** The brand settle: matches the product's cubic-bezier(.16,.9,.3,1.02). */
export const settle = (f: number, start: number, stiffness = 140, damping = 18) =>
  spring({ frame: f - start, fps: 60, config: { damping, stiffness, mass: 1 } });

/** A softer, slower settle for big objects. */
export const glide = (f: number, start: number) =>
  spring({ frame: f - start, fps: 60, config: { damping: 26, stiffness: 90, mass: 1 } });

export const hex2rgb = (h: string) => {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export const mixColor = (a: string, b: string, t: number) => {
  const A = hex2rgb(a), B = hex2rgb(b);
  return `rgb(${Math.round(lerp(A[0], B[0], t))},${Math.round(lerp(A[1], B[1], t))},${Math.round(lerp(A[2], B[2], t))})`;
};

/** Caret visibility: solid while keys are landing, then a 32-frame blink. */
export const caretOn = (f: number, lastKeyF: number | null, phase = 0) => {
  if (lastKeyF !== null && f - lastKeyF < 18) return true;
  return Math.floor((f + phase) / 16) % 2 === 0;
};
