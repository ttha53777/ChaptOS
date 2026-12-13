import { Easing } from "remotion";

// Every helper is a pure function of t (seconds). No state, no Math.random.

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;
export const prog = (t: number, t0: number, dur: number) => clamp((t - t0) / dur);

// The app's spring: cubic-bezier(.16,.9,.3,1.02) — a touch of overshoot.
const springCurve = Easing.bezier(0.16, 0.9, 0.3, 1.02);
const outCurve = Easing.bezier(0.22, 0.72, 0.24, 1);
export const spring = (u: number) => springCurve(clamp(u));
export const easeOut = (u: number) => outCurve(clamp(u));
export const easeInOut = (u: number) => Easing.inOut(Easing.cubic)(clamp(u));

/** A thing landing: 0 before t0, overshoots slightly, 1 when settled. */
export const land = (t: number, t0: number, dur = 0.35) => (t < t0 ? 0 : spring((t - t0) / dur));

/** Landing transform: drops from `rise` px above, shadow long → tight. */
export const landStyle = (t: number, t0: number, rise = 40, dur = 0.35) => {
  const u = land(t, t0, dur);
  const lift = (1 - u) * rise;
  return {
    opacity: t < t0 ? 0 : 1,
    transform: `translateY(${-lift}px)`,
    shadow: 3 + (1 - clamp(u)) * 14,
  };
};

/** Rubber stamp: scale 1.6 → 1 over 4 frames at 60 fps. */
export const stampScale = (t: number, t0: number) => (t < t0 ? 0 : lerp(1.6, 1, easeOut((t - t0) / (4 / 60))));
/** Camera kick after a stamp: a damped 6 px jolt. */
export const kick = (t: number, t0: number) => (t < t0 ? 0 : 6 * Math.exp(-(t - t0) * 14) * Math.cos((t - t0) * 40));

export const inWin = (t: number, a: number, b: number) => t >= a && t < b;

export function mulberry32(a: number) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}

/** Characters of `s` typed at `cps` from t0, optionally deleted from tDel. */
export const typed = (t: number, s: string, t0: number, cps = 18, tDel?: number, dps = 60) => {
  if (t < t0) return "";
  let n = Math.min(s.length, Math.floor((t - t0) * cps));
  if (tDel !== undefined && t >= tDel) n = Math.max(0, n - Math.floor((t - tDel) * dps));
  return s.slice(0, n);
};
