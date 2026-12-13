// node synth.mjs → out/mix.wav (-14 LUFS, -1 dBTP) + beats.json
// Original 120 BPM score + sound design, all synthesized here and placed from
// film/timeline.js, so picture and sound share one clock.
// Arc: the chaos is in D minor; the mark lands on a D-major triad (the sonic logo,
// D–F#–A); the product runs on D–Bm–G–A; Ask Chapt drops to a dark pulse; Approve
// is the drop; the end resolves the logo motif to the octave over a held D major.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import vm from "node:vm";
import { dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const ctx = { module: {} }; vm.runInNewContext(readFileSync(`${here}/film/timeline.js`, "utf8"), ctx);
const TL = ctx.TL, C = TL.c;
const SR = 48000, DUR = TL.dur, N = Math.ceil(SR * DUR);
const L = new Float32Array(N), R = new Float32Array(N);      // sfx / drums bus
const ML = new Float32Array(N), MR = new Float32Array(N);    // music bus (ducked, filtered)
const RvL = new Float32Array(N), RvR = new Float32Array(N);  // reverb send
const Duck = new Float32Array(N).fill(1);
const KB = new Float32Array(N);                              // kick stem (beat measurement)

function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rnd = mulberry32(20261008);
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
const CH = { D: [62, 66, 69], Bm: [59, 62, 66], G: [55, 59, 62], A: [57, 61, 64], Dm: [62, 65, 69], Bb: [58, 62, 65], C: [60, 64, 67] };
const ROOT = { D: 38, Bm: 35, G: 31, A: 33, Dm: 38, Bb: 34, C: 36 };
const LOOP = ["D", "Bm", "G", "A"];
const chordAt = t => LOOP[Math.floor(t / 2) % 4];
const groove = (a, b, { hats = true, clapOn = true, bassOn = true, arp = true, kickOn = true, arpG = 0.13 } = {}) => {
  for (let t = a; t < b - 1e-6; t += 0.5) if (kickOn) kick(t);
  if (clapOn) for (let t = Math.ceil((a - 0.5) / 1) * 1 + 0.5; t < b; t += 1) clap(t, 0.38);
  if (hats) for (let t = a; t < b - 1e-6; t += 0.125) { const k = Math.round((t - a) * 8) % 4; hat(t, k === 2 && Math.round(t * 8) % 8 === 6, k === 2 ? 0.09 : 0.035, k % 2 ? 0.28 : -0.12); }
  if (bassOn) for (let t = a; t < b - 1e-6; t += 0.25) { const r = ROOT[chordAt(t)] + 12; bass(t, Math.round(t * 4) % 2 ? r + 12 : r, 0.17, 0.27); }
  if (arp) for (let t = a; t < b - 1e-6; t += 0.125) { const ch = CH[chordAt(t)], k = Math.round(t * 8) % 8, o = [0, 1, 2, 3, 2, 1, 2, 3][k]; pluck(t, ch[o % 3] + 12 + (o === 3 ? 12 : 0), arpG, k % 2 ? 0.35 : -0.35); }
  for (let t = Math.ceil(a / 2) * 2; t < b; t += 2) pad(t, 2, CH[chordAt(t)].map(n => n - 12), 0.016, 0.3, 1400);
};

// ── 1 · chaos (0–6): D minor, a slam per scrap, accelerating ──
const HOOKN = [50, 53, 57, 60, 62, 65, 69, 72, 74, 77];
C.scraps.forEach((t, k) => {
  kick(t, 0, k < 5 ? 1 : 0.7); paper(t, 0.55, (k % 2 ? 0.4 : -0.4), 0.8 + (k % 4) * 0.15);
  stab(t, [HOOKN[k], HOOKN[k] + 7], k < 5 ? 0.07 : 0.05, k < 5 ? 0.3 : 0.15);
  if (k > 0) whoosh(t - 0.12, 0.16, 600, 3800, 0.18, k % 2 ? 0.5 : -0.5, k % 2 ? -0.5 : 0.5);
});
sub(0, 26, 1.4, 0.55); crash(0, 0.18);
for (let t = 1.5; t < 3; t += 0.125) hat(t, false, 0.03 + (t - 1.5) * 0.03, 0.2);
// pull-out: the room opens
kick(C.pullOut, 1); sub(C.pullOut, 26, 1.6, 0.6); crash(C.pullOut, 0.26);
whoosh(C.pullOut - 0.05, 0.5, 4000, 300, 0.35, 0.3, -0.3);
pad(3, 2.9, [50, 53, 57, 62], 0.022, 0.4, 1100, 10);
[3.0, 3.125, 3.25, 3.5].forEach((t, k) => { marimba(t, [62, 65, 69, 74][k], 0.16, (k - 1.5) * 0.3); });
for (let t = 3.5; t < 5.75; t += 0.25) bass(t, 26 + 12, 0.15, 0.22 + (t - 3.5) * 0.04);
for (let t = 4; t < 5.75; t += 0.125) hat(t, false, 0.03 + (t - 4) * 0.04, 0.15);
riser(4.0, 1.75, 0.24); revCym(5.75, 1.2, 0.24);
whoosh(C.suck, 1.0, 200, 5200, 0.38, -0.7, 0.0);
// 5.75–6.0: silence before the mark

// ── 2 · the mark (6.0): sonic logo D–F#–A ──
kick(C.stamp, 1); sub(C.stamp, 26, 2.0, 0.7); stamp(C.stamp, 0.85); crash(C.stamp, 0.24);
[[C.stamp, 74], [C.eyes[0], 78], [C.smile, 81]].forEach(([t, m], k) => bell(t, m, 0.16, (k - 1) * 0.3));
C.eyes.forEach((t, k) => blip(t, 98 + k * 2, 0.07));
pad(6, 2, [50, 57, 62, 66, 69], 0.02, 0.15, 2200);
whoosh(C.word, 0.5, 500, 2600, 0.2, -0.6, 0.4);
"ChaptOS".split("").forEach((_, i) => tick(C.word + i * 0.035 + 0.1, 0.05));
for (let t = 7.0; t < 7.0 + 37 / 46; t += 1 / 46) tick(t, 0.035, 0.1);
for (let t = 6.5; t < 8; t += 0.25) pluck(t, CH.D[Math.round(t * 4) % 3] + 12, 0.1, (Math.round(t * 4) % 2 ? 0.3 : -0.3));
for (let t = 6.5; t < 8; t += 0.5) hat(t + 0.25, false, 0.06);
clap(7.5, 0.25);
riser(7.0, 1.0, 0.14); whoosh(C.morph, 0.85, 300, 3000, 0.28, -0.3, 0.3);

// ── 3 · product groove 8–34 ──
groove(8, 9, { clapOn: false, hats: false, arp: true, bassOn: true });
groove(9, 15.5);
crash(9, 0.18);
// dashboard pieces land on a rising pentatonic
const PENT = [74, 76, 78, 81, 83, 86, 88, 90, 93];
[9.0, C.dial, ...C.meas, 9.75, 9.8125, 9.875, 9.9375].forEach((t, k) => popS(t, PENT[k % 9], 0.13, k % 2 ? 0.3 : -0.3));
whoosh(C.explode, 1.0, 250, 2200, 0.3, -0.4, 0.4); sub(C.explode, 31, 0.8, 0.4);
C.dLines.forEach((t, k) => { stab(t, CH[chordAt(t)].map(n => n + 12), 0.05, 0.3); });
marker(C.dHi, 0.4, 0.15);
C.rows.forEach((t, k) => paper(t, 0.25, (k - 1) * 0.3, 1.4));
// dash → desk whip
revCym(15.85, 0.8, 0.2); whoosh(15.45, 0.55, 300, 5000, 0.42, -0.8, 0.8);
groove(16, 34);
for (let t = 15.5; t < 16; t += 0.125) snare(t, 0.05 + (t - 15.5) * 0.4);
// plate arrivals: a crash-lite + kick accent; the whips between
C.plates.forEach((t, i) => {
  crash(t, i === 0 ? 0.2 : 0.08, i % 2 ? 0.3 : -0.3); sub(t, ROOT[chordAt(t)] - 12 + 24, 0.5, 0.35);
  if (i > 0) { whoosh(t - 0.42, 0.5, 400, 4200, 0.28, i % 2 ? -0.8 : 0.8, i % 2 ? 0.8 : -0.8); revCym(t, 0.5, 0.12); }
  for (let k = 0; k < 6; k++) tick(t + 0.125 + k * 0.125, 0.03);
});
// p1 · members
stamp(C.p1.stamp, 0.55); click(C.p1.copy, 0.4); popS(C.p1.copy + 0.1, 86, 0.12);
C.p1.reqs.forEach((t, k) => paper(t, 0.3, 0.4, 1.3 + k * 0.1));
C.p1.ok.forEach((t, k) => { click(t, 0.4, 0.2); marimba(t + 0.1, [74, 78, 81][k], 0.17, 0.2); });
// p2 · events
[[C.p2.type[0], 15, 44], [C.p2.type[1], 21, 70], [C.p2.type[2], 12, 60]].forEach(([a, n, cps]) => { for (let i = 0; i < n; i++) tick(a + i / cps, 0.045, -0.2); });
click(C.p2.kind, 0.3); click(C.p2.att, 0.3); popS(C.p2.att, 81, 0.1);
click(C.p2.add, 0.5); whoosh(C.p2.add, 0.14 + 0.1, 900, 3200, 0.2, -0.4, 0.4); paper(C.p2.drop, 0.45, 0.3, 1.5); marimba(C.p2.drop, 86, 0.18, 0.3);
popS(C.p2.toast, 90, 0.12);
// p3 · check-in — the room fills (a tick per arrival, rising)
click(C.p3.here, 0.5); marimba(C.p3.here + 0.12, 81, 0.2, 0.3);
for (let k = 0; k < 37; k++) { const u = k / 37, t = C.p3.flood[0] + (C.p3.flood[1] - C.p3.flood[0]) * (1 - Math.pow(1 - u, 1.6)); popS(t, 74 + Math.round(u * 19), 0.05, Math.sin(k * 2.3) * 0.6); }
click(C.p3.close, 0.45); stamp(C.p3.stamp, 0.7); sub(C.p3.stamp, 26, 0.6, 0.45);
// p4 · treasury
click(C.p4.log, 0.4); whoosh(C.p4.sheet, 0.35, 300, 1500, 0.18, 0, 0);
for (let i = 0; i < 8; i++) tick(C.p4.type[0] + i / 40, 0.045); for (let i = 0; i < 6; i++) tick(C.p4.type[1] + i / 34, 0.045);
click(C.p4.cat, 0.3); click(C.p4.save, 0.5); whoosh(C.p4.save + 0.1, 0.25, 1500, 300, 0.15, 0, 0);
paper(C.p4.row, 0.3, -0.2, 1.4); coin(C.p4.row + 0.05, 0.13);
for (let k = 0; k < 10; k++) tick(C.p4.row + k * 0.07, 0.03, 0.3);
marker(C.p4.paid, 0.25, 0.12); whoosh(C.p4.gone, 0.4, 2000, 500, 0.1, 0.3, 0.3);
// p5 · minutes → tasks
C.p5.heads.forEach((t, k) => tick(t, 0.06));
for (let t = C.p5.lines[0]; t < C.p5.lines[0] + 0.9; t += 1 / 40) tick(t, 0.025, -0.2);
C.p5.ai.forEach(a => { for (let i = 0; i < 26; i++) tick(a + i / 90, 0.025, -0.1); });
C.p5.lift.forEach((t, k) => { marker(t, 0.2, 0.1); paper(t + 0.08, 0.4, 0.5, 1.1); whoosh(t + 0.02, 0.3, 700, 2800, 0.16, -0.2, 0.6); marimba(t + 0.3, [81, 86][k], 0.15, 0.5); });
// p6 · roles
C.p6.ticks.forEach((t, k) => { click(t, 0.25, -0.3); marimba(t, PENT[k + 1], 0.1, -0.3); });
click(C.p6.hot, 0.3); whoosh(C.p6.fly, 0.45, 500, 2400, 0.22, -0.3, 0.5); paper(C.p6.fly + 0.45, 0.35, 0.5, 1.6);
C.p6.keys.forEach((t, k) => marimba(t, [86, 90, 93][k], 0.13, 0.4));
keycap(C.p6.unlock, 0.45, 0.3); bell(C.p6.unlock + 0.06, 86, 0.08, 0.3, 0.5);
click(C.p6.tick, 0.25, -0.3);
// overhead: the crane up + threads
whoosh(C.crane, 1.0, 200, 3000, 0.34, -0.3, 0.3);
marker(C.threads, 1.1, 0.08);
C.all.forEach((t, k) => { kick(t, 1, 0.8); stab(t, CH.D.map(n => n + (k ? 12 : 0)), 0.07, 0.4); });
for (let t = 35.0; t < 35.5; t += 0.0625) snare(t, 0.04 + (t - 35) * 0.35);

// ── 4 · Ask Chapt (35.5–48): lights down, a dark pulse, the ledger thinking ──
whoosh(35.4, 0.75, 3000, 120, 0.3, 0.3, -0.3); sub(35.5, 26, 2.2, 0.5);
pad(36.0, 4.0, [47, 54, 59, 62], 0.022, 1.0, 900, 1.5);             // Bm, dark
for (let t = 36.0; t < 48; t += 0.5) { const near = t >= 46; sub(t, 23, 0.35, near ? 0.32 : 0.24); }   // heartbeat
for (let t = 40.0; t < 46; t += 0.25) bass(t, (t < 43 ? 35 : 31) + 12 + (Math.round(t * 4) % 4 === 3 ? 7 : 0), 0.14, 0.16 + (t - 40) * 0.012);   // pulse under the thinking
for (let t = 40.0; t < 46; t += 1) kick(t, 0, 0.45);
whoosh(C.keysUp, 0.6, 150, 900, 0.18, -0.2, 0.2);
keycap(C.cmd, 0.75, -0.25); keycap(C.k, 0.8, 0.25);
whoosh(C.unfold, 0.5, 300, 2400, 0.28, 0, 0); paper(C.unfold + 0.35, 0.35, 0, 0.7);
{ const Q = 51, d = (C.type[1] - C.type[0]) / Q; for (let i = 0; i < Q; i++) keycap(C.type[0] + i * d, 0.11 + (i % 3 === 0 ? 0.05 : 0), (i % 5 - 2) * 0.08); }
click(C.send, 0.5); whoosh(C.send, 0.4, 800, 3600, 0.24, -0.2, 0.4);
// thinking: a 16th tick-pulse with an arp opening up
for (let t = 40.0; t < 43.0; t += 0.125) tick(t, 0.03 + ((t * 8) % 4 === 0 ? 0.03 : 0), 0.2);
for (let t = 40.0; t < 43.0; t += 0.125) { const k = Math.round(t * 8) % 8; pluck(t, [59, 62, 66, 71, 66, 62, 66, 69][k] + 12, 0.07 + (t - 40) * 0.02, k % 2 ? 0.4 : -0.4, 1200 + (t - 40) * 900); }
pad(40, 3, [47, 54, 59, 62, 66], 0.02, 0.6, 1300, 3);
C.found.forEach((t, k) => { bell(t, [78, 81, 86][k], 0.08, (k - 1) * 0.4, 0.5); });
whoosh(C.owe[0] - 0.12, 0.4, 300, 1800, 0.2, -0.8, -0.3); whoosh(C.miss[0] - 0.12, 0.4, 300, 1800, 0.2, -0.8, -0.3);
for (let i = 0; i < 8; i++) popS(C.owe[0] + (C.owe[1] - C.owe[0]) * i / 7, 76 + i, 0.06, -0.5);
for (let i = 0; i < 6; i++) popS(C.miss[0] + (C.miss[1] - C.miss[0]) * i / 5, 72 + i, 0.06, -0.5);
// the overlap: two tones glide into unison, then three bells for the three names
{ let p1 = 0, p2 = 0; voice(C.cross, 0.7, (i, t) => { const u = Math.min(1, t / 0.55), e = u * u * (3 - 2 * u); p1 += (TAU * mtof(66 - 4 * (1 - e))) / SR; p2 += (TAU * mtof(66 + 5 * (1 - e))) / SR; return (Math.sin(p1) + Math.sin(p2)) * 0.5 * Math.sin(Math.PI * Math.min(1, t / 0.7)); }, { gain: 0.12, rev: 0.4 }); }
[0, 1, 2].forEach(k => bell(C.cross + 0.5 + k * 0.0625, [86, 90, 93][k], 0.1, (k - 1) * 0.5, 0.6));
// the answer
whoosh(C.fold, 0.35, 2400, 600, 0.14, 0, 0);
bell(C.verdict, 74, 0.12, -0.2); bell(C.verdict + 0.0625, 81, 0.11, 0.2); marker(C.verdict + 0.3, 0.4, 0.12);
C.rowsA.forEach((t, k) => { whoosh(t - 0.1, 0.4, 600, 2600, 0.12, -0.7, 0.3); popS(t + 0.3, PENT[k + 2], 0.12, 0.3); });
pad(43, 3, [43, 50, 55, 59, 62], 0.022, 0.4, 1600, 3);   // G — lifting
paper(C.writ, 0.45, 0.2, 0.9); whoosh(C.writ, 0.5, 400, 1600, 0.16, 0.2, 0.2);
for (let i = 0; i < 40; i++) tick(C.msg[0] + i * (C.msg[1] - C.msg[0]) / 40, 0.03, 0.2);
// tension into the drop
pad(46, 2, [45, 52, 57, 61, 64], 0.026, 0.6, 1800, 30);   // A — dominant
riser(46.0, 2.0, 0.28, 300, 9000);
for (let t = 47.0; t < 47.875; t += 0.0625) snare(t, 0.03 + (t - 47) * 0.32);
for (let t = 46.0; t < 47.875; t += 0.25) bass(t, 33 + 12, 0.12, 0.2);
C.nothing.forEach((t, k) => { kick(t, 0, 0.7); stab(t, [57, 61, 64].map(n => n + 12 * k), 0.06, 0.25); });
// 47.875–48.0: held breath

// ── 5 · Approve → the drop (48) ──
click(C.press, 0.8, 0.2); stamp(C.press + 0.01, 1.0); kick(C.press, 1); sub(C.press, 26, 1.6, 0.7); crash(C.press, 0.32);
whoosh(C.press + 0.02, 0.6, 200, 6000, 0.3, 0.2, -0.4);
stab(C.press, [62, 66, 69, 74], 0.1, 0.6);
groove(48, 53.5);
C.anyLines.forEach((t, k) => stab(t, CH[chordAt(t)].map(n => n + 12), 0.05, 0.25));
marker(C.anyHi, 0.4, 0.15);
whoosh(51.2, 0.55, 300, 4800, 0.36, 0.6, -0.6);
for (let i = 0; i < 56; i++) tick(51.5 + i / 70, 0.02, -0.3);
C.kinds.slice(1).forEach((t, k) => { paper(t, 0.4, (k % 3 - 1) * 0.5, 1.2 + k * 0.08); marimba(t, PENT[k], 0.16, (k % 3 - 1) * 0.5); });
whoosh(C.kindsOut - 0.1, 0.7, 4000, 200, 0.36, -0.3, 0.3);
for (let t = 53.0; t < 53.75; t += 0.125) snare(t, 0.04 + (t - 53) * 0.3);

// ── 6 · resolve (54–62) ──
crash(54, 0.22); kick(54, 1);
for (let t = 54; t < 55.5; t += 0.5) kick(t, 0, 0.7);
for (let t = 54; t < 55.75; t += 0.25) bass(t, ROOT[chordAt(t)] + 12, 0.17, 0.22);
pad(54, 1.75, CH.G.map(n => n - 12), 0.02, 0.3, 1200, 8);
for (let i = 0; i < 6; i++) paper(C.gather + i * 0.07 + 0.55, 0.22, (i - 2.5) * 0.25, 0.9 + i * 0.1);
whoosh(C.gather, 1.0, 250, 1800, 0.25, -0.5, 0.5);
// the tap: the stack squares up on the downbeat
paper(C.tap, 0.8, 0, 0.6); kick(C.tap, 0, 0.8); marimba(C.tap, 62, 0.2);
whoosh(C.sfold, 0.25, 400, 5000, 0.3, 0, 0); revCym(C.whole[0], 0.3, 0.18);
// the mark lands again; the tagline
kick(C.whole[0], 1); sub(C.whole[0], 26, 1.8, 0.6); stamp(C.whole[0], 0.6);
[[C.whole[0] + 0.125, 74], [C.whole[0] + 0.1875, 78], [C.whole[0] + 0.25, 81]].forEach(([t, m], k) => bell(t, m, 0.12, (k - 1) * 0.3));
pad(56, 2, [43, 50, 55, 59, 62, 67], 0.022, 0.2, 1800, 6);          // G
pad(57, 1, [45, 52, 57, 61, 64], 0.02, 0.2, 1800, 12);              // A (suspends into the lockup)
for (let t = 56; t < 58; t += 0.25) pluck(t, [74, 78, 81, 86][Math.round(t * 4) % 4], 0.08, Math.round(t * 4) % 2 ? 0.4 : -0.4);
for (let t = 56; t < 58; t += 0.5) { kick(t, 0, 0.6); hat(t + 0.25, false, 0.07); }
clap(57, 0.3); stab(C.whole[1], [57, 61, 64, 69], 0.06, 0.3);
marker(C.ctlHi, 0.42, 0.18);
riser(57.0, 1.0, 0.16);
// lockup — the sonic logo, resolved to the octave over D major
kick(C.lockup, 1); sub(C.lockup, 26, 3.5, 0.75); crash(C.lockup, 0.26);
[[0, 74], [0.125, 78], [0.25, 81], [0.5, 86]].forEach(([d, m], k) => bell(C.lockup + d, m, 0.17 - k * 0.01, (k - 1.5) * 0.3, k === 3 ? 1.8 : 1));
pad(C.lockup, 3.6, [38, 50, 57, 62, 66, 69, 74], 0.026, 0.12, 2400, 1.2);
stab(C.lockup, [62, 66, 69, 74], 0.08, 0.9);
"ChaptOS".split("").forEach((_, i) => tick(C.lockup + i * 0.04 + 0.1, 0.04));
paper(C.cta, 0.4, -0.3, 1.2); popS(C.cta, 81, 0.12, -0.3);
for (let i = 0; i < 11; i++) tick(C.url + i / 26, 0.04, 0.3);
click(C.click, 0.6, -0.2); marimba(C.click + 0.12, 86, 0.14, -0.2); marimba(C.click + 0.25, 93, 0.1, -0.2);
blip(C.blink, 98, 0.05);
bell(60.0, 62, 0.06, 0, 2.2);

// ════════════════════════════════ MIXDOWN ════════════════════════════════════
// music bus: sidechain + a filter that closes for the lights-down and opens at the drop
const cutAt = t => t < 35.4 ? 18000 : t < 36.1 ? 18000 * Math.pow(400 / 18000, (t - 35.4) / 0.7) : t < 48 ? 18000 : t < 54 ? 18000 : t < 56 ? 1200 + (t - 54) * 1500 : 18000;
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

// measure the beat grid from the kick stem (four-on-the-floor 16–34)
const env = new Float32Array(N); let e = 0;
for (let j = 0; j < N; j++) { const x = Math.abs(KB[j]); e = Math.max(x, e * 0.999); env[j] = e; }
const hop = 16, flux = []; for (let j = hop; j < N; j += hop) flux.push([j / SR, env[j] - env[j - hop]]);
const fmax = flux.reduce((m, f) => Math.max(m, f[1]), 0), onsets = [];
for (let i = 1; i < flux.length - 1; i++) { const [t, d] = flux[i]; if (d < 0.18 * fmax || d < flux[i - 1][1] || d < flux[i + 1][1]) continue; if (onsets.length && t - onsets[onsets.length - 1] < 0.2) continue; onsets.push(t); }
const grid = onsets.filter(t => t >= 16 && t < 34), idx = grid.map(t => Math.round((t - 16) / 0.5));
const n = grid.length, sx = idx.reduce((a, b) => a + b, 0), sy = grid.reduce((a, b) => a + b, 0), sxx = idx.reduce((a, b) => a + b * b, 0), sxy = idx.reduce((a, b, i) => a + b * grid[i], 0);
const period = (n * sxy - sx * sy) / (n * sxx - sx * sx), phase0 = (sy - period * sx) / n, offset = phase0 - 16;
const dev = grid.map((t, i) => Math.abs(t - (phase0 + idx[i] * period)));
const out = { bpm: +(60 / period).toFixed(3), period: +period.toFixed(6), offset: +offset.toFixed(5), maxDeviationMs: +(Math.max(...dev) * 1000).toFixed(2), beats: Array.from({ length: Math.round(DUR / period) }, (_, k) => +(offset + k * period).toFixed(5)), onsets: onsets.map(t => +t.toFixed(4)) };
writeFileSync(`${here}/beats.json`, JSON.stringify(out, null, 1));
console.log(`beat grid: ${out.bpm} BPM, offset ${(offset * 1000).toFixed(2)} ms, max dev ${out.maxDeviationMs} ms over ${n} kicks`);
