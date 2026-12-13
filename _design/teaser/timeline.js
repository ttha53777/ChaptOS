// Shared cue sheet. Loaded as a classic <script> by index.html and through node:vm by
// synth.mjs, so picture and sound read the same numbers.
// 120 BPM · beat 0.5s · 8th 0.25 · 16th 0.125 · 32nd 0.0625. Every cue sits on that grid.
var TL = (function () {
  var r = [], i;
  // scatter: 8ths while the camera pulls back, then 16ths — the page fills faster than you can read it
  var blooms = [], bloomDur = [];
  for (i = 0; i < 6; i++) { blooms.push(1.5 + i * 0.25); bloomDur.push(0.24); }
  for (i = 0; i < 18; i++) { blooms.push(2.875 + i * 0.0625); bloomDur.push(0.16); }
  // the pull: one mark onto the thread per 32nd, top to bottom (25 marks incl. the tally)
  var snaps = []; for (i = 0; i < 25; i++) snaps.push(4.5 + i * 0.0625);
  var letters = []; for (i = 0; i < 7; i++) letters.push(8.5 + i * 0.0625);
  return {
    bpm: 120,
    dur: 12,
    line: "tie your whole org together.",
    // accumulation motion blur windows [a, b, sub-frames]
    blur: [[1.25, 2.0, 8], [4.15, 6.05, 3], [6.0, 6.5, 4], [7.0, 7.55, 6], [7.53, 7.9, 5], [8.0, 8.25, 4]],
    c: {
      tally: [-0.05, 0.25, 0.5, 0.75], tallyDur: 0.16, slash: 1.0, slashDur: 0.11,
      pull: [1.25, 2.0],
      blooms: blooms, bloomDur: bloomDur, dots: [14, 20],      // bloom indices that are pen taps (the future eyes)
      thread: [4.0, 4.5],
      snaps: snaps, snapDur: 0.34,
      pullOut: [6.0, 6.5],
      collapse: 7.0, coil: [7.05, 7.5],
      eyes: [7.75, 7.875], eyeDur: 0.22,
      hit: 8.0, smile: [8.06, 0.24],
      letters: letters,
      type: 9.5, cps: 0.035,
      under: 10.5, blink: 11.25,
    },
  };
})();
if (typeof module !== "undefined") module.exports = TL;
