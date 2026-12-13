// ChaptOS — "Live Your Chapter" · 45s · 16:9
// One clock for picture (film.html) and sound (synth.mjs). 96 BPM → beat .625s, bar 2.5s,
// 18 bars exactly. Every cut lands on a beat.
//
// I   0–10     what a moment holds: 12 seconds · 3:59.4 · 8 days · none of them did it alone
// II  10–20    your years: 1,461 days, a montage of what they're for
// III 20–28.75 where they actually go: a phone whose clock is the days-left counter
// IV  28.75–45 take them back: counter rolls up, the mark, one line, Ask Chapt, the climax, end card
(function (g) {
  const B = 0.625;
  const TL = {
    BPM: 96, B, BAR: 4 * B, DUR: 45, FPS: 60, W: 1920, H: 1080,
    c: {
      // act I
      hook: 0.0, wright: 1.0, wrightL: 1.35,
      track: 2.5, roll: 2.6, rollEnd: 3.3, trackL: 3.4,
      aldrin: 5.0, aldrinL: 5.75,
      earth: 7.5, earthL: 7.7, earthPush: 9.0,
      // act II
      huddle: 10.0, huddleL: 10.1, days: 11.0, daysEnd: 11.7,
      m1: 12.5, m2: 14.375, m3: 16.25, m4: 18.125,
      // act III
      phone: 20.0, phoneIn: 20.45, instead: 20.5,
      p1: 21.0, p2: 22.25, p3: 23.5, p4: 24.75,
      flood: 25.6, strobe: 26.25, living: 27.5, drain: 28.1,
      // act IV
      dark: 28.75, take: 29.0, rollUp: 29.25, rollUpEnd: 29.95,
      drop: 30.0, wm: 30.15, smile: 30.2,
      line: 31.25, allOf: 31.3, onePlace: 32.45, land: [31.45, 31.75, 32.05, 32.35],
      ask: 33.45, type: 33.55, typeEnd: 33.95, answer: 34.05, sent: 34.5,
      climax: 35.0, k1: 35.0, k2: 36.25, k3: 37.5, k4: 38.75, k5: 40.0,
      end: 41.25, lockup: 42.35, url: 42.95,
    },
  };
  g.TL = TL;
})(typeof window !== 'undefined' ? window : globalThis);
