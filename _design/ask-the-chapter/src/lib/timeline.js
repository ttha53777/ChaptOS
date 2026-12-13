// The film's single source of truth: scene ranges, typing scripts and sound
// cues, in absolute frames at 60 fps. Plain ESM so both the Remotion bundle
// and scripts/synth.mjs import the same numbers; picture and sound can't drift.

export const FPS = 60;
export const W = 1920;
export const H = 1080;
export const DURATION = 2880; // the cut as authored (source frames)

// ---------- the late slowdown ----------
// Everything is authored in source frames. From 0:38 the film plays slower: speed eases from
// 1x down to 1/WARP.k over WARP.ramp frames, then holds, so the authored 2880 frames play out
// as OUT_DURATION. The picture renders source frame toSrc(u) at output frame u; the score
// places every cue at toOut(f), so sound stays locked to picture through the slowdown.
export const OUT_DURATION = 3000; // 50.0 s
const WA = 2280, WR = 60;
const WK = (OUT_DURATION - WA - WR + WR / 2) / (DURATION - WA - WR + WR / 2); // solves toOut(DURATION) = OUT_DURATION
export const WARP = { at: WA, ramp: WR, k: WK };
export function toOut(f) {
  if (f <= WA) return f;
  const x = f - WA;
  if (x <= WR) return WA + x + ((WK - 1) * x * x) / (2 * WR);
  return WA + WR + ((WK - 1) * WR) / 2 + WK * (x - WR);
}
export function toSrc(u) {
  if (u <= WA) return u;
  const rampEnd = WA + WR + ((WK - 1) * WR) / 2;
  if (u <= rampEnd) { const c = (WK - 1) / WR; return WA + (-1 + Math.sqrt(1 + 2 * c * (u - WA))) / c; }
  return WA + WR + (u - rampEnd) / WK;
}
export const BEAT = 36; // 100 BPM

export const S = {
  s01: [0, 180],
  s02: [180, 480],
  s03: [480, 660],
  s04: [660, 1020],
  s05: [1020, 1290],
  s06: [1290, 1380],
  s07: [1380, 1680],
  s08: [1680, 1890],
  s09: [1890, 2220],
  s10: [2220, 2430],
  s11: [2430, 2640],
  s12: [2640, 2880],
};

// ---------- seeded randomness ----------
export function mulberry32(a) {
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------- typing ----------
// script: characters typed in order; "\b" is a backspace.
// speed: mean frames per keystroke. Returns [{f, ch}] with integer frames.
// Rhythm is human: each word goes down as one burst at its own pace, spaces carry a small
// gap and now and then a think-pause, a typo gets a beat of "wait" before quick backspaces,
// punctuation lands with a pause. The gaps are then rescaled so the first and last keys keep
// the frames the scenes were cut to.
export function keystrokes({ start, script, speed = 4, seed = 1, jitter = 0.35, punct = 9 }) {
  const chars = [...script];
  // the line's length, from the original even-paced schedule
  const r0 = mulberry32(seed * 7919 + 13);
  let span = 0;
  chars.forEach((ch, i) => {
    let d = speed * (1 + (r0() * 2 - 1) * jitter);
    if (ch === "\b") d = speed * 0.85;
    else if (/[,.?!]/.test(ch)) d += punct;
    else if (ch === " ") d += speed * 0.25;
    if (i < chars.length - 1) span += d;
  });
  // human gaps, in units of one average keystroke
  const r = mulberry32(seed * 104729 + 7);
  const gaps = [];
  let burst = 1;
  for (let i = 0; i < chars.length - 1; i++) {
    const ch = chars[i], nx = chars[i + 1];
    if (i === 0 || chars[i - 1] === " ") burst = 0.62 + r() * 0.55; // this word's pace
    let d = burst * (1 + (r() * 2 - 1) * jitter * 0.55);
    if (i > 0 && chars[i - 1] === " ") d *= 1.25; // first letter of a word is a touch slower to follow
    if (nx === "\b" && ch !== "\b") d = 3.2 + r(); // notice the typo
    else if (ch === "\b") d = nx === "\b" ? 0.7 : 1.4; // quick backspaces, then re-aim
    else if (/[,.?!]/.test(ch)) d += (punct / speed) * 0.9;
    else if (ch === " ") d = 1.1 + r() * 0.5 + (r() < 0.18 ? 1.5 + r() * 1.5 : 0); // sometimes a think-pause
    gaps.push(d);
  }
  const k = span / (gaps.reduce((x, y) => x + y, 0) || 1);
  const out = [];
  let f = start;
  chars.forEach((ch, i) => {
    out.push({ f: Math.round(f), ch });
    if (i < gaps.length) f += gaps[i] * k;
  });
  return out;
}

export function typedAt(keys, frame) {
  let s = "";
  for (const k of keys) {
    if (k.f > frame) break;
    s = k.ch === "\b" ? s.slice(0, -1) : s + k.ch;
  }
  return s;
}

export function lastKey(keys) {
  return keys[keys.length - 1].f;
}

// Every line typed in the film. Positions live with the scenes.
export const T = {
  s01: { start: 20, script: "wait, when's teh\b\bhe meeting", speed: 4.2, seed: 1 },
  // S02 chorus: six more people typing at once
  c1: { start: 196, script: "did i pay dues??", speed: 4.4, seed: 2 },
  c2: { start: 214, script: "who has the speaker for saturday", speed: 3.0, seed: 3 },
  c3: { start: 236, script: "what did we vote on last week", speed: 3.4, seed: 4 },
  c4: { start: 262, script: "am i on a committee", speed: 3.8, seed: 5 },
  c5: { start: 284, script: "who hasn't done service hours", speed: 3.0, seed: 6 },
  c6: { start: 306, script: "how much is left in the budget", speed: 3.2, seed: 7 },
  // S04 member, typed into the bar
  s04: { start: 668, script: "What's on my plate this week?", speed: 2.7, seed: 8 },
  s05: { start: 1050, script: "Can't make Wednesday, I have a midterm.", speed: 2.2, seed: 9 },
  s07: { start: 1396, script: "Who missed the last two meetings?", speed: 1.75, seed: 10 },
  s08: { start: 1700, script: "How are we doing on dues?", speed: 1.6, seed: 11 },
  s09: { start: 1908, script: "Put a dues deadline on the timeline for Friday.", speed: 1.35, seed: 12 },
  // S10 rapid fire, one tile per beat
  r1: { start: 2232, script: "what did we decide last meeting?", speed: 0.7, seed: 13, punct: 2 },
  r2: { start: 2268, script: "how much is left in the budget?", speed: 0.7, seed: 14, punct: 2 },
  r3: { start: 2304, script: "log my 3 service hours from saturday", speed: 0.6, seed: 15, punct: 2 },
  r4: { start: 2340, script: "add $60 for pizza to the treasury", speed: 0.65, seed: 16, punct: 2 },
  r5: { start: 2376, script: "who checked in tonight?", speed: 0.6, seed: 17, punct: 2 },
  // S11 the end line, typed in the display face
  s11: { start: 2445, script: "Ask the Chapter.", speed: 3.4, seed: 18, punct: 4 },
};

export const KEYS = Object.fromEntries(Object.entries(T).map(([k, v]) => [k, keystrokes(v)]));

// Enter on each sent question: the card presses in and the caret goes, a beat after the last key.
export const ENTER = { s04: 762, s05: 1148, s07: 1458, s08: 1744, s09: 1974 };

// ---------- key moments shared by picture and sound ----------
export const M = {
  s04Enter: 762, // Enter pressed in the bar
  s04Verdict: 860, // verdict words start
  s05Stamp: 1228,
  s06Strike: 1318, // drum pulse enters here
  s09Stamp: 2082,
  s09Land: 2160,
  s10Collapse: 2410,
  silence: 2428,
  s11Strike1: 2529,
  s11Strike2: 2544,
  s11TileIn: 2595,
  s11Hop: 2610,
  s12Jump: 2643,
  s12Land: 2682,
  s12O: 2700,
  s12S: 2707,
  s12Tag: 2727,
};
