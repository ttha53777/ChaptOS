// Synthesized score + foley for the film, from the same timeline the picture uses.
// Writes public/score.wav (48 kHz stereo, loudness-normalised to -14 LUFS via ffmpeg).
import fs from "node:fs";
import path from "node:path";
import { execFileSync, spawnSync } from "node:child_process";
import { ENTER, FPS, KEYS, M, OUT_DURATION, mulberry32, toOut } from "../src/lib/timeline.js";

const SR = 48000;
const LEN = Math.ceil((OUT_DURATION / FPS) * SR) + SR; // a second of tail, trimmed later
const L = new Float32Array(LEN), R = new Float32Array(LEN);
const RL = new Float32Array(LEN), RR = new Float32Array(LEN); // reverb send
const fr = (f) => toOut(f) / FPS; // source frame -> output seconds (through the late slowdown)
const span = (f0, f1) => (toOut(f1) - toOut(f0)) / FPS; // a source-frame span, in output seconds
const rnd = mulberry32(4242);

// TYPING_ONLY=1: render only the keystrokes (everything is still synthesized, so seeded choices match the full mix)
const TYPING_ONLY = !!process.env.TYPING_ONLY;
function put(t, sig, { gain = 1, pan = 0, send = 0, keys = false } = {}) {
  if (TYPING_ONLY && !keys) return;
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
if (process.env.KEYS_PREVIEW) { /* imported for audition only */ } else {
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
const BAR = 144;
const CH = {
  D: [NOTE.D3, NOTE.A3, NOTE.E4, NOTE.Fs4, NOTE.Cs5],
  Bm: [NOTE.B2, NOTE.Fs3, NOTE.A3, NOTE.D4],
  G: [NOTE.G2, NOTE.D3, NOTE.B3, NOTE.Fs4],
  A: [NOTE.A2, NOTE.E3, NOTE.A3, NOTE.Cs4, NOTE.E4],
};
const ROOT = { D: [NOTE.D2, NOTE.A2], Bm: [NOTE.B1, NOTE.Fs3 / 2], G: [NOTE.G2 / 2, NOTE.D3 / 2], A: [NOTE.A2 / 2, NOTE.E3 / 2] };

// room tone
{ const s = N(span(0, M.silence)); for (let i = 0; i < s.length; i++) s[i] = noise(); lp(s, 700); for (let i = 0; i < s.length; i++) s[i] *= 0.006 * Math.min(1, i / SR / 0.5) * Math.min(1, (s.length - i) / SR / 0.05); put(0, s); }

// Act 1: single notes, then the bar forms
put(fr(KEYS.s01[0].f), piano(NOTE.D4, 2.5, 0.22), { pan: -0.1, send: 0.5 });
put(fr(252), piano(NOTE.Fs4, 2, 0.16), { pan: 0.2, send: 0.5 });
put(fr(360), piano(NOTE.E4, 2, 0.16), { pan: -0.2, send: 0.5 });
put(fr(432), tick(1800, 0.05)); put(fr(468), tick(1800, 0.06));
put(fr(330), pencil(0.22, 31, 0.08), { pan: 0.5 });
put(fr(372), pencil(0.2, 32, 0.08), { pan: -0.5 });
put(fr(480), pencil(fr(40), 41, 0.16));
put(fr(524), whoosh(fr(48), 0.07));
put(fr(560), glide(220, 440, fr(42), 0.04), { send: 0.5 });
put(fr(572), whoosh(fr(30), 0.09, false));
put(fr(602), tock(0.34));
put(fr(602), pad(CH.D, span(602, 864), 0.1), { send: 0.6 });
for (const n of [NOTE.D3, NOTE.A3, NOTE.Fs4]) put(fr(602), piano(n, 2.5, 0.16), { send: 0.5 });
put(fr(620), pluck(NOTE.A5, 0.18, 1, 0.8), { pan: -0.3, send: 0.4 });

// progression (pads + low piano roots), bar by bar from S04
const prog = [[864, "Bm"], [1008, "G"], [1152, "A"], [1296, "D"], [1440, "Bm"], [1584, "G"], [1728, "A"], [1872, "D"], [2016, "Bm"], [2160, "G"], [2304, "A"]];
prog.forEach(([f, c], i) => {
  const end = i + 1 < prog.length ? prog[i + 1][0] : M.silence;
  put(fr(f), pad(CH[c], span(f, end) - 0.1, f >= 1296 ? 0.11 : 0.1), { send: 0.6 });
  for (const n of ROOT[c]) put(fr(f), piano(n * 2, 1.6, 0.14), { send: 0.4 });
});
put(fr(720), piano(NOTE.D3, 1.5, 0.14), { send: 0.4 });

// pulse from the strike: kick on every beat, hats on off-beats from the next bar
for (let f = 1332; f < M.silence; f += 36) put(fr(f), kick(f < 1440 ? 0.3 : 0.4));
for (let f = 1440 + 18; f < M.silence; f += 36) put(fr(f), hat(f >= 2232 ? 0.11 : 0.07, f >= 2232), { pan: 0.25 });
for (let f = 1584; f < M.silence; f += BAR) put(fr(f + 72), hat(0.05), { pan: -0.3 });

// answer motif: three rising plucks, voiced to the chord underneath
const motif = (f, notes, vel = 0.32) => notes.forEach((n, i) => put(fr(f + i * 8), pluck(n, vel, 1.8, 0.55), { pan: 0.15 * (i - 1), send: 0.45 }));
motif(M.s04Verdict, [NOTE.Fs4, NOTE.A4, NOTE.D5]);
motif(1494, [NOTE.Fs4, NOTE.B4, NOTE.D5]);
motif(1778, [NOTE.E4, NOTE.A4, NOTE.Cs5]);
motif(2002, [NOTE.Fs4, NOTE.A4, NOTE.D5], 0.26);

// S04 / S05 foley
for (const f of [828, 846, 858, 1478, 1488]) put(fr(f), tick(2600, 0.07), { pan: 0.3 });
put(fr(904), whoosh(0.27, 0.05), { pan: 0.2 });
put(fr(952), pluck(NOTE.D5, 0.2, 1.2), { pan: -0.2, send: 0.4 });
put(fr(962), pluck(NOTE.E5, 0.2, 1.2), { pan: 0.0, send: 0.4 });
put(fr(985), pencil(0.3, 51, 0.12), { pan: -0.2 });
put(fr(1020), whoosh(0.32, 0.12, false));
put(fr(1150), whoosh(0.25, 0.04));
put(fr(M.s05Stamp), stamp(0.7));
put(fr(M.s05Stamp + 2), pluck(NOTE.A4, 0.26, 1.8), { send: 0.5 });
put(fr(M.s05Stamp + 10), pluck(NOTE.D5, 0.24, 1.8), { send: 0.5 });

// S06
put(fr(1290), whoosh(0.34, 0.12));
put(fr(1318), pencil(0.24, 61, 0.16));
let t6 = 1290 + 38;
for (let i = 0; i < 7; i++) { put(fr(t6), pencil(0.12 + (i % 3) * 0.04, 70 + i, 0.09), { pan: -0.3 + i * 0.1 }); t6 += [4, 2, 6, 5, 6, 4, 6][i] + 1; }

// S07
put(fr(1380), whoosh(0.34, 0.1));
put(fr(1530), whoosh(0.3, 0.05));
for (let i = 0; i < 4; i++) put(fr(1528 + i * 6), pluck([NOTE.D4, NOTE.Fs4, NOTE.A4, NOTE.B4][i], 0.14, 0.5, 0.3), { pan: 0.2, send: 0.3 });
for (let i = 0; i < 4; i++) { put(fr(1548 + i * 18), pencil(0.15, 80 + i, 0.1), { pan: 0.25 }); put(fr(1557 + i * 18), pencil(0.15, 90 + i, 0.1), { pan: 0.35 }); }

// S08
put(fr(1680), whoosh(0.3, 0.16));
for (let f = 1746; f < 1778; f += 3) put(fr(f), tick(1400 + (f - 1746) * 40, 0.035));
for (let f = 1782; f < 1824; f += 6) put(fr(f), tick(1900, 0.03), { pan: (f - 1800) / 60 });
put(fr(1826), piano(NOTE.B2, 1.5, 0.2), { send: 0.3 });
put(fr(1848), pencil(0.42, 99, 0.12), { pan: 0.4 });

// S09
put(fr(1890), whoosh(0.37, 0.12, false));
put(fr(1976), whoosh(0.25, 0.04));
put(fr(M.s09Stamp), stamp(0.7));
put(fr(2100), whoosh(0.4, 0.07, false));
put(fr(2094), glide(500, 900, 0.7, 0.03));
put(fr(M.s09Land), bell(NOTE.A5, 0.18), { pan: 0.25, send: 0.6 });
put(fr(M.s09Land), tick(1200, 0.08));

// S10 rapid fire: motif in eighths, tile whooshes, then the collapse
const eighths = [NOTE.A4, NOTE.Cs5, NOTE.E5, NOTE.A5];
for (let k = 0, f = 2232; f < M.s10Collapse; f += 18, k++) put(fr(f), pluck(eighths[k % 4] * (k >= 8 ? 1 : 1), 0.2, 0.9, 0.6), { pan: k % 2 ? 0.3 : -0.3, send: 0.35 });
for (let i = 0; i < 5; i++) put(fr(2228 + i * 36), whoosh(0.2, 0.06));
put(fr(M.s10Collapse - 20), swellToCut(span(M.s10Collapse - 20, M.silence), 0.18));
put(fr(M.s10Collapse), pluck(NOTE.D5, 0.16, 0.6), { send: 0.3 });

// all keystrokes: one tap each, chosen from the bank. Harder on a word's first key, lighter
// mid-burst; the chorus spreads across the stereo field, the hero lines sit centre.
for (const [k, keys] of Object.entries(KEYS)) {
  const base = k.startsWith("r") ? 0.1 : k.startsWith("c") ? 0.085 : k === "s11" ? 0.2 : 0.16;
  const r = mulberry32(k.charCodeAt(0) * 131 + k.charCodeAt(1) * 7 + keys.length);
  const pan = k.startsWith("c") ? (r() - 0.5) * 0.9 : 0;
  keys.forEach((key, i) => {
    const kind = key.ch === " " ? "space" : key.ch === "\b" ? "back" : "key";
    const first = i === 0 || keys[i - 1].ch === " ";
    const vel = base * (0.86 + r() * 0.22) * (first ? 1.1 : 1) * (kind === "space" ? 1.05 : 1);
    put(fr(key.f) + r() * 0.004, keyPress(kind, r), { gain: vel, pan: pan + (r() - 0.5) * 0.06, keys: true });
  });
}
// Enter on every sent question
for (const f of Object.values(ENTER)) put(fr(f), keyPress("enter", rnd), { gain: 0.2, keys: true });

// the mark lands as the caret
put(fr(2444), tick(1500, 0.05));

// S11: silence, then one chord under the strikes
put(fr(2499), pad(CH.D, span(2499, 2640), 0.09), { send: 0.7 });
for (const n of [NOTE.D3, NOTE.A3, NOTE.Fs4]) put(fr(2499), piano(n, 2.2, 0.15), { send: 0.6 });
put(fr(M.s11Strike1), pencil(0.2, 111, 0.14));
put(fr(M.s11Strike2), pencil(0.14, 112, 0.14));
put(fr(2560), whoosh(0.3, 0.04));
put(fr(M.s11TileIn), tick(1600, 0.06));
put(fr(M.s11Hop), pluck(NOTE.E5, 0.24, 1.6), { send: 0.5 });

// S12: jump, land, OS, home
put(fr(2640), whoosh(0.5, 0.06));
put(fr(M.s12Jump), glide(330, 660, span(M.s12Jump, M.s12Land), 0.05), { send: 0.4 });
put(fr(M.s12Land), tock(0.36));
put(fr(M.s12S + 8), pluck(NOTE.Fs5, 0.26, 2.2), { send: 0.5 });
put(fr(M.s12S + 8), piano(NOTE.D5, 2.5, 0.2), { send: 0.6 });
put(fr(M.s12Tag), pad([NOTE.D3, NOTE.A3, NOTE.D4, NOTE.Fs4, NOTE.E5], 1.6, 0.11), { send: 0.8 });
for (const n of [NOTE.A2, NOTE.D3, NOTE.Fs3 * 2, NOTE.A3, NOTE.E4]) put(fr(M.s12Tag), piano(n, 2.4, 0.17), { send: 0.7 });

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
const total = Math.round((OUT_DURATION / FPS) * SR);
let peak = 0;
for (let i = 0; i < total; i++) {
  L[i] += wl[i] * 0.05; R[i] += wr[i] * 0.05;
  const p = i / total, end = Math.min(1, (total - i) / (0.35 * SR));
  L[i] *= end; R[i] *= end; void p;
  peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
}
hp(L, 55); hp(L, 55); hp(R, 55); hp(R, 55);
peak = 0; for (let i = 0; i < total; i++) peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
const gainFile = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..", "out", "score-gain.json");
// typing-only reuses the full mix's gains, so the keys sit at exactly the level they have in the film
const g = TYPING_ONLY ? JSON.parse(fs.readFileSync(gainFile, "utf8")).g : 0.89 / peak;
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
const raw = path.join(root, "out", TYPING_ONLY ? "score-typing-raw.wav" : "score-raw.wav");
fs.writeFileSync(raw, pcm);
// two passes: measure integrated loudness, then apply the exact gain to -14 LUFS (limiter keeps peaks under -1 dBFS)
const probe = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", raw, "-af", "ebur128", "-f", "null", "-"], { encoding: "utf8" }).stderr;
const I = TYPING_ONLY ? NaN : parseFloat(probe.slice(probe.lastIndexOf("Integrated loudness")).match(/I:\s+(-?[\d.]+) LUFS/)[1]);
// typing-only plays on its own, so it is lifted until the loudest key sits just under -1 dBFS
let peakT = 0; if (TYPING_ONLY) for (let i = 0; i < total; i++) peakT = Math.max(peakT, Math.abs(L[i] * g), Math.abs(R[i] * g));
const gainDb = TYPING_ONLY ? 20 * Math.log10(0.84 / peakT) : -14 - I;
if (!TYPING_ONLY) fs.writeFileSync(gainFile, JSON.stringify({ g, gainDb }));
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", raw, "-af", `volume=${gainDb.toFixed(2)}dB,alimiter=limit=0.84:level=false`, path.join(root, "public", TYPING_ONLY ? "score-typing.wav" : "score.wav")]);
console.log(`integrated ${I} LUFS -> gain ${gainDb.toFixed(2)} dB`);
console.log(TYPING_ONLY ? "public/score-typing.wav written (" : "public/score.wav written (", (total / SR).toFixed(2), "s )");
}
