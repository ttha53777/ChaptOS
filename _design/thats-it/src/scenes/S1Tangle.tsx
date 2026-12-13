// S1 + S2 (0:00–0:06). "Change is scary." The way the org runs today — a group chat, a dues
// spreadsheet, a copied doc, sticky notes — is one tangled line wound around Maya. A pointer finds
// the loose end and pulls: the knot unravels into one straight line, which becomes the dashed
// underline of the real /create name field.
import React from "react";
import { C, F } from "../lib/theme";
import { M } from "../lib/timeline.js";
import { E, boil, boing, clamp, lerp, noise1, pop, prog, smoothPath, wobble } from "../lib/motion";
import { Person } from "../doodle/Person";
import { Cursor, HandText, Spark, wobblyRect } from "../doodle/kit";
import { SuperLine } from "../doodle/Super";

type P = [number, number];
export const LINE_Y = 1188;
export const LINE_X0 = 72;
export const LINE_X1 = 1008;
const PILE: P = [540, 1150];
const END: P = [935, 1530];

// ---- the tangle ----
function tangled(s: number, f: number): P {
  if (s > 0.9) {
    const a = tangled(0.9, f);
    const u = (s - 0.9) / 0.1;
    const e = E.inOutSine(u);
    const dang = Math.sin(f * 0.11) * 10 * u;
    return [lerp(a[0], END[0], e) + Math.sin(u * Math.PI) * 50, lerp(a[1], END[1], e) + dang - Math.sin(u * Math.PI) * 30];
  }
  const th = s * Math.PI * 2 * 6.5 + 0.5 * Math.sin(s * 17);
  const R = 1 + 0.2 * Math.sin(s * 29 + 1) + 0.1 * Math.sin(s * 53 + 2);
  const cx = PILE[0] + 56 * Math.sin(s * 11), cy = PILE[1] + 48 * Math.cos(s * 7.3);
  return [cx + Math.cos(th) * 385 * R, cy + Math.sin(th) * 330 * R];
}

function linePath(f: number): { d: string; endPt: P } {
  const N = 300;
  const grow = 0.6 + 0.4 * E.outCubic(prog(f, 0, 140));
  const u = prog(f, M.yank, M.unravel + 6);
  const tighten = E.inOutSine(prog(f, M.grab, M.yank)) * (1 - u);
  const pts: P[] = [];
  const nVis = Math.max(2, Math.round(N * grow));
  for (let i = 0; i < nVis; i++) {
    const s = i / (N - 1);
    let t = tangled(s, f);
    if (tighten > 0) t = [lerp(t[0], PILE[0], tighten * 0.05) + tighten * 18 * s, lerp(t[1], PILE[1], tighten * 0.05)];
    const X: P = [LINE_X0 + s * (LINE_X1 - LINE_X0), LINE_Y];
    const pl = clamp((u - (1 - s) * 0.45) / 0.55);
    const k = pl <= 0 ? 0 : pl >= 1 ? 1 : E.outBack(pl, 1.3);
    let px = lerp(t[0], X[0], k), py = lerp(t[1], X[1], k);
    // the line rings after it snaps straight
    py += wobble(f, M.unravel, 0.42, 0.075) * 34 * Math.sin(Math.PI * s * 3) * (u >= 1 ? 1 : 0);
    if (u < 1) { px += boil(f, 7, i, 1.1); py += boil(f, 8, i, 1.1); }
    pts.push([px, py]);
  }
  return { d: smoothPath(pts), endPt: pts[pts.length - 1] };
}

// ---- the pile: today's org, as paper ----
type Thing = { id: string; x: number; y: number; w: number; h: number; rot: number; at: number; fly: [number, number, number]; flyAt: number };
const THINGS: Thing[] = [
  { id: "doc", x: 330, y: 760, w: 290, h: 340, rot: -7, at: -40, fly: [-26, -30, -14], flyAt: M.yank + 6 },
  { id: "sheet", x: 560, y: 820, w: 360, h: 230, rot: 7, at: -40, fly: [24, -26, 12], flyAt: M.yank + 2 },
  { id: "chat", x: 250, y: 960, w: 330, h: 380, rot: -4, at: -40, fly: [-20, -16, -9], flyAt: M.yank + 10 },
  { id: "sticky", x: 640, y: 1080, w: 190, h: 180, rot: 9, at: -40, fly: [18, -34, 16], flyAt: M.yank + 4 },
  { id: "sticky2", x: 150, y: 820, w: 170, h: 160, rot: -12, at: -40, fly: [-22, -20, -20], flyAt: M.yank + 8 },
];
const BUBBLES = [
  { t: "is the meeting still at 7??", at: 0, x: 600, y: 760, rot: 3, fly: [22, -30, 10] as [number, number, number] },
  { t: "who has the dues sheet", at: M.bub2, x: 380, y: 668, rot: -4, fly: [-18, -36, -12] as [number, number, number] },
  { t: "can someone resend the doc", at: M.bub3, x: 610, y: 852, rot: 2, fly: [26, -24, 16] as [number, number, number] },
  { t: "wait which doc", at: M.bub4, x: 800, y: 640, rot: -5, fly: [-24, -28, -10] as [number, number, number] },
];

function flight(f: number, t0: number, v: [number, number, number]) {
  const t = Math.max(0, f - t0);
  return { dx: v[0] * t, dy: v[1] * t + 0.9 * t * t, dr: v[2] * t * 0.6 };
}

const Card: React.FC<{ th: Thing; f: number; shake: number }> = ({ th, f, shake }) => {
  const fl = flight(f, th.flyAt, th.fly);
  const k = pop(f, th.at);
  const sx = shake * noise1(th.x, f * 0.9) * 4;
  const j = (i: number) => boil(f, th.x + i, i, 1);
  const common: React.CSSProperties = { position: "absolute", left: th.x + fl.dx + sx, top: th.y + fl.dy, width: th.w, height: th.h,
    transform: `rotate(${th.rot + fl.dr}deg) scale(${k})`, transformOrigin: "50% 50%" };
  if (th.id === "doc") {
    return (
      <div style={{ ...common, background: C.card, border: `4px solid ${C.ink}`, borderRadius: 10, boxShadow: `8px 8px 0 ${C.sky}`, padding: "26px 26px", fontFamily: F.ui }}>
        <div style={{ font: `600 25px ${F.ui}`, letterSpacing: "-0.02em" }}>meeting notes (copy 2)</div>
        {[0.9, 0.75, 0.95, 0.6, 0.85, 0.5, 0.8].map((w, i) => (
          <div key={i} style={{ marginTop: i === 0 ? 22 : 16, height: 9, width: `${w * 100 + j(i)}%`, background: C.line2, borderRadius: 6 }} />
        ))}
      </div>
    );
  }
  if (th.id === "sheet") {
    return (
      <div style={{ ...common, background: C.card, border: `4px solid ${C.ink}`, borderRadius: 10, boxShadow: `8px 8px 0 ${C.mint}`, overflow: "hidden" }}>
        <div style={{ padding: "12px 18px", borderBottom: `3px solid ${C.ink}`, font: `600 21px ${F.mono}`, background: C.mintS, letterSpacing: "-0.02em" }}>dues_FINAL_v3.xlsx</div>
        <div style={{ display: "grid", gridTemplateColumns: "1.4fr 1fr 1fr", font: `500 18px ${F.mono}`, color: C.ink2 }}>
          {["Alex", "$40", "?", "Priya", "paid??", "$20", "Jordan", "—", "$40", "Sam", "$$", "ask"].map((c, i) => (
            <div key={i} style={{ padding: "8px 12px", borderRight: i % 3 < 2 ? `2px solid ${C.line}` : undefined, borderBottom: `2px solid ${C.line}`, color: c.includes("?") || c === "ask" ? C.roseInk : undefined }}>{c}</div>
          ))}
        </div>
      </div>
    );
  }
  if (th.id === "chat") {
    return (
      <div style={{ ...common, background: C.card, border: `4px solid ${C.ink}`, borderRadius: 30, boxShadow: `8px 8px 0 ${C.lilac}`, padding: 18 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, paddingBottom: 12, borderBottom: `3px solid ${C.line}` }}>
          <div style={{ width: 40, height: 40, borderRadius: 12, background: C.lilac, border: `3px solid ${C.ink}` }} />
          <div style={{ font: `700 21px ${F.ui}`, letterSpacing: "-0.02em" }}>robotics club 🛠</div>
          <div style={{ marginLeft: "auto", minWidth: 44, padding: "2px 10px", borderRadius: 99, background: C.roseInk, color: "#fff", font: `700 19px ${F.mono}`, textAlign: "center" }}>
            {47 + Math.floor(clamp((f - 10) / 26, 0, 8))}
          </div>
        </div>
        {[["ok so", 0.5], ["did anyone book", 0.75], ["??", 0.25], ["lol idk", 0.45], ["who's on snacks", 0.7]].map(([t, w], i) => (
          <div key={i} style={{ marginTop: 12, marginLeft: i % 2 ? "auto" : 0, width: `${(w as number) * 100}%`, padding: "8px 14px", borderRadius: 16,
            background: i % 2 ? C.butter : C.paper3, font: `500 18px ${F.ui}`, color: C.ink2, whiteSpace: "nowrap", overflow: "hidden" }}>{t}</div>
        ))}
      </div>
    );
  }
  const isSticky2 = th.id === "sticky2";
  return (
    <div style={{ ...common, background: isSticky2 ? C.rose : C.butter, border: `3px solid ${C.ink}`, padding: 18, boxShadow: `5px 6px 0 rgba(38,33,27,.12)` }}>
      <div style={{ font: `600 40px ${F.hand}`, lineHeight: 1, color: C.ink }}>{isSticky2 ? "who's on snacks" : "book a room??"}</div>
    </div>
  );
};

export const S1Tangle: React.FC<{ f: number }> = ({ f }) => {
  if (f > 400) return null;
  const { d, endPt } = linePath(f);
  const u = prog(f, M.yank, M.unravel);
  const shake = f < M.yank ? 0.6 + 0.6 * Math.max(0, ...BUBBLES.map((b) => (f >= b.at && f < b.at + 14 ? 1 - (f - b.at) / 14 : 0))) : 0;

  // ---- Maya ----
  const sitPos: P = [540, 1690];
  const landPos: P = [770, LINE_Y];
  const yk = clamp((f - M.yank - 4) / (M.leadLand - M.yank - 4));
  const inAir = f >= M.yank + 4 && f < M.leadLand;
  const lx = lerp(sitPos[0], landPos[0], E.inOutCubic(yk));
  const ly = lerp(sitPos[1], landPos[1], E.outCubic(yk)) - Math.sin(Math.PI * yk) * 260;
  const spin = inAir ? E.inOutCubic(yk) * 360 : 0;
  const landK = f >= M.leadLand ? boing(f, M.leadLand) : 0;
  const squash = f < M.yank ? 1 + noise1(5, f * 0.2) * 0.015 : inAir ? 1 + Math.sin(Math.PI * yk) * 0.18 : 1 - 0.22 * (1 - landK) * (f < M.leadLand + 30 ? 1 : 0);
  const nervous = f < M.yank;
  const lookX = nervous ? (f < M.cursorIn ? noise1(2, f * 0.05) * 0.9 : 0.85) : f < M.leadLand + 20 ? 0 : -0.2;
  const lookY = nervous ? (f < M.cursorIn ? -0.4 + noise1(4, f * 0.07) * 0.4 : 0.5) : 0.3;
  const blink = (f % 97 > 92 ? 1 : 0) * (nervous ? 1 : 0);

  // ---- the pointer ----
  const cIn = pop(f, M.cursorIn);
  const cursorAt: P = f < M.grab
    ? [lerp(1180, END[0] + 18, cIn), lerp(1700, END[1] + 10, cIn) + Math.sin(f * 0.12) * 3]
    : f < M.yank
      ? [endPt[0] + 18 - E.inOutSine(prog(f, M.grab, M.yank)) * 30, endPt[1] + 10 - E.inOutSine(prog(f, M.grab, M.yank)) * 12]
      : [endPt[0] + 18, endPt[1] + 10];
  const cursorOut = prog(f, M.unravel + 8, M.unravel + 30);

  return (
    <>
      {/* thinking marks around Maya (worry) */}
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        {nervous &&
          [[300, 1290, -14, 0], [790, 1250, 10, 25], [230, 1150, 8, 50]].map(([x, y, r, ph], i) => {
            const k = prog(f, 20 + ph, 40 + ph);
            const bob = Math.sin((f + ph) * 0.09) * 10;
            return k > 0 ? (
              <text key={i} x={x} y={y + bob} transform={`rotate(${r + Math.sin(f * 0.07 + i) * 6} ${x} ${y})`} style={{ font: `700 ${86}px ${F.hand}`, fill: C.ink3 }} opacity={k * 0.75}>?</text>
            ) : null;
          })}
      </svg>

      {/* the pile */}
      <div style={{ position: "absolute", inset: 0, transformOrigin: "540px 1010px", transform: "translateY(150px) scale(1.32)" }}>
        {THINGS.map((th) => (f < th.flyAt + 60 ? <Card key={th.id} th={th} f={f} shake={shake} /> : null))}
      </div>
      <div style={{ position: "absolute", inset: 0 }}>
        {BUBBLES.map((b, i) => {
          if (f < b.at - 1) return null;
          const fl = flight(f, M.yank + 2 + i * 3, b.fly);
          if (f > M.yank + 70) return null;
          const k = pop(f, b.at);
          return (
            <div key={i} style={{ position: "absolute", left: b.x + fl.dx, top: b.y + fl.dy, transform: `translate(-50%,-50%) rotate(${b.rot + fl.dr}deg) scale(${k})`,
              padding: "16px 26px", borderRadius: "28px 28px 28px 8px", background: C.card, border: `4px solid ${C.ink}`, boxShadow: `6px 6px 0 ${i % 2 ? C.peach : C.sky}`,
              font: `600 34px ${F.ui}`, letterSpacing: "-0.02em", whiteSpace: "nowrap", color: C.ink }}>
              {b.t}
            </div>
          );
        })}
      </div>

      {/* the line + Maya */}
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        {f < M.dash && <path d={d} fill="none" stroke={C.ink} strokeWidth={6.5} strokeLinecap="round" strokeLinejoin="round" />}
        {/* the loose end's little flick */}
        {f > 120 && f < M.yank && <circle cx={endPt[0]} cy={endPt[1]} r={7} fill={C.ink} />}
        {f < M.dash && <Person f={f} x={lx} y={ly} s={lerp(1.5, 1.12, E.inOutCubic(yk))} rot={spin} squash={squash}
          hip={inAir ? [0, -70] : f < M.yank ? [0, -14] : [0, -8]}
          legL={f < M.yank ? [26, -2] : inAir ? [-34, -6] : [-8, 86]}
          legR={f < M.yank ? [40, -4] : inAir ? [34, -14] : [26, 92]}
          kneeOut={f < M.yank ? 1 : 1}
          armL={f < M.yank ? [50, 30] : inAir ? [-44, -60] : [-30, 40]}
          armR={f < M.yank ? [26, 34] : inAir ? [44, -64] : [30, 40]}
          torsoRot={f < M.yank ? 8 : 0}
          headTilt={f < M.yank ? noise1(1, f * 0.04) * 6 : landK > 0 ? wobble(f, M.leadLand, 0.3, 0.08) * 12 : 0}
          look={[lookX, lookY]} blink={blink}
          expr={f < M.yank ? "nervous" : inAir ? "wow" : f < M.leadLand + 26 ? "o" : "smile"}
          tremble={nervous ? 2.2 : 0} sweat={nervous ? clamp((f - 30) / 20) : 0}
          top={C.peach} hair="bun" seed={11} />}
        {/* landing sparks */}
        {[0, 1, 2].map((i) => <Spark key={i} x={landPos[0] + [-90, 96, 70][i]} y={landPos[1] - [210, 190, 260][i]} r={[22, 16, 12][i]} p={prog(f, M.leadLand + 4 + i * 4, M.leadLand + 34 + i * 4)} color={[C.butterInk, C.lilacInk, C.peachInk][i]} />)}
        {/* "pull" annotation */}
        {f < M.yank + 4 && <HandText f={f} text="pull" x={END[0] - 170} y={END[1] + 120} size={72} start={M.cursorIn + 18} dur={16} color={C.ink3} rot={-8} />}
        {f >= M.cursorIn + 30 && f < M.yank && (
          <path d={`M${END[0] - 76} ${END[1] + 86} q24 -8 46 -48`} fill="none" stroke={C.ink3} strokeWidth={4} strokeLinecap="round"
            pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - E.outCubic(prog(f, M.cursorIn + 30, M.cursorIn + 42))} />
        )}
        {f < M.unravel + 32 && <Cursor f={f} x={cursorAt[0]} y={cursorAt[1]} grab={f >= M.grab} o={1 - cursorOut} press={M.grab} s={1.1} />}
      </svg>

      {/* supers */}
      <SuperLine f={f} y={170} size={172} out={M.super1Out} words={[{ t: "Change", at: M.w1 }, { t: "is", at: M.w2 }]} />
      <SuperLine f={f} y={360} size={172} out={M.super1Out + 4} words={[{ t: "scary.", at: M.w3, shiver: true }]} />
      {f >= M.w4 - 2 && <SuperLine f={f} y={250} size={118} out={M.super2Out} outStyle="lift" words={[{ t: "Running", at: M.w4 }, { t: "your", at: M.w4 + 5 }, { t: "org", at: M.w4 + 10 }]} />}
      {f >= M.w5 - 2 && <SuperLine f={f} y={392} size={118} out={M.super2Out + 3} outStyle="lift" words={[{ t: "shouldn't", at: M.w5 }, { t: "be.", at: M.w5 + 7, hi: C.butter }]} />}
    </>
  );
};

/** Dash progress for the line once it's the name field. */
export const dashOf = (f: number) => E.inOutCubic(prog(f, M.dash, M.dash + 20));
