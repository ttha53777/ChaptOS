import React from "react";
import { C, FONT, TYPE, px } from "../config/theme";
import type { Asker, ChipSpec } from "../config/content";
import { at, clamp, eOut, eSpring, lerp, prog, springAt, streamWords } from "../lib/anim";
import { Arc, DrawTick, IcChev, IcFlag, IcLock, IcUser, Mark, SkelBar, Sweep, mono } from "./primitives";

// Thread pieces of the Ask Chapt sheet, in paper skin. `t` is seconds since the
// beat started. Times passed in are relative to the beat as well.

const lift = (t: number, t0: number, rise = 26) => {
  const u = springAt(t, t0, { damping: 17, stiffness: 190 });
  return { opacity: clamp(prog(t, t0, 0.16)), transform: `translateY(${(1 - u) * rise}px)` };
};

// ── asker chip (a film device, not product UI: who's typing) ───────────────
export const AskerChip: React.FC<{ asker: Asker; size?: number; style?: React.CSSProperties }> = ({ asker, size = TYPE.asker, style }) => (
  <div style={{ display: "inline-flex", alignItems: "center", gap: 16, whiteSpace: "nowrap", ...style }}>
    <div style={{
      width: size * 1.55, height: size * 1.55, borderRadius: "50%", background: asker.tone, border: `3px solid ${C.ink}`,
      display: "grid", placeItems: "center", fontFamily: FONT.sans, fontWeight: 700, fontSize: size * 0.78, color: C.noteInk,
    }}>{asker.initial}</div>
    <div style={{ fontFamily: FONT.sans, fontSize: size, color: C.ink, letterSpacing: "-0.01em" }}>
      <b style={{ fontWeight: 650 }}>{asker.name}</b>
      <span style={{ color: C.muted, fontWeight: 500 }}> · {asker.org}</span>
    </div>
  </div>
);

// ── user bubble (`.msg.user`, paper) ────────────────────────────────────────
export const Bubble: React.FC<{ text: string; t: number; t0: number }> = ({ text, t, t0 }) => {
  if (t < t0) return null;
  const u = springAt(t, t0, { damping: 19, stiffness: 150 });
  return (
    <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 34 }}>
      <div style={{
        maxWidth: "86%", background: C.paper2, border: `3px solid ${C.line}`, borderRadius: `${px(16)}px ${px(16)}px ${px(4)}px ${px(16)}px`,
        padding: "20px 30px", fontFamily: FONT.sans, fontSize: TYPE.bubble, lineHeight: 1.36, color: C.ink, letterSpacing: "-0.01em",
        opacity: clamp(prog(t, t0, 0.12)), transform: `translateY(${(1 - u) * 120}px) scale(${lerp(0.97, 1, u)})`, transformOrigin: "right bottom",
      }}>{text}</div>
    </div>
  );
};

// ── "Ask Chapt" label over an answer (`.msg.ai .who`) ───────────────────────
export const Who: React.FC<{ t: number; t0: number }> = ({ t, t0 }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 20, ...lift(t, t0, 14) }}>
    <i style={{ width: 13, height: 13, borderRadius: 3, background: C.lilacInk, transform: "rotate(45deg)", display: "block" }} />
    <span style={mono(TYPE.who, { color: C.muted, letterSpacing: "0.12em" })}>Ask Chapt</span>
  </div>
);

// ── the working line (WorkingLine.tsx + working-status.ts statusFor) ────────
export type ChipCue = ChipSpec & { pop: number; read: number; done: number; row?: number };
type Tone = "think" | "read" | "compose" | "done";

function statusAt(t: number, chips: ChipCue[], writing: number, settled: number, settledText: string, drafting?: string): { text: string; tone: Tone } {
  if (t >= settled) return { text: settledText, tone: "done" };
  if (t >= writing) return { text: "Writing the answer", tone: "compose" };
  if (drafting) return { text: `${drafting}…`, tone: "read" };
  const live = chips.filter((c) => t >= c.pop);
  if (live.length === 0) return { text: "Reading your question", tone: "think" };
  const reading = live.filter((c) => t >= c.read && t < c.done);
  const read = live.filter((c) => t >= c.done).length;
  const of = chips.length > 1 ? ` · ${Math.min(read + Math.max(reading.length, 1), chips.length)} of ${chips.length}` : "";
  if (reading.length === 1) return { text: `${reading[0].verb}…${of}`, tone: "read" };
  if (reading.length > 1) {
    const names = reading.map((c) => c.label);
    const list = names.length === 2 ? `${names[0]} and ${names[1]}` : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
    return { text: `Reading ${list}…${of}`, tone: "read" };
  }
  if (read === chips.length) return { text: "Going over what it read", tone: "think" };
  return { text: `${live[0].verb}…${of}`, tone: "read" };
}

export const WorkingLine: React.FC<{
  t: number; t0: number; chips: ChipCue[]; writing: number; settled: number; settledText: string; drafting?: string;
}> = ({ t, t0, chips, writing, settled, settledText, drafting }) => {
  if (t < t0) return null;
  // Every moment the status may change; the roll animates between them.
  const keys = [t0, ...chips.flatMap((c) => [c.pop, c.read, c.done]), writing, settled].sort((a, b) => a - b);
  const now = statusAt(t, chips, writing, settled, settledText, drafting);
  let changed = t0;
  let prev: { text: string; tone: Tone } | null = null;
  for (const k of keys) {
    if (k > t) break;
    const s = statusAt(k, chips, writing, settled, settledText, drafting);
    const before = statusAt(k - 1e-4, chips, writing, settled, settledText, drafting);
    if (k > t0 && s.text !== before.text) { changed = k; prev = before; }
  }
  const u = eSpring(prog(t, changed, 0.32));
  const uo = eOut(prog(t, changed, 0.26));
  const done = now.tone === "done";
  const rowsCount = Math.max(1, ...chips.map((c) => (c.row ?? 0) + 1));
  return (
    <div style={{ marginBottom: 26, ...lift(t, t0, 10) }}>
      <div style={{ display: "flex", alignItems: "center", gap: 20, minHeight: 50 }}>
        <div style={{ width: 38, height: 38, display: "grid", placeItems: "center", flex: "none" }}>
          {done ? (
            <div style={{
              width: 38, height: 38, borderRadius: "50%", background: C.mint, color: C.noteInk, display: "grid", placeItems: "center",
              transform: `scale(${lerp(0.6, 1, eSpring(prog(t, settled, 0.3)))})`,
            }}><DrawTick size={24} t={t} t0={settled + 0.04} /></div>
          ) : (
            <Arc size={31} t={t} color={now.tone === "compose" ? C.butterInk : C.lilacInk} />
          )}
        </div>
        <div style={{ position: "relative", flex: 1, height: 50, overflow: "hidden" }}>
          {prev && uo < 1 && (
            <span style={statusText(prev.tone, { transform: `translateY(${-100 * uo}%)`, opacity: 1 - uo })}>{prev.text}</span>
          )}
          <span style={statusText(now.tone, { transform: prev ? `translateY(${100 * (1 - u)}%)` : undefined, opacity: prev ? clamp(u * 1.4) : 1 })}>{now.text}</span>
        </div>
      </div>
      {chips.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 14, margin: "14px 0 0 58px" }}>
          {Array.from({ length: rowsCount }, (_, r) => (
            <div key={r} style={{ display: "flex", gap: 14, minHeight: 64 }}>
              {chips.filter((c) => (c.row ?? 0) === r).map((c) => <Chip key={c.label} c={c} t={t} />)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

const statusText = (tone: Tone, extra: React.CSSProperties): React.CSSProperties => ({
  position: "absolute", left: 0, right: 0, top: 0, lineHeight: "50px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
  fontFamily: FONT.sans, fontSize: tone === "done" ? TYPE.statusDone : TYPE.status, fontWeight: tone === "done" ? 500 : 600,
  color: tone === "done" ? C.muted : C.ink, letterSpacing: "-0.01em", ...extra,
});

const Chip: React.FC<{ c: ChipCue; t: number }> = ({ c, t }) => {
  if (t < c.pop) return null;
  const reading = t >= c.read && t < c.done;
  const read = t >= c.done;
  const pop = eSpring(prog(t, c.pop, 0.32));
  const flash = read ? 1 - eOut(prog(t, c.done + 0.3, 0.7)) : 0; // `wl-post`: butter, then fades
  return (
    <div style={{
      position: "relative", overflow: "hidden", display: "inline-flex", alignItems: "center", gap: 13, height: 64, padding: "0 24px 0 18px",
      borderRadius: 999, border: `3px solid ${read ? C.mintBd : reading ? C.lilacInk : C.lineMed}`, background: read ? C.mintSoft : C.card,
      fontFamily: FONT.sans, fontSize: TYPE.chip, fontWeight: 500, color: reading || read ? C.ink : C.inkSoft, whiteSpace: "nowrap",
      opacity: clamp(pop * 1.3), transform: `scale(${lerp(0.88, 1, pop)})`, transformOrigin: "left center",
    }}>
      {reading && <Sweep t={t - c.read} />}
      <span style={{ position: "relative", display: "inline-flex" }}>
        {read ? (
          <span style={{ width: 34, height: 34, borderRadius: "50%", background: C.mintInk, color: C.card, display: "grid", placeItems: "center", transform: `scale(${lerp(0.5, 1, eSpring(prog(t, c.done, 0.3)))})` }}>
            <DrawTick size={21} t={t} t0={c.done + 0.03} sw={3} />
          </span>
        ) : (
          <span style={{ width: 14, height: 14, margin: "0 10px", borderRadius: 3, transform: "rotate(45deg)", background: reading ? C.lilacInk : C.lineMed }} />
        )}
      </span>
      <span style={{ position: "relative" }}>{c.label}</span>
      {read && (
        <span style={{
          position: "relative", fontFamily: FONT.mono, fontSize: TYPE.chip - 3, color: C.inkSoft, borderRadius: 8, padding: "0 6px",
          background: `rgba(255,229,160,${flash})`, opacity: clamp(prog(t, c.done, 0.15)),
        }}>{c.finding}</span>
      )}
    </div>
  );
};

// ── the verdict's placeholder (`.wl-skel`) ──────────────────────────────────
export const Skeleton: React.FC<{ t: number; t0: number; until: number }> = ({ t, t0, until }) => {
  if (t < t0 || t >= until) return null;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24, padding: "14px 0 18px", opacity: clamp(prog(t, t0, 0.2)) * 0.9 }}>
      <SkelBar w="84%" t={t} />
      <SkelBar w="52%" t={t} />
    </div>
  );
};

// ── the verdict: one serif sentence, streamed word by word ──────────────────
/** `*word*` marks the key figure. It's muted while streaming, firms up when the answer confirms it (`.answer.draft`). */
export const Verdict: React.FC<{ text: string; t: number; t0: number; wps: number; confirm: number; size?: number }> = ({ text, t, t0, wps, confirm, size = TYPE.verdict }) => {
  if (t < t0) return null;
  const words = text.split(" ");
  const vis = streamWords(words, t, t0, wps);
  const settle = lerp(0.55, 1, eOut(prog(t, confirm, 0.35)));
  return (
    <p style={{
      margin: "0 0 6px", fontFamily: FONT.serif, fontWeight: 500, fontSize: size, lineHeight: 1.32, letterSpacing: "-0.022em",
      color: C.inkSoft, opacity: settle,
    }}>
      {words.map((w, i) => {
        const em = /^\*.*\*[.,!?—]*$/.test(w) || w.startsWith("*") || w.endsWith("*") || /\*[.,!?]$/.test(w);
        const clean = w.replace(/\*/g, "");
        const style: React.CSSProperties = { opacity: vis[i], filter: `blur(${(1 - vis[i]) * 4}px)`, display: "inline" };
        return (
          <React.Fragment key={i}>
            <span style={style}>
              {em ? (
                <span style={{ fontWeight: 650, color: C.ink }}>
                  <Mark u={eOut(prog(t, confirm + 0.05, 0.4))}>{clean}</Mark>
                </span>
              ) : clean}
            </span>
            {i < words.length - 1 ? " " : ""}
          </React.Fragment>
        );
      })}
    </p>
  );
};

/** A rich card resolving after the text: rises, sharpens, settles. */
export const Resolve: React.FC<{ t: number; t0: number; children: React.ReactNode; rise?: number; style?: React.CSSProperties }> = ({ t, t0, children, rise = 40, style }) => {
  if (t < t0) return null;
  const u = springAt(t, t0, { damping: 16, stiffness: 160 });
  const o = clamp(prog(t, t0, 0.2));
  return (
    <div style={{ opacity: o, transform: `translateY(${(1 - u) * rise}px) scale(${lerp(0.985, 1, u)})`, filter: `blur(${(1 - o) * 6}px)`, transformOrigin: "50% 0", ...style }}>
      {children}
    </div>
  );
};

// ── rows box (`.reslist`, paper) with an event row and a plain row ──────────
export const RowsBox: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ marginTop: 26, border: `3px solid ${C.line}`, borderRadius: px(16), overflow: "hidden", background: C.card }}>{children}</div>
);

export const EventRow: React.FC<{ dow: string; day: string; title: string; sub: string; tag: string; t: number; t0: number }> = ({ dow, day, title, sub, tag, t, t0 }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 28, padding: "24px 28px" }}>
    {/* `.ev-stub.upcoming`: a tiny tear-off date with a butter band */}
    <div style={{ width: 98, flex: "none", border: `3px solid ${C.ink}`, borderRadius: 20, background: C.card, boxShadow: `5px 5px 0 ${C.butter}`, overflow: "hidden", textAlign: "center" }}>
      <div style={{ background: C.butter, borderBottom: `3px solid ${C.ink}`, ...mono(22, { padding: "3px 0", color: C.noteInk }) }}>{dow}</div>
      <div style={{ fontFamily: FONT.serif, fontWeight: 600, fontSize: 48, letterSpacing: "-0.04em", lineHeight: 1.15, padding: "2px 0 6px", color: C.ink }}>{day}</div>
    </div>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontFamily: FONT.serif, fontWeight: 600, fontSize: TYPE.rowTitle + 4, letterSpacing: "-0.03em", color: C.ink, lineHeight: 1.15 }}>{title}</div>
      <div style={{ fontFamily: FONT.sans, fontSize: TYPE.rowSub + 1, color: C.muted, marginTop: 6 }}>{sub}</div>
    </div>
    {/* `.ev-note.soon` */}
    <div style={{
      ...mono(24, { color: C.butterInk, letterSpacing: "0.06em" }), border: `3px solid ${C.butterBd}`, background: C.butterSoft, borderRadius: 14, padding: "8px 14px",
      transform: `scale(${lerp(0.7, 1, eSpring(prog(t, t0, 0.35)))})`, opacity: clamp(prog(t, t0, 0.15)),
    }}>{tag}</div>
  </div>
);

export const PlainRow: React.FC<{ title: string; sub: string; val: string }> = ({ title, sub, val }) => (
  <div style={{ display: "flex", alignItems: "center", gap: 28, padding: "22px 28px", borderTop: `2px solid ${C.lineSoft}` }}>
    <div style={{ width: 98, height: 74, flex: "none", display: "grid", placeItems: "center" }}>
      <div style={{ width: 72, height: 72, borderRadius: 24, background: C.paper2, border: `3px solid ${C.line}`, color: C.inkSoft, display: "grid", placeItems: "center" }}><IcUser size={38} /></div>
    </div>
    <div style={{ flex: 1, minWidth: 0 }}>
      <div style={{ fontFamily: FONT.sans, fontSize: TYPE.rowTitle, color: C.ink, fontWeight: 550 }}>{title}</div>
      <div style={{ fontFamily: FONT.sans, fontSize: TYPE.rowSub, color: C.muted, marginTop: 4 }}>{sub}</div>
    </div>
    <div style={{ fontFamily: FONT.mono, fontSize: 34, color: C.ink }}>{val}</div>
    <div style={{ color: C.muted, display: "flex" }}><IcChev size={34} /></div>
  </div>
);

// ── quote shape (Quote.tsx: a ruled minutes page with washi tape + stamp) ───
export const QuoteCard: React.FC<{ meeting: string; date: string; text: string; t: number; t0: number }> = ({ meeting, date, text, t, t0 }) => {
  const stamp = springAt(t, t0 + 0.42, { damping: 13, stiffness: 260 });
  const lh = 58;
  return (
    <div style={{
      position: "relative", marginTop: 40, padding: "26px 34px 30px 104px", border: `3px solid ${C.lineMed}`,
      borderRadius: `${px(6)}px ${px(6)}px ${px(16)}px ${px(16)}px`, backgroundColor: C.card,
      backgroundImage: `linear-gradient(to right, transparent 74px, ${C.roseBd} 74px, ${C.roseBd} 78px, transparent 78px), repeating-linear-gradient(to bottom, transparent 0, transparent ${lh - 2}px, ${C.line} ${lh - 2}px, ${C.line} ${lh}px)`,
      backgroundPosition: "0 0, 0 22px",
    }}>
      <div style={{ position: "absolute", top: -20, left: "50%", width: 190, height: 40, marginLeft: -95, background: C.butter, opacity: 0.8, transform: "rotate(-2deg)", borderRadius: 4 }} />
      <div style={{ fontFamily: FONT.sans, fontSize: 31, lineHeight: `${lh}px`, color: C.muted }}>
        <b style={{ color: C.ink, fontWeight: 600 }}>{meeting}</b> · {date} · Minutes
      </div>
      <div style={{ margin: 0, paddingRight: 150, fontFamily: FONT.serif, fontWeight: 500, fontSize: TYPE.quote, letterSpacing: "-0.015em", lineHeight: `${lh}px`, color: C.ink }}>“{text}”</div>
      {t >= t0 + 0.42 && (
        <div style={{
          position: "absolute", right: 30, bottom: 30, padding: "8px 18px", border: `5px solid ${C.mintInk}`, borderRadius: 18, background: C.card,
          ...mono(26, { color: C.mintInk, letterSpacing: "0.12em", textAlign: "center", lineHeight: 1.25 }),
          transform: `rotate(-7deg) scale(${lerp(1.7, 1, clamp(stamp))})`, opacity: clamp(prog(t, t0 + 0.42, 0.08)),
        }}>
          Decided
          <small style={{ display: "block", fontSize: 21, letterSpacing: "0.04em" }}>{date.replace(/^\w+, /, "")}</small>
        </div>
      )}
    </div>
  );
};

/** The quote shape's action items (`.qt-items` + `.ai-row`). */
export const ActionItem: React.FC<{ text: string; owner: string; due: string }> = ({ text, owner, due }) => (
  <div style={{ marginTop: 26, display: "grid", gap: 14 }}>
    <span style={mono(TYPE.kicker, { color: C.muted, padding: "0 8px" })}>Action items from this meeting</span>
    <div style={{ display: "grid", gridTemplateColumns: "48px minmax(0,1fr) auto", gap: 24, alignItems: "center", padding: "20px 28px", border: `3px solid ${C.line}`, borderRadius: px(12), background: C.card }}>
      <div style={{ width: 44, height: 44, borderRadius: 12, border: `3px solid ${C.ink}`, background: C.card }} />
      <div>
        <b style={{ display: "block", fontFamily: FONT.sans, fontSize: 36, fontWeight: 600, color: C.ink }}>{text}</b>
        <span style={{ display: "block", fontFamily: FONT.sans, fontSize: 31, color: C.muted }}>{owner}</span>
      </div>
      <div style={{ fontFamily: FONT.mono, fontSize: 29, color: C.muted, whiteSpace: "nowrap" }}>{due}</div>
    </div>
  </div>
);

// ── the writ: every proposal card (WritCard.tsx, paper `.writ.self`) ─────────
export type WritState = "pending" | "pressed" | "busy" | "done";
export const WritCard: React.FC<{
  w: { tag: string; title: string; rows: { k: string; v: string; em?: boolean }[]; perm: readonly string[]; approve: string; discard: string; busy: string; done: string; stamp: string; rubber: string };
  t: number; press: number; busyAt: number; settled: number; stamp: number;
  /** The pointer that taps the approve button: arrives at `cursorIn`, travels `travel`s. */
  cursorIn?: number; travel?: number;
}> = ({ w, t, press, busyAt, settled, stamp, cursorIn, travel = 0.5 }) => {
  const isDone = t >= settled;
  const isBusy = t >= busyAt && !isDone;
  const pressU = t >= press && t < busyAt ? 1 : 0;
  const thump = springAt(t, stamp, { damping: 12, stiffness: 300 });
  const notch = (side: "l" | "r"): React.CSSProperties => ({
    position: "absolute", top: -21, [side === "l" ? "left" : "right"]: -21, width: 38, height: 38, borderRadius: "50%",
    background: C.card, border: `3px solid ${C.ink}`, clipPath: side === "l" ? "inset(0 0 0 50%)" : "inset(0 50% 0 0)",
  });
  return (
    <div style={{
      position: "relative", marginTop: 12, background: C.card, border: `3px solid ${C.ink}`, borderRadius: px(16),
      boxShadow: `${px(5)}px ${px(5)}px 0 ${C.sky}`,
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 20, padding: "30px 38px 22px", opacity: isDone ? 0.72 : 1 }}>
        <span style={mono(23, { background: C.ink, color: C.paper, borderRadius: 12, padding: "7px 18px", letterSpacing: "0.12em" })}>{w.tag}</span>
        <span style={{ fontFamily: FONT.serif, fontWeight: 600, fontSize: TYPE.writTitle, letterSpacing: "-0.02em", color: C.ink }}>{w.title}</span>
      </div>
      <div style={{ padding: "0 38px 6px", opacity: isDone ? 0.72 : 1 }}>
        {w.rows.map((r, i) => (
          <div key={r.k} style={{ display: "grid", gridTemplateColumns: "190px minmax(0,1fr)", gap: 26, alignItems: "baseline", padding: "16px 0", borderTop: i === 0 ? `3px solid ${C.line}` : `2px solid ${C.lineSoft}` }}>
            <span style={{ fontFamily: FONT.sans, fontSize: TYPE.writKey, color: C.muted }}>{r.k}</span>
            <span style={r.em
              ? { fontFamily: FONT.serif, fontWeight: 600, fontSize: TYPE.writVal + 4, letterSpacing: "-0.015em", color: C.ink }
              : { fontFamily: FONT.sans, fontSize: TYPE.writVal, color: C.ink }}>{r.v}</span>
          </div>
        ))}
      </div>
      <div style={{ padding: "8px 38px 26px", fontFamily: FONT.sans, fontSize: 29, color: C.muted, opacity: isDone ? 0.72 : 1 }}>
        {w.perm[0]}<b style={{ color: C.inkSoft, fontWeight: 600 }}>{w.perm[1]}</b>{w.perm[2]}
      </div>
      {/* tear-line foot with a ticket notch at each end */}
      {!isDone ? (
        <div style={{ position: "relative", display: "flex", alignItems: "center", gap: 20, padding: "28px 38px", borderTop: `3px dashed ${C.lineMed}` }}>
          <span style={notch("l")} /><span style={notch("r")} />
          {isBusy ? (
            <span style={{ display: "inline-flex", alignItems: "center", gap: 18, fontFamily: FONT.sans, fontSize: TYPE.button, color: C.inkSoft, height: 76 }}>
              <Arc size={30} t={t} color={C.lilacInk} />{w.busy}
            </span>
          ) : (
            <>
              <span style={{ position: "relative", display: "inline-flex" }}>
              {cursorIn !== undefined && <Pointer t={t} t0={cursorIn} travel={travel} press={press} />}
              <span data-target="approve" style={{
                display: "inline-flex", alignItems: "center", gap: 14, height: 76, padding: "0 36px", borderRadius: 999,
                background: C.ink, color: C.paper, border: `3px solid ${C.ink}`, fontFamily: FONT.sans, fontSize: TYPE.button, fontWeight: 600,
                boxShadow: pressU ? `2px 2px 0 ${C.lilac}` : `5px 5px 0 ${C.lilac}`, transform: pressU ? "translate(3px,3px)" : "none",
              }}>
                <svg width={30} height={30} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                {w.approve}
              </span>
              </span>
              <span style={{ display: "inline-flex", alignItems: "center", height: 76, padding: "0 34px", borderRadius: 999, border: `3px solid ${C.lineMed}`, color: C.inkSoft, fontFamily: FONT.sans, fontSize: TYPE.button, fontWeight: 600 }}>{w.discard}</span>
            </>
          )}
        </div>
      ) : (
        // settled: a mint strip under the tear line
        <div style={{
          display: "flex", alignItems: "center", gap: 20, padding: "28px 38px", borderTop: `3px dashed ${C.lineMed}`, background: C.mintSoft,
          borderRadius: `0 0 ${px(14)}px ${px(14)}px`, fontFamily: FONT.sans,
        }}>
          <span style={{ width: 50, height: 50, borderRadius: "50%", background: C.mintInk, color: C.card, display: "grid", placeItems: "center", flex: "none", transform: `scale(${lerp(0.4, 1, eSpring(prog(t, settled, 0.3)))})` }}>
            <DrawTick size={30} t={t} t0={settled + 0.06} dur={0.26} sw={3} />
          </span>
          <span style={{ fontSize: 32, fontWeight: 500, color: C.ink, opacity: clamp(prog(t, settled + 0.08, 0.2)) }}>{w.done}</span>
        </div>
      )}
      {isDone && (
        <div style={{ marginTop: -8, padding: "0 38px 22px", background: C.mintSoft, borderRadius: `0 0 ${px(14)}px ${px(14)}px`, fontFamily: FONT.sans, fontSize: 28, color: C.muted, paddingLeft: 108, opacity: clamp(prog(t, settled + 0.15, 0.2)) }}>{w.stamp}</div>
      )}
      {t >= stamp && (
        <span style={{
          position: "absolute", right: 40, top: 26, padding: "10px 26px", border: `6px solid ${C.mintInk}`, borderRadius: 18, color: C.mintInk,
          ...mono(30, { letterSpacing: "0.16em" }), opacity: 0.88 * clamp(prog(t, stamp, 0.06)),
          transform: `rotate(-9deg) scale(${lerp(1.6, 1, clamp(thump))})`,
          boxShadow: `inset 0 0 0 3px rgba(27,129,91,.25)`,
        }}>{w.rubber}</span>
      )}
    </div>
  );
};

// ── the pointer that taps Submit (film device) ──────────────────────────────
const Pointer: React.FC<{ t: number; t0: number; travel: number; press: number }> = ({ t, t0, travel, press }) => {
  if (t < t0 || t > press + 1.1) return null;
  const u = eOut(prog(t, t0, travel));
  // an arc in from lower right, landing on the button's centre
  const x = lerp(430, 110, u) + Math.sin(u * Math.PI) * 30;
  const y = lerp(300, 44, u);
  const down = t >= press && t < press + 0.12 ? 1 : 0;
  const fadeOut = clamp(prog(t, press + 0.6, 0.4));
  const ring = prog(t, press, 0.5);
  return (
    <>
      {t >= press && ring < 1 && (
        <span style={{ position: "absolute", left: 110 - lerp(20, 80, eOut(ring)), top: 44 - lerp(20, 80, eOut(ring)), width: lerp(40, 160, eOut(ring)), height: lerp(40, 160, eOut(ring)), borderRadius: "50%", border: `4px solid ${C.ink}`, opacity: (1 - ring) * 0.6, zIndex: 5 }} />
      )}
      <svg width={64} height={74} viewBox="0 0 24 28" style={{ position: "absolute", left: x - 6, top: y - 4, zIndex: 6, opacity: clamp(prog(t, t0, 0.12)) * (1 - fadeOut), transform: `scale(${down ? 0.86 : 1})`, transformOrigin: "6px 4px", filter: "drop-shadow(0 6px 10px rgba(38,33,27,.25))" }}>
        <path d="M3 2l17 12.5-7.4 1.3 4.3 8.6-3.5 1.7-4.2-8.7L3 22.6z" fill="#fff" stroke={C.ink} strokeWidth={1.7} strokeLinejoin="round" />
      </svg>
    </>
  );
};

// ── slip (Slip.tsx, tone "chapt") ───────────────────────────────────────────
export const Slip: React.FC<{ title: string; body: string; t: number; t0: number; fade?: number }> = ({ title, body, t, t0, fade }) => {
  if (t < t0) return null;
  const out = fade !== undefined ? 1 - eOut(prog(t, fade, 0.3)) : 1;
  return (
    <div style={{ ...lift(t, t0, 18), opacity: clamp(prog(t, t0, 0.2)) * (0.35 + 0.65 * out) }}>
      <div style={{ display: "flex", alignItems: "center", gap: 26, marginTop: 34, padding: "22px 28px 22px 22px", borderRadius: px(14), border: `3px solid ${C.lilacBd}`, background: C.lilacSoft }}>
        <span style={{ width: 66, height: 66, flex: "none", display: "grid", placeItems: "center", borderRadius: 22, background: C.lilac, border: `3px solid ${C.ink}`, color: C.noteInk }}><IcFlag size={32} /></span>
        <span style={{ fontFamily: FONT.sans, fontSize: TYPE.slipBody, lineHeight: 1.4, color: C.inkSoft }}>
          <b style={{ display: "block", fontWeight: 600, color: C.ink, fontSize: TYPE.slipTitle }}>{title}</b>{body}
        </span>
      </div>
    </div>
  );
};

// ── breakdown shape (Breakdown.tsx: ribbon + spent-vs-budget tracks) ────────
export const Breakdown: React.FC<{
  period: string; parts: { label: string; amount: number; budget: number; color: string }[]; totalLabel: string; t: number; t0: number;
}> = ({ period, parts, totalLabel, t, t0 }) => {
  const total = parts.reduce((a, p) => a + p.amount, 0);
  const max = Math.max(...parts.map((p) => Math.max(p.amount, p.budget)));
  const usd = (n: number) => `$${n.toLocaleString("en-US")}`;
  return (
    <div style={{ marginTop: 28, border: `3px solid ${C.line}`, borderRadius: px(16), background: C.card, padding: "28px 32px 0" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 22 }}>
        <span style={mono(TYPE.kicker, { color: C.muted })}>{period}</span>
        <span style={{ display: "flex", gap: 24, fontFamily: FONT.sans, fontSize: 28, color: C.muted, alignItems: "center" }}>
          <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}><i style={{ width: 6, height: 30, background: C.ink, borderRadius: 3, display: "block" }} />Budget</span>
        </span>
      </div>
      {/* ribbon: each category's share of the spend */}
      <div style={{ display: "flex", height: 38, border: `3px solid ${C.ink}`, borderRadius: 19, overflow: "hidden", background: C.card3 }}>
        {parts.map((p, i) => {
          const g = eSpring(prog(t, t0 + 0.05 + i * 0.05, 0.45));
          return <b key={p.label} style={{ width: `${(p.amount / total) * 100 * g}%`, background: p.color, borderLeft: i ? `3px solid ${C.ink}` : 0, display: "block" }} />;
        })}
      </div>
      <div style={{ marginTop: 12 }}>
        {parts.map((p, i) => {
          const g = eSpring(prog(t, t0 + 0.12 + i * 0.07, 0.5));
          const share = Math.round((p.amount / total) * 100);
          return (
            <div key={p.label} style={{ padding: "18px 0 20px", borderTop: i ? `2px solid ${C.lineSoft}` : 0, opacity: clamp(prog(t, t0 + 0.08 + i * 0.07, 0.2)) }}>
              <div style={{ display: "flex", alignItems: "baseline", gap: 18 }}>
                <span style={{ display: "inline-flex", alignItems: "center", gap: 16, fontFamily: FONT.sans, fontSize: 35, fontWeight: i === 0 ? 700 : 550, color: C.ink }}>
                  <i style={{ width: 22, height: 22, borderRadius: 6, background: p.color, border: `3px solid ${C.ink}`, display: "block" }} />{p.label}
                </span>
                <span style={{ flex: 1 }} />
                <span style={{ fontFamily: FONT.mono, fontSize: 31, color: C.ink }}>{usd(p.amount)}<small style={{ color: C.muted, fontSize: 27 }}> of {usd(p.budget)}</small></span>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 22, marginTop: 14 }}>
                <div style={{ position: "relative", flex: 1, height: 30, borderRadius: 15, background: C.card3 }}>
                  <div style={{ position: "absolute", left: 0, top: 0, bottom: 0, width: `${(p.amount / max) * 100 * g}%`, borderRadius: 15, background: p.color, border: `3px solid ${C.ink}`, boxSizing: "border-box" }} />
                  <div style={{ position: "absolute", top: -9, bottom: -9, left: `calc(${(p.budget / max) * 100}% - 3px)`, width: 6, borderRadius: 3, background: C.ink, opacity: clamp(prog(t, t0 + 0.3 + i * 0.07, 0.2)) }} />
                </div>
                <span style={{ width: 70, textAlign: "right", fontFamily: FONT.mono, fontSize: 28, color: C.muted }}>{share}%</span>
              </div>
            </div>
          );
        })}
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", borderTop: `3px dashed ${C.lineMed}`, padding: "20px 0 24px", fontFamily: FONT.sans, fontSize: 31, color: C.muted }}>
        <span>{totalLabel}</span>
        <b style={{ fontFamily: FONT.mono, color: C.ink, fontWeight: 600 }}>{usd(total)}</b>
      </div>
    </div>
  );
};

export { at };
