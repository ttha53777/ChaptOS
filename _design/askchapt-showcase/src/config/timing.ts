// ─────────────────────────────────────────────────────────────────────────────
// TIMING: every cue in the film, in seconds.
//
// Scene starts are absolute. Inside a showcase beat, times are RELATIVE to the
// beat's start, so a whole beat can be moved by changing its `start`. Typing
// lengths are derived (prompt length ÷ cps), so retiming a prompt moves the
// cues that follow it. Change a `cps`, a gap or a `hold`, and the beats after
// it shift with it.
//
// Readability rules (checked by checkRules() in Studio's console):
//   • a prompt stays fully readable ≥ 0.8s after typing ends
//   • every answer card holds still ≥ 1.5s before the next match cut
// ─────────────────────────────────────────────────────────────────────────────

import { ALEX, JORDAN, SAM, TAYLOR } from "./content";

export const FPS = 30;
export const f = (s: number) => Math.round(s * FPS);

/** How long a prompt takes to type at `cps` (characters per second, average). */
export const typeDur = (text: string, cps: number) => text.length / cps;

// ── 1 + 2. Collapse and title (absolute) ────────────────────────────────────
export const COLLAPSE = {
  start: 0,
  /** When each banner drops in. They come faster and faster. */
  banners: [0.0, 0.17, 0.32, 0.45, 0.56, 0.66, 0.74, 0.81, 0.87],
  overflow: [0.93, 0.99], // "+38", "+99"
  shakeUntil: 1.12,
  mergeStart: 1.1, // banners fly inward
  mergeEnd: 1.62, // a single empty input bar, centred
  lightStart: 1.2, // dark → warm light
  lightEnd: 1.9,
  silence: 1.62, // hard silence cue
  blinks: 1.62, // the cursor blinks twice from here (2 × 0.5s)
  end: 1.9,
};

export const TITLE = {
  start: 1.9,
  barOut: 2.15, // the bar dissolves (from barOut + 0.28) once the cursor has blinked twice
  wordsStart: 2.02,
  wordStagger: 0.082,
  markAt: 2.85, // highlighter swipes "search engine."
  lineOut: 3.25,
  meetIn: 3.33,
  clear: 3.84,
  barBack: 3.88, // the composer re-forms and glides into the sheet
  end: 4.0,
};

// ── 3. The showcase: four beats (times relative to each beat's start) ───────

const jordanType = typeDur(JORDAN.prompt, 30);
export const BEAT_A = {
  start: 4.0,
  chipIn: 0.1,
  typeStart: 0.24,
  cps: 30,
  get typeEnd() { return this.typeStart + jordanType; },
  get send() { return this.typeEnd + 0.12; },
  /** Working line: chips pop (queued), start reading, then post findings. */
  chips: [
    { pop: 0, read: 0.06, done: 0.36 },
    { pop: 0.07, read: 0.14, done: 0.52 },
  ],
  verdict: 0.6, // relative to send: the headline starts writing in
  wordsPerSec: 9,
  card: 0.92, // relative to send: the rows land
  cardSettle: 0.3, // spring settle time
  hold: 1.55, // after the card settles, before the match cut
  get end() { return this.send + this.card + this.cardSettle + this.hold; },
};

const alexType = typeDur(ALEX.prompt, 33);
const alexFollowType = typeDur(ALEX.followUp, 30);
export const BEAT_B = {
  get start() { return BEAT_A.start + BEAT_A.end; },
  chipIn: 0.06,
  typeStart: 0.18,
  cps: 33,
  get typeEnd() { return this.typeStart + alexType; },
  get send() { return this.typeEnd + 0.12; },
  chips: [{ pop: 0, read: 0.06, done: 0.38 }],
  verdict: 0.44,
  wordsPerSec: 9,
  card: 0.8, // the quote card
  cardSettle: 0.3,
  // the follow-up, in the same thread
  followCps: 30,
  get followType() { return this.send + this.card + 0.55; }, // reads the quote first
  get followEnd() { return this.followType + alexFollowType; },
  get followSend() { return this.followEnd + 0.12; },
  scroll: 0.42, // the thread scrolls up to make room
  followChips: [{ pop: 0.05, read: 0.1, done: 0.3 }],
  followVerdict: 0.34,
  followCard: 0.55,
  hold: 1.55,
  get end() { return this.followSend + this.followCard + this.cardSettle + this.hold; },
};

const samType = typeDur(SAM.prompt, 33);
export const BEAT_C = {
  get start() { return BEAT_B.start + BEAT_B.end; },
  chipIn: 0.06,
  typeStart: 0.18,
  cps: 33,
  get typeEnd() { return this.typeStart + samType; },
  get send() { return this.typeEnd + 0.12; },
  writ: 0.36, // relative to send: the proposal card rises
  cardSettle: 0.3,
  slip: 0.66, // "Drafted, not sent."
  cursorIn: 0.7, // the pointer arrives
  cursorTravel: 0.42,
  get press() { return this.cursorIn + this.cursorTravel + 0.04; },
  busy: 0.08, // after press: "Submitting…"
  get settled() { return this.press + 0.32; },
  get stamp() { return this.settled + 0.14; },
  hold: 1.55,
  get end() { return this.send + this.stamp + 0.3 + this.hold; },
};

const taylorType = typeDur(TAYLOR.prompt, 36);
export const BEAT_D = {
  get start() { return BEAT_C.start + BEAT_C.end; },
  chipIn: 0.06,
  typeStart: 0.18,
  cps: 36,
  get typeEnd() { return this.typeStart + taylorType; },
  get send() { return this.typeEnd + 0.12; },
  // three reads in parallel: they pop together, sweep together, post out of order
  // Budget + Events share the first row, Treasury · ledger wraps to the second
  chips: [
    { pop: 0.0, read: 0.1, done: 0.56, row: 0 },
    { pop: 0.05, read: 0.13, done: 0.66, row: 0 },
    { pop: 0.1, read: 0.17, done: 0.76, row: 1 },
  ],
  verdict: 0.84,
  wordsPerSec: 10,
  card: 1.16,
  cardSettle: 0.55, // ribbon + bars grow
  hold: 1.75, // the high point: the longest hold
  get end() { return this.send + this.card + this.cardSettle + this.hold; },
};

// ── 4 + 5. Reveal and handoff (absolute) ────────────────────────────────────
export const REVEAL = {
  get start() { return BEAT_D.start + BEAT_D.end; },
  dur: 1.55,
  get end() { return this.start + this.dur; },
};

export const HANDOFF = {
  get start() { return REVEAL.end - 0.15; }, // the glow starts warming under the last of the pull-back
  dur: 0.6,
  get end() { return REVEAL.end + 0.45; },
};

export const TOTAL = HANDOFF.end;
export const DURATION_FRAMES = Math.ceil(TOTAL * FPS);

/** Background hue per section (see Background.tsx). */
export const HUE_KEYS = () => [
  { t: 0, mood: "night" as const },
  { t: BEAT_A.start, mood: "jordan" as const },
  { t: BEAT_B.start, mood: "alex" as const },
  { t: BEAT_C.start, mood: "sam" as const },
  { t: BEAT_D.start, mood: "taylor" as const },
  { t: REVEAL.start, mood: "reveal" as const },
];

/** Logs a warning in Studio if a retime breaks a readability rule. */
export function checkRules(): string[] {
  const out: string[] = [];
  const beats = [
    ["Jordan", BEAT_A, BEAT_A.send + BEAT_A.card + BEAT_A.cardSettle, BEAT_A.end],
    ["Alex", BEAT_B, BEAT_B.followSend + BEAT_B.followCard + BEAT_B.cardSettle, BEAT_B.end],
    ["Sam", BEAT_C, BEAT_C.send + BEAT_C.stamp + 0.3, BEAT_C.end],
    ["Taylor", BEAT_D, BEAT_D.send + BEAT_D.card + BEAT_D.cardSettle, BEAT_D.end],
  ] as const;
  for (const [name, b, settled, end] of beats) {
    if (end - settled < 1.5) out.push(`${name}: card holds ${(end - settled).toFixed(2)}s (< 1.5s)`);
    // The prompt stays on screen as the sent bubble until the cut.
    if (end - b.typeEnd < 0.8) out.push(`${name}: prompt readable ${(end - b.typeEnd).toFixed(2)}s (< 0.8s)`);
  }
  return out;
}
