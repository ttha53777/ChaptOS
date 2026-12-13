// ─────────────────────────────────────────────────────────────────────────────
// SOUND_CUES: one row per sound, placed from timing.ts, so a retime moves its
// sounds too. tools/sfx.ts synthesizes public/audio/sfx.wav from this list
// (pure synthesis, no samples, no copyrighted audio). Swap it for a designed
// track whenever you like: the frame numbers are the spec.
// ─────────────────────────────────────────────────────────────────────────────

import { ALEX, BANNERS, JORDAN, SAM, TAYLOR } from "./content";
import { BEAT_A, BEAT_B, BEAT_C, BEAT_D, COLLAPSE, FPS, HANDOFF, REVEAL, TITLE } from "./timing";
import { keyTimesAbs } from "../lib/anim";

export type CueKind =
  | "notif" | "notif-stack" | "merge-whoosh" | "silence" | "caret" | "title-tick" | "title-chime"
  | "key" | "send" | "chip" | "chip-done" | "answer-chime" | "card-land" | "tap" | "approve" | "stamp"
  | "reveal-swell" | "morning";

export type Cue = { frame: number; t: number; kind: CueKind; desc: string; gain?: number };

const cue = (t: number, kind: CueKind, desc: string, gain?: number): Cue => ({ t, frame: Math.round(t * FPS), kind, desc, gain });

function beatCues(name: string, start: number, prompt: string, cps: number, typeStart: number, send: number): Cue[] {
  return [
    ...keyTimesAbs(prompt, cps, start + typeStart).map((k, i) => cue(k, "key", `${name}: key click ${i + 1}/${prompt.length} (soft, low laptop key)`, 0.5)),
    cue(start + send, "send", `${name}: send, a short airy whoosh upward`),
  ];
}

export function soundCues(): Cue[] {
  const A = BEAT_A, B = BEAT_B, Cc = BEAT_C, D = BEAT_D;
  const out: Cue[] = [
    // 1. collapse
    ...COLLAPSE.banners.map((t, i) => cue(t, "notif", `Banner ${i + 1} "${BANNERS[i].text}": a muffled tri-tone ding (the pitch climbs as it floods)`, 0.6 + i * 0.03)),
    ...COLLAPSE.overflow.map((t, i) => cue(t, "notif-stack", `Overflow ${i ? "+99" : "+38"}: a dense ding cluster`)),
    cue(COLLAPSE.mergeStart, "merge-whoosh", "Every banner flies inward: a reversed swell sucking into the bar"),
    cue(COLLAPSE.silence, "silence", "HARD SILENCE: everything cuts at once"),
    cue(COLLAPSE.blinks, "caret", "Cursor blink 1 (barely-there tick)", 0.25),
    cue(COLLAPSE.blinks + 0.4, "caret", "Cursor blink 2", 0.25),
    // 2. title
    ...Array.from({ length: 10 }, (_, i) => cue(TITLE.wordsStart + i * TITLE.wordStagger, "title-tick", `Title word ${i + 1}: a soft felt tick`, 0.3)),
    cue(TITLE.meetIn, "title-chime", "Meet Ask Chapt: warm two-note chime"),
    // 3a Jordan
    ...beatCues("Jordan", A.start, JORDAN.prompt, A.cps, A.typeStart, A.send),
    ...A.chips.map((c, i) => cue(A.start + A.send + 0.08 + c.done, "chip-done", `Jordan: ${JORDAN.chips[i].label} read (tiny pluck)`, 0.4)),
    cue(A.start + A.send + A.card, "answer-chime", "Jordan: answer card resolves, soft answer chime"),
    // 3b Alex
    ...beatCues("Alex", B.start, ALEX.prompt, B.cps, B.typeStart, B.send),
    cue(B.start + B.send + 0.08 + B.chips[0].done, "chip-done", "Alex: minutes read", 0.4),
    cue(B.start + B.send + B.card, "answer-chime", "Alex: quote card resolves"),
    cue(B.start + B.send + B.card + 0.42, "stamp", "Alex: DECIDED stamp (light paper thump)", 0.5),
    ...beatCues("Alex follow-up", B.start, ALEX.followUp, B.followCps, B.followType, B.followSend),
    cue(B.start + B.followSend + B.followCard, "answer-chime", "Alex: follow-up answer lands (same chime, a step higher)", 0.8),
    // 3c Sam
    ...beatCues("Sam", Cc.start, SAM.prompt, Cc.cps, Cc.typeStart, Cc.send),
    cue(Cc.start + Cc.send + Cc.writ, "card-land", "Sam: the proposal card rises (paper slide)"),
    cue(Cc.start + Cc.send + Cc.press, "tap", "Sam: tap on Submit (crisp click)"),
    cue(Cc.start + Cc.send + Cc.settled, "approve", "Sam: confirmed, a rising major third"),
    cue(Cc.start + Cc.send + Cc.stamp, "stamp", "Sam: FILED rubber stamp thump"),
    // 3d Taylor
    ...beatCues("Taylor", D.start, TAYLOR.prompt, D.cps, D.typeStart, D.send),
    ...D.chips.map((c, i) => cue(D.start + D.send + 0.08 + c.pop, "chip", `Taylor: ${TAYLOR.chips[i].label} starts (parallel, a quick ascending blip)`, 0.35)),
    ...D.chips.map((c, i) => cue(D.start + D.send + 0.08 + c.done, "chip-done", `Taylor: ${TAYLOR.chips[i].label} read`, 0.45)),
    cue(D.start + D.send + D.card, "answer-chime", "Taylor: chart resolves, the fullest chime of the film"),
    // 4–5
    cue(REVEAL.start, "reveal-swell", "Pull-back: a slow airy pad swells under dozens of quiet clicks"),
    cue(HANDOFF.start, "morning", "Morning light: the pad opens into a bright shimmer, then fades for the dissolve"),
  ];
  return out.sort((a, b) => a.t - b.t);
}

export const SOUND_CUES = soundCues();
