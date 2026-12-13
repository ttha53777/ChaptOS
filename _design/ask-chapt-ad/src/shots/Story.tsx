import React from "react";
import { K, F } from "../tokens";
import { C } from "../timeline";
import { clamp, easeInOut, easeOut, kick, land, lerp, prog, stampScale } from "../lib";
import { Hi, KLine, Logo, Lotus, Mark, SeatChip, TapRing } from "../ui";
import { Sheet, cx, cy } from "./Answers";

// 03 The line: the whole frame is type ─────────────────────────────────────────
export const Line: React.FC<{ t: number }> = ({ t }) => (
  <div style={{ position: "absolute", left: 70, top: 500 }}>
    <KLine t={t} t0={C.line1} size={150}>That's not<br />a system.</KLine>
    <div style={{ height: 80 }} />
    <KLine t={t} t0={C.line2} size={196}>That's<br /><Hi t={t} t0={C.swipe}>Natalie.</Hi></KLine>
  </div>
);

// 04 Enter ─────────────────────────────────────────────────────────────────────
export const Enter: React.FC<{ t: number }> = ({ t }) => {
  const back = land(t, C.phoneBack, 0.45);
  const up = easeOut(prog(t, C.sheetUp, 0.5));
  const phoneOp = 1 - clamp((t - C.sheetUp - 0.3) / 0.15);
  const row = (y: number, tone: string, a: string, b: string) => (
    <div style={{ position: "absolute", left: 22, right: 22, top: y, height: 58, borderRadius: 14, border: `1.2px solid ${K.line}`, background: K.card, display: "flex", alignItems: "center", gap: 10, padding: "0 12px" }}>
      <div style={{ width: 30, height: 30, borderRadius: 8, background: tone, border: `1.2px solid ${K.ink}` }} />
      <div><div style={{ fontFamily: F.ui, fontWeight: 600, fontSize: 14, color: K.ink }}>{a}</div><div style={{ fontFamily: F.mono, fontSize: 10.5, color: K.muted, marginTop: 2 }}>{b}</div></div>
    </div>
  );
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <div style={{ position: "absolute", left: 70, top: 262 }}><KLine t={t} t0={C.askOrg} size={130}>Ask your org.</KLine></div>
      {phoneOp > 0 && (
        // the SASA app on the phone, drawn at phone size and scaled like the sheet
        <div style={{ position: "absolute", left: 33, top: 520 + (1 - back) * 600, width: 390, height: 600, transform: `scale(2.6)`, transformOrigin: "0 0", opacity: phoneOp }}>
          <div style={{ position: "absolute", inset: 0, borderRadius: 30, border: `1.5px solid ${K.ink}`, background: K.paper, boxShadow: `4px 4px 0 ${K.butter}` }} />
          <div style={{ position: "absolute", left: 20, top: 22, display: "flex", alignItems: "center", gap: 9 }}>
            <div style={{ width: 30, height: 30, borderRadius: 8, background: K.roseSoft, border: `1.2px solid ${K.ink}`, display: "grid", placeItems: "center" }}><Lotus size={22} /></div>
            <div><div style={{ fontFamily: F.mono, fontSize: 9.5, letterSpacing: "0.1em", color: K.muted }}>SOUTH ASIAN STUDENT ASSOC.</div><div style={{ fontFamily: F.ui, fontWeight: 700, fontSize: 16, color: K.ink }}>Dashboard</div></div>
          </div>
          <div style={{ position: "absolute", left: 22, top: 80, fontFamily: F.display, fontWeight: 700, fontSize: 30, letterSpacing: "-0.03em", color: K.ink }}>Evening, <Hi t={1} t0={0}>Natalie</Hi></div>
          <div style={{ position: "absolute", left: 22, top: 122, fontFamily: F.ui, fontSize: 14, color: K.muted }}>Culture Night is in 18 days.</div>
          {row(160, K.peach, "Auditorium deposit", "Due Fri, Mar 26")}
          {row(228, K.sky, "Bhangra practice", "Thu, Mar 25 · 7:00 PM")}
          {row(296, K.mint, "Costume sizing sheet", "Mei · due Wed")}
          <div style={{
            position: "absolute", right: 22, top: 380, height: 46, padding: "0 18px 0 8px", borderRadius: 23, background: K.lilac, border: `1.5px solid ${K.ink}`,
            boxShadow: t >= C.tap && t < C.tap + 0.12 ? "none" : `2.5px 2.5px 0 ${K.ink}`, display: "flex", alignItems: "center", gap: 7,
            fontFamily: F.ui, fontWeight: 700, fontSize: 15, color: K.ink, transform: `translate(${t >= C.tap && t < C.tap + 0.12 ? 2 : 0}px, ${t >= C.tap && t < C.tap + 0.12 ? 2 : 0}px)`,
          }}>
            <Mark size={26} state="idle" t={0} /> Ask Chapt
          </div>
        </div>
      )}
      <TapRing t={t} t0={C.tap} x={cx(310)} y={520 + 403 * 2.6} />
      {t >= C.sheetUp && (
        <div style={{ position: "absolute", inset: 0, transform: `translateY(${(1 - up) * 1100}px)` }}>
          <Sheet mark="listening" markT={t - C.sheetUp}
            composer={<div style={{ position: "absolute", left: 16, right: 16, top: 340, height: 46, borderRadius: 23, border: `1.5px solid ${K.ink}`, background: K.paper, boxShadow: `2.5px 2.5px 0 ${K.lilac}` }}>
              <div style={{ position: "absolute", right: 5, top: 5, width: 34, height: 34, borderRadius: 17, background: K.ink }} />
            </div>}
            overlay={Array.from({ length: 14 }, (_, i) => {
              // the 47 questions pour down into the composer
              const t0 = C.stream + i * (C.streamEnd - C.stream) / 14;
              if (t < t0) return null;
              const u = easeInOut(prog(t, t0, 0.42));
              if (u >= 1) return null;
              return (
                <div key={i} style={{
                  position: "absolute", left: lerp(80 + (i % 3) * 230, cx(40), u), top: lerp(-120, cy(352), u),
                  width: lerp(560, 90, u), height: lerp(80, 14, u), borderRadius: 999, background: K.card, border: `3px solid ${K.ink}`,
                }} />
              );
            })} />
        </div>
      )}
    </div>
  );
};

// 10 Culture Night ──────────────────────────────────────────────────────────────
export const Night: React.FC<{ t: number }> = ({ t }) => {
  const s = stampScale(t, C.nightStamp + 0.25);
  const months = ["APR", "APR", "APR", "MAY", "MAY", "MAY", "MAY"];
  const flipped = C.flips.filter(f => t >= f).length;
  const flipU = flipped > 0 ? easeOut(prog(t, C.flips[flipped - 1], 0.12)) : 1;
  const shake = kick(t, C.nightStamp + 0.25);
  const drop = land(t, C.nightStamp, 0.32);
  return (
    <div style={{ position: "absolute", inset: 0, transform: `translate(${shake}px, ${-shake}px)` }}>
      <div style={{ position: "absolute", left: 70, top: 250, width: 300, height: 320, borderRadius: 26, border: `4px solid ${K.ink}`, background: K.card, boxShadow: `8px 8px 0 ${K.ink}`, overflow: "hidden", transform: "rotate(-3deg)" }}>
        <div style={{ height: 84, background: K.peach, borderBottom: `4px solid ${K.ink}` }} />
        <div style={{ fontFamily: F.display, fontWeight: 800, fontSize: 120, letterSpacing: "-0.04em", textAlign: "center", marginTop: 42, color: K.ink, transform: `scaleY(${lerp(0.2, 1, flipU)})` }}>{months[Math.min(flipped, months.length - 1)]}</div>
      </div>
      <div style={{
        position: "absolute", left: 50, top: 700 - (1 - drop) * 300, width: 980, height: 640, transform: "rotate(2.5deg)",
        borderRadius: 34, border: `4px solid ${K.ink}`, background: K.butter, boxShadow: `12px 12px 0 ${K.ink}`, padding: "64px 70px", boxSizing: "border-box",
      }}>
        <div style={{ fontFamily: F.mono, fontWeight: 600, fontSize: 34, letterSpacing: "0.12em", color: K.ink }}>SASA PRESENTS</div>
        <div style={{ fontFamily: F.display, fontWeight: 800, fontSize: 150, letterSpacing: "-0.045em", lineHeight: 0.95, color: K.ink, marginTop: 24 }}>Culture<br />Night</div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 470, borderTop: `4px dashed ${K.ink}` }} />
        <div style={{ position: "absolute", left: 70, top: 510, fontFamily: F.ui, fontWeight: 700, fontSize: 52, color: K.ink }}>Sat, Apr 10</div>
        <div style={{ position: "absolute", left: -30, top: 448, width: 56, height: 56, borderRadius: "50%", background: K.paper, border: `4px solid ${K.ink}` }} />
        <div style={{ position: "absolute", right: -30, top: 448, width: 56, height: 56, borderRadius: "50%", background: K.paper, border: `4px solid ${K.ink}` }} />
      </div>
      {s > 0 && (
        <div style={{
          position: "absolute", left: 560, top: 1080, padding: "18px 52px", border: `10px solid ${K.mintInk}`, borderRadius: 22, background: "rgba(230,248,239,.75)",
          fontFamily: F.display, fontWeight: 800, fontSize: 130, color: K.mintInk, letterSpacing: "0.04em", transform: `rotate(-11deg) scale(${s})`,
        }}>DONE</div>
      )}
    </div>
  );
};

// 11 May ────────────────────────────────────────────────────────────────────────
export const May: React.FC<{ t: number }> = ({ t }) => {
  const drop = land(t, C.tassel, 0.5);
  const swing = Math.sin((t - C.tassel) * 5) * 14 * Math.exp(-(t - C.tassel) * 1.6);
  const peel = easeInOut(prog(t, C.peel, 0.3));
  const samU = land(t, C.samIn, 0.35);
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      <div style={{ position: "absolute", left: 70, top: 300 }}><KLine t={t} t0={C.tassel + 0.25} size={300}>May.</KLine></div>
      <svg style={{ position: "absolute", left: 640, top: -40 + (drop - 1) * 700, overflow: "visible" }} width={320} height={1000}>
        <g transform={`rotate(${swing} 160 0)`}>
          <line x1={160} y1={0} x2={160} y2={760} stroke={K.ink} strokeWidth={9} />
          <circle cx={160} cy={760} r={30} fill={K.butter} stroke={K.ink} strokeWidth={7} />
          <path d="M120 786 L105 960 L215 960 L200 786 Z" fill={K.butter} stroke={K.ink} strokeWidth={7} strokeLinejoin="round" />
          {[128, 146, 164, 182, 198].map(x => <line key={x} x1={x} y1={800} x2={x - 6 + (x - 160) * 0.3} y2={950} stroke={K.ink} strokeWidth={4} strokeLinecap="round" />)}
        </g>
      </svg>
      <div style={{ position: "absolute", left: 70, top: 1100, transform: "scale(1.45)", transformOrigin: "0 0" }}>
        {peel < 1 && (
          <div style={{ transform: `translate(${peel * 140}px, ${-peel * 260}px) rotate(${peel * -28}deg)`, opacity: 1 - peel * 0.8, transformOrigin: "100% 100%" }}>
            <SeatChip text="Natalie · Secretary" tone={K.butter} />
          </div>
        )}
        {t >= C.samIn && (
          <div style={{ position: "absolute", top: 0, left: 0, transform: `translateX(${(1 - samU) * -600}px)` }}>
            <SeatChip text="Sam · Secretary" tone={K.mint} />
          </div>
        )}
      </div>
    </div>
  );
};

// 13 Quiet ──────────────────────────────────────────────────────────────────────
export const Quiet: React.FC<{ t: number }> = ({ t }) => {
  const push = lerp(1, 1.03, prog(t, 50, 3));
  const note = land(t, C.note, 0.45);
  return (
    <div style={{ position: "absolute", inset: 0, transform: `scale(${push})`, transformOrigin: "50% 50%" }}>
      <div style={{ position: "absolute", left: 60, top: 230, width: 960, height: 1400, background: K.card, border: `3px solid ${K.ink}`, boxShadow: `10px 10px 0 ${K.line}`, transform: "rotate(-4deg)", padding: "80px 70px", boxSizing: "border-box" }}>
        <div style={{ fontFamily: F.mono, fontWeight: 600, fontSize: 32, letterSpacing: "0.14em", color: K.muted, textAlign: "center" }}>COMMENCEMENT · MAY 2027</div>
        <div style={{ fontFamily: F.display, fontWeight: 800, fontSize: 96, letterSpacing: "-0.04em", color: K.faint, textAlign: "center", marginTop: 30 }}>Class of 2027</div>
      </div>
      <div style={{ position: "absolute", left: 170, top: 520, width: 740, height: 1200, borderRadius: 96, border: `5px solid ${K.ink}`, background: K.card, boxShadow: `10px 10px 0 ${K.ink}`, transform: "rotate(3deg)" }}>
        <div style={{ position: "absolute", left: 270, top: 26, width: 200, height: 44, borderRadius: 22, background: K.ink }} />
        <div style={{ position: "absolute", left: 50, right: 50, top: 140, padding: "30px 32px", borderRadius: 32, border: `3px solid ${K.ink}`, background: K.card, display: "flex", alignItems: "center", gap: 18, fontFamily: F.ui, fontWeight: 700, fontSize: 34, color: K.ink }}>
          <div style={{ width: 64, height: 64, borderRadius: 16, background: K.roseSoft, border: `2.5px solid ${K.ink}`, display: "grid", placeItems: "center", flex: "none" }}><Lotus size={46} /></div>
          <span style={{ flex: 1, lineHeight: 1.2 }}>South Asian Student Assoc. 26–27</span>
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 380, textAlign: "center", fontFamily: F.display, fontWeight: 800, fontSize: 120, letterSpacing: "-0.04em", color: K.ink }}>0</div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 520, textAlign: "center", fontFamily: F.mono, fontWeight: 600, fontSize: 40, letterSpacing: "0.1em", color: K.muted }}>UNREAD</div>
      </div>
      {t >= C.note && (
        <div style={{
          position: "absolute", left: 100, top: 1130 + (1 - note) * 600, width: 880, padding: "70px 64px 64px", background: K.butter,
          border: `3px solid ${K.ink}`, boxShadow: `8px 8px 0 ${K.ink}`, transform: "rotate(-3deg)", boxSizing: "border-box",
        }}>
          <div style={{ position: "absolute", left: 330, top: -30, width: 220, height: 60, background: "rgba(225,216,255,.85)", border: `2px solid rgba(38,33,27,.15)`, transform: "rotate(4deg)" }} />
          <div style={{ fontFamily: F.hand, fontWeight: 700, fontSize: 104, lineHeight: 1.0, color: K.ink }}>It's all in ChaptOS.<br />Good luck — N.</div>
        </div>
      )}
    </div>
  );
};

// 14 Lockup: the talking tile hands over to the real ChaptOS logo ──────────────
export const Lockup: React.FC<{ t: number }> = ({ t }) => {
  const swap = prog(t, C.morph, 0.3);
  const logoS = t < C.morph ? 0 : stampScale(t, C.morph + 0.12);
  const slide = easeOut(prog(t, C.word, 0.45));
  const size = 230;
  // logo + gap + wordmark (~560 px at 160) centred as one group once the word arrives
  const markX = lerp(540 - size / 2, 540 - (size + 24 + 560) / 2, slide);
  return (
    <div style={{ position: "absolute", inset: 0 }}>
      {swap < 1 && (
        <div style={{ position: "absolute", left: 540 - size / 2, top: 610, transform: `scale(${lerp(1, 0.6, easeInOut(swap))}) rotate(${swap * -20}deg)`, opacity: 1 - swap }}>
          <Mark size={size} state="done" t={t - C.logo} />
        </div>
      )}
      {logoS > 0 && (
        <div style={{ position: "absolute", left: markX, top: 655, transform: `scale(${logoS})` }}>
          <Logo size={size} />
        </div>
      )}
      {t >= C.word && (
        <div style={{
          position: "absolute", left: markX + size + 24, top: 698, fontFamily: F.display, fontWeight: 700, fontSize: 160, letterSpacing: "-0.03em", lineHeight: 1, color: K.ink,
          clipPath: `inset(-20px ${(1 - slide) * 100}% -40px 0)`,
        }}>ChaptOS</div>
      )}
      <div style={{ position: "absolute", left: 0, right: 0, top: 1090, textAlign: "center" }}>
        {t >= C.word && <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 64, letterSpacing: "-0.03em", color: K.ink, opacity: clamp((t - C.word) / 0.2) }}>Ask Chapt, built into ChaptOS.</div>}
        {t >= C.url && <div style={{ display: "inline-block", marginTop: 44, padding: "16px 34px", borderRadius: 999, border: `3px solid ${K.ink}`, background: K.card, boxShadow: `5px 5px 0 ${K.lilac}`, fontFamily: F.mono, fontWeight: 600, fontSize: 40, color: K.ink, opacity: clamp((t - C.url) / 0.2) }}>chaptos.com</div>}
      </div>
    </div>
  );
};
