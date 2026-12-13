// node synth.mjs → out/score.wav (score + SFX, synthesized, -14 LUFS)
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

/* ---------------- music ---------------- */
const B = 60 / TL.BPM; // 0.5s
const KICKS = [];
const K = (t, g = 1) => { mix(MUS, t, kick(g), .95); KICKS.push(t); };
// pickup
// CHAOS 0.5–8.5 · D minor, ticking, tense
for (let t = .5; t < 8.45; t += B) {
  const bi = Math.round((t - .5) / B);
  if (bi % 2 === 0) K(t, .8);
  mix(MUS, t + B / 2, hat(), .22, .3);
  for (let s = 0; s < 4; s++) mix(MUS, t + s * B / 4, tick(.35 + (s === 2 ? .2 : 0), 6000), .5, -.3);
  // bass 16th pulse on D, b9 push every 4th beat
  for (let s = 0; s < 2; s++) mix(MUS, t + s * B / 2, bass(bi % 8 === 7 ? 39 : 38, B / 2 - .02), .7);
  if (t >= 4 && bi % 2 === 1) mix(MUS, t + B * .75, snare(.35), .5, .1);
}
[2.0, 3.0, 4.0, 5.0, 6.0, 7.0].forEach((t, i) => mix(MUS, t, pad([50, 53, 57, i % 2 ? 63 : 62], .45, 2200), 2.2, 0, .3)); // stabs
mix(MUS, .5, pad([38, 50, 53], 8.0, 600), 1.1);
// build 8.5–10.45
for (let i = 0; i < 24; i++) { const t = 8.5 + 1.9 * (1 - Math.pow(1 - i / 24, 1.6)); if (t < 10.4) mix(MUS, t, snare(.25 + .6 * i / 24), .7, (i % 2 ? .2 : -.2), .2); }
mix(MUS, 8.5, pad([50, 53, 57, 60], 1.95, 900), 1.6);
// GROOVE 10.5–27.25 · D major
const PROG = [[50, 57, 62, 66, 69], [45, 57, 61, 64, 69], [47, 54, 59, 62, 66], [43, 55, 59, 62, 67]]; // D A Bm G (root + voicing)
const ARP = [0, 2, 3, 1, 4, 2, 3, 2, 0, 3, 4, 1, 3, 2, 4, 3];
function groove(t0, t1, opts = {}) {
  for (let t = t0; t < t1 - .01; t += B) {
    const bar = Math.floor((t - TL.BAR0) / (4 * B) + 1e-6), beat = Math.round((t - TL.BAR0) / B) % 4;
    const ch = PROG[((bar - 5) % 4 + 4) % 4];
    if (opts.kick !== false) K(t, opts.kickG || 1);
    if (opts.clap !== false && (beat === 1 || beat === 3)) mix(MUS, t, clap(), .55, 0, .25);
    mix(MUS, t + B / 2, hat(beat === 3), opts.kick === false ? .2 : .32, .25);
    mix(MUS, t + B / 4, hat(), .1, -.25); mix(MUS, t + 3 * B / 4, hat(), .12, -.25);
    if (opts.bass !== false) [0, .5, .75].forEach((o, k) => mix(MUS, t + o * B, bass(ch[0] - 12 + (k === 2 ? 12 : 0), (k === 0 ? .5 : .25) * B - .01), .9));
    for (let s = 0; s < 4; s++) { const step = (beat * 4 + s); if ([0, 3, 6, 8, 10, 11, 14].includes(step)) mix(MUS, t + s * B / 4, pluck(ch[1 + ARP[step] % 4] + 12, .5, opts.bright ?? .6), opts.plG || .42, (s % 2 ? .35 : -.35), .35); }
    if (beat === 0) mix(MUS, t, pad(ch.slice(1), 4 * B, opts.padCut || 1600), 1.0, 0, .4);
  }
}
groove(10.5, 26.25);
// zoom-out lift: fill + held chord
groove(26.25, 26.75, { clap: false });
for (let i = 0; i < 8; i++) mix(MUS, 26.75 + i * B / 4, snare(.3 + i * .08), .7, 0, .2);
// ASK 27.25–30.5 · breath: no kick, filtered plucks
mix(MUS, 27.25, crash(2), .35, .2, .3);
groove(27.25, 30.5, { kick: false, clap: false, bass: false, bright: .25, plG: .3, padCut: 900 });
mix(MUS, 27.25, bass(38, 3.2), .45);
// TOGETHER 30.5–32.5 · half time, G → A, roll into the sting
K(30.5, 1); K(31.5, 1); mix(MUS, 31.0, clap(), .6, 0, .3); mix(MUS, 32.0, clap(), .6, 0, .3);
mix(MUS, 30.5, pad([55, 59, 62, 67, 71], 1.0, 2400), 1.5, 0, .5); mix(MUS, 31.5, pad([57, 61, 64, 69, 73], 1.0, 2400), 1.5, 0, .5);
mix(MUS, 30.5, bass(31, .98), .9); mix(MUS, 31.5, bass(33, .98), .9);
[0, .25, .5, .75, 1, 1.25, 1.5, 1.75].forEach((o, i) => mix(MUS, 30.5 + o, pluck([67, 71, 74, 79, 69, 73, 76, 81][i], .6, .7), .4, (i % 2 ? .3 : -.3), .4));
for (let i = 0; i < 8; i++) mix(MUS, 32.0 + i * B / 8, snare(.2 + i * .1), .6, 0, .2);
// END 32.5 · D major sting, ring out
K(32.5, 1.1); mix(MUS, 32.5, crash(2.5), .55, 0, .4);
mix(MUS, 32.5, pad([50, 57, 62, 66, 69, 74], 2.45, 2600), 2.0, 0, .6);
mix(MUS, 32.5, bass(26, 1.6), 1.0);
[62, 66, 69, 74, 78, 81].forEach((m, i) => mix(MUS, 32.5 + i * .09, pluck(m + 12, 1.4, .75), .38, -.5 + i * .2, .5));

/* ---------------- sfx ---------------- */
const S = (t, buf, g = 1, pan = 0, send = .15) => mix(SFX, t, buf, g, pan, send);
S(0, pop(1300, 200, 1), .9); S(0, kick(.9), .7); S(0, buzz(.45), .6);
const PENTA = [74, 76, 78, 81, 83, 86, 88, 90];
for (let i = 0; i < 12; i++) S(C.spray + i * .085, ping(mtof(PENTA[(i * 5) % 8] + 12), .35), 1, (i % 2 ? .6 : -.6), .25);
S(1.55, pop(500, 140, .7), .7);
[0, .1, .2].forEach(o => S(C.head + o, thud(.5, 110), .7));
S(C.head2, swoosh(.3, 600, 4000, .6), .8, .3); S(C.head2 + .25, scribble(.5, .6, 2), .7, .3);
S(C.headOut, swoosh(.55, 300, 2500, 1), 1);
[C.prop1, C.prop2, C.prop3, C.prop4].forEach((t, i) => { S(t, thud(1, 80), 1, [-.4, .4, -.2, .2][i]); S(t, tick(1, 2000), .6); });
S(C.prop1 + .35, scribble(.28, .7, 3), .7, -.4);
S(C.prop2 + .25, scribble(.25, .6, 4), .6, .4); S(C.prop2 + .45, thud(1.3, 60), 1, .4); S(C.prop2 + .45, crash(.3), .25, .4);
S(C.prop3 + .2, scribble(.45, .6, 5), .6, -.2);
[0, .12, .24].forEach((o, i) => S(C.prop4 + .3 + o, pop(700 + i * 200, 300, .6), .7, .4));
S(C.scrib, scribble(C.scribEnd - C.scrib, 1, 9), 1.1, 0, .2);
S(C.scribEnd - .1, swoosh(.5, 3000, 300, 1), .9);
S(C.pullCue, pop(900, 500, .5), .6, .4);
S(C.pull, riser(C.pullEnd - C.pull), 1.2); S(C.pull, zip(C.pullEnd - C.pull), 1, .3);
S(C.logo, pop(1100, 160, 1.2), .9); S(C.logo, crash(2.2), .55, 0, .4);
S(C.logo + .12, squeak(700, 1400, .3), .8);
S(C.logo + 1.05, pop(1800, 1200, .3), .6);
[0, .08, .16, .24, .32].forEach(o => S(C.sub + o, tick(.6, 3000), .7));
S(C.logoOut, swoosh(.55, 300, 3000, 1), 1);
for (let i = 0; i < 16; i++) S(C.world + .05 + i * .04, tick(.5, 3500 + i * 120), .55, -.6 + i * .08);
const kickerIn = t => { for (let i = 0; i < 4; i++) S(t + i * .07, tick(.7, 2500), .55); S(t, swoosh(.25, 800, 3500, .4), .6); };
[C.k1, C.k2, C.k3, C.k4, C.k5, C.ask + .2].forEach(kickerIn);
[C.ev1, C.ev2, C.ev3].forEach((t, i) => { S(t - .12, pop(600, 250, .6), .7, -.5 + i * .5); S(t, pop(1000, 300, .9), .8, -.5 + i * .5); });
S(C.star, ding(.7, 2093), .7, .2); S(C.star + .15, scribble(.3, .5, 6), .6, .2);
[C.whip1, C.whip2, C.whip3].forEach(t => S(t, swoosh(.6, 250, 3500, 1.2), 1, .2));
S(C.whip1 + .3, pop(500, 200, .8), .8);
S(C.row1, ding(.8, 1568), .7, -.2); S(C.row1 + .15, scribble(.25, .5, 7), .5);
S(C.row2, ding(.8, 1760), .7, .2); S(C.row2 + .15, scribble(.25, .5, 8), .5);
S(C.row3 - .25, pop(800, 400, .4), .5);
S(C.stickyIn, swoosh(.5, 400, 2800, .8), .9, .5); S(C.stickyRow, pop(1400, 600, .8), .8); S(C.stickyRow + .45, ding(1, 2093), .8);
S(C.stickyRow + .6, scribble(.3, .5, 10), .5, .4);
S(C.meet, pop(700, 260, .8), .8, -.3); S(C.meet + .2, pop(800, 280, .8), .8, .3);
for (let i = 0; i < 24; i++) { if (i === 9 || i === 20) continue; const col = i % 6, row = Math.floor(i / 6); S(C.wave + (col + row * .9) / 9 * (C.waveEnd - C.wave), ping(mtof(PENTA[(col + row) % 8] + 12), .14), 1, -.5 + col * .2, .2); }
S(C.minutes, scribble(.7, .4, 11), .5, -.3); S(C.waveEnd, scribble(.35, .6, 12), .6, .3);
S(C.treas, pop(700, 250, .9), .9);
for (let i = 0; i < 18; i++) S(C.roll + i * .06 * (1 + i / 18), tick(.6, 5000), .5, .1);
for (let i = 0; i < 8; i++) S(C.bar + .1 + i * .06, pop(500 + i * 90, 250, .4), .5, -.5 + i * .14);
S(C.slipIn, swoosh(.5, 400, 2800, .8), .9, -.5); S(C.slipRow, pop(1300, 500, .7), .7); S(C.slipRow + .05, coin(1), .9);
S(C.zoom, swoosh(1.0, 3000, 200, 1.1), 1.1, 0, .3);
[0, .1, .2, .3].forEach((o, i) => S(C.zoom + .55 + o, pop(600 + i * 150, 250, .5), .6, -.6 + i * .4));
S(C.ask, swoosh(.4, 300, 2500, .8), .9);
const Q = 'Who still owes dues?';
for (let i = 0; i < Q.length; i++) S(C.type + (C.typeEnd - C.type) * i / Q.length, tick(.9, 1800 + (i * 377 % 900)), .7, .1);
S(C.enter, thud(.5, 140), .7); S(C.enter, tick(1, 1500), .9);
S(C.enter, swoosh(.45, 600, 3000, .5), .6, .4);
S(C.answer, pop(900, 350, .8), .8);
for (let i = 0; i < 6; i++) S(C.answer + .1 + i * .09, tick(.6, 3000 + i * 300), .6);
S(C.press, tick(1.2, 1400), 1); S(C.press, thud(.4, 160), .6);
S(C.sent, ding(1, 1760), .8); S(C.sent + .12, ding(1, 2637), .6);
S(C.together - .35, swoosh(.5, 2500, 300, .9), .9);
for (let i = 0; i < 10; i++) S(C.together + .05 + i * .04, pop(500 + i * 60, 220, .45), .5, -.6 + i * .13);
S(C.together + .55, scribble(.5, .7, 13), .7);
S(C.together + 1.1, pop(1500, 700, .6), .6, .6);
S(C.end - .1, swoosh(.45, 2500, 400, .7), .8);
S(C.end + .05, pop(1100, 160, 1.1), .9); S(C.end + .25, squeak(700, 1400, .3), .7);
for (let i = 0; i < 5; i++) S(C.end + .3 + i * .08, ping(mtof(86 + [0, 4, 7, 12, 16][i]), .18), 1, -.6 + i * .3, .4);
[0, .1, .2].forEach(o => S(C.url + o, tick(.6, 3000), .6));
S(C.url + .2, scribble(.35, .4, 14), .5);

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
  const gap = t > 10.42 && t < 10.5 ? .05 : 1; // breath before the drop
  out[c][i] = Math.tanh((MUS[c][i] * duck[i] * .55 * gap + SFX[c][i] * .6 + RV[c][i] * .35) * 1.1) * fade;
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
