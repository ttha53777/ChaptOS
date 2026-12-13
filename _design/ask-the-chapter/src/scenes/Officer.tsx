// S06 Correction · S07 Who's slipping · S08 Dues · S09 Make it real (f1290–2219).
import React from "react";
import { C, F } from "../lib/theme";
import { E, clamp, lerp, mixColor, prog, settle } from "../lib/motion";
import { ENTER, KEYS, M, S } from "../lib/timeline.js";
import { Abs, Chip, DraftCard, Layer, Mono, Pointer, QCard, Rise, Stamp, Stroke, Svg, Typed, Verdict, strokeFrames } from "../components/kit";
import { eboard } from "../lib/paths";

const Ask: React.FC<{ f: number; k: keyof typeof KEYS; x: number; y: number; fs?: number }> = ({ f, k, x, y, fs = 42 }) => {
  const st = KEYS[k][0].f - 10;
  if (f < st) return null;
  const a = settle(f, st, 170, 18);
  return (
    <Abs x={x} y={lerp(y + 50, y, a)}>
      <QCard fs={fs} fill={clamp(a * 1.5)} press={Math.sin(Math.PI * prog(f, ENTER[k as keyof typeof ENTER] - 2, ENTER[k as keyof typeof ENTER] + 8))}><Typed keys={KEYS[k]} f={f} caret="typing" caretUntil={ENTER[k as keyof typeof ENTER]} /></QCard>
    </Abs>
  );
};

const XMark: React.FC<{ f: number; at: number }> = ({ f, at }) => {
  const a = E.inOutSine(prog(f, at, at + 5)), b = E.inOutSine(prog(f, at + 4, at + 9));
  return (
    <svg width={54} height={54} viewBox="0 0 40 40" style={{ overflow: "visible" }}>
      <path d="M8 8 L32 33" fill="none" stroke={C.roseInk} strokeWidth={6} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - a} />
      <path d="M32 7 L9 32" fill="none" stroke={C.roseInk} strokeWidth={6} strokeLinecap="round" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - b} />
    </svg>
  );
};

const MEMBERS: [string, string][] = [["DP", "Devin Park"], ["PN", "Priya Nair"], ["SO", "Sam Okafor"], ["LR", "Lena Ruiz"]];
const ROW_COLS = "70px 1fr 150px 150px";

export const Officer: React.FC<{ f: number }> = ({ f }) => {
  if (f < S.s06[0] || f >= S.s10[0] + 13) return null;

  /* ---------------- S06 ---------------- */
  const l6 = f - S.s06[0];
  const chipIn = settle(f, S.s06[0] + 4, 120, 17);
  const exit6 = E.inCubic(prog(f, S.s07[0], S.s07[0] + 20));
  const letters = eboard(745, 452, 1.62);
  let t = S.s06[0] + 38;
  const letterStarts = letters.map((d) => { const s = t; t += strokeFrames(d, 58) + 1; return s; });

  /* ---------------- S07 / S08 whip ---------------- */
  const whip = E.inOutQuint(prog(f, S.s08[0], S.s08[0] + 18));
  /* ---------------- S08 -> S09 pan ---------------- */
  const pan = E.inOutQuint(prog(f, S.s09[0], S.s09[0] + 22));
  /* ---------------- S09 -> S10 shrink ---------------- */
  const shrink = E.inCubic(prog(f, S.s10[0], S.s10[0] + 12));

  // S08 numbers
  const count = Math.round(1840 * E.outQuart(prog(f, 1746, 1778)));
  // S09 fold + flight
  const fold = E.inOutCubic(prog(f, 2100, 2124));
  const fly = prog(f, 2126, M.s09Land);
  const flyE = E.inOutCubic(fly);
  const card = { x: 180, y: 210, w: 820, h: 430 };
  const dotFrom = { x: card.x + card.w / 2, y: card.y + card.h / 2 };
  const TL = 780;
  const dotTo = { x: 1220, y: TL };
  const land = Math.sin(Math.PI * prog(f, M.s09Land, M.s09Land + 10));
  const lineStart = 2094;
  const ticks = [180, 440, 700, 960, 1220, 1480, 1740];
  const tickAt = (i: number) => lineStart + Math.round((40 * i) / 6);
  const back = E.inOutSine(prog(f, 2172, 2216));
  const cam9 = `translate(960px, 540px) scale(${lerp(1, 0.95, back) * (1 - shrink)}) translate(-960px, -540px)`;

  return (
    <Layer>
      {/* ================= S06 ================= */}
      {f < S.s07[0] + 22 && (
        <Layer style={{ transform: `translateY(${-exit6 * 820}px)` }}>
          <Abs x={960} y={500} style={{ transform: `translateX(-50%) translateX(${(1 - chipIn) * 900}px)` }}>
            <div style={{ fontFamily: F.ui, fontWeight: 500, fontSize: 92, color: f >= M.s06Strike + 6 ? C.faint : C.mut, border: `4px solid ${C.ink}`, borderRadius: 999, padding: "14px 56px", background: C.skyS, whiteSpace: "nowrap", letterSpacing: "-0.01em" }}>
              Member
            </div>
          </Abs>
          <Svg>
            <Stroke d="M690 566 C 820 554, 1000 572, 1232 548" f={f} start={M.s06Strike} speed={44} />
            {letters.map((d, i) => <Stroke key={i} d={d} f={f} start={letterStarts[i]} speed={58} width={7} pencil={i === letters.length - 1 ? true : f < letterStarts[i + 1]} />)}
          </Svg>
        </Layer>
      )}

      {/* ================= S07 ================= */}
      {f >= S.s07[0] && f < S.s08[0] + 20 && (
        <Layer style={{ transform: `translateX(${-whip * 1920}px) translate(180px, 80px) scale(1.12) translate(-180px, -80px)`, transformOrigin: "0 0" }}>
          <Ask f={f} k="s07" x={180} y={80} />
          <Abs x={180} y={214} style={{ display: "flex", gap: 14 }}>
            <Chip label="Attendance" f={f} start={1460} readAt={1478} />
            <Chip label="Roster" f={f} start={1468} readAt={1488} />
          </Abs>
          <Abs x={180} y={290} style={{ fontFamily: F.display, fontWeight: 600, fontSize: 88, letterSpacing: "-0.03em", lineHeight: 1.02, color: C.ink }}>
            {f >= 1494 && <Verdict text="*Four people* missed both." f={f} start={1494} ulAt={1530} />}
          </Abs>
          <Abs x={180} y={470} style={{ width: 1100 }}>
            <div style={{ display: "grid", gridTemplateColumns: ROW_COLS, gap: 20, alignItems: "center", padding: "8px 0", borderBottom: `3px solid ${C.ink}`, transform: `scaleX(${E.outQuint(prog(f, 1516, 1534))})`, transformOrigin: "0 50%" }}>
              <span />
              <Rise f={f} start={1520}><Mono size={19} track={0.12}>MEMBER</Mono></Rise>
              <Rise f={f} start={1523}><Mono size={19} track={0.12}>SEP 30</Mono></Rise>
              <Rise f={f} start={1526}><Mono size={19} track={0.12}>OCT 7</Mono></Rise>
            </div>
            {MEMBERS.map(([ini, name], i) => {
              const a = settle(f, 1528 + i * 6, 180, 19);
              return (
                <div key={name} style={{ display: "grid", gridTemplateColumns: ROW_COLS, gap: 20, alignItems: "center", padding: "16px 0", borderBottom: i < 3 ? `2px solid ${C.line}` : "none", fontFamily: F.ui, fontSize: 34, color: C.ink, opacity: f < 1528 + i * 6 ? 0 : clamp(a * 2), transform: `translateX(${(1 - a) * 50}px)` }}>
                  <span style={{ width: 60, height: 60, borderRadius: "50%", display: "grid", placeItems: "center", background: C.roseS, color: C.roseInk, fontFamily: F.mono, fontWeight: 600, fontSize: 20 }}>{ini}</span>
                  <span>{name}</span>
                  <XMark f={f} at={1548 + i * 18} />
                  <XMark f={f} at={1557 + i * 18} />
                </div>
              );
            })}
          </Abs>
        </Layer>
      )}

      {/* ================= S08 ================= */}
      {f >= S.s08[0] && f < S.s09[0] + 24 && (
        <Layer style={{ transform: `translateX(${(1 - whip) * 1920}px) translateY(${-pan * 1080}px)` }}>
          <Ask f={f} k="s08" x={180} y={80} />
          <Abs x={170} y={210} style={{ fontFamily: F.display, fontWeight: 600, fontSize: 270, letterSpacing: "-0.045em", lineHeight: 1, color: C.ink, fontVariantNumeric: "tabular-nums", opacity: f < 1746 ? 0 : 1 }}>
            ${count.toLocaleString("en-US")}
          </Abs>
          <Abs x={186} y={530} style={{ fontFamily: F.display, fontWeight: 600, fontSize: 64, letterSpacing: "-0.03em", color: C.ink }}>
            {f >= 1778 && <Verdict text="*9 of 42* still owe." f={f} start={1778} hlAt={1800} />}
          </Abs>
          <Abs x={180} y={700} style={{ width: 1560, height: 96, display: "grid", gridTemplateColumns: "repeat(42, 1fr)", gap: 6 }}>
            {Array.from({ length: 42 }, (_, i) => {
              const owe = i >= 33;
              const a = E.outBack(prog(f, 1782 + i, 1790 + i), 2.2);
              const flip = owe ? prog(f, 1826 + (i - 33) * 2, 1832 + (i - 33) * 2) : 0;
              const bounce = owe ? Math.sin(Math.PI * flip) * 0.18 : 0;
              return <i key={i} style={{ display: "block", borderRadius: 8, background: mixColor(C.mint, C.rose, flip), transform: `scaleY(${a + bounce})`, transformOrigin: "50% 100%" }} />;
            })}
          </Abs>
          <Abs x={180} y={832}><Rise f={f} start={1842}><Mono size={22}>33 PAID · 9 OWE · AVG $204 OUTSTANDING</Mono></Rise></Abs>
          <Svg><Stroke d="M1240 560 C 1420 520, 1560 560, 1610 672 M1610 672 L1586 656 M1610 672 L1616 646" f={f} start={1848} speed={34} /></Svg>
        </Layer>
      )}

      {/* ================= S09 ================= */}
      {f >= S.s09[0] && (
        <Layer style={{ transform: `translateY(${(1 - pan) * 1080}px)` }}>
          <Layer style={{ transform: cam9, transformOrigin: "0 0" }}>
            <Ask f={f} k="s09" x={180} y={70} />
            {fold < 1 && (
              <Abs x={card.x} y={card.y} style={{ width: card.w, transformOrigin: "50% 50%", transform: `scale(${lerp(1, 0.06, fold)})`, opacity: fold > 0.85 ? 0 : 1 }}>
                <div style={{ opacity: 1 - clamp(fold * 2.5) }}>
                  <DraftCard
                    f={f}
                    start={1976}
                    width={card.w}
                    kicker="DRAFT · MANAGE TIMELINE"
                    title="Add a deadline"
                    rows={[["TITLE", "Spring dues due"], ["DUE", "Fri, Oct 16"], ["GOES ON", "Timeline"]]}
                    perm="You can approve this"
                    action="Approve"
                    press={Math.sin(Math.PI * prog(f, M.s09Stamp - 8, M.s09Stamp + 2))}
                  />
                </div>
                <Abs x={470} y={120}><Stamp text="APPROVED" f={f} start={M.s09Stamp} fs={52} /></Abs>
              </Abs>
            )}
            {f >= 2040 && f < 2104 && (() => {
              const p = E.inOutCubic(prog(f, 2042, 2072));
              return <Pointer x={lerp(1500, 912, p)} y={lerp(1010, 588, p) - Math.sin(Math.PI * p) * 30} press={Math.sin(Math.PI * prog(f, M.s09Stamp - 8, M.s09Stamp + 2))} op={1 - prog(f, 2094, 2104)} />;
            })()}
            {/* the dot the card becomes */}
            {fold > 0.6 && (() => {
              const x = f < 2126 ? dotFrom.x : lerp(dotFrom.x, dotTo.x, flyE);
              const y = f < 2126 ? dotFrom.y : lerp(dotFrom.y, dotTo.y, flyE) - Math.sin(Math.PI * flyE) * 260;
              const r = lerp(16, 24, prog(fold, 0.6, 1)) * (1 + land * 0.15);
              return (
                <Svg>
                  <ellipse cx={x} cy={y} rx={r * (1 + land * 0.2)} ry={r * (1 - land * 0.18)} fill={C.mint} stroke={C.ink} strokeWidth={4} />
                </Svg>
              );
            })()}
            {/* timeline */}
            <Svg>
              {f >= lineStart && <Stroke d={`M180 ${TL + 1} C 500 ${TL - 5}, 900 ${TL + 5}, 1220 ${TL - 1} S 1600 ${TL - 3}, 1760 ${TL + 1}`} f={f} start={lineStart} color={C.ink} width={4} pencil={false} speed={40} ease={(x) => x} />}
              {ticks.map((x, i) => {
                const a = E.outBack(prog(f, tickAt(i), tickAt(i) + 8));
                return <path key={x} d={`M${x} ${TL - 15} l0 30`} stroke={C.ink} strokeWidth={4} strokeLinecap="round" style={{ transformBox: "fill-box", transformOrigin: "50% 50%", transform: `scaleY(${a})` }} />;
              })}
              {[[440, C.but, 1], [700, C.peach, 2]].map(([x, col, i]) => {
                const a = E.outBack(prog(f, tickAt(i as number) + 4, tickAt(i as number) + 14), 2.4);
                return <circle key={x as number} cx={x as number} cy={TL} r={17 * a} fill={col as string} stroke={C.ink} strokeWidth={4} />;
              })}
            </Svg>
            {([[440, "TUE 13", "TABLING SIGN-UP", C.butInk, tickAt(1) + 10], [700, "WED 14", "GENERAL MEETING", C.peachInk, tickAt(2) + 10], [1220, "FRI 16", "DUES DUE", C.mintInk, M.s09Land + 8]] as [number, string, string, string, number][]).map(([x, d, n, col, at]) => (
              <Abs key={d} x={x - 150} y={TL + 40} style={{ width: 300, textAlign: "center", display: "grid", gap: 6 }}>
                <div><Rise f={f} start={at}><Mono size={20} color={col} track={0.12}>{d}</Mono></Rise></div>
                <div><Rise f={f} start={at + 3}><Mono size={17} color={C.mut} track={0.1}>{n}</Mono></Rise></div>
              </Abs>
            ))}
            <Abs x={1220 - 300} y={TL - 110} style={{ width: 600, textAlign: "center", fontFamily: F.display, fontWeight: 600, fontSize: 52, letterSpacing: "-0.025em", color: C.ink, whiteSpace: "nowrap" }}><Rise f={f} start={M.s09Land + 4}>Spring dues due</Rise></Abs>
          </Layer>
        </Layer>
      )}
    </Layer>
  );
};
