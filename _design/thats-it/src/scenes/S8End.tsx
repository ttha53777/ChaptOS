// S8 (0:33–0:40). The chat card drops away and its edge is the line from the hook, with everyone
// standing on it. Maya turns to us: "wait… that's it?" — THAT'S IT. Everyone jumps; the line
// bounces. Then the end card: the ChaptOS mark (one blink), Your turn., chaptos.com.
import React from "react";
import { C, F } from "../lib/theme";
import { M } from "../lib/timeline.js";
import { E, lerp, noise1, pop, prog, sp } from "../lib/motion";
import { Person } from "../doodle/Person";
import { HandText, Spark, Stroke } from "../doodle/kit";
import { HiMark, SuperLine } from "../doodle/Super";
import { CHAT, LINEUP } from "./S7Invite";

const X0 = 72, X1 = 1008;

/** The real BrandMark (app/components/BrandMark): butter tile, smile, two eyes. */
const Mark: React.FC<{ f: number; size: number; x: number; y: number; at: number }> = ({ f, size, x, y, at }) => {
  const k = sp(f, at, { k: 160, d: 13 });
  const bl = f >= M.blink && f < M.blink + 8 ? Math.sin(((f - M.blink) / 8) * Math.PI) : 0;
  const s = size / 40;
  return (
    <g transform={`translate(${x} ${y}) rotate(${(1 - k) * -30 - 4}) scale(${s * k}) translate(-20 -20)`}>
      <rect x={6} y={8} width={35} height={31} rx={9} fill={C.lilac} stroke={C.ink} strokeWidth={2.4} />
      <rect x={2.5} y={4.5} width={35} height={31} rx={9} fill="#FFE5A0" stroke={C.ink} strokeWidth={2.4} />
      <path d="M12 21.5c2.2 3.4 5 5 8.4 5 3.2 0 5.9-1.5 8-4.6" fill="none" stroke={C.ink} strokeWidth={2.4} strokeLinecap="round" />
      <ellipse cx={14.6} cy={16} rx={1.9} ry={1.9 * (1 - bl * 0.9)} fill={C.ink} />
      <ellipse cx={25.4} cy={16} rx={1.9} ry={1.9 * (1 - bl * 0.9)} fill={C.ink} />
    </g>
  );
};

export const S8End: React.FC<{ f: number }> = ({ f }) => {
  // the chat card leaves; its top edge stays as the line
  const fall = E.inCubic(prog(f, M.endIn, M.endIn + 30));
  const grow = E.outCubic(prog(f, M.endIn + 4, M.endIn + 30));
  const toCard = E.inOutCubic(prog(f, M.card - 14, M.card + 26));
  const baseY = lerp(LINEUP.y, 1580, toCard);
  // trampoline: everyone lands on the beat of "That's it." and the line dips
  const jt = f - M.thatsIt;
  const jump = jt >= -16 && jt < 20 ? Math.sin(((jt + 16) / 36) * Math.PI) : 0;
  const dip = jt >= 20 ? Math.exp(-(jt - 20) * 0.12) * Math.sin((jt - 20) * 0.45) * 46 : 0;
  const lineAt = (x: number) => baseY + dip * Math.sin(Math.PI * ((x - X0) / (X1 - X0)));
  const lx0 = lerp(CHAT.x + 20, X0, grow), lx1 = lerp(CHAT.x + CHAT.w - 20, X1, grow);
  const pts = Array.from({ length: 41 }, (_, i) => { const x = lerp(lx0, lx1, i / 40); return `${i ? "L" : "M"}${x.toFixed(1)} ${lineAt(x).toFixed(1)}`; }).join(" ");

  // second hop when the card arrives, small idle hops at the end
  const hop2 = (i: number) => {
    const t = f - (M.card + 20 + i * 4);
    return t >= 0 && t < 24 ? Math.sin((t / 24) * Math.PI) * 50 : 0;
  };
  const hopEnd = (i: number) => {
    const t = (f - 2300 - i * 7) % 60;
    return f >= 2300 && t >= 0 && t < 22 ? Math.sin((t / 22) * Math.PI) * 26 : 0;
  };
  const wait = f >= M.wait && f < M.thatsIt - 10;
  const lift = (i: number) => jump * 120 + hop2(i) + hopEnd(i);
  const cheering = f >= M.thatsIt - 8;

  const crew = [
    { x: LINEUP.bo, s: 0.7, top: C.lilac, hair: "beanie" as const, hat: C.mint, seed: 51, face: 1 },
    ...LINEUP.people.map((p, i) => ({ x: p.x, s: 0.82, top: p.top, hair: p.hair, hat: undefined, seed: p.seed, face: i === 2 ? -1 : 1 })),
    { x: LINEUP.pip, s: 0.7, top: C.sky, hair: "tuft" as const, hat: undefined, seed: 41, face: -1 },
  ];

  // end card copy
  const tk = (i: number) => sp(f, M.card + 6 + i * 6, { k: 190, d: 17 });
  const ul = E.inOutSine(prog(f, M.underline, M.underline + 20));
  const pillY = 1060;

  return (
    <div style={{ position: "absolute", inset: 0 }}>
      {/* the chat card drops */}
      {fall < 1 && (
        <div style={{ position: "absolute", left: CHAT.x, top: CHAT.y + fall * 900, width: CHAT.w, height: CHAT.h, background: C.card, border: `4px solid ${C.ink}`, borderRadius: 34, boxShadow: `9px 9px 0 ${C.lilac}`,
          transform: `rotate(${-1.5 + fall * 14}deg)`, transformOrigin: "50% 0", padding: 26 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, paddingBottom: 18, borderBottom: `3px solid ${C.line}` }}>
            <div style={{ width: 52, height: 52, borderRadius: 16, background: C.lilac, border: `3px solid ${C.ink}` }} />
            <div style={{ font: `700 30px ${F.ui}`, letterSpacing: "-0.02em" }}>robotics club 🛠</div>
          </div>
        </div>
      )}

      {/* That's it. */}
      {f >= M.thatsIt - 4 && f < M.card + 10 && (
        <SuperLine f={f} y={600} size={196} weight={650} out={M.card - 16} outStyle="lift"
          words={[{ t: "That’s", at: M.thatsIt - 4 }, { t: "it.", at: M.thatsIt, hi: C.butter }]} />
      )}

      {/* end card type */}
      {f >= M.card && (
        <>
          <div style={{ position: "absolute", left: 0, width: 1080, top: 610, textAlign: "center", font: `700 122px ${F.display}`, letterSpacing: "-0.045em", color: C.ink, lineHeight: 1,
            opacity: Math.min(1, tk(0) * 1.6), transform: `translateY(${(1 - tk(0)) * 60}px)` }}>ChaptOS</div>
          <div style={{ position: "absolute", left: 0, width: 1080, top: 790, display: "flex", justifyContent: "center", font: `600 84px ${F.display}`, letterSpacing: "-0.04em", color: C.ink2, lineHeight: 1 }}>
            {["Your", "turn."].map((w, i) => (
              <span key={i} style={{ display: "inline-block", position: "relative", zIndex: 0, marginRight: i ? 0 : "0.24em", opacity: Math.min(1, tk(1 + i) * 1.6), transform: `translateY(${(1 - tk(1 + i)) * 50}px)` }}>
                {i === 1 && <HiMark f={f} at={M.card + 26} color={C.mint} />}{w}
              </span>
            ))}
          </div>
          <div style={{ position: "absolute", left: 0, width: 1080, top: pillY - 50, display: "flex", justifyContent: "center" }}>
            <div style={{ padding: "26px 56px", borderRadius: 999, background: C.ink, color: C.paper, font: `600 58px ${F.display}`, letterSpacing: "-0.03em", boxShadow: `7px 7px 0 ${C.butter}`,
              transform: `scale(${0.5 + 0.5 * pop(f, M.card + 24)})`, opacity: Math.min(1, pop(f, M.card + 24) * 2) }}>chaptos.com</div>
          </div>
          <div style={{ position: "absolute", left: 0, width: 1080, top: 1150, textAlign: "center", font: `500 30px ${F.mono}`, letterSpacing: "0.02em", color: C.ink3, opacity: prog(f, M.card + 40, M.card + 56) }}>
            about two minutes · no account needed yet
          </div>
        </>
      )}

      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, overflow: "visible" }}>
        {f >= M.card && <Mark f={f} size={250} x={540} y={430} at={M.card} />}
        {f >= M.card && [0, 1, 2].map((i) => <Spark key={`m${i}`} x={540 + [-190, 200, 160][i]} y={430 + [-90, -120, 110][i]} r={[22, 28, 16][i]} p={prog(f, M.card + 10 + i * 4, M.card + 44 + i * 4)} color={[C.lilacInk, C.butterInk, C.roseInk][i]} />)}
        {/* Maya's underline under chaptos.com */}
        <Stroke d={`M300 ${pillY + 62} C 420 ${pillY + 80} 640 ${pillY + 74} 780 ${pillY + 60}`} p={ul} w={8} color={C.roseInk} />
        <Stroke d={`M330 ${pillY + 86} C 470 ${pillY + 98} 620 ${pillY + 94} 740 ${pillY + 84}`} p={E.inOutSine(prog(f, M.underline + 12, M.underline + 28))} w={6} color={C.roseInk} />

        {/* the line */}
        <path d={pts} fill="none" stroke={C.ink} strokeWidth={6.5} strokeLinecap="round" />
        {[0, 1, 2, 3, 4].map((i) => <Spark key={i} x={[150, 940, 300, 800, 540][i]} y={baseY - [520, 480, 650, 640, 720][i] + (f >= M.card ? 9999 : 0)} r={[26, 30, 18, 22, 20][i]} p={prog(f, M.thatsIt + 2 + i * 3, M.thatsIt + 36 + i * 3)} color={[C.mintInk, C.butterInk, C.roseInk, C.skyInk, C.lilacInk][i]} />)}

        {/* "wait… that's it?" */}
        {f >= M.wait && f < M.thatsIt - 8 && (
          <g opacity={1 - prog(f, M.thatsIt - 22, M.thatsIt - 10)}>
            <HandText f={f} text="wait… that’s it?" x={230} y={baseY - 330} size={92} start={M.wait + 6} dur={34} color={C.ink} rot={-3} w={640} />
          </g>
        )}

        {/* everyone */}
        {crew.map((c, i) => {
          const y = lineAt(c.x) - lift(i);
          const turned: 1 | -1 = wait ? (c.x < 790 ? 1 : -1) : (c.face as 1 | -1);
          return (
            <Person key={i} f={f} x={c.x} y={y} s={c.s} face={turned} squash={jump === 0 && jt >= 20 && jt < 34 ? 1 - Math.exp(-(jt - 20) * 0.2) * 0.2 : 1}
              armL={cheering && (jump > 0 || hop2(i) > 0 || hopEnd(i) > 0 || f < M.card) ? [-44, -66] : [-24, 34]}
              armR={cheering && (jump > 0 || hop2(i) > 0 || hopEnd(i) > 0 || f < M.card) ? [44, -66] : [24, 34]}
              legL={jump > 0.2 ? [-26, -14] : undefined} legR={jump > 0.2 ? [26, -20] : undefined}
              look={wait ? [turned * 0.8, -0.3] : f >= M.card ? [0, -0.9] : [noise1(c.seed, f * 0.02) * 0.4, 0]}
              expr={cheering ? "joy" : wait ? "o" : "smile"} blink={(f + i * 29) % 140 > 134 ? 1 : 0}
              top={c.top} hair={c.hair} hat={c.hat} seed={c.seed} />
          );
        })}
        {/* Maya: turns to us and asks */}
        <Person f={f} x={LINEUP.maya} y={lineAt(LINEUP.maya) - lift(6) - (f >= M.underline - 20 && f < M.underline + 30 ? 0 : 0)} s={1.12}
          face={wait ? 1 : -1} headTilt={wait ? -8 : 0}
          armL={wait ? [-40, -30] : cheering && (jump > 0 || f < M.card || hop2(6) > 0 || hopEnd(6) > 0) ? [-46, -66] : [-26, 36]}
          armR={wait ? [20, -96] : cheering && (jump > 0 || f < M.card || hop2(6) > 0 || hopEnd(6) > 0) ? [46, -66] : f >= M.underline - 10 && f < M.underline + 30 ? [-20, -120] : [26, 36]}
          legL={jump > 0.2 ? [-28, -14] : undefined} legR={jump > 0.2 ? [28, -20] : undefined}
          look={wait ? [0, 0] : f >= M.card ? [-0.3, -0.9] : [-0.4, 0]} expr={wait ? "wow" : cheering ? "joy" : "smile"}
          blink={f % 130 > 124 ? 1 : 0} top={C.peach} hair="bun" seed={11} />
      </svg>
    </div>
  );
};
