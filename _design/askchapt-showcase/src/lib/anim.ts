import { Easing, interpolate, spring } from "remotion";
import { EASE } from "../config/theme";
import { FPS } from "../config/timing";

// Every helper here is a pure function of time. There is no state and no Math.random.

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, u: number) => a + (b - a) * u;

const springCurve = Easing.bezier(...EASE.spring);
const outCurve = Easing.bezier(...EASE.out);
const inOutCurve = Easing.bezier(0.65, 0, 0.35, 1);
const inCurve = Easing.bezier(0.55, 0, 0.75, 0.2);

export const eSpring = (u: number) => springCurve(clamp(u));
export const eOut = (u: number) => outCurve(clamp(u));
export const eInOut = (u: number) => inOutCurve(clamp(u));
export const eIn = (u: number) => inCurve(clamp(u));

/** 0→1 progress of [t0, t0+dur]. */
export const prog = (t: number, t0: number, dur: number) => clamp((t - t0) / Math.max(dur, 1e-6));

/** Map t through keyframes with an easing (interpolate + clamp). */
export const at = (t: number, input: number[], output: number[], easing: (u: number) => number = eInOut) =>
  interpolate(t, input, output, { easing, extrapolateLeft: "clamp", extrapolateRight: "clamp" });

/**
 * A physical spring started at t0 (seconds). Returns 0 before t0. It can
 * overshoot past 1 a little, depending on damping.
 */
export const springAt = (t: number, t0: number, cfg: { damping?: number; stiffness?: number; mass?: number } = {}) => {
  if (t < t0) return 0;
  // spring() simulates frame by frame, so cap the elapsed time. Every spring in the
  // film has settled long before 6s, and ThreadView measures blocks at t = 1e6.
  return spring({
    frame: Math.min(t - t0, 6) * FPS,
    fps: FPS,
    config: { damping: cfg.damping ?? 18, stiffness: cfg.stiffness ?? 170, mass: cfg.mass ?? 1 },
  });
};

/** Deterministic PRNG: the same seed always gives the same sequence. */
export function rng(seed: number) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
const hash = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h;
};

/**
 * Human typing: a key time for every character. It's uneven, with short
 * bursts inside words and small hesitations after spaces and punctuation. The
 * times are normalised so the whole prompt takes exactly text.length / cps
 * seconds, which means timing.ts can predict where it ends.
 */
export function keyTimes(text: string, cps: number): number[] {
  const r = rng(hash(text));
  const w: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const prev = text[i - 1] ?? "";
    let g = 0.65 + r() * 0.7; // ±35% per key
    if (prev === " ") g *= 1.35; // reaching for the next word
    if (/[,.?!]/.test(prev)) g *= 1.9; // a beat after punctuation
    if (/[A-Z']/.test(text[i])) g *= 1.2; // shift / apostrophe
    if (i > 0 && text[i] === prev) g *= 0.7; // double letters roll
    w.push(g);
  }
  const total = w.reduce((a, b) => a + b, 0);
  const dur = text.length / cps;
  const out: number[] = [];
  let acc = 0;
  for (const g of w) {
    acc += g;
    out.push((acc / total) * dur);
  }
  return out;
}

/** How many characters are typed `t - t0` seconds in. */
export function typedCount(text: string, cps: number, t: number, t0: number): number {
  if (t < t0) return 0;
  const k = keyTimes(text, cps);
  let n = 0;
  while (n < k.length && k[n] <= t - t0) n++;
  return n;
}

/** The key times as absolute seconds, so the sound cue sheet can place every click. */
export const keyTimesAbs = (text: string, cps: number, t0: number) => keyTimes(text, cps).map((k) => t0 + k);

/**
 * Token streaming: words arrive at `wps` words per second with a little
 * deterministic unevenness. Returns how much of each word is visible, 0..1.
 */
export function streamWords(words: string[], t: number, t0: number, wps: number): number[] {
  const r = rng(words.length * 7919 + Math.round(wps * 13));
  let acc = 0;
  return words.map(() => {
    const start = acc;
    acc += (0.75 + r() * 0.5) / wps;
    return prog(t, t0 + start, 0.18);
  });
}

/** Cursor blink: hard on/off, which is the one place snapping is allowed (a real caret). */
export const caretOn = (t: number, period = 1.0) => ((t % period) + period) % period < period * 0.55;
