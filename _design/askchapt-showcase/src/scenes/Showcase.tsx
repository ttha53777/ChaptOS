import React from "react";
import { AbsoluteFill } from "remotion";
import { ALEX, ASKERS, GRID, JORDAN, PLACEHOLDER, SAM, TAYLOR, type Asker } from "../config/content";
import { C, COMPOSER, SHEET } from "../config/theme";
import { BEAT_A, BEAT_B, BEAT_C, BEAT_D, HANDOFF, REVEAL, TITLE } from "../config/timing";
import { clamp, eInOut, eOut, lerp, prog, springAt, typedCount } from "../lib/anim";
import { ChipSlot, Composer, SheetFrame, VIEWPORT } from "../components/chrome";
import { ThreadView, type Block } from "../components/ThreadView";
import type { MarkState } from "../components/primitives";
import {
  ActionItem, AskerChip, Breakdown, Bubble, EventRow, PlainRow, QuoteCard, Resolve, RowsBox, Skeleton, Slip, Verdict, Who, WorkingLine, WritCard,
  type ChipCue,
} from "../components/thread";
import { HERO } from "./Collapse";

// 3–4. THE SHOWCASE and THE REVEAL. One sheet, one locked composer, four askers.
// The camera moves continuously around the composer (it's the transform
// origin), so at every match cut the input bar holds its place while the
// thread, the asker and the background change around it.

const COMPOSER_W = SHEET.w - SHEET.padX * 2 - SHEET.border * 2;
/** The composer centre on screen, which is the camera's pivot. */
const PIVOT = { x: SHEET.x + SHEET.w / 2, y: SHEET.y + COMPOSER.top + COMPOSER.h / 2 };

// ── per-beat helpers ────────────────────────────────────────────────────────
const cues = (chips: { label: string; verb: string; finding: string }[], times: { pop: number; read: number; done: number; row?: number }[], base: number): ChipCue[] =>
  chips.map((c, i) => ({ ...c, pop: base + times[i].pop, read: base + times[i].read, done: base + times[i].done, row: times[i].row }));

type Beat = {
  start: number;
  end: number;
  asker: Asker;
  prompts: { text: string; cps: number; at: number; send: number; placeholder: string }[];
  /** [thinking from, answering from, done from] per prompt (beat-relative). */
  marks: [number, number, number][];
  blocks: Block[];
  /** Beat-relative streaming windows (send → settled), for the stop button. */
  streams: [number, number][];
};

function beatA(): Beat {
  const B = BEAT_A, s = B.send;
  const chips = cues(JORDAN.chips, B.chips, s + 0.08);
  const writing = s + B.verdict - 0.04;
  const settled = s + B.card + 0.12;
  return {
    start: B.start, end: B.start + B.end, asker: ASKERS.jordan,
    prompts: [{ text: JORDAN.prompt, cps: B.cps, at: B.typeStart, send: s, placeholder: "Ask the chapter anything…" }],
    marks: [[s, writing, settled]],
    streams: [[s, settled]],
    blocks: [
      { key: "q", at: s, render: (t) => <Bubble text={JORDAN.prompt} t={t} t0={s} /> },
      { key: "wl", at: s + 0.05, render: (t) => <><Who t={t} t0={s + 0.05} /><WorkingLine t={t} t0={s + 0.06} chips={chips} writing={writing} settled={settled} settledText={JORDAN.settled} /></> },
      { key: "v", at: s + 0.1, render: (t) => <><Skeleton t={t} t0={s + 0.1} until={s + B.verdict} /><Verdict text={JORDAN.verdict} t={t} t0={s + B.verdict} wps={B.wordsPerSec} confirm={s + B.card} /></> },
      { key: "card", at: s + B.card, render: (t) => (
        <Resolve t={t} t0={s + B.card}>
          <RowsBox>
            <EventRow {...JORDAN.event} t={t} t0={s + B.card + 0.18} />
            <PlainRow {...JORDAN.attendance} />
          </RowsBox>
        </Resolve>
      ) },
    ],
  };
}

function beatB(): Beat {
  const B = BEAT_B, s = B.send, s2 = B.followSend;
  const chips = cues(ALEX.chips, B.chips, s + 0.08);
  const chips2 = cues(ALEX.followChips, B.followChips, s2);
  const w1 = s + B.verdict - 0.04, d1 = s + B.card + 0.12;
  const w2 = s2 + B.followVerdict - 0.04, d2 = s2 + B.followCard + 0.12;
  return {
    start: B.start, end: B.start + B.end, asker: ASKERS.alex,
    prompts: [
      { text: ALEX.prompt, cps: B.cps, at: B.typeStart, send: s, placeholder: "Ask the chapter anything…" },
      { text: ALEX.followUp, cps: B.followCps, at: B.followType, send: s2, placeholder: PLACEHOLDER },
    ],
    marks: [[s, w1, d1], [s2, w2, d2]],
    streams: [[s, d1], [s2, d2]],
    blocks: [
      { key: "q1", at: s, render: (t) => <Bubble text={ALEX.prompt} t={t} t0={s} /> },
      { key: "wl1", at: s + 0.05, render: (t) => <><Who t={t} t0={s + 0.05} /><WorkingLine t={t} t0={s + 0.06} chips={chips} writing={w1} settled={d1} settledText={ALEX.settled} /></> },
      { key: "v1", at: s + 0.1, render: (t) => <><Skeleton t={t} t0={s + 0.1} until={s + B.verdict} /><Verdict text={ALEX.verdict} t={t} t0={s + B.verdict} wps={B.wordsPerSec} confirm={s + B.card} /></> },
      { key: "quote", at: s + B.card, render: (t) => <Resolve t={t} t0={s + B.card}><QuoteCard {...ALEX.quote} t={t} t0={s + B.card} /></Resolve> },
      { key: "q2", at: s2, render: (t) => <div style={{ paddingTop: 44 }}><Bubble text={ALEX.followUp} t={t} t0={s2} /></div> },
      { key: "wl2", at: s2 + 0.04, render: (t) => <><Who t={t} t0={s2 + 0.04} /><WorkingLine t={t} t0={s2 + 0.05} chips={chips2} writing={w2} settled={d2} settledText={ALEX.followSettled} /></> },
      { key: "v2", at: s2 + B.followVerdict, render: (t) => <Verdict text={ALEX.followVerdict} t={t} t0={s2 + B.followVerdict} wps={8} confirm={s2 + B.followCard} /> },
      { key: "item", at: s2 + B.followCard, render: (t) => <Resolve t={t} t0={s2 + B.followCard}><ActionItem {...ALEX.item} /></Resolve> },
    ],
  };
}

function beatC(): Beat {
  const B = BEAT_C, s = B.send;
  const wr = s + B.writ;
  return {
    start: B.start, end: B.start + B.end, asker: ASKERS.sam,
    prompts: [{ text: SAM.prompt, cps: B.cps, at: B.typeStart, send: s, placeholder: "Ask the chapter anything…" }],
    marks: [[s, wr - 0.1, wr]],
    streams: [[s, wr]],
    blocks: [
      { key: "q", at: s, render: (t) => <Bubble text={SAM.prompt} t={t} t0={s} /> },
      { key: "wl", at: s + 0.05, render: (t) => <><Who t={t} t0={s + 0.05} /><WorkingLine t={t} t0={s + 0.06} chips={[]} drafting={SAM.drafting} writing={wr - 0.1} settled={wr} settledText={SAM.settled} /></> },
      { key: "writ", at: wr, render: (t) => (
        <Resolve t={t} t0={wr} rise={60}>
          <WritCard w={SAM.writ} t={t} press={s + B.press} busyAt={s + B.press + B.busy} settled={s + B.settled} stamp={s + B.stamp} cursorIn={s + B.cursorIn} travel={B.cursorTravel} />
        </Resolve>
      ) },
      { key: "slip", at: s + B.slip, render: (t) => <Slip {...SAM.slip} t={t} t0={s + B.slip} fade={s + B.settled} /> },
    ],
  };
}

function beatD(): Beat {
  const B = BEAT_D, s = B.send;
  const chips = cues(TAYLOR.chips, B.chips, s + 0.08);
  const writing = s + B.verdict - 0.06;
  const settled = s + B.card + 0.15;
  return {
    start: B.start, end: B.start + B.end, asker: ASKERS.taylor,
    prompts: [{ text: TAYLOR.prompt, cps: B.cps, at: B.typeStart, send: s, placeholder: "Ask the chapter anything…" }],
    marks: [[s, writing, settled]],
    streams: [[s, settled]],
    blocks: [
      { key: "q", at: s, render: (t) => <Bubble text={TAYLOR.prompt} t={t} t0={s} /> },
      { key: "wl", at: s + 0.05, render: (t) => <><Who t={t} t0={s + 0.05} /><WorkingLine t={t} t0={s + 0.06} chips={chips} writing={writing} settled={settled} settledText={TAYLOR.settled} /></> },
      { key: "v", at: s + 0.1, render: (t) => <><Skeleton t={t} t0={s + 0.1} until={s + B.verdict} /><Verdict text={TAYLOR.verdict} t={t} t0={s + B.verdict} wps={B.wordsPerSec} confirm={s + B.card} /></> },
      { key: "chart", at: s + B.card, render: (t) => <Resolve t={t} t0={s + B.card}><Breakdown {...TAYLOR.breakdown} t={t} t0={s + B.card} /></Resolve> },
    ],
  };
}

const BEATS = [beatA(), beatB(), beatC(), beatD()];

/** The beat on screen at global time t (the last one stays through the reveal). */
const activeBeat = (t: number) => {
  let i = 0;
  while (i + 1 < BEATS.length && t >= BEATS[i + 1].start) i++;
  return i;
};

function composerState(t: number) {
  const b = BEATS[activeBeat(t)];
  const lt = t - b.start;
  let text = "";
  let placeholder = b.prompts[0].placeholder;
  let press = 0;
  for (const p of b.prompts) {
    if (lt >= p.at - 0.6) placeholder = p.placeholder;
    if (lt >= p.at && lt < p.send) text = p.text.slice(0, typedCount(p.text, p.cps, lt, p.at));
    if (lt >= p.send - 0.06 && lt < p.send + 0.14) press = Math.sin(clamp((lt - p.send + 0.06) / 0.2) * Math.PI);
  }
  const stop = b.streams.some(([a, z]) => lt >= a + 0.05 && lt < z);
  const typing = b.prompts.some((p) => lt >= p.at && lt < p.send);
  return { text, placeholder, press, stop, typing, lt };
}

function markState(t: number): MarkState {
  const b = BEATS[activeBeat(t)];
  const lt = t - b.start;
  let st: MarkState = "idle";
  for (const [think, ans, done] of b.marks) {
    if (lt >= think) st = "thinking";
    if (lt >= ans) st = "answering";
    if (lt >= done) st = "done";
  }
  return st;
}

// ── a neighbour sheet in the reveal grid ────────────────────────────────────
const GridSheet: React.FC<{ i: number; t: number }> = ({ i, t }) => {
  const g = GRID[i % GRID.length];
  const asker: Asker = { name: g.asker, org: g.org, initial: g.asker[0], tone: g.tone, toneInk: C.ink };
  // Staggered so some are still reading, some streaming and some done when they appear.
  const off = ((i * 0.37) % 1.3) - 0.9;
  const lt = t - REVEAL.start - off;
  const chips: ChipCue[] = [{ label: "Records", verb: "Reading", finding: "", pop: 0.1, read: 0.15, done: 0.7 }];
  return (
    <SheetFrame mark={lt > 1.4 ? "done" : lt > 0.75 ? "answering" : "thinking"} t={lt}>
      <div style={{ position: "absolute", left: SHEET.padX, top: VIEWPORT.top, right: SHEET.padX }}>
        <AskerChip asker={asker} style={{ marginBottom: 30 }} />
        <Bubble text={g.q} t={10} t0={0} />
        <Who t={10} t0={0} />
        <WorkingLine t={lt} t0={-1} chips={[]} drafting="Reading the records" writing={0.7} settled={1.4} settledText="Read 2 records in 1.2s" />
        <Skeleton t={lt} t0={-1} until={0.8} />
        <Verdict text={g.a} t={lt} t0={0.8} wps={7} confirm={1.4} />
        {void chips}
      </div>
      <div style={{ position: "absolute", left: SHEET.padX, bottom: 44 }}>
        <Composer width={COMPOSER_W} text="" placeholder={PLACEHOLDER} t={lt} focused={false} caret={false} />
      </div>
    </SheetFrame>
  );
};

const CELL = { dx: SHEET.w + 110, dy: SHEET.h + 110 };
const GRID_CELLS: { c: number; r: number }[] = [];
for (let r = -3; r <= 3; r++) for (let c = -2; c <= 2; c++) if (c || r) GRID_CELLS.push({ c, r });

// ── the scene ───────────────────────────────────────────────────────────────
export const Showcase: React.FC<{ t: number }> = ({ t }) => {
  // Intro: the composer glides from the title's centre down into the dock while the sheet forms around it.
  const intro = springAt(t, TITLE.barBack, { damping: 20, stiffness: 120 });
  const frameIn = eOut(prog(t, TITLE.barBack + 0.06, 0.36));
  const barDy = (HERO.cy - PIVOT.y) * (1 - intro);

  // Camera: a slow, continuous push-in with a gentle tilt, pivoting on the composer.
  const show = prog(t, BEAT_A.start - 0.1, REVEAL.start - BEAT_A.start + 0.1);
  let scale = lerp(0.985, 1.065, eInOut(show));
  let rx = lerp(4.2, 1.6, eInOut(show));
  let ry = Math.sin(t / 3.1) * 2.2 - 0.6;
  let rz = 0;
  let tx = 0;
  let ty = 0;
  // Reveal: pull back to the grid.
  const rv = eInOut(prog(t, REVEAL.start, REVEAL.dur + 0.35));
  if (t >= REVEAL.start) {
    scale = lerp(scale, 0.25, rv);
    rx = lerp(rx, 11, rv);
    ry = lerp(ry, -4, rv);
    rz = lerp(0, -3, rv);
    ty = lerp(0, -330, rv);
    tx = lerp(0, 30, rv);
  }
  const cam = `translate(${PIVOT.x + tx}px, ${PIVOT.y + ty}px) perspective(2600px) rotateX(${rx}deg) rotateY(${ry}deg) rotateZ(${rz}deg) scale(${scale}) translate(${-PIVOT.x}px, ${-PIVOT.y}px)`;

  const cs = composerState(t);
  const fadeAfterHandoff = 1 - eInOut(prog(t, HANDOFF.start, HANDOFF.dur));

  return (
    <AbsoluteFill style={{ opacity: fadeAfterHandoff }}>
      <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, transform: cam, transformOrigin: "0 0" }}>
        {/* the reveal grid */}
        {t >= REVEAL.start - 0.05 && GRID_CELLS.map(({ c, r }, k) => {
          const d = Math.hypot(c, r * 0.8);
          const appear = eOut(prog(t, REVEAL.start + d * 0.08, 0.5));
          return (
            <div key={k} style={{
              position: "absolute", left: SHEET.x + c * CELL.dx, top: SHEET.y + r * CELL.dy, width: SHEET.w, height: SHEET.h,
              opacity: appear * clamp(1.25 - d * 0.18), filter: d > 1.6 ? `blur(${(d - 1.6) * 5 * rv}px)` : undefined,
            }}>
              <GridSheet i={k * 5 + 3} t={t} />
            </div>
          );
        })}

        {/* the hero sheet */}
        <div style={{ position: "absolute", left: SHEET.x, top: SHEET.y, width: SHEET.w, height: SHEET.h }}>
          <SheetFrame mark={markState(t)} t={t} style={{ opacity: frameIn, transform: `scale(${lerp(1.025, 1, frameIn)})`, transformOrigin: `50% ${COMPOSER.top + COMPOSER.h / 2}px` }}>
            {BEATS.map((b, i) => {
              // Each beat's thread lives from its start to just past the next match cut.
              const next = BEATS[i + 1]?.start ?? Infinity;
              if (t < b.start || t > next + 0.28) return null;
              const lt = t - b.start;
              const out = t >= next ? eOut(prog(t, next, 0.24)) : 0;
              return (
                <div key={i} style={{ position: "absolute", inset: 0, opacity: 1 - out, filter: out > 0.01 ? `blur(${out * 8}px)` : undefined, transform: `translateY(${-out * 30}px)` }}>
                  <ThreadView t={lt} blocks={b.blocks} />
                </div>
              );
            })}
          </SheetFrame>
          {/* the composer: the locked anchor */}
          <div style={{ position: "absolute", left: SHEET.padX + SHEET.border, bottom: 44 + SHEET.border, transform: `translateY(${barDy}px) scale(${lerp(HERO.w / COMPOSER_W, 1, intro)})`, transformOrigin: "50% 50%" }}>
            <Composer
              width={COMPOSER_W}
              text={cs.text}
              placeholder={cs.placeholder}
              t={cs.lt}
              focused
              caret={t < REVEAL.start}
              press={cs.press}
            />
            {cs.stop && <StopOverlay />}
            {/* asker chip: rides on top of the composer (so it lifts when a long prompt wraps), on until the first send */}
            <div style={{ position: "absolute", left: 0, bottom: "100%", width: COMPOSER_W }}>
              {BEATS.map((b, i) => (
                <ChipSlot key={i} t={t - b.start} t0={0} out={b.prompts[0].send - 0.02} bottom={26} left={6}>
                  <AskerChip asker={b.asker} />
                </ChipSlot>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};

/** While a turn streams, the send button is a Stop button (`.send.stop`): card, ink border, a square. */
const StopOverlay: React.FC = () => {
  const s = COMPOSER.send;
  return (
    <div style={{ position: "absolute", right: (COMPOSER.h - s) / 2 + 3, bottom: (COMPOSER.h - s) / 2 + 3, width: s, height: s, borderRadius: 24, background: C.card, border: `3px solid ${C.ink}`, boxSizing: "border-box", display: "grid", placeItems: "center" }}>
      <div style={{ width: 22, height: 22, borderRadius: 5, background: C.ink }} />
    </div>
  );
};
