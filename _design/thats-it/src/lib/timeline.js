// The film's single source of truth: frame numbers for every story moment, shared by the
// picture (Remotion) and the score (scripts/synth.mjs). Plain ESM so Node reads it directly.
//
// 60 fps, 120 BPM -> one beat = 30 frames, one bar = 120 frames. 40 s = 2400 frames = 20 bars.

export const FPS = 60;
export const W = 1080;
export const H = 1920;
export const BEAT = 30;
export const BAR = 120;
export const DURATION = 2400;
export const B = (n) => Math.round(n * BEAT);

export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Scene ranges [start, end) in frames.
export const S = {
  tangle: [0, 380],      // S1 hook + S2 the pull
  name: [330, 680],      // S3 the real name step
  talk: [640, 1170],     // S4 the conversation + live charter
  file: [1150, 1468],    // S5 charter -> sign-in ticket -> build -> stamp
  open: [1468, 1720],    // S6 "Robotics Club is open."
  invite: [1690, 2000],  // S7 one link, people in
  end: [2000, 2400],     // S8 "wait... that's it?" -> Your turn.
};

// Key moments. Hits that the music lands on sit on the beat grid.
export const M = {
  // S1 — Change is scary.
  w1: -14, w2: 10, w3: 24,            // "Change" is up on frame 0; "is" "scary."
  bub2: 44, bub3: 80, bub4: 114,      // chat bubbles keep landing on the pile
  cursorIn: 128,
  super1Out: 176,
  // S2 — the pull
  grab: 190,
  yank: B(7),                         // 210: the tug
  unravel: B(8),                      // 240: line is straight, groove starts (bar 3)
  leadLand: 248,
  w4: 198, w5: 226,                   // "Running your org" / "shouldn't be."
  dash: 300,                          // line breaks into the name field's dashes
  super2Out: 350,
  // S3 — name
  qIn: 356,
  hiSweep: 400,
  chipCircle: 420,
  typeStart: B(14) + 6,               // 426
  slug: 498,
  avail: 516,
  markLift: 534,
  markLand: B(19) + 2,                // 572
  contPress: B(20) + 20,              // 620
  // S4 — the conversation
  talkIn: 650,
  hello: 668,
  twoMin: 708,
  q1: 744,
  tapClub: B(26),                     // 780
  seats: 800,
  q2: 818,
  tiles: [B(28), B(28.5), B(29), B(29.5)], // 840 855 870 885
  monthGo: B(30) + 15,                // 915
  q3: 930,
  tapMoney: B(32),                    // 960
  q4: 978,
  tapDocs: B(33),                     // 990
  q5: 1010,
  tapTerm: B(34) + 15,                // 1035
  reply: 1050,
  // S5 — file it
  fileIn: 1150,
  sign: 1176,
  flip: 1220,
  agree: 1278,
  google: B(43),                      // 1290
  build: 1312,
  stampUp: 1356,
  stamp: B(47),                       // 1410
  // S6 — open
  openIn: 1468,
  markFly: 1470,
  cardIn: 1488,
  tags: [1530, 1542, 1554],
  peek: 1500,
  jump: B(52),                        // 1560
  showMe: B(53) + 15,                 // 1605
  sidebar: 1620,
  // S7 — invite
  inviteIn: 1700,
  copy: B(58),                        // 1740
  throwIt: 1764,
  planeLand: B(61),                   // 1830
  pops: [1846, 1862, 1878],
  band: 1890,
  approve: [B(64.5), B(65), B(65.5)], // 1935 1950 1965
  // S8 — payoff
  endIn: 2000,
  wait: 2016,
  thatsIt: B(70),                     // 2100
  card: B(73),                        // 2190
  blink: 2238,
  underline: 2250,
};

// The name typed in S3: a human rhythm, seeded, first and last key frames fixed.
export const NAME = "Robotics Club";
function schedule(text, f0, f1, seed) {
  const r = mulberry32(seed);
  const gaps = [];
  for (let i = 1; i < text.length; i++) {
    const ch = text[i], prev = text[i - 1];
    let g = 0.8 + r() * 0.5;
    if (ch === " ") g *= 1.25;
    if (prev === " ") g *= 1.7;
    gaps.push(g);
  }
  const total = gaps.reduce((a, b) => a + b, 0);
  const keys = [{ ch: text[0], f: f0 }];
  let acc = 0;
  for (let i = 1; i < text.length; i++) { acc += gaps[i - 1]; keys.push({ ch: text[i], f: Math.round(f0 + ((f1 - f0) * acc) / total) }); }
  return keys;
}
export const KEYS = { name: schedule(NAME, M.typeStart, M.typeStart + 58, 7) };
export const ENTER = { name: M.contPress };
