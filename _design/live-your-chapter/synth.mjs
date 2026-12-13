// node synth.mjs → out/score.wav (score + SFX synthesized on timeline.js, -14 LUFS)
// Clock and cues come from timeline.js so picture and sound share one source.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import vm from 'node:vm';
const ctx = {}; vm.createContext(ctx); vm.runInContext(readFileSync(new URL('./timeline.js', import.meta.url), 'utf8'), ctx);
const TL = ctx.TL, C = TL.c;
const SR = 48000, LEN = Math.ceil(SR * (TL.DUR + .2));
const TAU = Math.PI * 2;
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const rnd = mulberry(7);
const noise = () => rnd() * 2 - 1;
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);

// buses
const bus = () => [new Float32Array(LEN), new Float32Array(LEN)];
const MUS = bus(), SFX = bus(), VERB = bus();
function mix(B, t, buf, g = 1, pan = 0, send = 0) {
  const i0 = Math.round(t * SR), gl = g * Math.cos((pan + 1) * Math.PI / 4) * 1.414, gr = g * Math.sin((pan + 1) * Math.PI / 4) * 1.414;
  for (let i = 0; i < buf.length; i++) { const j = i0 + i; if (j < 0 || j >= LEN) continue; const v = buf[i]; B[0][j] += v * gl; B[1][j] += v * gr; if (send) { VERB[0][j] += v * gl * send; VERB[1][j] += v * gr * send; } }
}
// RBJ biquad
function biquad(type, f, q = .707) {
  const w = TAU * f / SR, c = Math.cos(w), s = Math.sin(w), a = s / (2 * q); let b0, b1, b2, a0, a1, a2;
  if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = b0; } else if (type === 'hp') { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = b0; } else { b0 = a; b1 = 0; b2 = -a; }
  a0 = 1 + a; a1 = -2 * c; a2 = 1 - a;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return x => { const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; return y; };
}
const make = (dur, fn) => { const n = Math.floor(dur * SR), b = new Float32Array(n); for (let i = 0; i < n; i++) b[i] = fn(i / SR, i); return b; };

/* ---------------- instruments ---------------- */
function kick(g = 1) { let ph = 0; return make(.5, t => { ph += TAU * (44 + 120 * Math.exp(-t * 30)) / SR; return (Math.sin(ph) * Math.exp(-t * 6.5) + (t < .004 ? noise() * .5 : 0)) * g; }); }
function clap() { const f = biquad('bp', 1300, 1.2); return make(.35, t => { const env = (t < .03 ? (Math.exp(-((t % .01) * 300))) : Math.exp(-(t - .03) * 16)); return f(noise()) * env * 2.4; }); }
function snare(g = 1) { const f = biquad('bp', 2200, .8); let ph = 0; return make(.25, t => { ph += TAU * 190 / SR; return (f(noise()) * 1.6 + Math.sin(ph) * .5 * Math.exp(-t * 30)) * Math.exp(-t * 18) * g; }); }
function hat(open = false) { const f = biquad('hp', 8000, .7); return make(open ? .3 : .06, t => f(noise()) * Math.exp(-t * (open ? 12 : 60))); }
function crash(dur = 2.6) { const f = biquad('hp', 4500, .6); return make(dur, t => f(noise()) * Math.exp(-t * 1.9) * .9); }
function bass(m, dur) { const f = biquad('lp', 420, 1.1); const fr = mtof(m); let p1 = 0, p2 = 0; return make(dur, t => { p1 = (p1 + fr / SR) % 1; p2 = (p2 + fr * 1.005 / SR) % 1; const s = (p1 * 2 - 1) + (p2 * 2 - 1) * .7 + Math.sin(TAU * p1) * 1.2; const env = Math.min(1, t / .004) * (t > dur - .03 ? (dur - t) / .03 : 1) * (0.75 + .25 * Math.exp(-t * 8)); return f(s) * env * .5; }); }
function pluck(m, dur = .7, bright = .5) { const fr = mtof(m), n = Math.round(SR / fr); const buf = new Float32Array(n).map(() => noise()); let idx = 0; const out = new Float32Array(Math.floor(dur * SR)); const damp = .5 + bright * .45; for (let i = 0; i < out.length; i++) { const a = buf[idx], b = buf[(idx + 1) % n]; const v = (a * damp + b * (1 - damp)) * .996; buf[idx] = v; out[i] = a * .5 + Math.sin(TAU * fr * i / SR) * .25 * Math.exp(-i / SR * 6); idx = (idx + 1) % n; } return out; }
function pad(ms, dur, cut = 1400) { const fs = []; ms.forEach(m => [-.08, 0, .08].forEach(d => fs.push(mtof(m + d)))); const f = biquad('lp', cut, .8); const ph = fs.map(() => rnd()); return make(dur, t => { let s = 0; fs.forEach((fr, k) => { ph[k] = (ph[k] + fr / SR) % 1; s += ph[k] * 2 - 1; }); const env = Math.min(1, t / .25) * Math.min(1, (dur - t) / .5); return f(s) * env * .09; }); }
function ping(f, g = 1) { return make(.35, t => (Math.sin(TAU * f * t * (1 + .03 * Math.exp(-t * 40))) + Math.sin(TAU * f * 2 * t) * .25) * Math.exp(-t * 11) * g); }
function pop(f0 = 900, f1 = 220, g = 1) { let ph = 0; return make(.12, t => { ph += TAU * (f1 + (f0 - f1) * Math.exp(-t * 55)) / SR; return Math.sin(ph) * Math.exp(-t * 32) * g; }); }
function swoosh(dur = .5, f0 = 400, f1 = 3000, g = 1) { let st = 0, lp = 0; return make(dur, t => { const k = t / dur; const f = f0 * Math.pow(f1 / f0, Math.sin(k * Math.PI / 2)); const w = TAU * f / SR; const n = noise(); st += w * (n - st) * .9; lp += (st - lp) * Math.min(1, w * 2); return (st - lp * .6) * Math.sin(k * Math.PI) ** 1.5 * 3.2 * g; }); }
function riser(dur) { let ph = 0; const f = biquad('bp', 1000, 2); return make(dur, t => { const k = t / dur; ph += TAU * (110 * Math.pow(8, k)) / SR; return ((ph / TAU % 1) * 2 - 1) * .18 * k * k + noise() * .25 * k ** 2.2; }); }
function scribble(dur, g = 1, seed = 1) { const f = biquad('bp', 2600, 1.6), f2 = biquad('hp', 900); const r = mulberry(seed); let jit = 1; return make(dur, t => { if ((t * SR | 0) % 1200 === 0) jit = .4 + r() * .8; const am = Math.abs(Math.sin(TAU * (7 + 3 * Math.sin(t * 5)) * t)) ** 1.5 * jit; const env = Math.min(1, t / .02) * Math.min(1, (dur - t) / .04); return f2(f(noise())) * am * env * 2.2 * g; }); }
function tick(g = 1, f = 4000) { const b = biquad('bp', f, 3); return make(.03, t => b(noise()) * Math.exp(-t * 220) * 3 * g); }
function ding(g = 1, base = 1568) { return make(.9, t => (Math.sin(TAU * base * t) + Math.sin(TAU * base * 1.5 * t) * .6 + Math.sin(TAU * base * 3 * t) * .15) * Math.exp(-t * 6) * .4 * g); }
function coin(g = 1) { return make(.8, t => { const a = Math.sin(TAU * 1975 * t) * Math.exp(-t * 7); const b = t > .07 ? Math.sin(TAU * 2637 * (t - .07)) * Math.exp(-(t - .07) * 5) : 0; return (a + b) * .35 * g; }); }
function thud(g = 1, f = 95) { let ph = 0; const lp = biquad('lp', 1600); return make(.4, t => { ph += TAU * (f * .55 + f * Math.exp(-t * 25)) / SR; return (Math.sin(ph) * Math.exp(-t * 11) + lp(noise()) * Math.exp(-t * 35) * .7) * g; }); }
function buzz(dur) { return make(dur, t => Math.sign(Math.sin(TAU * 150 * t)) * .12 * (Math.sin(TAU * 25 * t) > 0 ? 1 : .2) * Math.min(1, (dur - t) / .05)); }
function squeak(f0 = 900, f1 = 1800, dur = .25) { let ph = 0; return make(dur, t => { ph += TAU * (f0 + (f1 - f0) * (t / dur)) / SR; return Math.sin(ph) * Math.sin(Math.PI * t / dur) * .22; }); }
function zip(dur) { let ph = 0; return make(dur, t => { const k = t / dur; ph += TAU * (60 + 900 * k * k) / SR; return ((ph / TAU % 1) < .5 ? 1 : -1) * .07 * (Math.sin(TAU * 40 * t) > 0 ? 1 : .3) * k; }); }

/* ---------------- score: "Live Your Chapter" ---------------- */
// 96 BPM, beat .625. Act I: B-minor drone + a clock. Act II: the groove arrives in D.
// Act III: the groove is pulled out, the clock speeds up, the phone won't stop.
// Silence. The counter rolls back, then the drop: D major + the D–F#–A bell sonic logo.
const B = TL.B, BAR = TL.BAR;
const KICKS = [];
const K = (t, g = 1) => { mix(MUS, t, kick(g), .95); KICKS.push(t); };
function bell(m, g = 1, dec = 1) { const f = mtof(m); return make(2.6 * dec, t => [[1, 1, 2.0], [2.0, .42, 3.4], [3.01, .22, 5], [4.2, .12, 7], [.5, .25, 1.6]].reduce((s, [r, a, d]) => s + Math.sin(TAU * f * r * t) * a * Math.exp(-t * d / dec), 0) * Math.min(1, t * 900) * .3 * g); }
function boom(g = 1) { let ph = 0; return make(1.6, t => { ph += TAU * (32 + 60 * Math.exp(-t * 9)) / SR; return (Math.sin(ph) * Math.exp(-t * 2.4) + (t < .006 ? noise() * .6 : 0)) * g; }); }
function piano(m, dur = 2, g = 1) { const f = mtof(m); return make(dur, t => ([1, 2, 3, 4.01].reduce((s, h, k) => s + Math.sin(TAU * f * h * t) * [1, .45, .18, .08][k] * Math.exp(-t * (1.4 + k * 1.2)), 0)) * Math.min(1, t * 400) * Math.min(1, (dur - t) / .2) * .32 * g); }
function chime(f, g = 1) { return make(.4, t => (Math.sin(TAU * f * t) + Math.sin(TAU * f * 1.5 * t) * .5) * Math.exp(-t * 14) * .5 * g); }
function vib(dur) { return make(dur, t => Math.sin(TAU * 170 * t) * (Math.sin(TAU * 18 * t) > -.2 ? 1 : 0) * .22 * Math.min(1, (dur - t) / .03)); }
function choir(ms, dur, cut = 1800) { const fs = []; ms.forEach(m => [-.12, 0, .1].forEach(d => fs.push(mtof(m + d)))); const f = biquad('lp', cut, .9); const ph = fs.map(() => rnd()); return make(dur, t => { let s = 0; fs.forEach((fr, k) => { const v = fr * (1 + .004 * Math.sin(TAU * 5.2 * t + k)); ph[k] = (ph[k] + v / SR) % 1; s += Math.sin(TAU * ph[k]) * .7 + (ph[k] * 2 - 1) * .3; }); const env = Math.min(1, t / .5) * Math.min(1, (dur - t) / .6); return f(s) * env * .06; }); }
function tom(f0 = 140, g = 1) { let ph = 0; return make(.5, t => { ph += TAU * (f0 * .6 + f0 * Math.exp(-t * 18)) / SR; return Math.sin(ph) * Math.exp(-t * 7) * g; }); }

// key: B minor / D major. chords as [root, voicing...]
const Bm = [35, 59, 62, 66, 71], G = [31, 55, 59, 62, 67], D = [38, 57, 62, 66, 69], A = [33, 57, 61, 64, 69];
const ARP = [0, 2, 3, 1, 4, 2, 3, 2, 0, 3, 4, 1, 3, 2, 4, 3];
function groove(t0, t1, prog, o = {}) {
  for (let t = t0; t < t1 - .01; t += B) {
    const bi = Math.round((t - t0) / B), beat = bi % 4, ch = prog[Math.floor(bi / 4) % prog.length];
    if (o.kick !== false && (o.half ? beat % 2 === 0 : true)) K(t, o.kickG || 1);
    if (o.clap !== false && (beat === 1 || beat === 3)) mix(MUS, t, clap(), o.clapG || .5, 0, .25);
    mix(MUS, t + B / 2, hat(beat === 3 && o.open), .28, .25);
    if (o.hats16) { mix(MUS, t + B / 4, hat(), .1, -.25); mix(MUS, t + 3 * B / 4, hat(), .12, -.25); }
    if (o.bass !== false) [0, .5, .75].forEach((off, k) => mix(MUS, t + off * B, bass(ch[0] + (k === 2 ? 12 : 0), (k === 0 ? .5 : .25) * B - .01), .85));
    for (let s = 0; s < 4; s++) { const st = beat * 4 + s; if ([0, 3, 6, 8, 10, 11, 14].includes(st)) mix(MUS, t + s * B / 4, pluck(ch[1 + ARP[st] % 4] + 12 + (o.up || 0), .5, o.bright ?? .6), o.plG || .38, (s % 2 ? .35 : -.35), .35); }
    if (beat === 0) mix(MUS, t, pad(ch.slice(1), 4 * B, o.padCut || 1600), o.padG || 1, 0, .4);
    if (beat === 0 && o.choir) mix(MUS, t, choir(ch.slice(1), 4 * B, 2200), 1.2, 0, .5);
  }
}

/* ===== ACT I · 0–10 ===== */
mix(MUS, 0, boom(1.2), 1); mix(MUS, 0, crash(2.2), .3, 0, .3); mix(MUS, 0, piano(47, 2.4, 1.1), 1, 0, .5); mix(MUS, 0, piano(59, 2.4, .7), 1, 0, .5);
mix(MUS, .05, pad([47, 54, 59, 62], 9.9, 700), 1.1);
mix(MUS, .05, bass(35, 9.8), .35);
// the clock: tick/tock on every beat
for (let t = 0; t < 10; t += B) { const bi = Math.round(t / B); mix(SFX, t, tick(.9, bi % 2 ? 2600 : 3400), .7, bi % 2 ? .25 : -.25, .1); }
// cut hits, each with a note of the motif (B D F# A)
[[C.wright, 59], [C.track, 62], [C.aldrin, 66], [C.earth, 69]].forEach(([t, m], i) => { mix(MUS, t, boom(.8), .9); mix(MUS, t, piano(m, 2.4, 1), 1, (i - 1.5) * .2, .5); mix(MUS, t, piano(m - 12, 2.4, .6), 1, 0, .4); });
// stopwatch roll
for (let i = 0; i < 22; i++) mix(SFX, C.roll + (C.rollEnd - C.roll) * Math.pow(i / 22, .8), tick(.7, 5200), .5, .2);
mix(SFX, C.rollEnd, bell(83, 1), .8, .2, .4);
mix(MUS, C.earth, pad([47, 54, 59, 62, 66, 71], 2.5, 2400), 1.4, 0, .5);
mix(MUS, C.earthL + .45, bell(71, .8, 1.3), .7, 0, .5);
mix(SFX, C.earthPush, riser(C.huddle - C.earthPush), 1.1); mix(SFX, C.earthPush + .3, swoosh(C.huddle - C.earthPush - .3, 200, 3000, 1), 1);
for (let i = 0; i < 8; i++) mix(MUS, 9.375 + i * B / 8, snare(.2 + i * .08), .6, 0, .2);

/* ===== ACT II · 10–20 ===== */
mix(SFX, C.huddle, swoosh(.6, 3000, 200, 1), 1); mix(MUS, C.huddle, crash(2), .4, 0, .3);
mix(SFX, C.huddle + .05, make(.6, t => noise() * Math.exp(-t * 9) * .4), .7, 0, .4); // splash
groove(10, 12.5, [Bm], { half: true, clap: false, bright: .4, plG: .3 });
for (let i = 0; i < 16; i++) mix(SFX, C.days + (C.daysEnd - C.days) * Math.pow(i / 16, .7), tick(.6, 4200 + i * 90), .5, -.1);
mix(SFX, C.daysEnd, bell(78, .9), .7, 0, .4);
groove(12.5, 20, [Bm, G, D, A], { hats16: true, bright: .65 });
[C.m1, C.m2, C.m3, C.m4].forEach((t, i) => mix(SFX, t + .3, bell([74, 78, 81, 86][i], .55), .6, (i - 1.5) * .3, .4));
for (let i = 0; i < 12; i++) mix(SFX, C.m1 + i * B, tick(.5, 1800), .4, i % 2 ? .4 : -.4, .05); // shutter on each cut
for (let i = 0; i < 8; i++) mix(MUS, 19.375 + i * B / 8, snare(.25 + i * .1), .55, 0, .2);

/* ===== ACT III · 20–28.75 ===== */
mix(SFX, C.phone, swoosh(.5, 2500, 300, .9), .9);
mix(MUS, C.phone, pad([47, 48, 54], 8.7, 500), 1.3); // B + C: it rubs
mix(MUS, C.phone, bass(35, 8.0), .3);
// clock comes back, speeding up
{ let t = C.phone + .1, k = 0; while (t < C.strobe) { const p = (t - C.phone) / (C.strobe - C.phone); mix(SFX, t, tick(.9, k % 2 ? 2600 : 3400), .7, k % 2 ? .3 : -.3, .1); t += lerpS(.625, .11, p * p); k++; } }
function lerpS(a, b, k) { return a + (b - a) * k; }
for (let t = C.phone; t < C.strobe; t += BAR / 2) mix(MUS, t, kick(.55), .6); // muffled heartbeat
[C.p1, C.p2, C.p3, C.p4].forEach(t => { mix(SFX, t, thud(.6, 120), .6); });
const NOTES_T = [C.p1 + .05, C.p1 + .45, C.p2 + .05, C.p2 + .35, C.p2 + .65, C.p3 + .05, C.p3 + .35, C.p3 + .65, C.p4 + .05, C.p4 + .35, C.p4 + .62];
NOTES_T.forEach((t, i) => { mix(SFX, t, chime([1319, 1397, 1245, 1480][i % 4], .8), .55, .35, .15); mix(SFX, t + .07, chime([1760, 1661, 1865][i % 3], .6), .45, .35, .15); mix(SFX, t, vib(.22), .5, .3); });
for (let i = 0; i < 20; i++) { const t = C.flood + .65 * Math.pow(i / 20, .7); mix(SFX, t, chime(1100 + (i * 397 % 900), .7), .45, -.8 + (i * 7 % 16) / 10, .15); if (i % 3 === 0) mix(SFX, t, vib(.18), .4, (i % 2 ? .5 : -.5)); }
mix(SFX, C.flood, riser(C.strobe - C.flood + .2), .8);
// strobe: a shutter per flash over a grinding low chord
mix(MUS, C.strobe, pad([35, 36, 42, 47, 48], C.dark - C.strobe, 900), 1.8, 0, .3);
mix(MUS, C.strobe, boom(1), .9);
for (let i = 0; i < 12; i++) mix(SFX, C.strobe + i * (C.living - C.strobe) / 12, tick(.9, 1500 + i * 120), .6, i % 2 ? .4 : -.4);
mix(MUS, C.living, boom(.9), .9); mix(MUS, C.living, piano(47, 1.3, 1), 1, 0, .5); mix(MUS, C.living, piano(48, 1.3, .7), 1, 0, .5);

/* ===== ACT IV · 28.75–45 ===== */
// silence, one heartbeat, then the counter rolls back into the drop
mix(MUS, C.take, boom(1.1), 1); mix(MUS, C.take, piano(50, 1.2, 1), 1, 0, .6);
for (let i = 0; i < 26; i++) mix(SFX, C.rollUp + (C.rollUpEnd - C.rollUp) * Math.pow(i / 26, .55), tick(.8, 3000 + i * 110), .55, (i % 2 ? .2 : -.2));
mix(SFX, C.rollUp, riser(C.rollUpEnd - C.rollUp), 1.3);
// DROP · D major
K(C.drop, 1.2); mix(MUS, C.drop, crash(2.6), .55, 0, .4); mix(MUS, C.drop, boom(1), .9);
mix(SFX, C.drop, pop(1100, 160, 1.2), .8);
[[C.drop, 74], [C.wm, 78], [C.smile, 81]].forEach(([t, m], k) => mix(SFX, t, bell(m, 1.1), .9, (k - 1) * .3, .5));
mix(SFX, C.wm, squeak(700, 1400, .3), .5);
groove(C.drop, C.ask, [D, A, Bm, G], { hats16: true, bright: .7, open: true, choir: true, padG: 1.1 });
mix(SFX, C.line, swoosh(.5, 300, 2500, .8), .8);
C.land.forEach((t, i) => { mix(SFX, t - .28, swoosh(.3, 500, 3000, .5), .6, (i - 1.5) * .4); mix(SFX, t, pop(900 + i * 150, 300, .9), .8, (i - 1.5) * .4); mix(SFX, t + .11, ding(.6, [1568, 1760, 1976, 2349][i]), .6, (i - 1.5) * .4, .3); });
mix(SFX, C.onePlace + .25, bell(86, .7), .6, .3, .5);
// ask
groove(C.ask, C.climax, [D], { kick: false, clap: false, bass: false, bright: .3, plG: .25, padCut: 1000 });
mix(MUS, C.ask, bass(38, 1.5), .5);
mix(SFX, C.ask, pop(700, 260, .8), .8);
for (let i = 0; i < 20; i++) mix(SFX, C.type + (C.typeEnd - C.type) * i / 20, tick(.9, 1800 + (i * 377 % 900)), .6, .1);
mix(SFX, C.answer - .08, tick(1, 1500), .9); mix(SFX, C.answer, pop(900, 350, .8), .8);
mix(SFX, C.sent, ding(1, 1760), .8); mix(SFX, C.sent + .12, ding(1, 2637), .6);
for (let i = 0; i < 8; i++) mix(MUS, 34.375 + i * B / 8, tom(110 + i * 12, .5 + i * .07), .8, (i - 3.5) * .15, .2);
// CLIMAX · 35–41.25
K(C.climax, 1.3); mix(MUS, C.climax, crash(3), .6, 0, .5); mix(MUS, C.climax, boom(1.1), 1);
groove(C.climax, C.end, [Bm, G, D, A], { hats16: true, bright: .8, open: true, choir: true, up: 12, plG: .34, padG: 1.2, clapG: .65 });
groove(C.climax, C.end, [Bm, G, D, A], { kick: false, clap: false, bass: false, bright: .5, plG: .22 });
[C.k1, C.k2, C.k3, C.k4, C.k5].forEach((t, i) => { mix(SFX, t, thud(.9, 90), .8); if (i) mix(MUS, t, crash(1.2), .3, (i % 2 ? .3 : -.3), .3); mix(SFX, t + .2, bell([74, 78, 81, 83, 86][i], .5), .5, (i - 2) * .3, .5); });
for (let i = 0; i < 8; i++) mix(MUS, 40.625 + i * B / 8, tom(150 - i * 8, .6 + i * .06), .9, (i - 3.5) * .2, .2);
// END · the sting, then the sonic logo resolved to the octave
K(C.end, 1.2); mix(MUS, C.end, crash(3.5), .5, 0, .5); mix(MUS, C.end, boom(1), .9);
mix(MUS, C.end, pad([50, 57, 62, 66, 69, 74], TL.DUR - C.end, 2600), 2.0, 0, .6);
mix(MUS, C.end, choir([62, 66, 69, 74], TL.DUR - C.end, 2400), 1.4, 0, .6);
mix(MUS, C.end, bass(26, 2.4), .9);
[62, 66, 69, 74, 78, 81].forEach((m, i) => mix(MUS, C.end + i * .09, pluck(m + 12, 1.4, .75), .34, -.5 + i * .2, .5));
[[0, 74], [.125, 78], [.25, 81], [.5, 86]].forEach(([d, m], k) => mix(SFX, C.lockup + d, bell(m, 1.1 - k * .05, k === 3 ? 1.8 : 1), .95, (k - 1.5) * .3, .5));
mix(SFX, C.lockup, pop(1100, 160, 1), .7);
[0, .1, .2].forEach(o => mix(SFX, C.url + o, tick(.6, 3000), .5));
/* ---------------- mixdown ---------------- */
// sidechain: duck music under each kick
const duck = new Float32Array(LEN).fill(1);
KICKS.forEach(t => { const i0 = Math.round(t * SR); for (let i = 0; i < SR * .3; i++) { const j = i0 + i; if (j >= LEN) break; duck[j] = Math.min(duck[j], 1 - .45 * Math.exp(-i / SR * 12) * (i < 48 ? 0 : 1)); } });
// reverb: Schroeder combs + allpass
function reverb(x, offs) { const combs = [1557, 1617, 1491, 1422].map(d => ({ d: d + offs, b: new Float32Array(d + offs), i: 0, s: 0 })); const aps = [225, 556].map(d => ({ d, b: new Float32Array(d), i: 0 })); const y = new Float32Array(x.length); for (let n = 0; n < x.length; n++) { let s = 0; for (const c of combs) { const o = c.b[c.i]; c.s = o * .8 + c.s * .2; c.b[c.i] = x[n] + c.s * .82; c.i = (c.i + 1) % c.d; s += o; } s *= .25; for (const a of aps) { const o = a.b[a.i]; const y2 = -s + o; a.b[a.i] = s + o * .5; s = y2; a.i = (a.i + 1) % a.d; } y[n] = s; } return y; }
const RV = [reverb(VERB[0], 0), reverb(VERB[1], 23)];
const out = [new Float32Array(LEN), new Float32Array(LEN)];
for (let c = 0; c < 2; c++) for (let i = 0; i < LEN; i++) {
  const t = i / SR;
  const fade = t > TL.DUR - 1.2 ? Math.max(0, (TL.DUR - t) / 1.2) : 1;
  const gap = 1; const sil = Math.min(1, Math.max(clampS((C.dark - t) / .02), clampS((t - C.take + .01) / .01))) * Math.min(1, Math.max(clampS((C.rollUpEnd + .02 - t) / .015), clampS((t - C.drop + .004) / .004))); function clampS(v) { return Math.max(0, Math.min(1, v)); }
  out[c][i] = Math.tanh((MUS[c][i] * duck[i] * .55 * gap + SFX[c][i] * .6 + RV[c][i] * .35 * (t > C.dark && t < C.drop ? 0 : 1)) * 1.1) * fade * sil;
}
mkdirSync(new URL('./out/', import.meta.url), { recursive: true });
const raw = new URL('./out/score-raw.wav', import.meta.url).pathname, fin = new URL('./out/score.wav', import.meta.url).pathname;
const n = Math.floor(TL.DUR * SR), buf = Buffer.alloc(44 + n * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22); buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(n * 4, 40);
for (let i = 0; i < n; i++) for (let c = 0; c < 2; c++) buf.writeInt16LE(Math.round(Math.max(-1, Math.min(1, out[c][i])) * 32000), 44 + i * 4 + c * 2);
writeFileSync(raw, buf);
// two-pass loudnorm to -14 LUFS
let meas; try { meas = JSON.parse(/\{[\s\S]*\}/.exec(execFileSync('sh', ['-c', `ffmpeg -hide_banner -i "${raw}" -af loudnorm=I=-14:TP=-1:LRA=11:print_format=json -f null - 2>&1`], { encoding: 'utf8' }))[0]); } catch (e) { meas = null; }
const af = meas ? `loudnorm=I=-14:TP=-1:LRA=11:measured_I=${meas.input_i}:measured_TP=${meas.input_tp}:measured_LRA=${meas.input_lra}:measured_thresh=${meas.input_thresh}:offset=${meas.target_offset}:linear=true` : 'loudnorm=I=-14:TP=-1';
execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-i', raw, '-af', af, '-ar', '48000', fin]);
console.log('score.wav written', meas ? `(measured ${meas.input_i} LUFS → -14)` : '');
