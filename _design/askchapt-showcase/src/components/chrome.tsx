import React from "react";
import { C, COMPOSER, FONT, SHEET } from "../config/theme";
import { caretOn, clamp, eSpring, lerp, prog } from "../lib/anim";
import { ChaptMark, IcMic, IcSend, type MarkState } from "./primitives";

// ── the composer (`.cs-dock .composer`, paper) ──────────────────────────────
export const Composer: React.FC<{
  width: number;
  text: string;
  placeholder: string;
  t: number;
  focused: boolean;
  /** Show the blinking caret. */
  caret: boolean;
  /** 0..1 press on the send button. */
  press?: number;
  /** Override the height (used by the collapse morph). */
  height?: number;
  /** 0..1 how much of the inner UI is visible (the collapse morph fades it in). */
  inner?: number;
  caretPeriod?: number;
  style?: React.CSSProperties;
}> = ({ width, text, placeholder, t, focused, caret, press = 0, height, inner = 1, caretPeriod = 1.0, style }) => {
  const has = text.length > 0;
  const send = COMPOSER.send;
  return (
    <div style={{
      width, height: height ?? undefined, minHeight: height ?? COMPOSER.h, boxSizing: "border-box",
      display: "flex", alignItems: "flex-end", gap: 18, padding: `${(COMPOSER.h - send) / 2}px ${(COMPOSER.h - send) / 2}px ${(COMPOSER.h - send) / 2}px ${COMPOSER.padL}px`,
      borderRadius: COMPOSER.radius, background: C.paper2, border: `3px solid ${focused ? C.ink : C.lineMed}`,
      boxShadow: focused ? `5px 5px 0 ${C.lilac}` : "none", ...style,
    }}>
      <div style={{
        flex: 1, minWidth: 0, alignSelf: "center", fontFamily: FONT.sans, fontSize: COMPOSER.text, lineHeight: 1.32, letterSpacing: "-0.012em",
        color: has ? C.ink : C.faint, opacity: inner, padding: "4px 0",
      }}>
        {has ? text : null}
        {caret && caretOn(t, caretPeriod) && (
          <span style={{ display: "inline-block", width: 3.5, height: COMPOSER.text * 1.12, background: C.ink, verticalAlign: "-0.2em", marginLeft: has ? 2 : 0, marginRight: has ? 0 : 6 }} />
        )}
        {!has && placeholder}
      </div>
      <div style={{ width: send, height: send, display: "grid", placeItems: "center", color: C.muted, flex: "none", opacity: inner }}>
        <IcMic size={40} />
      </div>
      <div style={{
        width: send, height: send, borderRadius: 24, flex: "none", display: "grid", placeItems: "center", opacity: inner,
        background: has ? C.ink : C.card3, color: has ? C.paper : C.muted, transform: `scale(${1 - 0.1 * press})`,
      }}>
        <IcSend size={40} />
      </div>
    </div>
  );
};

// ── the sheet (`.cs-spot`, paper): card + header bar ────────────────────────
export const SheetFrame: React.FC<{ mark: MarkState; t: number; children?: React.ReactNode; style?: React.CSSProperties; title?: string }> = ({ mark, t, children, style, title = "Ask Chapt" }) => (
  <div style={{
    position: "absolute", left: 0, top: 0, width: SHEET.w, height: SHEET.h, boxSizing: "border-box", overflow: "hidden",
    background: C.card, border: `${SHEET.border}px solid ${C.ink}`, borderRadius: SHEET.radius, boxShadow: `${SHEET.shadow}px ${SHEET.shadow}px 0 ${C.lilac}`,
    ...style,
  }}>
    <div style={{ height: SHEET.barH, display: "flex", alignItems: "center", gap: 20, padding: "0 36px", borderBottom: `3px solid ${C.line}` }}>
      <svg width={44} height={44} viewBox="0 0 24 24" fill="none" stroke={C.muted} strokeWidth={1.9} strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
      <div style={{ width: 62, marginTop: -4 }}><ChaptMark size={62} state={mark} t={t} /></div>
      <span style={{ fontFamily: FONT.serif, fontWeight: 600, fontSize: 38, letterSpacing: "-0.015em", color: C.ink }}>{title}</span>
    </div>
    {children}
  </div>
);

/** Thread viewport inside the sheet: clips, with a soft fade where content scrolls off the top. */
export const VIEWPORT = { top: SHEET.barH + 30, bottom: COMPOSER.top - 24 };

/** Asker-chip slot over the composer: springs in, crossfades between askers. */
export const ChipSlot: React.FC<{ t: number; t0: number; out: number; children: React.ReactNode; bottom: number; left?: number }> = ({ t, t0, out, children, bottom, left = SHEET.padX + 6 }) => {
  if (t < t0 || t > out + 0.4) return null;
  const u = eSpring(prog(t, t0, 0.4));
  const o = clamp(prog(t, t0, 0.15)) * (1 - clamp(prog(t, out, 0.22)));
  const up = clamp(prog(t, out, 0.3));
  return (
    <div style={{ position: "absolute", left, bottom, opacity: o, whiteSpace: "nowrap", transform: `translateY(${(1 - u) * 26 - up * 40}px) scale(${lerp(0.94, 1, u)})`, transformOrigin: "left bottom" }}>
      {children}
    </div>
  );
};
