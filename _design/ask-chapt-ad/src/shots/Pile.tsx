import React from "react";
import { K, F } from "../tokens";
import { C, PILE } from "../timeline";
import { clamp, land, lerp, prog, easeInOut, typed } from "../lib";
import { Lotus, SeatChip } from "../ui";

// 01 Hook + 02 The pile. Only the first text is meant to be read; the rest is texture.

const GROUP = "South Asian Student Assoc. 26–27";
type Note = { dm?: boolean; who: string; text: string };
const NOTES: Note[] = [
  { who: "Riya", text: "hey quick q, when's the auditorium deposit due?" },
  { dm: true, who: "Kabir", text: "do I still owe dues?" },
  { who: "Ishaan", text: "where's the costume sizing sheet" },
  { dm: true, who: "Mei", text: "did we vote on the t-shirt design??" },
  { who: "Dev", text: "what time is bhangra practice" },
  { dm: true, who: "Tara", text: "can someone excuse me thurs" },
  { who: "Anika", text: "is the auditorium booked??" },
  { dm: true, who: "Rohan", text: "natalie do u have the doc" },
  { who: "Zara", text: "what did we decide about tickets" },
  { dm: true, who: "Arjun", text: "who has the speaker" },
  { who: "Kabir", text: "is practice mandatory this week" },
  { dm: true, who: "Neha", text: "when are dues due" },
  { who: "Sahil", text: "did anyone book the DJ" },
  { dm: true, who: "Priyanka", text: "what's the theme again" },
  { who: "Mei", text: "where do I send receipts" },
  { dm: true, who: "Dev", text: "which room is practice" },
  { who: "Tara", text: "costume deadline??" },
  { dm: true, who: "Ishaan", text: "are tickets $12 or $15" },
  { who: "Rohan", text: "natalie??" },
  { dm: true, who: "Anika", text: "is gbm this week" },
  { who: "Zara", text: "hello??" },
  { dm: true, who: "Sahil", text: "can I bring a friend to practice" },
  { who: "Neha", text: "what time is tech" },
  { dm: true, who: "Arjun", text: "deposit due when?" },
];

const NoteCard: React.FC<{ n: Note; first: boolean }> = ({ n, first }) => (
  <div style={{
    width: 940, padding: "28px 34px", borderRadius: 38, boxShadow: first ? `6px 6px 0 ${K.ink}` : "none", background: K.card, border: `2.5px solid ${K.ink}`,
    fontFamily: F.ui, color: K.ink, boxSizing: "border-box",
  }}>
    <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 10 }}>
      {n.dm ? (
        <div style={{ width: 52, height: 52, borderRadius: "50%", background: K.sky, border: `2.5px solid ${K.ink}`, display: "grid", placeItems: "center", fontWeight: 700, fontSize: 24 }}>{n.who[0]}</div>
      ) : (
        <div style={{ width: 52, height: 52, borderRadius: 14, background: K.roseSoft, border: `2.5px solid ${K.ink}`, display: "grid", placeItems: "center" }}><Lotus size={38} /></div>
      )}
      <div style={{ fontWeight: 700, fontSize: first ? 34 : 30, flex: 1, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
        {n.dm ? n.who : <>{GROUP} <span style={{ display: "inline-block", verticalAlign: "-6px" }}><Lotus size={first ? 36 : 30} /></span></>}
      </div>
      <div style={{ fontFamily: F.mono, fontSize: 22, color: K.muted }}>now</div>
    </div>
    <div style={{ fontSize: first ? 48 : 40, lineHeight: 1.25, letterSpacing: "-0.01em" }}>
      {!n.dm && <b>{n.who}: </b>}{n.text}
    </div>
  </div>
);

// Vertical offset for a card with `k` (continuous) newer cards above it:
// the first four push a full card down, after that they pile up and overlap.
const offsetFor = (k: number) => (k <= 3 ? k * 215 : 3 * 215 + (k - 3) * 30);

export const Pile: React.FC<{ t: number }> = ({ t }) => {
  // camera: slow push during the pile, a 2° tip under the weight at the end
  const close = lerp(1.08, 1, easeInOut(prog(t, 2.0, 0.6)));
  // the hook: the first text sits mid-frame, then rises to the top slot as the pile starts
  const lift = lerp(330, 0, easeInOut(prog(t, 2.0, 0.6)));
  const push = close * lerp(1, 1.12, easeInOut(prog(t, 2.6, 5.4)));
  const tip = 2 * easeInOut(prog(t, C.tip, 0.25));
  const landed = PILE.filter(t0 => t >= t0).length;
  const badge = t >= C.badgeLand ? 47 : landed <= 1 ? 1 : Math.min(46, Math.max(2, Math.round(landed * 47 / PILE.length)));
  const reply = t < C.reply2 ? typed(t, "the deposit is du", C.reply1, 16, C.del1) : typed(t, "it's in the doc I s", C.reply2, 30, C.del2);

  return (
    <div style={{ position: "absolute", inset: 0 }}>
      {/* the top chip lives in the type zone, outside the phone */}
      <div style={{ position: "absolute", left: 70, top: 240 }}><SeatChip text="Natalie · Secretary" tone={K.butter} /></div>

      <div style={{ position: "absolute", inset: 0, transform: `translateY(${lift}px) scale(${push}) rotate(${tip}deg)`, transformOrigin: `540px ${lerp(560, 980, easeInOut(prog(t, 2.0, 0.6)))}px` }}>
        {/* the paper-drawn phone: edges just off-frame */}
        <div style={{ position: "absolute", left: 22, top: 345, width: 1036, height: 1800, borderRadius: 110, border: `5px solid ${K.ink}`, background: K.card, boxShadow: `10px 10px 0 ${K.butter}` }} />
        <div style={{ position: "absolute", left: 440, top: 372, width: 200, height: 44, borderRadius: 22, background: K.ink }} />
        {/* unread badge */}
        <div style={{
          position: "absolute", right: 70, top: 440, padding: "8px 22px", borderRadius: 999, background: K.rose,
          border: `2.5px solid ${K.ink}`, fontFamily: F.mono, fontWeight: 600, fontSize: 34, color: K.ink,
          transform: `scale(${t >= C.badgeLand ? lerp(1.25, 1, clamp((t - C.badgeLand) / 0.12)) : 1})`,
        }}>{badge} unread</div>

        {/* notifications, newest on top */}
        {PILE.map((t0, i) => {
          if (t < t0) return null;
          let k = 0;
          for (let j = i + 1; j < PILE.length; j++) k += land(t, PILE[j], 0.22);
          const u = land(t, t0, i === 0 ? 0.35 : 0.22);
          const y = 520 + offsetFor(k) - (1 - u) * 60;
          const s = 1 - Math.min(k, 12) * 0.008;
          // only the first text is for reading; once others land it recedes too
          const dim = k > 0 ? clamp(1 - k * 0.12, 0.55, 1) : 1;
          return (
            <div key={i} style={{
              position: "absolute", left: 70, top: y, zIndex: i, opacity: (t < t0 + 0.02 ? 0 : 1) * dim,
              transform: `scale(${s})`, transformOrigin: "50% 0",
              filter: `drop-shadow(0 ${3 + (1 - u) * 14}px 0 rgba(38,33,27,.14))`,
            }}>
              <NoteCard n={NOTES[i]} first={i === 0} />
            </div>
          );
        })}

        {/* Natalie's reply field: starts, gets deleted, twice */}
        <div style={{
          position: "absolute", left: 70, top: 1380, width: 940, height: 104, borderRadius: 999, background: K.card,
          border: `2.5px solid ${K.ink}`, zIndex: 100, display: "flex", alignItems: "center", padding: "0 36px",
          fontFamily: F.ui, fontSize: 40, color: reply ? K.ink : K.faint, boxSizing: "border-box", boxShadow: `5px 5px 0 ${K.ink}`,
        }}>
          {reply || "Reply…"}
          {reply && <span style={{ width: 3, height: 42, background: K.ink, marginLeft: 3, opacity: Math.floor(t * 4) % 2 ? 1 : 0.2 }} />}
        </div>
      </div>
    </div>
  );
};
