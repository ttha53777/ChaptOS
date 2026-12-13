import React from "react";
import { K, F } from "../tokens";
import { C } from "../timeline";
import { clamp, easeInOut, easeOut, kick, land, prog, stampScale } from "../lib";
import { Hi, KLine, Lotus, Mark, MarkState, SeatChip, TapRing } from "../ui";

// The Ask Chapt phone sheet is authored at real phone size (390 px wide, the
// app's own type sizes) and scaled ×2.6 to fill the 1080 frame. So proportions
// are the app's, and nothing is a scaled-up box.
export const S = 2.6;
const SX = 33;
export const SHEET_TOP = 470;
/** phone px inside the sheet → canvas px */
export const cx = (x: number) => SX + x * S;
export const cy = (y: number, top = SHEET_TOP) => top + y * S;

export const Sheet: React.FC<{
  mark: MarkState; markT: number; top?: number; composer?: React.ReactNode;
  scroll?: number; children?: React.ReactNode; overlay?: React.ReactNode;
}> = ({ mark, markT, top = SHEET_TOP, composer, scroll = 0, children, overlay }) => (
  <div style={{ position: "absolute", inset: 0 }}>
    <div style={{ position: "absolute", left: SX, top, width: 390, height: 640, transform: `scale(${S})`, transformOrigin: "0 0" }}>
      {/* a second sheet peeking behind: paper depth, not a gradient */}
      <div style={{ position: "absolute", inset: 0, borderRadius: 26, background: K.lilac, border: `1.5px solid ${K.ink}`, transform: "translate(5px, -7px) rotate(1.6deg)" }} />
      <div style={{ position: "absolute", inset: 0, borderRadius: 26, background: K.card, border: `1.5px solid ${K.ink}`, overflow: "hidden" }}>
        <div style={{ position: "absolute", left: 177, top: 7, width: 36, height: 4, borderRadius: 2, background: K.line }} />
        <div style={{ position: "absolute", left: 14, top: 14, display: "flex", alignItems: "center", gap: 9 }}>
          <Mark size={30} state={mark} t={markT} />
          <div style={{ fontFamily: F.ui, fontWeight: 700, fontSize: 17, letterSpacing: "-0.01em", color: K.ink }}>Ask Chapt</div>
        </div>
        <div style={{ position: "absolute", right: 14, top: 20, display: "flex", alignItems: "center", gap: 5, padding: "3px 9px 3px 5px", borderRadius: 99, border: `1.2px solid ${K.ink}`, background: K.roseSoft, fontFamily: F.mono, fontWeight: 600, fontSize: 10.5, color: K.ink }}>
          <Lotus size={15} /> SASA
        </div>
        <div style={{ position: "absolute", left: 0, right: 0, top: 60, borderTop: `1px solid ${K.line}` }} />
        <div style={{ position: "absolute", left: 0, right: 0, top: 61, bottom: 0, overflow: "hidden" }}>
          <div style={{ position: "absolute", left: 16, right: 16, top: 15, display: "flex", flexDirection: "column", gap: 12, transform: `translateY(${-scroll}px)` }}>
            {children}
          </div>
        </div>
        {composer ?? (
          // the composer, docked at the bottom of the visible sheet (y 488 → canvas ~1740)
          <div style={{ position: "absolute", left: 0, right: 0, top: 474, height: 200, background: K.card, borderTop: `1px solid ${K.line}` }}>
            <div style={{ position: "absolute", left: 16, right: 16, top: 14, height: 46, borderRadius: 23, border: `1.5px solid ${K.ink}`, background: K.paper, boxShadow: `2.5px 2.5px 0 ${K.lilac}` }}>
              <div style={{ position: "absolute", left: 16, top: 13, width: 2, height: 18, background: K.lilacInk, opacity: 0.7 }} />
              <div style={{ position: "absolute", right: 5, top: 5, width: 34, height: 34, borderRadius: 17, background: K.ink, display: "grid", placeItems: "center" }}>
                <svg width={16} height={16} viewBox="0 0 24 24"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5" fill="none" stroke={K.card} strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" /></svg>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
    {overlay}
  </div>
);

// ── pieces of a turn (phone px) ────────────────────────────────────────────────
const appear = (t: number, t0: number, rise = 10, dur = 0.35): React.CSSProperties => {
  const u = land(t, t0, dur);
  return { opacity: t < t0 ? 0 : clamp((t - t0) / 0.08), transform: `translateY(${(1 - u) * rise}px)` };
};

export const Question: React.FC<{ t: number; t0: number; text: string; dim?: boolean }> = ({ t, t0, text, dim }) =>
  t < t0 ? null : (
    <div style={{
      alignSelf: "flex-end", maxWidth: 286, padding: "10px 14px", background: K.card, border: `1.5px solid ${K.ink}`,
      borderRadius: "16px 16px 5px 16px", boxShadow: `3px 3px 0 ${K.sky}`, fontFamily: F.ui, fontSize: 17, lineHeight: 1.3,
      color: K.ink, ...appear(t, t0), ...(dim ? { opacity: 0.38 } : {}),
    }}>{text}</div>
  );

/** The working line, then the headline in the same slot (the pencil writes it). */
const Slot: React.FC<{ t: number; read: number; answer: number; reading: string; children?: React.ReactNode }> = ({ t, read, answer, reading, children }) => {
  if (t < read) return null;
  if (t < answer) return (
    <div style={{ fontFamily: F.mono, fontWeight: 500, fontSize: 13, color: K.muted, padding: "4px 0", opacity: clamp((t - read) / 0.1) }}>{reading}</div>
  );
  if (!children) return null;
  const u = easeOut(prog(t, answer, 0.5));
  return (
    <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 27, letterSpacing: "-0.03em", lineHeight: 1.1, color: K.ink, clipPath: `inset(-10px ${(1 - u) * 100}% -10px 0)` }}>{children}</div>
  );
};
export const Em: React.FC<{ children: React.ReactNode }> = ({ children }) => <span style={{ color: K.lilacInk }}>{children}</span>;

const Footing: React.FC<{ t: number; t0: number; text: string }> = ({ t, t0, text }) =>
  t < t0 ? null : (
    <div style={{ fontFamily: F.mono, fontWeight: 500, fontSize: 11.5, color: K.muted, display: "flex", gap: 6, opacity: clamp((t - t0) / 0.15) }}>
      <span style={{ color: K.mintInk }}>✓</span> {text}
    </div>
  );

const Badge: React.FC<{ tone: string; children: React.ReactNode }> = ({ tone, children }) => (
  <div style={{ padding: "2px 8px", borderRadius: 99, background: tone, border: `1.2px solid ${K.ink}`, fontFamily: F.mono, fontWeight: 600, fontSize: 9.5, letterSpacing: "0.06em", textTransform: "uppercase" }}>{children}</div>
);
const PermLine: React.FC<{ label: string }> = ({ label }) => (
  <div style={{ marginTop: 6, display: "flex", alignItems: "center", gap: 5, fontSize: 12.5, color: K.muted }}>
    <svg width={12} height={12} viewBox="0 0 24 24"><rect x={5} y={10} width={14} height={10} rx={2} fill="none" stroke={K.ink} strokeWidth={2.4} /><path d="M8 10V7a4 4 0 0 1 8 0v3" fill="none" stroke={K.ink} strokeWidth={2.4} /></svg>
    Requires <b style={{ color: K.ink }}>{label}</b>
  </div>
);

/** A drafted-change card (the app's writ card). */
const Writ: React.FC<{
  t: number; t0: number; title: string; badge?: React.ReactNode; perm?: string; rows: [string, string][]; hiRow?: number;
  primary: string; tap?: number; settled?: number; settledText?: string; gate?: React.ReactNode; tone: string;
}> = ({ t, t0, title, badge, perm, rows, hiRow, primary, tap, settled, settledText, gate, tone }) => {
  if (t < t0) return null;
  const done = settled !== undefined && t >= settled;
  const pressed = tap !== undefined && t >= tap && t < tap + 0.12;
  return (
    <div style={{
      borderRadius: 16, border: `1.5px solid ${K.ink}`, background: K.card, boxShadow: `3.5px 3.5px 0 ${tone}`,
      padding: "13px 15px 15px", fontFamily: F.ui, color: K.ink, ...appear(t, t0, 18),
    }}>
      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <div style={{ fontWeight: 700, fontSize: 18, letterSpacing: "-0.01em", flex: 1 }}>{title}</div>
        {badge}
      </div>
      {perm && <PermLine label={perm} />}
      <div style={{ marginTop: 9 }}>
        {rows.map(([k, v], i) => (
          <div key={k} style={{ display: "flex", alignItems: "baseline", padding: "5.5px 0", borderTop: i ? `1px solid ${K.line}` : "none", opacity: hiRow === undefined || hiRow === i ? 1 : 0.45 }}>
            <div style={{ width: 84, fontFamily: F.mono, fontSize: 10, letterSpacing: "0.06em", textTransform: "uppercase", color: K.muted }}>{k}</div>
            <div style={{ fontSize: 15, fontWeight: hiRow === i ? 700 : 500 }}>{v}</div>
          </div>
        ))}
      </div>
      {gate}
      <div style={{ marginTop: 11, height: 38 }}>
        {done ? (
          <div style={{ height: 38, borderRadius: 10, background: K.mintSoft, border: `1.2px solid ${K.mintInk}`, display: "flex", alignItems: "center", padding: "0 12px", fontWeight: 600, fontSize: 13.5, color: K.mintInk, transform: `translateX(${(1 - easeOut(prog(t, settled!, 0.25))) * 24}px)` }}>
            {settledText}
          </div>
        ) : (
          <div style={{ display: "flex", gap: 8 }}>
            <div style={{ height: 38, padding: "0 18px", borderRadius: 10, background: gate ? K.paper : K.ink, color: gate ? K.ink : K.card, border: `1.5px solid ${K.ink}`, display: "flex", alignItems: "center", fontWeight: 700, fontSize: 15, transform: `translateY(${pressed ? 1.5 : 0}px)`, boxShadow: pressed ? "none" : `2px 2px 0 ${tone}` }}>{primary}</div>
            {!gate && <div style={{ height: 38, padding: "0 14px", borderRadius: 10, border: `1.2px solid ${K.line}`, display: "flex", alignItems: "center", fontWeight: 600, fontSize: 14, color: K.muted }}>Discard</div>}
          </div>
        )}
      </div>
    </div>
  );
};

// ── a 5-second answer turn (treatment → Pacing → the answer rhythm) ────────────
type At = { read: number; answer: number; settle: number };
type TurnProps = {
  t: number; t0: number; seat: string; seatTone: string; clock?: string; q: string; reading: string;
  headline?: React.ReactNode; body: (t: number, at: At) => React.ReactNode;
  /** scroll the question away when the answer lands (for tall cards), in phone px */
  scrollOnAnswer?: number; topLine?: React.ReactNode; topLineAt?: number; overlay?: (t: number) => React.ReactNode;
};
export const Turn: React.FC<TurnProps> = ({ t, t0, seat, seatTone, clock, q, reading, headline, body, scrollOnAnswer = 0, topLine, topLineAt, overlay }) => {
  const R = C.turn;
  const at: At = { read: t0 + R.read, answer: t0 + R.answer, settle: t0 + R.settle };
  const mark: MarkState = t < at.read ? "listening" : t < at.answer ? "thinking" : t < at.settle ? "answering" : "idle";
  const markT = t - (mark === "listening" ? t0 : mark === "thinking" ? at.read : at.answer);
  const out = easeInOut(prog(t, t0 + R.exit, 0.25));
  const seatU = land(t, t0, 0.3);
  const lineOn = topLine !== undefined && topLineAt !== undefined && t >= topLineAt;
  const chipOut = lineOn ? easeInOut(prog(t, topLineAt!, 0.2)) : 0;
  const scroll = scrollOnAnswer * easeInOut(prog(t, at.answer - 0.1, 0.4));
  return (
    <Sheet mark={mark} markT={markT} scroll={scroll + out * 40}
      overlay={<>
        {chipOut < 1 && (
          <div style={{ position: "absolute", left: 66, top: 300, display: "flex", gap: 18, transform: `translateX(${(1 - seatU) * -500 - chipOut * 700}px)` }}>
            <SeatChip text={seat} tone={seatTone} />
            {clock && <SeatChip text={clock} tone={K.card} />}
          </div>
        )}
        {lineOn && <div style={{ position: "absolute", left: 66, top: 262 }}>{topLine}</div>}
        {overlay?.(t)}
      </>}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12, opacity: 1 - out }}>
        <Question t={t} t0={t0} text={q} dim={t >= at.answer} />
        <Slot t={t} read={at.read} answer={at.answer} reading={reading}>{headline}</Slot>
        {body(t, at)}
      </div>
    </Sheet>
  );
};

// 05 Riya ───────────────────────────────────────────────────────────────────────
export const Riya: React.FC<{ t: number }> = ({ t }) => (
  <Turn t={t} t0={14} seat="Riya · First-year" seatTone={K.sky} q="Do I still owe dues?" reading="Reading Dues…"
    headline={<>Almost <Em>paid up</Em>.</>}
    body={(t, { answer, settle }) => t < answer ? null : (
      <div style={{ ...appear(t, answer, 14), marginTop: 6 }}>
        <div style={{ display: "flex", alignItems: "flex-end", gap: 12 }}>
          <div style={{ fontFamily: F.display, fontWeight: 700, fontSize: 112, letterSpacing: "-0.05em", lineHeight: 0.86, color: K.ink }}>${Math.round(15 * easeOut(prog(t, answer, 0.5)))}</div>
          <div style={{ fontFamily: F.ui, fontSize: 16, lineHeight: 1.25, color: K.muted, paddingBottom: 8 }}>left to pay<br />of $40 this term</div>
        </div>
        <div style={{ marginTop: 22, height: 26, borderRadius: 13, border: `1.5px solid ${K.ink}`, background: K.paper, boxShadow: `2.5px 2.5px 0 ${K.ink}`, overflow: "hidden" }}>
          <div style={{ width: `${62.5 * easeOut(prog(t, answer + 0.2, 0.55))}%`, height: "100%", background: K.mint, borderRight: `1.5px solid ${K.ink}` }} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 8, fontFamily: F.mono, fontSize: 11.5, color: K.muted }}>
          <span>Paid $25</span><span>Spring 2027</span>
        </div>
        <div style={{ marginTop: 18 }}><Footing t={t} t0={settle} text="From Dues" /></div>
      </div>
    )} />
);

// 06 Aarav ──────────────────────────────────────────────────────────────────────
export const Aarav: React.FC<{ t: number }> = ({ t }) => (
  <Turn t={t} t0={19} seat="Aarav · President" seatTone={K.peach} clock="11:52 PM" q="What did we decide last meeting?" reading="Reading Meetings…"
    headline={<>Two <Em>decisions</Em>, one to-do.</>}
    body={(t, { answer, settle }) => {
      if (t < answer) return null;
      const items: [string, string, boolean][] = [["Decided", "Theme: Monsoon", true], ["Decided", "Student tickets: $12", true], ["To-do", "Arjun books the DJ, by Mar 28", false]];
      return (
        <div style={{ ...appear(t, answer, 16) }}>
          <div style={{ position: "relative", marginTop: 8, background: K.butterSoft, border: `1.5px solid ${K.ink}`, borderRadius: 6, boxShadow: `3px 3px 0 ${K.ink}`, transform: "rotate(-1deg)", padding: "16px 16px 14px 40px" }}>
            <div style={{ position: "absolute", left: 120, top: -9, width: 80, height: 18, background: "rgba(225,216,255,.85)", transform: "rotate(-3deg)" }} />
            <div style={{ position: "absolute", left: 28, top: 0, bottom: 0, borderLeft: `1.5px solid ${K.peach}` }} />
            <div style={{ fontFamily: F.mono, fontWeight: 600, fontSize: 10.5, letterSpacing: "0.08em", color: K.muted }}>SUN, MAR 21 · MEETING</div>
            {items.map(([tag, text, hi], i) => {
              const t0 = answer + 0.25 * (i + 1);
              return (
                <div key={i} style={{ display: "flex", alignItems: "baseline", gap: 10, padding: "9px 0 7px", borderBottom: `1px solid ${K.line}`, opacity: t < t0 ? 0 : hi ? 1 : 0.5, transform: `translateX(${(1 - easeOut(prog(t, t0, 0.2))) * 12}px)` }}>
                  <div style={{ width: 62, fontFamily: F.mono, fontWeight: 600, fontSize: 9.5, letterSpacing: "0.06em", textTransform: "uppercase", color: hi ? K.butterInk : K.muted }}>{tag}</div>
                  <div style={{ fontFamily: F.ui, fontSize: 16, fontWeight: hi ? 600 : 500, color: K.ink }}>{hi ? <Hi t={t} t0={settle + i * 0.15}>{text}</Hi> : text}</div>
                </div>
              );
            })}
          </div>
          <div style={{ marginTop: 16 }}><Footing t={t} t0={settle} text="From Minutes" /></div>
        </div>
      );
    }} />
);

// 07 Dev ────────────────────────────────────────────────────────────────────────
export const Dev: React.FC<{ t: number }> = ({ t }) => (
  <Turn t={t} t0={24} seat="Dev · Member" seatTone={K.lilac} q="Can't make Thursday practice, I have an orgo midterm." reading="Reading Calendar…"
    scrollOnAnswer={78}
    overlay={t => <TapRing t={t} t0={C.devSubmit} x={cx(52)} y={cy(305)} />}
    body={(t, { answer }) => (
      <Writ t={t} t0={answer} title="Submit an excuse" badge={<Badge tone={K.sky}>Just you</Badge>} tone={K.sky}
        rows={[["Event", "Bhangra practice"], ["Date", "Thu, Mar 25"], ["Reason", "Orgo midterm"], ["Review", "Pending officer review"]]}
        hiRow={2} primary="Submit" tap={C.devSubmit} settled={C.devSettled} settledText="Submitted — your excuse is filed." />
    )} />
);

// 08 Mei ────────────────────────────────────────────────────────────────────────
export const Mei: React.FC<{ t: number }> = ({ t }) => {
  const s = stampScale(t, C.meiApprove + 0.06);
  const shake = kick(t, C.meiApprove + 0.06);
  return (
    <div style={{ position: "absolute", inset: 0, transform: `translate(${shake}px, ${shake * 0.6}px)` }}>
      <Turn t={t} t0={29} seat="Mei · Culture Night chair" seatTone={K.mint} q="Add tech rehearsal Fri Apr 9, 7pm, main auditorium." reading="Reading Calendar…"
        scrollOnAnswer={78}
        topLine={<KLine t={t} t0={C.meiLine} size={84}>Nothing changes<br />without your OK.</KLine>} topLineAt={C.meiLine}
        overlay={t => <>
          <TapRing t={t} t0={C.meiApprove} x={cx(56)} y={cy(372)} />
          {s > 0 && (
            <div style={{ position: "absolute", left: cx(190), top: cy(250), padding: "10px 30px", border: `7px solid ${K.mintInk}`, borderRadius: 18, fontFamily: F.display, fontWeight: 800, fontSize: 80, color: K.mintInk, letterSpacing: "0.02em", transform: `rotate(-8deg) scale(${s})`, opacity: 0.92, background: "rgba(230,248,239,.6)" }}>APPROVED</div>
          )}
        </>}
        body={(t, { answer }) => (
          <Writ t={t} t0={answer} title="Add an event" perm="Manage events" tone={K.butter}
            rows={[["Title", "Tech rehearsal"], ["Date", "Fri, Apr 9"], ["Category", "Rehearsal"], ["Time", "7:00 PM"], ["Location", "Main auditorium"], ["Goes on", "Calendar"]]}
            primary="Approve" tap={C.meiApprove} settled={C.meiApprove + 0.25} settledText="Approved — added to the calendar." />
        )} />
    </div>
  );
};

// 09 Your seat ─────────────────────────────────────────────────────────────────
export const Seat: React.FC<{ t: number }> = ({ t }) => {
  const mark: MarkState = t < 34.6 ? "listening" : t < C.seatCard ? "thinking" : "idle";
  const gate = (
    <div style={{ marginTop: 10, padding: "10px 12px", borderRadius: 10, background: K.roseSoft, border: `1.2px solid ${K.rose}`, fontSize: 13.5, lineHeight: 1.42, color: K.ink }}>
      This needs the <b>Manage treasury</b> permission — <Hi t={t} t0={C.seatHi} color={K.rose}>held by the <b>Treasurer</b></Hi>, which you don't have, so it can't post.
    </div>
  );
  return (
    <Sheet mark={mark} markT={t - 34} overlay={<div style={{ position: "absolute", left: 66, top: 262 }}><KLine t={t} t0={C.seatLine} size={84}>Only what your<br />seat can see.</KLine></div>}>
      <Question t={t} t0={C.seatLine} text="Log $600 for the bus deposit." dim={t >= C.seatCard} />
      <Writ t={t} t0={C.seatCard} title="Log a transaction" tone={K.rose} gate={gate}
        rows={[["Type", "Expense"], ["Amount", "$600"], ["For", "Bus deposit"]]} primary="Dismiss" />
    </Sheet>
  );
};

// 12 Sam ────────────────────────────────────────────────────────────────────────
export const Sam: React.FC<{ t: number }> = ({ t }) => {
  const mark: MarkState = t < C.samRead ? "listening" : t < C.samFig ? "thinking" : t < C.samFig + 0.75 ? "answering"
    : t < C.samChip ? "idle" : t < C.samQuote ? "thinking" : t < C.samQuote + 0.75 ? "answering" : "idle";
  const scroll = easeInOut(prog(t, C.samChip + 0.1, 0.45)) * 318;
  const lines: [string, string][] = [["Venue", "$1,800"], ["Catering", "$1,450"], ["Costumes and decor", "$660"], ["Sound and DJ", "$350"]];
  const sent = t >= C.samChip + 0.15;
  const quoteIn = appear(t, C.samQuote, 16);
  return (
    <Sheet mark={mark} markT={t - 42} scroll={scroll}
      overlay={<>
        <div style={{ position: "absolute", left: 66, top: 300 }}><SeatChip text="Sam · Secretary" tone={K.mint} /></div>
        <TapRing t={t} t0={C.samChip} x={cx(150)} y={cy(400)} />
      </>}>
      <Question t={t} t0={C.samQ} text="What did we spend on Culture Night?" dim={t >= C.samFig} />
      <Slot t={t} read={C.samRead} answer={C.samFig} reading="Reading Treasury…">Culture Night cost <Em>$4,260</Em>.</Slot>
      {t >= C.samFig && (
        <div style={{ opacity: sent ? 0.4 : 1 }}>
          {lines.map(([k, v], i) => (
            <div key={k} style={{ display: "flex", padding: "6px 0", borderBottom: `1px solid ${K.line}`, fontFamily: F.ui, fontSize: 16, color: K.ink, opacity: t < C.samLines[i] ? 0 : 1, transform: `translateX(${(1 - easeOut(prog(t, C.samLines[i], 0.2))) * 12}px)` }}>
              <div style={{ flex: 1 }}>{k}</div><div style={{ fontFamily: F.mono, fontWeight: 600, fontSize: 15 }}>{v}</div>
            </div>
          ))}
        </div>
      )}
      <Footing t={t} t0={45.5} text="From Treasury" />
      {t >= 45.75 && !sent && (
        <div style={{ alignSelf: "flex-start", display: "flex", alignItems: "center", gap: 9, padding: "7px 13px 7px 7px", borderRadius: 12, border: `1.5px solid ${K.ink}`, background: K.card, fontFamily: F.ui, fontSize: 14.5, color: K.ink, ...appear(t, 45.75, 8) }}>
          <div style={{ width: 24, height: 24, borderRadius: 7, background: K.lilac, border: `1.2px solid ${K.ink}`, display: "grid", placeItems: "center", fontSize: 13, fontWeight: 700 }}>?</div>
          What would we change next year?
        </div>
      )}
      <Question t={t} t0={C.samChip + 0.15} text="What would we change next year?" dim={t >= C.samQuote} />
      {t >= C.samQuote && (
        <div style={{ opacity: quoteIn.opacity, transform: `${quoteIn.transform} rotate(1deg)`, marginTop: 6, position: "relative", background: K.butterSoft, border: `1.5px solid ${K.ink}`, borderRadius: 6, boxShadow: `3px 3px 0 ${K.ink}`, padding: "16px 18px 18px" }}>
          <div style={{ position: "absolute", left: 140, top: -9, width: 80, height: 18, background: "rgba(225,216,255,.85)", transform: "rotate(3deg)" }} />
          <div style={{ fontFamily: F.mono, fontWeight: 600, fontSize: 10.5, letterSpacing: "0.08em", color: K.muted }}>SUN, APR 18 · WRAP-UP MINUTES</div>
          <div style={{ fontFamily: F.ui, fontWeight: 600, fontSize: 21, lineHeight: 1.32, color: K.ink, marginTop: 9 }}>
            “Book the auditorium <Hi t={t} t0={C.samQuote + 0.5}>before Feb 1</Hi>. We paid a rush fee.”
          </div>
        </div>
      )}
    </Sheet>
  );
};
