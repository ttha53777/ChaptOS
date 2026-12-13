// node synth.mjs → out/mix.wav (-14 LUFS, -1 dBTP) + beats.json — teaser score
// Synthesized here and placed from timeline.js, so picture and sound share one clock.
// Arc: dry pen on paper over a low D-minor bed; the page fills; a thread zings and every
// mark snaps on in rising 32nds; half a beat of silence; the mark lands on the sonic logo
// (D–F#–A bells, the same motif as the launch film) over one warm D-major chord.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import vm from "node:vm";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const ctx = { module: {} }; vm.runInNewContext(readFileSync(`${here}/timeline.js`, "utf8"), ctx);
const TL = ctx.TL, C = TL.c;
const SR = 48000, DUR = TL.dur, N = Math.ceil(SR * DUR);
const L = new Float32Array(N), R = new Float32Array(N);      // sfx / drums bus
const ML = new Float32Array(N), MR = new Float32Array(N);    // music bus (ducked, filtered)
const RvL = new Float32Array(N), RvR = new Float32Array(N);  // reverb send
const Duck = new Float32Array(N).fill(1);
const KB = new Float32Array(N);                              // kick stem (beat measurement)

function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rnd = mulberry32(20261014);
const noise = () => rnd() * 2 - 1;
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const TAU = Math.PI * 2;
const saw = ph => 2 * (ph - Math.floor(ph + 0.5));

function biquad(type, f, q = 0.707) {
  let b0, b1, b2, a1, a2, x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  const set = (f, q) => {
    const w = (TAU * Math.min(Math.max(f, 10), SR * 0.45)) / SR, c = Math.cos(w), al = Math.sin(w) / (2 * q);
    let B0, B1, B2; const A0 = 1 + al;
    if (type === "lp") { B0 = (1 - c) / 2; B1 = 1 - c; B2 = (1 - c) / 2; }
    else if (type === "hp") { B0 = (1 + c) / 2; B1 = -(1 + c); B2 = (1 + c) / 2; }
    else { B0 = al; B1 = 0; B2 = -al; }
    b0 = B0 / A0; b1 = B1 / A0; b2 = B2 / A0; a1 = (-2 * c) / A0; a2 = (1 - al) / A0;
  };
  set(f, q);
  const p = x => { const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
  p.set = set; return p;
}
function voice(t0, dur, gen, { gain = 1, pan = 0, rev = 0, music = false } = {}) {
  const s0 = Math.round(t0 * SR), n = Math.round(dur * SR);
  const DL = music ? ML : L, DR = music ? MR : R;
  for (let i = 0; i < n; i++) {
    const j = s0 + i; if (j < 0 || j >= N) continue;
    const v = gen(i, i / SR); if (!v) continue;
    const pv = typeof pan === "function" ? pan(i / SR) : pan;
    const l = gain * Math.cos(((pv + 1) * Math.PI) / 4), r = gain * Math.sin(((pv + 1) * Math.PI) / 4);
    DL[j] += v * l; DR[j] += v * r;
    if (rev) { RvL[j] += v * l * rev; RvR[j] += v * r * rev; }
  }
}
function duck(t0, depth, rel = 9) { const s0 = Math.round(t0 * SR); for (let i = 0; i < 0.5 * SR && s0 + i < N; i++) { if (s0 + i < 0) continue; Duck[s0 + i] = Math.min(Duck[s0 + i], 1 - depth * Math.exp(-(i / SR) * rel)); } }

// ── drums ─────────────────────────────────────────────────────────────────────
function kick(t0, big = 0, g = 1) {
  let ph = 0;
  voice(t0, big ? 1.0 : 0.45, (i, t) => {
    const f = 46 + (big ? 150 : 115) * Math.exp(-t * (big ? 22 : 30));
    ph += (TAU * f) / SR;
    const a = Math.exp(-t * (big ? 3.6 : 8));
    const v = Math.tanh((Math.sin(ph) * a + noise() * Math.exp(-t * 420) * 0.4) * (big ? 2.1 : 1.5)) * 0.9;
    const j = Math.round(t0 * SR) + i; if (j >= 0 && j < N) KB[j] += v;
    return v;
  }, { gain: (big ? 1.05 : 0.85) * g });
  duck(t0, big ? 0.75 : 0.5);
}
function sub(t0, m = 26, dur = 0.8, g = 0.6) { let ph = 0; voice(t0, dur, (i, t) => { ph += (TAU * mtof(m) * (1 + 0.5 * Math.exp(-t * 30))) / SR; return Math.sin(ph) * Math.exp(-t * (2.6 / dur)) * Math.min(1, t * 300); }, { gain: g }); }
function clap(t0, g = 0.5) { const bp = biquad("bp", 1300, 1.0); voice(t0, 0.32, (i, t) => { const e = (t < 0.03 ? [0, 0.01, 0.021].reduce((s, o) => s + (t >= o ? Math.exp(-(t - o) * 260) : 0), 0) : 0) + Math.exp(-t * 16) * 0.5; return bp(noise()) * e * 2.2; }, { gain: g, rev: 0.22, pan: 0.04 }); }
function snare(t0, g = 0.4) { const bp = biquad("bp", 2400, 0.7); let ph = 0; voice(t0, 0.22, (i, t) => { ph += (TAU * 190) / SR; return bp(noise()) * Math.exp(-t * 22) * 1.6 + Math.sin(ph) * Math.exp(-t * 35) * 0.5; }, { gain: g, rev: 0.15 }); }
function hat(t0, open = false, g = 0.14, pan = 0.2) { const hp = biquad("hp", 7800, 0.8); voice(t0, open ? 0.22 : 0.05, (i, t) => hp(noise()) * Math.exp(-t * (open ? 20 : 80)), { gain: g, pan }); }
function crash(t0, g = 0.3, pan = -0.1) { const hp = biquad("hp", 4200, 0.6), bp = biquad("bp", 6800, 3); voice(t0, 2.2, (i, t) => { const n = noise(); return (hp(n) * 0.8 + bp(n) * 0.5) * Math.exp(-t * 1.9); }, { gain: g, rev: 0.18, pan }); }
function revCym(t1, dur = 1.0, g = 0.22) { const hp = biquad("hp", 3800, 0.6); voice(t1 - dur, dur, (i, t) => hp(noise()) * Math.pow(t / dur, 3), { gain: g, rev: 0.2 }); }

// ── tonal ─────────────────────────────────────────────────────────────────────
function pluck(t0, m, g = 0.16, pan = 0, bright = 3600) {
  const f = mtof(m), n = Math.max(2, Math.round(SR / f)), buf = new Float32Array(n); for (let i = 0; i < n; i++) buf[i] = noise();
  let idx = 0; const lp = biquad("lp", bright, 0.7);
  voice(t0, 0.6, (i, t) => { const v = buf[idx]; buf[idx] = 0.5 * (v + buf[(idx + 1) % n]) * 0.995; idx = (idx + 1) % n; return lp(v) * Math.min(1, t * 400); }, { gain: g, pan, rev: 0.28, music: true });
}
function bass(t0, m, dur = 0.22, g = 0.3) {
  const lp = biquad("lp", 300, 0.9); let p1 = 0, p2 = 0; const f = mtof(m);
  voice(t0, dur + 0.05, (i, t) => { p1 += f / SR; p2 += (f * 1.005) / SR; if (i % 32 === 0) lp.set(160 + 1100 * Math.exp(-t * 16), 1.0); const a = Math.min(1, t * 300) * (t < dur ? 1 : Math.exp(-(t - dur) * 60)); return lp(saw(p1) + saw(p2) * 0.7 + Math.sin(TAU * p1 / 2) * 0.9) * a; }, { gain: g, music: true });
}
function pad(t0, dur, notes, g = 0.04, att = 0.6, cut = 1600, rel = 6) {
  notes.forEach(m => [-0.1, 0, 0.11].forEach((d, j) => {
    const lp = biquad("lp", cut, 0.6); let ph = rnd(); const f = mtof(m + d);
    voice(t0, dur + 3 / rel, (i, t) => { ph += f / SR; const a = Math.min(1, t / att) * (t < dur ? 1 : Math.exp(-(t - dur) * rel)); return lp(saw(ph)) * a; }, { gain: g, pan: (j - 1) * 0.65, rev: 0.45, music: true });
  }));
}
function stab(t0, notes, g = 0.1, dur = 0.4, music = false) {
  notes.forEach((m, k) => { const lp = biquad("lp", 3000, 0.8); let p = rnd(), q = rnd(); const f = mtof(m);
    voice(t0, dur, (i, t) => { p += f / SR; q += (f * 1.007) / SR; if (i % 32 === 0) lp.set(600 + 4200 * Math.exp(-t * 13), 0.8); return lp(saw(p) + saw(q)) * Math.exp(-t * 6.5); }, { gain: g, pan: (k - (notes.length - 1) / 2) * 0.3, rev: 0.3, music }); });
}
// mallet/bell — the sonic logo's voice
function bell(t0, m, g = 0.14, pan = 0, dec = 1) { const f = mtof(m); voice(t0, 2.4 * dec, (i, t) => [[1, 1, 2.0], [2.0, 0.42, 3.4], [3.01, 0.22, 5], [4.2, 0.12, 7], [0.5, 0.25, 1.6]].reduce((s, [r, a, d]) => s + Math.sin(TAU * f * r * t) * a * Math.exp(-t * d / dec), 0) * Math.min(1, t * 900), { gain: g, pan, rev: 0.5 }); }
function marimba(t0, m, g = 0.18, pan = 0) { const f = mtof(m); voice(t0, 0.5, (i, t) => (Math.sin(TAU * f * t) + Math.sin(TAU * f * 4 * t) * 0.25 * Math.exp(-t * 40)) * Math.exp(-t * 9) * Math.min(1, t * 1200), { gain: g, pan, rev: 0.25 }); }

// ── UI / foley ────────────────────────────────────────────────────────────────
function click(t0, g = 0.45, pan = 0.1) { voice(t0, 0.08, (i, t) => Math.sin(TAU * 2700 * t) * Math.exp(-t * 450) * 0.7 + noise() * Math.exp(-t * 1200) * 0.6 + Math.sin(TAU * 180 * t) * Math.exp(-t * 80) * 0.5, { gain: g, pan }); }
function keycap(t0, g = 0.6, pan = 0) { const bp = biquad("bp", 1800, 1.4); voice(t0, 0.16, (i, t) => bp(noise()) * Math.exp(-t * 90) * 2 + Math.sin(TAU * 140 * t) * Math.exp(-t * 40) * 0.8 + Math.sin(TAU * 620 * t) * Math.exp(-t * 60) * 0.3, { gain: g, pan, rev: 0.12 }); }
function tick(t0, g = 0.08, pan = 0) { const bp = biquad("bp", 3000 + rnd() * 2400, 2.2); voice(t0, 0.03, (i, t) => bp(noise()) * Math.exp(-t * 320) * 3, { gain: g, pan: pan + rnd() * 0.3 - 0.15 }); }
function popS(t0, m = 84, g = 0.2, pan = 0) { const f = mtof(m); let ph = 0; voice(t0, 0.14, (i, t) => { ph += (TAU * f * (0.72 + 0.28 * Math.min(1, t * 40))) / SR; return Math.sin(ph) * Math.exp(-t * 34); }, { gain: g, pan, rev: 0.15 }); }
function paper(t0, g = 0.5, pan = 0, tone = 1) { // a sheet landing: soft noise slap + low thump
  const bp = biquad("bp", 900 * tone, 0.9), lp = biquad("lp", 2600, 0.7); let ph = 0;
  voice(t0, 0.25, (i, t) => { ph += (TAU * 120 * tone) / SR; return lp(bp(noise())) * Math.exp(-t * 34) * 2.4 + Math.sin(ph) * Math.exp(-t * 26) * 0.6; }, { gain: g, pan, rev: 0.1 });
}
function stamp(t0, g = 0.9) { // rubber stamp: thud + crunch + ink smack
  let ph = 0; const bp = biquad("bp", 520, 1.2), hp = biquad("hp", 2600, 0.7);
  voice(t0, 0.45, (i, t) => { ph += (TAU * (70 + 90 * Math.exp(-t * 30))) / SR; return Math.tanh(Math.sin(ph) * Math.exp(-t * 9) * 2.2) * 0.9 + bp(noise()) * Math.exp(-t * 28) * 1.6 + hp(noise()) * Math.exp(-t * 70) * 0.5; }, { gain: g, rev: 0.2 });
}
function whoosh(t0, dur, f0, f1, g = 0.32, p0 = -0.6, p1 = 0.6) {
  const bp = biquad("bp", f0, 0.9), bp2 = biquad("bp", f0 * 1.5, 1.4);
  voice(t0, dur, (i, t) => { const u = t / dur; if (i % 32 === 0) { const f = f0 * Math.pow(f1 / f0, u); bp.set(f, 0.9); bp2.set(f * 1.6, 1.6); } const n = noise(); return (bp(n) * 2 + bp2(n) * 0.8) * Math.pow(Math.sin(Math.PI * Math.min(1, u * 1.15)), 2); }, { gain: g, pan: t => p0 + (p1 - p0) * (t / dur), rev: 0.1 });
}
function riser(t0, dur, g = 0.2, f0 = 300, f1 = 7000) { const hp = biquad("hp", f0, 0.7); let ph = 0;
  voice(t0, dur, (i, t) => { const u = t / dur; if (i % 32 === 0) hp.set(f0 + (f1 - f0) * u * u, 0.7); ph += (TAU * (180 + 720 * u * u)) / SR; return (hp(noise()) * 0.9 + saw(ph / TAU) * 0.18) * u * u; }, { gain: g, rev: 0.3 }); }
function marker(t0, dur = 0.35, g = 0.16) { const bp = biquad("bp", 2200, 3); voice(t0, dur, (i, t) => { const u = t / dur; if (i % 32 === 0) bp.set(1800 + 1600 * u, 4); return bp(noise()) * Math.sin(Math.PI * u) * 2.2; }, { gain: g, pan: t => -0.3 + 0.6 * (t / dur) }); }
function coin(t0, g = 0.12) { bell(t0, 93, g, 0.25, 0.25); bell(t0 + 0.07, 100, g * 0.9, 0.3, 0.25); }
function blip(t0, m = 96, g = 0.06) { marimba(t0, m, g); }


// ════════════════════════════════ ARRANGEMENT ════════════════════════════════
// felt-tip on paper: band-passed noise with paper-tooth grain, lifting off at the end
function pen(t0, dur, g = 0.16, pan = 0, tone = 1) {
  const bp = biquad("bp", 2600 * tone, 1.1), hp = biquad("hp", 5200, 0.7); let gr = 1;
  voice(t0, dur, (i, t) => { const u = t / dur; if (i % 40 === 0) gr = 0.45 + 0.55 * rnd(); const e = Math.min(1, t * 120) * Math.pow(1 - u, 0.7); return (bp(noise()) * 2.0 + hp(noise()) * 0.5) * e * gr; }, { gain: g, pan, rev: 0.05 });
}
// a taut thread: a near-sine that bends up a hair as it pulls tight
function zing(t0, dur, m, g = 0.08) { let p1 = 0, p2 = 0; const f = mtof(m);
  voice(t0, dur + 1.2, (i, t) => { p1 += (TAU * f * (1 + 0.012 * Math.min(1, t / dur))) / SR; p2 += (TAU * f * 2.004) / SR; const a = Math.min(1, t / 0.015) * (t < dur ? 1 : Math.exp(-(t - dur) * 3.5)); return (Math.sin(p1) + 0.25 * Math.sin(p2)) * a; }, { gain: g, rev: 0.45 }); }

const pr = mulberry32(31);
// 0 · hook — four strokes and a slash, close enough to hear the nib
pad(0, 3.95, [38, 45, 50], 0.016, 0.05, 520, 6);
sub(0, 26, 1.0, 0.28);
C.tally.forEach((t, k) => pen(Math.max(0, t), C.tallyDur + 0.04, 0.34, -0.3 + k * 0.15, 0.85 + k * 0.05));
pen(C.slash, C.slashDur + 0.03, 0.42, 0.2, 1.25); paper(C.slash + C.slashDur, 0.5, 0.15, 0.7); kick(C.slash + C.slashDur, 0, 0.45);
// pull back: the room opens
whoosh(C.pull[0] - 0.06, 0.7, 3800, 260, 0.28, 0.25, -0.25); sub(C.pull[0], 26, 1.6, 0.5); kick(C.pull[0], 1, 0.5);
// scatter: one scratch per mark, panned and pitched apart, a few soft notes under the first ones
const DMIN = [62, 65, 69, 72, 74, 77];
C.blooms.forEach((t, k) => { const pan = pr() * 1.4 - 0.7; pen(t, C.bloomDur[k] + 0.03, 0.15 + pr() * 0.06, pan, 0.75 + pr() * 0.7); if (k < 6) pluck(t, DMIN[k] - 12, 0.06, pan, 1800); });
for (let t = 2.0; t < 4.0 - 1e-6; t += 0.5) sub(t, 26, 0.42, 0.14 + (t - 2) * 0.09);
for (let t = 3.0; t < 4.0 - 1e-6; t += 0.125) hat(t, false, 0.02 + (t - 3) * 0.05, Math.round(t * 8) % 2 ? 0.25 : -0.25);
riser(3.0, 1.0, 0.15, 400, 8000);
// 1 · the thread
kick(C.thread[0], 1, 0.7); sub(C.thread[0], 26, 1.3, 0.5); zing(C.thread[0], 0.5, 74, 0.08); marker(C.thread[0], 0.5, 0.12);
pad(4.0, 3.4, [50, 57, 62, 65, 69], 0.02, 0.8, 2400, 40);
// every mark snaps on: a wooden tick per 32nd, climbing D-minor pentatonic
const PENT = [62, 65, 67, 69, 72, 74, 77, 79, 81, 84];
C.snaps.forEach((t, k) => { const pan = k % 2 ? -0.35 : 0.35; marimba(t, PENT[Math.round((k * 9) / (C.snaps.length - 1))], 0.12, pan); click(t, 0.1, pan); });
for (let t = 4.5; t < 6.5 - 1e-6; t += 0.5) kick(t, 0, 0.55);
for (let t = 4.5; t < 6.5 - 1e-6; t += 0.25) bass(t, 38, 0.15, 0.15);
for (let t = 4.5; t < 6.0; t += 0.5) hat(t + 0.25, false, 0.05, 0.2);
// 2 · order, then the coil
whoosh(C.pullOut[0], 0.5, 2400, 400, 0.16, 0.3, -0.3);
bell(6.5, 62, 0.06, 0, 1.2);
whoosh(C.coil[0], 0.45, 300, 3600, 0.3, -0.5, 0.5); revCym(C.coil[1], 0.5, 0.2); riser(7.0, 0.5, 0.12, 500, 9000);
// 7.5–7.75: held breath. then the two taps fall in as eyes
C.eyes.forEach((t, k) => { popS(t, 86 + k * 4, 0.16, k ? 0.3 : -0.3); paper(t, 0.25, k ? 0.3 : -0.3, 1.6); });
// 3 · the mark: sonic logo D–F#–A over one warm chord
kick(C.hit, 1); sub(C.hit, 26, 3.0, 0.65); crash(C.hit, 0.1); paper(C.hit, 0.4, 0, 0.6);
[[0, 74], [0.125, 78], [0.25, 81]].forEach(([d, m], k) => bell(C.hit + d, m, 0.15, (k - 1) * 0.3, 1.4));
pad(C.hit, 3.0, [38, 50, 57, 62, 66, 69, 74], 0.024, 0.05, 2000, 0.9);
C.letters.forEach((t, k) => tick(t + 0.05, 0.05, (k - 3) * 0.1));
for (let i = 0; i < TL.line.length; i++) if (TL.line[i] !== " ") tick(C.type + i * C.cps, 0.035, 0.1);
pen(C.under, 0.26, 0.12, 0.2, 1.3); marimba(C.under + 0.22, 86, 0.09, 0.2);
blip(C.blink, 98, 0.035);

// ════════════════════════════════ MIXDOWN ════════════════════════════════════
// music bus: sidechain + a filter that closes for the lights-down and opens at the drop
const cutAt = t => t < 4 ? 2200 : t < 6.5 ? 2200 * Math.pow(18000 / 2200, (t - 4) / 2.5) : 18000;
{ const lpL = biquad("lp", 18000, 0.7), lpR = biquad("lp", 18000, 0.7);
  for (let j = 0; j < N; j++) { if (j % 64 === 0) { const c = cutAt(j / SR); lpL.set(c, 0.7); lpR.set(c, 0.7); } const g = Duck[j]; L[j] += lpL(ML[j] * g); R[j] += lpR(MR[j] * g); } }
function reverb(inp, off) {
  const out = new Float32Array(N);
  const combs = [1557, 1617, 1491, 1422, 1277, 1356, 1188, 1116].map(d => ({ b: new Float32Array(d + off), i: 0, f: 0 }));
  const aps = [556, 441, 341, 225].map(d => ({ b: new Float32Array(d + off), i: 0 }));
  for (let j = 0; j < N; j++) {
    let s = 0; const x = inp[j];
    for (const c of combs) { const y = c.b[c.i]; c.f = y * 0.7 + c.f * 0.3; c.b[c.i] = x + c.f * 0.84; c.i = (c.i + 1) % c.b.length; s += y; }
    s /= combs.length;
    for (const a of aps) { const y = a.b[a.i]; const v = -s + y; a.b[a.i] = s + y * 0.5; a.i = (a.i + 1) % a.b.length; s = v; }
    out[j] = s;
  }
  return out;
}
const rl = reverb(RvL, 0), rr = reverb(RvR, 23);
const fade = j => { const t = j / SR; return t > DUR - 0.8 ? Math.max(0, (DUR - t) / 0.8) : t < 0.004 ? t / 0.004 : 1; };
const OL = new Float32Array(N), OR = new Float32Array(N);
let pk = 0, hot = 0;
for (let j = 0; j < N; j++) { const a = L[j] + rl[j] * 0.8, b = R[j] + rr[j] * 0.8; pk = Math.max(pk, Math.abs(a), Math.abs(b)); if (Math.abs(a) > 1.2) hot++; }
const PRE = 0.9 / pk; // headroom first, then gentle saturation only on the very top
for (let j = 0; j < N; j++) { const g = fade(j); OL[j] = Math.tanh((L[j] + rl[j] * 0.8) * PRE * 1.25) / 1.25 * g; OR[j] = Math.tanh((R[j] + rr[j] * 0.8) * PRE * 1.25) / 1.25 * g; }
console.log(`bus peak ${pk.toFixed(2)} (${(hot / N * 100).toFixed(2)}% samples > 1.2) → pre-gain ${(20 * Math.log10(PRE)).toFixed(1)} dB`);

function wav(path, l, r) {
  const n = l.length, buf = Buffer.alloc(44 + n * 8);
  buf.write("RIFF", 0); buf.writeUInt32LE(36 + n * 8, 4); buf.write("WAVE", 8); buf.write("fmt ", 12);
  buf.writeUInt32LE(16, 16); buf.writeUInt16LE(3, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 8, 28); buf.writeUInt16LE(8, 32); buf.writeUInt16LE(32, 34);
  buf.write("data", 36); buf.writeUInt32LE(n * 8, 40);
  for (let i = 0; i < n; i++) { buf.writeFloatLE(l[i], 44 + i * 8); buf.writeFloatLE(r[i], 48 + i * 8); }
  writeFileSync(path, buf);
}
mkdirSync(`${here}/out`, { recursive: true });
const raw = `${here}/out/mix_raw.wav`, fin = `${here}/out/mix.wav`;
wav(raw, OL, OR);

// loudness: static gain to -14 LUFS + a true-peak-safe limiter (no AGC pumping)
const meas = f => { const o = spawnSync("ffmpeg", ["-hide_banner", "-i", f, "-af", "loudnorm=I=-14:TP=-1:LRA=11:print_format=json", "-f", "null", "-"]).stderr.toString(); return JSON.parse(o.slice(o.lastIndexOf("{"), o.lastIndexOf("}") + 1)); };
const st = meas(raw); let gain = -14 - +st.input_i, st2;
for (let pass = 0; pass < 5; pass++) {
  execFileSync("ffmpeg", ["-v", "error", "-y", "-i", raw, "-af", `volume=${gain.toFixed(3)}dB,aresample=192000,alimiter=limit=0.85:attack=1:release=50:level=false,aresample=48000`, "-c:a", "pcm_s24le", fin]);
  st2 = meas(fin);
  if (Math.abs(+st2.input_i + 14) < 0.1) break;
  gain += -14 - +st2.input_i;
}
console.log(`loudness: raw ${st.input_i} LUFS → ${st2.input_i} LUFS, TP ${st2.input_tp} dBTP, LRA ${st2.input_lra}`);

// measure the beat grid from the kick stem (the 4.5–6.0 pulse)
const env = new Float32Array(N); let e = 0;
for (let j = 0; j < N; j++) { const x = Math.abs(KB[j]); e = Math.max(x, e * 0.999); env[j] = e; }
const hop = 16, flux = []; for (let j = hop; j < N; j += hop) flux.push([j / SR, env[j] - env[j - hop]]);
const fmax = flux.reduce((m, f) => Math.max(m, f[1]), 0), onsets = [];
for (let i = 1; i < flux.length - 1; i++) { const [t, d] = flux[i]; if (d < 0.18 * fmax || d < flux[i - 1][1] || d < flux[i + 1][1]) continue; if (onsets.length && t - onsets[onsets.length - 1] < 0.2) continue; onsets.push(t); }
const grid = onsets.filter(t => t >= 4.4 && t < 6.4), idx = grid.map(t => Math.round((t - 4.5) / 0.5));
const n = grid.length, sx = idx.reduce((a, b) => a + b, 0), sy = grid.reduce((a, b) => a + b, 0), sxx = idx.reduce((a, b) => a + b * b, 0), sxy = idx.reduce((a, b, i) => a + b * grid[i], 0);
const period = (n * sxy - sx * sy) / (n * sxx - sx * sx), phase0 = (sy - period * sx) / n, offset = phase0 - 4.5;
const dev = grid.map((t, i) => Math.abs(t - (phase0 + idx[i] * period)));
const out = { bpm: +(60 / period).toFixed(3), period: +period.toFixed(6), offset: +offset.toFixed(5), maxDeviationMs: +(Math.max(...dev) * 1000).toFixed(2), beats: Array.from({ length: Math.round(DUR / period) }, (_, k) => +(offset + k * period).toFixed(5)), onsets: onsets.map(t => +t.toFixed(4)) };
writeFileSync(`${here}/beats.json`, JSON.stringify(out, null, 1));
console.log(`beat grid: ${out.bpm} BPM, offset ${(offset * 1000).toFixed(2)} ms, max dev ${out.maxDeviationMs} ms over ${n} kicks`);
