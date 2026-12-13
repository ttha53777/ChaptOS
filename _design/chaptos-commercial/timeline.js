// ChaptOS — "Pull the Thread" · 35s commercial
// Shared clock for picture (film.html) and sound (synth.mjs). 120 BPM, bars
// start at 0.5s so t=0 is a pickup and the logo drop (10.5) lands on a downbeat.
//
// STORY: an org's life is one tangled scribble (chats, sticky notes, missed
// dates, a $40 question mark). Pull its loose end and it straightens into a
// single line: the ChaptOS timeline. Everything the org does hangs off that
// line: events, tasks, meetings, dues. Zoom out and it's one system. Ask it
// anything. Then the line loops around the people, which was the point.
(function (g) {
  const TL = {
    BPM: 120, BAR0: 0.5, DUR: 35, FPS: 60, W: 1920, H: 1080,
    c: {
      hook: 0.0, spray: 0.5,
      head: 2.0, head2: 3.0, headOut: 3.85,
      prop1: 4.0, prop2: 5.0, prop3: 6.0, prop4: 7.0,
      scrib: 8.0, scribEnd: 8.9, ball: 9.35, pullCue: 9.25,
      pull: 9.6, pullEnd: 10.45,
      logo: 10.5, sub: 11.2, logoOut: 12.0,
      world: 12.0, k1: 12.6, ev1: 12.85, ev2: 13.35, ev3: 13.85, star: 14.6,
      whip1: 15.75, k2: 16.0, row1: 16.5, row2: 16.9, row3: 17.3, stickyIn: 17.75, stickyRow: 18.35,
      whip2: 19.25, k3: 19.5, meet: 19.75, wave: 20.3, waveEnd: 21.5, minutes: 21.4,
      whip3: 22.75, k4: 23.0, treas: 23.25, roll: 23.4, bar: 24.0, slipIn: 24.75, slipRow: 25.3,
      zoom: 26.25, zoomEnd: 27.25, k5: 26.4,
      ask: 27.25, type: 27.5, typeEnd: 28.3, enter: 28.4, answer: 28.6, press: 29.6, sent: 29.75,
      together: 30.5, less: 30.6, more: 31.25,
      end: 32.5, url: 33.0,
    },
  };
  g.TL = TL;
})(typeof window !== 'undefined' ? window : globalThis);
