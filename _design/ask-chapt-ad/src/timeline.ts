// THE cue sheet. Every time is in seconds on the 120 BPM grid (beat 0.5, 8th
// 0.25, 16th 0.125). Picture (src/) and sound (synth.mjs) both read this file,
// so moving a cue moves its sound. Source of truth for the numbers: the
// production treatment (Claude Doc "Everyone Texts Natalie").

export const DUR = 56;
export const BPM = 120;

export const SHOTS = {
  hook: [0, 2.5],
  pile: [2.5, 8],
  line: [8, 11],
  enter: [11, 14],
  riya: [14, 19],
  aarav: [19, 24],
  dev: [24, 29],
  mei: [29, 34],
  seat: [34, 38],
  night: [38, 40],
  may: [40, 42],
  sam: [42, 50],
  quiet: [50, 53],
  lockup: [53, 56],
} as const;

const range = (a: number, b: number, step: number) => {
  const out: number[] = [];
  for (let t = a; t < b - 1e-9; t += step) out.push(+t.toFixed(4));
  return out;
};

// 01–02 · the pile: first text alone, then quarters → 8ths → 16ths.
export const PILE = [1 / 15, ...range(2.5, 4, 0.5), ...range(4, 6, 0.25), ...range(6, 7.5, 0.125)];

export const C = {
  // 02 · Natalie tries to reply, twice
  reply1: 3.0, del1: 4.0, reply2: 5.0, del2: 5.5,
  badgeLand: 7.5, tip: 7.75,
  // 03 · the line
  line1: 8.5, line2: 9.5, swipe: 9.625,
  // 04 · enter
  phoneBack: 11.0, tap: 11.5, sheetUp: 11.75, askOrg: 12.0, stream: 12.5, streamEnd: 13.5, groove: 12.0,
  // 05–08 answer turns: offsets inside a 5 s turn (see Pacing in the treatment)
  turn: { land: 0, read: 1.25, answer: 2.0, settle: 2.75, exit: 4.75 },
  devSubmit: 27.5, devSettled: 28.0,
  meiLine: 31.0, meiApprove: 32.0,
  // 09 · your seat
  seatLine: 34.25, seatCard: 35.0, seatHi: 35.75,
  // 10–11
  nightStamp: 38.0, flips: range(38.25, 40, 0.25), tassel: 40.0, peel: 40.5, samIn: 40.75,
  // 12 · Sam
  samQ: 42.25, samRead: 43.5, samFig: 44.25, samLines: [44.5, 44.75, 45.0, 45.25], samChip: 46.75, samQuote: 47.25,
  // 13–14
  note: 50.25, logo: 53.0, morph: 53.5, word: 54.0, url: 54.5,
} as const;
