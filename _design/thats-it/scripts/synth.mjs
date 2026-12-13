// Synthesized score + foley for "That's it", from the same timeline the picture uses.
// Instruments are lifted from _design/ask-the-chapter/scripts/synth.mjs (the user-approved soft key
// bank, piano, Karplus pluck, pad, foley). Writes public/score.wav: 48 kHz stereo, -14 LUFS.
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { DURATION, ENTER, FPS, KEYS, M, mulberry32 } from "../src/lib/timeline.js";

const SR = 48000;
const LEN = Math.ceil((DURATION / FPS) * SR) + SR;
const L = new Float32Array(LEN), R = new Float32Array(LEN);
const RL = new Float32Array(LEN), RR = new Float32Array(LEN);
const fr = (f) => f / FPS;
const rnd = mulberry32(4242);
function put(t, sig, { gain = 1, pan = 0, send = 0 } = {}) {
  const i0 = Math.round(t * SR);
  const gl = Math.cos(((pan + 1) * Math.PI) / 4) * gain, gr = Math.sin(((pan + 1) * Math.PI) / 4) * gain;
  const tail = Math.min(Math.round(0.025 * SR), Math.floor(sig.length / 4)), t0 = sig.length - tail;
  for (let i = 0; i < sig.length; i++) {
    const j = i0 + i;
    if (j < 0 || j >= LEN) continue;
    const v = i < t0 ? sig[i] : sig[i] * 0.5 * (1 + Math.cos((Math.PI * (i - t0)) / tail));
    L[j] += v * gl; R[j] += v * gr;
    if (send) { RL[j] += v * gl * send; RR[j] += v * gr * send; }
  }
}
const N = (sec) => new Float32Array(Math.max(1, Math.round(sec * SR)));
const noise = (r = rnd) => r() * 2 - 1;
function lp(sig, fc) { const a = Math.exp((-2 * Math.PI * fc) / SR); let y = 0; for (let i = 0; i < sig.length; i++) { y = (1 - a) * sig[i] + a * y; sig[i] = y; } return sig; }
function hp(sig, fc) { const a = Math.exp((-2 * Math.PI * fc) / SR); let y = 0, px = 0; for (let i = 0; i < sig.length; i++) { y = a * (y + sig[i] - px); px = sig[i]; sig[i] = y; } return sig; }

/* ---------------- instruments ---------------- */
const NOTE = { B1: 61.74, D2: 73.42, G2: 98, A2: 110, B2: 123.47, D3: 146.83, E3: 164.81, Fs3: 185, G3: 196, A3: 220, B3: 246.94, Cs4: 277.18, D4: 293.66, E4: 329.63, Fs4: 369.99, G4: 392, A4: 440, B4: 493.88, Cs5: 554.37, D5: 587.33, E5: 659.26, Fs5: 739.99, A5: 880, B5: 987.77, D6: 1174.66 };

function piano(f0, dur, vel = 0.5) {
  const s = N(dur + 2.2);
  const decay0 = 2.4 * Math.pow(220 / f0, 0.35);
  for (let n = 1; n <= 7; n++) {
    const fn = n * f0 * (1 + 0.0004 * n * n);
    if (fn > 9000) break;
    const amp = vel * Math.pow(n, -1.5) * (n === 1 ? 1 : 0.55);
    const tau = decay0 / (1 + 0.45 * (n - 1));
    const w = (2 * Math.PI * fn) / SR;
    for (let i = 0; i < s.length; i++) {
      const t = i / SR;
      const rel = t > dur ? Math.exp(-(t - dur) / 0.18) : 1;
      s[i] += amp * Math.sin(w * i) * Math.exp(-t / tau) * Math.min(1, t / 0.004) * rel;
    }
  }
  const h = lp(Array.from({ length: Math.round(0.012 * SR) }, () => noise()), 1800);
  for (let i = 0; i < h.length; i++) s[i] += h[i] * vel * 0.18 * (1 - i / h.length);
  return s;
}

function pad(freqs, dur, vel = 0.12) {
  const s = N(dur + 2.4);
  for (const f0 of freqs) for (const [cents, g, h] of [[0, 0.62, 0.16], [3, 0.38, 0]]) {
    const f = f0 * Math.pow(2, cents / 1200);
    const w = (2 * Math.PI * f) / SR, w2 = 2 * w;
    for (let i = 0; i < s.length; i++) {
      const t = i / SR;
      const env = Math.min(1, t / 0.9) * (t > dur ? Math.exp(-(t - dur) / 0.45) : 1);
      s[i] += vel * g * env * (Math.sin(w * i) + h * Math.sin(w2 * i + 0.4));
    }
  }
  return lp(s, 2400);
}

function pluck(f0, vel = 0.4, dur = 1.6, bright = 0.5) {
  const s = N(dur);
  const n = Math.round(SR / f0);
  const buf = new Float32Array(n);
  for (let i = 0; i < n; i++) buf[i] = noise();
  for (let k = 0; k < 2 + Math.round((1 - bright) * 3); k++) for (let i = 1; i < n; i++) buf[i] = 0.5 * (buf[i] + buf[i - 1]);
  let idx = 0;
  for (let i = 0; i < s.length; i++) {
    const nx = (idx + 1) % n;
    const v = buf[idx];
    buf[idx] = 0.4985 * (v + buf[nx]) ;
    s[i] = v * vel;
    idx = nx;
  }
  // damp the string over the last 40% so it never stops while still ringing
  for (let i = Math.floor(s.length * 0.6); i < s.length; i++) { const p = (i - s.length * 0.6) / (s.length * 0.4); s[i] *= 0.5 * (1 + Math.cos(Math.PI * p)); }
  return hp(s, 70);
}

function kick(vel = 0.7) {
  const s = N(0.5);
  let ph = 0;
  for (let i = 0; i < s.length; i++) {
    const t = i / SR;
    const f = 55 + 75 * Math.exp(-t / 0.03);
    ph += (2 * Math.PI * f) / SR;
    s[i] = vel * 0.8 * Math.sin(ph) * Math.exp(-t / 0.095) * Math.min(1, t / 0.002);
  }
  return s;
}

function hat(vel = 0.12, open = false) {
  const s = N(open ? 0.35 : 0.08);
  for (let i = 0; i < s.length; i++) s[i] = noise();
  hp(s, 7000); hp(s, 7000);
  for (let i = 0; i < s.length; i++) s[i] *= vel * Math.exp(-(i / SR) / (open ? 0.11 : 0.022));
  return s;
}

// ---------- keystrokes: a bank of soft, rounded taps ----------
// Each tap = a sharp but tiny high click (sub-ms, band-limited, damped in <1 ms so it never rings)
// + a soft filtered-noise "pad" of the keycap + warm low-mid body tones, all inside 30-70 ms.
function resonate(x, f, decay) {
  const rr = Math.exp(-1 / (decay * SR)), c = 2 * rr * Math.cos((2 * Math.PI * f) / SR), c2 = rr * rr;
  const y = new Float32Array(x.length); let y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) { const v = x[i] + c * y1 - c2 * y2; y[i] = v; y2 = y1; y1 = v; }
  return y;
}
const norm = (x) => { let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); if (p) for (let i = 0; i < x.length; i++) x[i] /= p; return x; };
const KIND = {
  key:   { len: [0.038, 0.058], low: [195, 285], mid: [540, 760], res: [1150, 1600], tick: [3900, 5400], tickG: [0.26, 0.38], pad: [1500, 2200], padT: [0.005, 0.008], lowG: 0.9 },
  space: { len: [0.06, 0.07],   low: [138, 172], mid: [360, 460], res: [820, 1000],  tick: [3200, 3900], tickG: [0.14, 0.2],  pad: [1050, 1400], padT: [0.010, 0.014], lowG: 1 },
  back:  { len: [0.032, 0.042], low: [250, 320], mid: [720, 900], res: [1500, 1850], tick: [4700, 6000], tickG: [0.36, 0.46], pad: [1900, 2500], padT: [0.004, 0.006], lowG: 0.75 },
  enter: { len: [0.064, 0.07],  low: [150, 185], mid: [430, 560], res: [950, 1150],  tick: [3600, 4300], tickG: [0.3, 0.36],  pad: [1250, 1700], padT: [0.009, 0.012], lowG: 1 },
};
const KEY_PITCH = 1.19; // ~3 semitones up from the original tap voicing
const KEY_CLICK = 2.2; // how much the high click leads the tap (1 = the original soft voicing)
function tap(seed, kind = "key") {
  const K = KIND[kind], r = mulberry32(seed);
  const u = ([lo, hi]) => lo + r() * (hi - lo);
  const len = u(K.len), s = N(len), n = s.length;
  // 1. controlled transient: 0.5 ms of band-limited noise, damped within ~1 ms
  const imp = new Float32Array(n);
  const il = Math.round(0.0005 * SR);
  for (let i = 0; i < il; i++) imp[i] = noise(r) * (1 - i / il);
  const tick = norm(lp(resonate(hp(Float32Array.from(imp), 2400), u(K.tick) * KEY_PITCH, 0.001), 11000));
  // 1b. a crisp click body around 3 kHz: the switch snapping, short enough to stay a click, not a ring
  const snapC = norm(lp(resonate(hp(Float32Array.from(imp), 1800), (2700 + r() * 600) * KEY_PITCH, 0.0012), 9000));
  // 2. the keycap pad: low-passed noise with a fast decay
  const pad = new Float32Array(n), padT = u(K.padT);
  for (let i = 0; i < n; i++) pad[i] = noise(r) * Math.exp(-(i / SR) / (padT * 0.4));
  lp(pad, u(K.pad) * KEY_PITCH); lp(pad, u(K.pad) * KEY_PITCH); hp(pad, 140); norm(pad);
  // 3. subtle plastic resonance, very short so it reads as material, not a ring
  const res = norm(resonate(imp, u(K.res) * KEY_PITCH, 0.0016));
  // 4. warm body
  const low = u(K.low) * KEY_PITCH, mid = u(K.mid) * KEY_PITCH, tl = 0.008 + r() * 0.005, tm = 0.0035 + r() * 0.0015, ph = r() * 0.6;
  const tg = u(K.tickG), mg = 0.32 + r() * 0.18;
  for (let i = 0; i < n; i++) {
    const t = i / SR, att = Math.min(1, t / 0.0008);
    s[i] = K.lowG * 0.75 * Math.sin(2 * Math.PI * low * t + ph) * Math.exp(-t / tl) * att
      + mg * Math.sin(2 * Math.PI * mid * t) * Math.exp(-t / tm) * att
      + 0.45 * pad[i] + tg * KEY_CLICK * tick[i] + 0.35 * (KEY_CLICK - 1) * snapC[i] + 0.12 * res[i];
  }
  // natural tail into silence by the end of the tap
  for (let i = 0; i < n; i++) { const p = i / n; if (p > 0.6) s[i] *= 0.5 + 0.5 * Math.cos(Math.PI * (p - 0.6) / 0.4); }
  hp(s, 60); lp(s, 12000);
  return norm(s);
}
const BANK = {
  key: Array.from({ length: 18 }, (_, i) => tap(9001 + i * 37, "key")),
  space: Array.from({ length: 5 }, (_, i) => tap(7001 + i * 41, "space")),
  back: Array.from({ length: 4 }, (_, i) => tap(6001 + i * 43, "back")),
  enter: Array.from({ length: 3 }, (_, i) => tap(5001 + i * 47, "enter")),
};
export { BANK, SR };
// pick a variation, never one of the last three, with a small per-press level change
const recent = [];
function keyPress(kind, r) {
  const bank = BANK[kind];
  let idx;
  do { idx = Math.floor(r() * bank.length); } while (bank.length > 4 && recent.includes(kind + idx));
  recent.push(kind + idx); if (recent.length > 3) recent.shift();
  return bank[idx];
}

function pencil(dur, seed, vel = 0.1) {
  const r = mulberry32(seed);
  const s = N(dur + 0.05);
  for (let i = 0; i < s.length; i++) s[i] = noise(r);
  lp(s, 5200); hp(s, 1400);
  let g = 0.5, target = 0.5;
  for (let i = 0; i < s.length; i++) {
    if (i % 240 === 0) target = 0.35 + r() * 0.65;
    g += (target - g) * 0.01;
    const t = i / SR;
    const env = Math.min(1, t / 0.02) * Math.min(1, (dur + 0.05 - t) / 0.04);
    s[i] *= vel * g * env;
  }
  return s;
}

function tock(vel = 0.35) {
  const s = N(0.25);
  for (let i = 0; i < s.length; i++) {
    const t = i / SR;
    s[i] = vel * (Math.sin(2 * Math.PI * 610 * t) * Math.exp(-t / 0.045) + 0.5 * Math.sin(2 * Math.PI * 1190 * t) * Math.exp(-t / 0.022) + 0.4 * Math.sin(2 * Math.PI * 180 * t) * Math.exp(-t / 0.03));
  }
  const c = lp(Array.from({ length: 120 }, () => noise()), 4000);
  for (let i = 0; i < c.length; i++) s[i] += c[i] * vel * 0.6;
  return s;
}

function stamp(vel = 0.6) {
  const s = N(0.4);
  let ph = 0;
  for (let i = 0; i < s.length; i++) {
    const t = i / SR;
    ph += (2 * Math.PI * (62 + 50 * Math.exp(-t / 0.03))) / SR;
    s[i] = vel * Math.sin(ph) * Math.exp(-t / 0.1);
  }
  const n = N(0.12);
  for (let i = 0; i < n.length; i++) n[i] = noise();
  lp(n, 2200);
  for (let i = 0; i < n.length; i++) s[i] += n[i] * vel * 0.9 * Math.exp(-(i / SR) / 0.03);
  return s;
}

function tick(f = 2400, vel = 0.06) {
  const r = mulberry32(Math.round(f * 13 + vel * 1e5));
  const s = N(0.035);
  const imp = new Float32Array(s.length);
  for (let i = 0; i < 20; i++) imp[i] = noise(r) * (1 - i / 20);
  const y = norm(lp(resonate(imp, 700 + Math.min(f, 2600) * 0.35, 0.0022), 3800));
  for (let i = 0; i < s.length; i++) { const t = i / SR; s[i] = y[i] + 0.35 * Math.sin(2 * Math.PI * 300 * t) * Math.exp(-t / 0.005) * Math.min(1, t / 0.0008); }
  norm(s);
  for (let i = 0; i < s.length; i++) s[i] *= vel * 1.8;
  return s;
}

function whoosh(dur, vel = 0.12, rise = true) {
  const s = N(dur);
  for (let i = 0; i < s.length; i++) s[i] = noise();
  let y = 0;
  for (let i = 0; i < s.length; i++) {
    const p = i / s.length;
    const fc = rise ? 300 + 3500 * p * p : 3800 - 3500 * p;
    const a = Math.exp((-2 * Math.PI * fc) / SR);
    y = (1 - a) * s[i] + a * y;
    s[i] = y * vel * Math.sin(Math.PI * p) * 2.2;
  }
  return s;
}

function bell(f0, vel = 0.25) {
  const s = N(5);
  const parts = [[1, 1, 0.9], [2.76, 0.3, 0.45], [5.4, 0.1, 0.22], [8.93, 0.03, 0.12]];
  for (const [m, a, tau] of parts) for (let i = 0; i < s.length; i++) { const t = i / SR; s[i] += vel * a * Math.sin(2 * Math.PI * f0 * m * t) * Math.exp(-t / tau) * Math.min(1, t / 0.002); }
  return s;
}

function swellToCut(dur, vel = 0.2) {
  const s = N(dur);
  for (let i = 0; i < s.length; i++) s[i] = noise();
  lp(s, 1800);
  for (let i = 0; i < s.length; i++) { const p = i / s.length; s[i] *= vel * Math.pow(p, 3); }
  return s;
}

function glide(f1, f2, dur, vel = 0.08) {
  return whoosh(dur, vel * 0.9, f2 > f1);
}

/* ---------------- the score ---------------- */

/* ---------------- the score ---------------- */
const NT = { ...NOTE, F3: 174.61, Bb2: 116.54, Cs3: 138.59, Fs2: 92.5, E2: 82.41, Cs6: 1108.73, Fs6: 1479.98 };
// a soft "bloop": pitched sweep with a little 2nd/3rd harmonic (never a bare sine)
function bloop(f1, f2, dur, vel = 0.12) {
  const s = N(dur); let ph = 0;
  for (let i = 0; i < s.length; i++) {
    const t = i / SR, p = i / s.length;
    const f = f1 * Math.pow(f2 / f1, Math.min(1, p * 1.6));
    ph += (2 * Math.PI * f) / SR;
    s[i] = vel * (Math.sin(ph) + 0.28 * Math.sin(2 * ph) + 0.1 * Math.sin(3 * ph)) * Math.min(1, t / 0.004) * Math.exp(-t / (dur * 0.45));
  }
  return lp(s, 3200);
}
const CH = {
  D: [NT.D3, NT.Fs3, NT.A3, NT.D4], Bm: [NT.B2, NT.D3, NT.Fs3, NT.B3], G: [NT.G2, NT.B2, NT.D3, NT.G3], A: [NT.A2, NT.Cs3, NT.E3, NT.A3],
  Asus: [NT.A2, NT.D3, NT.E3, NT.A3],
};
const BASS = { D: NT.D2, Bm: NT.B1 * 2, G: NT.G2, A: NT.A2, Asus: NT.A2 };
const TOP = { D: [NT.Fs5, NT.A5, NT.D6], Bm: [NT.Fs5, NT.B5, NT.D6], G: [NT.D5, NT.G4 * 2, NT.B5], A: [NT.E5, NT.A5, NT.Cs6] };
const PROG = [[240, "D"], [360, "Bm"], [480, "G"], [600, "A"], [720, "D"], [840, "Bm"], [960, "G"], [1080, "A"], [1200, "D"], [1320, "Bm"],
  [M.stamp, "D"], [1440, "G"], [1560, "A"], [1680, "D"], [1800, "Bm"], [1920, "G"], [M.endIn, "Asus"], [M.thatsIt, "D"], [M.card, "G"], [2280, "D"]];
const chordAt = (f) => { let c = "D"; for (const [g, n] of PROG) if (f >= g) c = n; return c; };
const GROOVE_OFF = (f) => f >= M.endIn && f < M.thatsIt; // the break before "That's it."

// ---- 0:00 hook: a clock that won't stop, three heavy words, notification pings ----
{ const s = N(fr(240)); for (let i = 0; i < s.length; i++) s[i] = noise(); lp(s, 600); for (let i = 0; i < s.length; i++) s[i] *= 0.005 * Math.min(1, i / SR / 0.3); put(0, s); }
put(0, pad([NT.D2 * 2, NT.A2, NT.F3], fr(205), 0.045), { send: 0.5 });
for (let f = 2; f < M.grab; f += 30) put(fr(f), tock(0.12), { pan: -0.15 });
for (let f = 17; f < M.grab; f += 30) put(fr(f), tock(0.08), { pan: 0.15 });
for (let f = M.grab, k = 0; f < M.yank; f += Math.max(4, 10 - k), k++) put(fr(f), tock(0.08 + k * 0.012), { pan: (k % 2 ? 0.2 : -0.2) });
put(fr(Math.max(0, M.w1 + 14)), piano(NT.D3, 1.4, 0.24), { send: 0.4 });
put(fr(M.w2), piano(NT.F3, 1.2, 0.2), { send: 0.4 });
for (const n of [NT.D2 * 2, NT.A2, NT.Bb2 * 2]) put(fr(M.w3), piano(n, 1.6, 0.18), { send: 0.5 });
for (const [f, n, p] of [[-2, NT.E5, -0.4], [M.bub2, NT.B5, 0.4], [M.bub3, NT.E5, -0.3], [M.bub4, NT.Fs5, 0.35], [140, NT.B5, -0.2], [160, NT.E5, 0.3]]) {
  put(fr(Math.max(0, f)), pluck(n, 0.12, 0.5, 0.8), { pan: p, send: 0.3 });
  put(fr(Math.max(0, f) + 5), pluck(n * 1.5, 0.08, 0.4, 0.8), { pan: p, send: 0.3 });
}
put(fr(M.super1Out), bloop(500, 160, 0.4, 0.06), { send: 0.3 });
put(fr(M.cursorIn), tick(1700, 0.05));
put(fr(M.grab), tick(1200, 0.07));
// the pull: a stretched rubber note, then everything flies off
put(fr(M.yank - 6), bloop(110, 330, 0.5, 0.16), { send: 0.3 });
put(fr(M.yank), whoosh(0.45, 0.07), { pan: 0.2 });
for (let i = 0; i < 5; i++) put(fr(M.yank + 6 + i * 4), bloop(700 - i * 60, 300, 0.18, 0.04), { pan: -0.6 + i * 0.3 });
put(fr(M.w4), piano(NT.D4, 1.4, 0.2), { send: 0.5 });
put(fr(M.w5), piano(NT.Fs4, 1.4, 0.2), { pan: 0.1, send: 0.5 });
put(fr(M.w5 + 8), piano(NT.A4, 1.4, 0.18), { pan: 0.2, send: 0.5 });
put(fr(M.leadLand), tock(0.2));

// ---- groove from the straight line: pads, roots, bass, kick, hats ----
PROG.forEach(([f, c], i) => {
  const end = i + 1 < PROG.length ? PROG[i + 1][0] : DURATION;
  put(fr(f), pad(CH[c], fr(end - f) - 0.05, c === "Asus" ? 0.09 : 0.05), { send: 0.6 });
  if (!GROOVE_OFF(f)) for (const n of CH[c].slice(0, 3)) put(fr(f), piano(n, 0.9, 0.09), { send: 0.4 });
});
for (let f = M.unravel; f < DURATION - 60; f += 15) {
  if (GROOVE_OFF(f)) continue;
  const eighth = Math.round((f - M.unravel) / 15) % 8; // 8 eighths per bar
  const c = chordAt(f), b = BASS[c];
  const late = f >= 1440 && f < M.endIn; // S6-S7: the fuller groove
  const build = f >= M.build && f < M.stamp;
  const ending = f >= M.card;
  // bass: 1, (and of 2), 3, (and of 4) — octave on the offbeats
  if ([0, 3, 4, 7].includes(eighth)) put(fr(f), pluck(eighth % 2 ? b * 2 : b, 0.3, 0.5, 0.3), { send: 0.1 });
  // kick on 1 and 3 (every beat through the build and the last stretch)
  if (eighth === 0 || eighth === 4 || ((build || late) && eighth % 2 === 0)) put(fr(f), kick(build ? 0.36 + 0.2 * (f - M.build) / (M.stamp - M.build) : ending ? 0.32 : 0.42));
  // hats on the offbeats, 16ths into the stamp
  if (f >= 360 && eighth % 2 === 1 && !ending) put(fr(f), hat(late ? 0.05 : 0.035), { pan: 0.25 });
  if (build) put(fr(f + 7.5), hat(0.02 + 0.03 * (f - M.build) / (M.stamp - M.build)), { pan: -0.25 });
  // bright top line in S6-S7: chord tones on 1, and-of-1, 2-and, 4
  if (late && [0, 1, 3, 6].includes(eighth)) { const t = TOP[c] || TOP.D; put(fr(f), pluck(t[[0, 1, 3, 6].indexOf(eighth) % 3], 0.07, 0.6, 0.7), { pan: eighth % 2 ? 0.35 : -0.35, send: 0.4 }); }
}
put(fr(M.dash), whoosh(0.2, 0.03));
for (let i = 0; i < 6; i++) put(fr(M.dash + i * 3), tick(2200 + i * 120, 0.035), { pan: -0.5 + i * 0.2 });

// ---- S3 name ----
put(fr(M.qIn), whoosh(0.3, 0.05));
put(fr(M.hiSweep), pencil(0.26, 21, 0.09), { pan: -0.2 });
put(fr(M.chipCircle), pencil(0.35, 22, 0.1), { pan: 0.3 });
for (const [i, key] of KEYS.name.entries()) {
  const r = mulberry32(900 + i * 17);
  const kind = key.ch === " " ? "space" : "key";
  const first = i === 0 || KEYS.name[i - 1].ch === " ";
  put(fr(key.f) + r() * 0.004, keyPress(kind, r), { gain: 0.17 * (0.86 + r() * 0.22) * (first ? 1.1 : 1), pan: (r() - 0.5) * 0.06 });
}
for (let f = M.slug; f < M.avail; f += 2) put(fr(f), tick(2600, 0.02), { pan: 0.15 });
put(fr(M.avail), bell(NT.A5, 0.12), { pan: 0.2, send: 0.6 });
put(fr(M.avail + 6), bell(NT.D6, 0.08), { pan: 0.3, send: 0.6 });
put(fr(M.markLift), bloop(300, 900, 0.5, 0.06), { send: 0.4 });
put(fr(M.markLand), tock(0.26));
put(fr(M.markLand), pluck(NT.A4, 0.2, 1.2, 0.6), { send: 0.4 });
put(fr(M.markLand + 7), pluck(NT.Cs5, 0.18, 1.2, 0.6), { send: 0.4 });
put(fr(ENTER.name), keyPress("enter", rnd), { gain: 0.22 });
put(fr(ENTER.name), kick(0.25));

// ---- S4 the conversation ----
put(fr(M.talkIn), whoosh(0.35, 0.06, false));
const msg = (f, pan = -0.2) => { put(fr(f), tock(0.1), { pan }); put(fr(f + 2), pluck(NT.D5, 0.08, 0.4, 0.8), { pan, send: 0.3 }); };
for (const f of [M.hello, M.q1, M.q2, M.q3, M.q4, M.q5, M.reply]) msg(f);
put(fr(M.twoMin + 10), pencil(0.3, 23, 0.08));
const tapNote = (f, n) => { put(fr(f), tock(0.2), { pan: 0.15 }); put(fr(f + 3), pluck(n, 0.16, 0.9, 0.6), { pan: 0.15, send: 0.4 }); };
tapNote(M.tapClub, NT.Fs5);
for (let i = 0; i < 2; i++) put(fr(M.seats + i * 6), pluck([NT.A4, NT.D5][i], 0.1, 0.6, 0.6), { pan: 0.3, send: 0.3 });
const tileN = [NT.Fs4, NT.A4, NT.B4, NT.D5];
M.tiles.forEach((f, i) => tapNote(f, tileN[i] * 2));
put(fr(M.monthGo), tock(0.22));
tapNote(M.tapMoney, NT.D5 * 2); tapNote(M.tapDocs, NT.E5 * 2); tapNote(M.tapTerm, NT.Fs5 * 2);
// pages landing on the charter: soft high plinks voiced to the bar
for (const f of [...M.tiles.map((t) => t + 22), M.tapMoney + 22, M.tapDocs + 22]) {
  const t = TOP[chordAt(f)] || TOP.D;
  put(fr(f), pluck(t[0], 0.07, 0.5, 0.8), { pan: 0.4, send: 0.5 });
  put(fr(f + 4), pluck(t[2], 0.06, 0.5, 0.8), { pan: 0.45, send: 0.5 });
}
put(fr(M.reply + 24), pencil(0.3, 24, 0.08));

// ---- S5 file it ----
put(fr(M.fileIn), whoosh(0.35, 0.06));
put(fr(M.sign), pencil(0.56, 25, 0.13), { pan: -0.15 });
put(fr(M.flip), whoosh(0.5, 0.06), { pan: 0.2 });
put(fr(M.flip + 17), tock(0.12));
put(fr(M.agree), tick(1800, 0.08));
put(fr(M.agree), pluck(NT.A5, 0.08, 0.4, 0.8), { send: 0.3 });
put(fr(M.google), tock(0.24));
put(fr(M.build - 6), whoosh(0.4, 0.05, false));
[NT.D5, NT.E5, NT.Fs5, NT.A5, NT.B5, NT.D6].forEach((n, i) => { const f = M.build + 8 + i * 8 + 6; put(fr(f), tick(1600 + i * 150, 0.05)); put(fr(f), pluck(n, 0.08, 0.5, 0.8), { pan: -0.3 + i * 0.12, send: 0.35 }); });
put(fr(M.stampUp), bloop(180, 360, 0.6, 0.06), { send: 0.3 });
put(fr(M.stamp - 26), bloop(200, 520, fr(18), 0.05));
put(fr(M.stamp), stamp(0.75));
put(fr(M.stamp), kick(0.5));
for (const n of [NT.D3, NT.A3, NT.D4, NT.Fs4, NT.A4]) put(fr(M.stamp), piano(n, 1.6, 0.16), { send: 0.6 });
put(fr(M.stamp + 2), bell(NT.D6, 0.1), { pan: 0.3, send: 0.7 });
put(fr(M.stamp + 34), whoosh(0.4, 0.04), { pan: 0.5 });

// ---- S6 open ----
put(fr(M.openIn), whoosh(0.45, 0.06, false));
put(fr(M.markFly), bloop(260, 780, 0.65, 0.07), { send: 0.4 });
put(fr(M.cardIn), whoosh(0.35, 0.05));
put(fr(M.markFly + 40), tock(0.24));
put(fr(M.markFly + 40), bell(NT.A5, 0.12), { send: 0.6 });
M.tags.forEach((f, i) => put(fr(f), pluck([NT.Fs5, NT.A5, NT.D6][i], 0.12, 0.6, 0.7), { pan: -0.3 + i * 0.3, send: 0.4 }));
put(fr(M.peek), bloop(400, 600, 0.2, 0.04), { pan: 0.4 });
put(fr(M.jump - 4), bloop(250, 700, 0.3, 0.06));
[NT.D5, NT.Fs5, NT.A5, NT.D6].forEach((n, i) => put(fr(M.jump + i * 4), pluck(n, 0.1, 0.8, 0.7), { pan: -0.3 + i * 0.2, send: 0.5 }));
put(fr(M.showMe), tock(0.24));
put(fr(M.showMe + 10), whoosh(0.4, 0.05));
for (let i = 0; i < 12; i++) put(fr(M.sidebar + 6 + i * 2.2), tick(1500 + i * 80, 0.025), { pan: -0.5 });

// ---- S7 invite ----
put(fr(M.inviteIn), whoosh(0.35, 0.05));
put(fr(M.copy), tock(0.24));
put(fr(M.copy + 9), bell(NT.E6 || NT.D6 * 1.122, 0.08), { send: 0.5 });
put(fr(M.copy + 9), bloop(500, 900, 0.3, 0.05));
put(fr(M.throwIt - 6), pencil(0.1, 26, 0.08));
put(fr(M.throwIt), bloop(300, 1000, fr(M.planeLand - M.throwIt) * 0.6, 0.05), { send: 0.4 });
put(fr(M.throwIt), whoosh(fr(M.planeLand - M.throwIt), 0.04));
put(fr(M.planeLand), tock(0.22));
for (const n of [NT.D5, NT.A5]) put(fr(M.planeLand + 2), pluck(n, 0.12, 0.9, 0.7), { send: 0.4 });
M.pops.forEach((f, i) => put(fr(f), bloop([220, 277, 330][i], [440, 554, 660][i], 0.28, 0.08), { pan: -0.4 + i * 0.4, send: 0.3 }));
put(fr(M.band), whoosh(0.35, 0.05, false));
M.approve.forEach((f, i) => {
  put(fr(f), tock(0.22));
  put(fr(f + 6), bell([NT.D5, NT.Fs5, NT.A5][i] * 2, 0.08), { pan: -0.3 + i * 0.3, send: 0.6 });
  put(fr(f + 6), pluck([NT.D5, NT.Fs5, NT.A5][i], 0.12, 0.8, 0.7), { pan: -0.3 + i * 0.3, send: 0.4 });
});

// ---- S8 that's it ----
put(fr(M.endIn), whoosh(0.5, 0.05, false));
put(fr(M.endIn + 4), bloop(400, 120, 0.5, 0.05));
put(fr(M.wait + 6), pencil(0.56, 27, 0.11), { pan: -0.1 });
put(fr(M.wait + 10), piano(NT.A4, 1.6, 0.14), { send: 0.6 });
put(fr(M.wait + 40), piano(NT.E5, 1.4, 0.12), { send: 0.6 });
put(fr(M.thatsIt - 16), bloop(150, 500, fr(16), 0.08));
put(fr(M.thatsIt), kick(0.55));
for (const n of [NT.D3, NT.A3, NT.D4, NT.Fs4, NT.A4, NT.D5]) put(fr(M.thatsIt), piano(n, 1.8, 0.16), { send: 0.6 });
put(fr(M.thatsIt), bell(NT.D6, 0.1), { send: 0.7 });
put(fr(M.thatsIt + 20), bloop(160, 90, 0.35, 0.1));
for (let i = 0; i < 5; i++) put(fr(M.thatsIt + 4 + i * 3), pluck([NT.D5, NT.Fs5, NT.A5, NT.D6, NT.Fs6][i], 0.08, 0.7, 0.8), { pan: -0.5 + i * 0.25, send: 0.5 });
put(fr(M.card - 14), whoosh(0.5, 0.05));
put(fr(M.card), tock(0.22));
put(fr(M.card + 24), pluck(NT.A5, 0.12, 1, 0.7), { send: 0.5 });
put(fr(M.blink), tick(2000, 0.04));
put(fr(M.underline), pencil(0.33, 28, 0.11));
put(fr(M.underline + 12), pencil(0.27, 29, 0.09));
for (const n of [NT.D3, NT.Fs3, NT.A3, NT.D4, NT.E5]) put(fr(2280), piano(n, 1.8, 0.13), { send: 0.7 });
put(fr(2280), bell(NT.A5, 0.07), { send: 0.8 });
/* ---------------- reverb (Freeverb-lite) and master ---------------- */
function reverb(inp, combs, aps) {
  const out = new Float32Array(inp.length);
  for (const d of combs) {
    const buf = new Float32Array(d); let idx = 0, fl = 0;
    for (let i = 0; i < inp.length; i++) { const y = buf[idx]; fl = y * 0.6 + fl * 0.4; buf[idx] = inp[i] + fl * 0.84; idx = (idx + 1) % d; out[i] += y; }
  }
  for (const d of aps) {
    const buf = new Float32Array(d); let idx = 0;
    for (let i = 0; i < out.length; i++) { const b = buf[idx]; const y = -out[i] + b; buf[idx] = out[i] + b * 0.5; idx = (idx + 1) % d; out[i] = y; }
  }
  return out;
}
const sc = SR / 44100;
const wl = reverb(RL, [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map((d) => Math.round(d * sc)), [556, 441, 341, 225].map((d) => Math.round(d * sc)));
const wr = reverb(RR, [1139, 1211, 1300, 1379, 1445, 1514, 1580, 1640].map((d) => Math.round(d * sc)), [579, 464, 364, 248].map((d) => Math.round(d * sc)));
const total = Math.round((DURATION / FPS) * SR);
for (let i = 0; i < total; i++) {
  L[i] += wl[i] * 0.05; R[i] += wr[i] * 0.05;
  const end = Math.min(1, (total - i) / (0.6 * SR));
  L[i] *= end; R[i] *= end;
}
hp(L, 55); hp(L, 55); hp(R, 55); hp(R, 55);
let peak = 0; for (let i = 0; i < total; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
const g = 0.89 / peak;
const pcm = Buffer.alloc(44 + total * 4);
pcm.write("RIFF", 0); pcm.writeUInt32LE(36 + total * 4, 4); pcm.write("WAVE", 8); pcm.write("fmt ", 12);
pcm.writeUInt32LE(16, 16); pcm.writeUInt16LE(1, 20); pcm.writeUInt16LE(2, 22); pcm.writeUInt32LE(SR, 24); pcm.writeUInt32LE(SR * 4, 28); pcm.writeUInt16LE(4, 32); pcm.writeUInt16LE(16, 34);
pcm.write("data", 36); pcm.writeUInt32LE(total * 4, 40);
for (let i = 0; i < total; i++) {
  pcm.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(L[i] * g * 32767))), 44 + i * 4);
  pcm.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(R[i] * g * 32767))), 46 + i * 4);
}
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
fs.mkdirSync(path.join(root, "out"), { recursive: true });
const raw = path.join(root, "out", "score-raw.wav");
fs.writeFileSync(raw, pcm);
const probe = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", raw, "-af", "ebur128", "-f", "null", "-"], { encoding: "utf8" }).stderr;
const I = parseFloat(probe.slice(probe.lastIndexOf("Integrated loudness")).match(/I:\s+(-?[\d.]+) LUFS/)[1]);
const gainDb = -14 - I;
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", raw, "-af", `volume=${gainDb.toFixed(2)}dB,alimiter=limit=0.84:level=false`, path.join(root, "public", "score.wav")]);
console.log(`integrated ${I} LUFS -> gain ${gainDb.toFixed(2)} dB; public/score.wav (${(total / SR).toFixed(2)} s)`);
