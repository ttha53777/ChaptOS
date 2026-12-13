// S04 On my plate · S05 Can't make it (f660–1289), plus their hand-off into S06.
import React from "react";
import { interpolatePath } from "@remotion/paths";
import { measureText } from "@remotion/layout-utils";
import { C, F } from "../lib/theme";
import { E, clamp, lerp, mixColor, prog, settle } from "../lib/motion";
import { ENTER, KEYS, M, S } from "../lib/timeline.js";
import { Abs, Chip, DraftCard, Layer, Mark, Mono, Pointer, QCard, Rise, Stamp, Stroke, Svg, Typed, Verdict } from "../components/kit";
import { ring, roundRect } from "../lib/paths";
import { BAR } from "./Opening";

const WEEK = { x: 180, y: 520, w: 1560, gap: 16 };
const COL = (WEEK.w - WEEK.gap * 6) / 7;
const DAYS: [string, number][] = [["MON", 12], ["TUE", 13], ["WED", 14], ["THU", 15], ["FRI", 16], ["SAT", 17], ["SUN", 18]];
const STUB = { x: 340, y: 260, w: 150, h: 372 };
const CARD_X = STUB.x + STUB.w + 26;
const RING_AT = 985; // pencil circles Wednesday

const Ev: React.FC<{ tone: "b" | "p"; title: string; sub: string; f: number; at: number }> = ({ tone, title, sub, f, at }) => {
  const a = settle(f, at, 210, 16);
  const bg = tone === "b" ? C.butS : C.peachS, bd = tone === "b" ? C.but : C.peach;
  const ink = tone === "b" ? "#5d4106" : "#7a2f15", sm = tone === "b" ? C.butInk : C.peachInk;
  return (
    <div style={{ background: bg, border: `2px solid ${bd}`, borderRadius: 12, padding: "10px 14px", fontFamily: F.ui, fontSize: 22, lineHeight: 1.2, whiteSpace: "nowrap", color: ink, transform: `translateY(${(1 - a) * -34}px) scale(${0.9 + 0.1 * a})`, opacity: f < at ? 0 : 1 }}>
      {title}
      <div style={{ fontFamily: F.mono, fontWeight: 500, fontSize: 16, letterSpacing: "0.06em", marginTop: 4, color: sm }}>{sub}</div>
    </div>
  );
};

export const Member: React.FC<{ f: number }> = ({ f }) => {
  if (f < S.s04[0] || f >= S.s06[0] + 24) return null;
  const enter = M.s04Enter;

  // --- S04 flight: the typed line lifts out of the bar and lands as the sent card
  const fl = E.inOutCubic(prog(f, enter, enter + 30));
  const qx = lerp(BAR.x + 3 + 28 + 58 + 22 - 33, 180, fl);
  const qy = lerp(BAR.y + BAR.h / 2 - 45, 90, fl) - Math.sin(Math.PI * fl) * 40;
  const qFill = prog(fl, 0.45, 1);

  // --- S05 hand-off: S04 drops away, the ring flies to become the date stub
  const l5 = f - S.s05[0];
  const drop = E.inCubic(prog(l5, 0, 18));
  const n14 = measureText({ text: "14", fontFamily: F.displayName, fontSize: 58, fontWeight: "600", letterSpacing: "-0.03em" }).width;
  const ringCx = WEEK.x + 2 * (COL + WEEK.gap) + n14 / 2, ringCy = WEEK.y + 3 + 14 + 21.6 + 10 + 29;
  const RING = ring(ringCx, ringCy, n14 / 2 + 34, 46);
  const STUB_PATH = roundRect(STUB.x, STUB.y, STUB.w, STUB.h, 18);
  const morph = E.inOutCubic(prog(l5, 0, 30));
  const stubOn = l5 >= 34;

  // --- S06 hand-off: S05 slides left
  const out6 = E.inCubic(prog(f, S.s06[0], S.s06[0] + 20));

  const status = f >= 858;
  const roll = E.outQuint(prog(f, 858, 870));

  return (
    <Layer>
      {/* ================= S04 ================= */}
      {f < S.s05[0] + 24 && (
        <Layer style={{ transform: `translateY(${drop * 1150}px)` }}>
          {f >= enter && (
            <Abs x={qx} y={qy}>
              <QCard fs={40} fill={qFill}>What's on my plate this week?</QCard>
            </Abs>
          )}
          {f >= enter + 26 && (
            <Abs x={180} y={222} style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div style={{ transform: `scale(${settle(f, enter + 26, 200, 15)})` }}>
                <Mark size={70} face={status ? (f < 900 ? "happy" : "idle") : "think"} f={f} />
              </div>
              <div style={{ height: 32, overflow: "hidden", position: "relative", width: 390 }}>
                <div style={{ transform: `translateY(${-roll * 32}px)` }}>
                  <div style={{ height: 32, lineHeight: "32px", overflow: "hidden" }}><div style={{ transform: `translateY(${(1 - E.outQuint(prog(f, enter + 32, enter + 48))) * 100}%)` }}><Mono size={24} track={0.08}>READING YOUR TIMELINE…</Mono></div></div>
                  <div style={{ height: 32, lineHeight: "32px" }}><Mono size={24} track={0.08} color={C.mintInk}>✓ READ 3 SOURCES</Mono></div>
                </div>
              </div>
              <Chip label="Timeline" f={f} start={enter + 38} readAt={828} />
              <Chip label="Calendar" f={f} start={enter + 50} readAt={846} />
              <Chip label="Polls" f={f} start={enter + 62} readAt={858} />
            </Abs>
          )}
          <Abs x={180} y={320} style={{ width: 1560, fontFamily: F.display, fontWeight: 600, fontSize: 92, letterSpacing: "-0.03em", lineHeight: 1.02, color: C.ink }}>
            {f >= M.s04Verdict && <Verdict text="Two things. One is due *Tuesday*." f={f} start={M.s04Verdict} hlAt={904} />}
          </Abs>
          {/* week strip */}
          <Abs x={WEEK.x} y={WEEK.y} style={{ width: WEEK.w, display: "grid", gridTemplateColumns: `repeat(7, ${COL}px)`, gap: WEEK.gap }}>
            {DAYS.map(([d, n], i) => {
              const r = E.outQuint(prog(f, 916 + i * 3, 932 + i * 3));
              return (
                <div key={d} style={{ position: "relative", paddingTop: 17, display: "flex", flexDirection: "column", gap: 10, minHeight: 250 }}>
                  <div style={{ position: "absolute", left: 0, top: 0, height: 3, width: "100%", background: C.ink, transform: `scaleX(${r})`, transformOrigin: "0 50%" }} />
                  <div style={{ lineHeight: 1.2 }}><Rise f={f} start={922 + i * 3}><Mono size={18} track={0.12}>{d}</Mono></Rise></div>
                  <div style={{ fontFamily: F.display, fontWeight: 600, fontSize: 58, letterSpacing: "-0.03em", lineHeight: 1, color: C.ink, opacity: i === 2 && l5 >= 4 ? 1 : 1 }}>
                    <Rise f={f} start={926 + i * 3}>{n}</Rise>
                  </div>
                  {i === 1 && <Ev tone="b" title="Tabling sign-up" sub="DUE · TASK" f={f} at={952} />}
                  {i === 2 && <Ev tone="p" title="General meeting" sub="7:00 PM" f={f} at={962} />}
                </div>
              );
            })}
          </Abs>
          <Abs x={180} y={830} style={{ fontFamily: F.ui, fontSize: 28, color: C.mut, display: "flex", gap: 18, alignItems: "baseline" }}>
            <Rise f={f} start={975}><Mono size={20} color={C.lilInk}>ALSO OPEN</Mono></Rise>
            <Rise f={f} start={979}>Retreat weekend vote · you haven't voted</Rise>
          </Abs>
        </Layer>
      )}

      {/* the ring: drawn in S04, becomes the stub in S05 */}
      {f >= RING_AT && !stubOn && (
        <Svg>
          {l5 < 0 ? (
            <Stroke d={RING} f={f} start={RING_AT} speed={26} />
          ) : (
            <path d={interpolatePath(morph, RING, STUB_PATH)} fill="none" stroke={mixColor(C.lilInk, C.ink, morph)} strokeWidth={lerp(6, 3, morph)} strokeLinecap="round" strokeLinejoin="round" />
          )}
        </Svg>
      )}

      {/* ================= S05 ================= */}
      {l5 >= 0 && (
        <Layer style={{ transform: `translateX(${-out6 * 1500}px) translate(960px, 440px) scale(1.1) translate(-960px, -440px)`, transformOrigin: "0 0" }}>
          {stubOn && (
            <Abs x={STUB.x} y={STUB.y} style={{ width: STUB.w, height: STUB.h, boxSizing: "border-box", border: `3px solid ${C.ink}`, borderRadius: 18, background: mixColor("#FFFFFF", C.peachS, E.outCubic(prog(l5, 34, 44))), display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 4 }}>
              <Rise f={f} start={S.s05[0] + 36}><Mono size={20} color={C.peachInk} track={0.12}>WED</Mono></Rise>
              <div style={{ fontFamily: F.display, fontWeight: 600, fontSize: 72, lineHeight: 1, color: C.ink }}><Rise f={f} start={S.s05[0] + 38}>14</Rise></div>
              <Rise f={f} start={S.s05[0] + 40}><Mono size={20} color={C.peachInk} track={0.12}>OCT</Mono></Rise>
            </Abs>
          )}
          {f >= KEYS.s05[0].f - 8 && (
            <Abs x={300} y={lerp(140, 90, settle(f, KEYS.s05[0].f - 8, 170, 18))}>
              <QCard fs={42} fill={clamp(settle(f, KEYS.s05[0].f - 8, 170, 18) * 1.5)} press={Math.sin(Math.PI * prog(f, ENTER.s05 - 2, ENTER.s05 + 8))}>
                <Typed keys={KEYS.s05} f={f} caret="typing" caretUntil={ENTER.s05} />
              </QCard>
            </Abs>
          )}
          <Abs x={CARD_X} y={STUB.y} style={{ transform: `translate(${Math.sin(prog(f, M.s05Stamp, M.s05Stamp + 10) * Math.PI * 3) * (1 - prog(f, M.s05Stamp, M.s05Stamp + 10)) * 4}px, 0)` }}>
            <DraftCard
              f={f}
              start={1150}
              width={1060}
              minHeight={STUB.h}
              kicker="DRAFT · JUST YOU"
              title="Submit an excuse"
              rows={[["EVENT", "General meeting · Wed, Oct 14 · 7:00 PM"], ["REASON", "Midterm"]]}
              action="Submit"
              press={Math.sin(Math.PI * prog(f, M.s05Stamp - 8, M.s05Stamp + 2))}
            />
          </Abs>
          {f >= 1180 && (() => {
            const p = E.inOutCubic(prog(f, 1182, 1214));
            const press = Math.sin(Math.PI * prog(f, M.s05Stamp - 8, M.s05Stamp + 2));
            return <Pointer x={lerp(1760, 1494, p)} y={lerp(1010, 580, p) + Math.sin(Math.PI * p) * -30} press={press} />;
          })()}
          <Abs x={1150} y={296}>
            <Stamp text="SUBMITTED" f={f} start={M.s05Stamp} />
          </Abs>
        </Layer>
      )}
    </Layer>
  );
};
