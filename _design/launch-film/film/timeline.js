// Shared cue sheet. Loaded as a classic <script> by film/index.html and through
// node:vm by synth.mjs, so picture and sound read the same numbers.
// 120 BPM · beat 0.5s · 8th 0.25 · 16th 0.125 · bar 2s. Every cue sits on that grid.
var TL = {
  bpm: 120,
  dur: 62,
  // scene windows [in, out)
  S: {
    chaos: [0, 6.1], logo: [5.75, 9.0], dash: [9.0, 15.85], desk: [15.85, 36.6],
    ask: [35.5, 49.4], anything: [48, 54.4], finale: [54, 62],
  },
  // accumulation motion blur windows [a, b, samples]
  // accumulation motion blur windows [a, b, samples, peak smear px] — the renderer averages
  // `samples` sub-frames; the smear (a Gaussian on the 3D layer, shaped sin(πu) over the
  // window) fuses those sub-frames into one streak at whip speed
  blur: [
    [0.38, 0.52, 7, 4], [0.88, 1.02, 7, 4], [1.38, 1.52, 7, 4], [1.88, 2.02, 7, 4], [2.13, 2.27, 7, 3], [2.38, 2.52, 7, 3],
    [2.56, 3.0, 9, 5], [3.0, 3.42, 9, 6], [4.9, 6.0, 9, 7], [5.98, 6.12, 5, 0],
    [7.9, 8.6, 5, 0], [9.9, 10.5, 5, 0], [15.3, 16.35, 12, 14],
    [18.62, 19.38, 12, 12], [21.62, 22.38, 12, 12], [24.62, 25.38, 12, 12], [27.62, 28.38, 12, 12], [30.62, 31.38, 12, 12],
    [33.62, 34.6, 7, 3], [35.9, 36.5, 5, 0], [36.62, 37.1, 5, 0], [37.2, 37.8, 7, 2], [47.98, 48.2, 7, 0],
    [51.25, 52.0, 9, 6], [53.6, 54.5, 12, 10], [54.5, 55.6, 5, 0], [55.4, 56.1, 7, 2],
  ],

  c: {
    // 1 · chaos — macro on one scrap per hit, accelerating
    scraps: [0, 0.5, 1.0, 1.5, 2.0, 2.25, 2.5, 2.625, 2.75, 2.875],
    pullOut: 3.0, line1: [3.0, 3.5], suck: 4.75, suckEnd: 5.75,
    // 2 · logo
    stamp: 6.0, eyes: [6.125, 6.1875], smile: 6.25, word: 6.5, kicker: 7.0, morph: 8.0,
    // 3 · dashboard
    dashIn: 9.0, dial: 9.125, meas: [9.25, 9.375, 9.5, 9.625], explode: 10.0,
    dLines: [10.0, 11.0, 12.0], dHi: 12.5, rows: [13.0, 13.25, 13.5], dashOut: 15.5,
    // 4 · desk montage — plates every 3s, whip on the .5 before
    plates: [16, 19, 22, 25, 28, 31],
    p1: { stamp: 16.5, copy: 16.875, reqs: [17.0, 17.125, 17.25], ok: [17.75, 18.0, 18.25] },
    p2: { type: [19.375, 19.75, 20.0], kind: 20.25, att: 20.375, add: 20.625, drop: 20.75, toast: 21.0 },
    p3: { here: 22.5, flood: [22.625, 24.0], close: 24.25, stamp: 24.5 },
    p4: { log: 25.375, sheet: 25.5, type: [25.625, 25.875], cat: 26.125, save: 26.375, row: 26.5, paid: 26.75, gone: 27.25 },
    p5: { heads: [28.375, 28.5, 28.625, 28.75, 28.875], lines: [29.0, 29.5], ai: [29.625, 29.875], lift: [30.25, 30.5] },
    p6: { ticks: [31.375, 31.5, 31.625, 31.75], hot: 32.0, fly: 32.125, keys: [32.625, 32.75, 32.875], unlock: 33.125, tick: 33.5 },
    // 5 · overhead
    crane: 34.0, all: [34.5, 35.0], threads: 34.25, dim: 35.5,
    // 6 · Ask Chapt
    keysUp: 36.0, cmd: 36.75, k: 37.0, unfold: 37.25, type: [37.75, 39.75], send: 39.875,
    steps: [40.25, 41.0, 41.75], found: [41.0, 41.75, 42.75], owe: [40.375, 40.875], miss: [41.125, 41.5], cross: 42.0,
    consulted: 42.75, fold: 43.0, verdict: 43.25, rowsA: [43.5, 43.625, 43.75], writ: 44.5, msg: [44.75, 45.625],
    nothing: [46.0, 46.5], cursor: 46.75, press: 48.0,
    // 7 · anything + org kinds
    anyLines: [49.0, 49.5], anyHi: 49.75, kinds: [51.5, 51.75, 52.0, 52.25, 52.5, 52.75, 53.0, 53.25], kindsOut: 53.75,
    // 8 · finale
    deskBack: 54.0, gather: 54.5, tap: 55.5, sfold: 55.75, whole: [56.0, 57.0], ctlHi: 57.25,
    lockup: 58.0, cta: 58.75, url: 59.0, click: 59.75, blink: 60.5,
  },
};
if (typeof module !== "undefined") module.exports = TL;
