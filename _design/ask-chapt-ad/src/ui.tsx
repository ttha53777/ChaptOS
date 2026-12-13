import React from "react";
import { K, F } from "./tokens";
import { clamp, lerp, prog, easeOut } from "./lib";

// ── paper ────────────────────────────────────────────────────────────────────
// Flat cream paper with a fixed (seeded) fibre grain. No gradients anywhere in
// this film (user call, 2026-11-28).
export const Paper: React.FC = () => (
  <div style={{ position: "absolute", inset: 0, background: K.paper }} />
);
export const Grain: React.FC = () => (
  <svg style={{ position: "absolute", inset: 0, pointerEvents: "none", mixBlendMode: "multiply", opacity: 0.11 }} width={1080} height={1920}>
    <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={7} stitchTiles="stitch" /><feColorMatrix values="0 0 0 0 0.15  0 0 0 0 0.13  0 0 0 0 0.1  0 0 0 0.55 0" /></filter>
    <rect width="100%" height="100%" filter="url(#grain)" />
  </svg>
);

// ── the ChaptOS logo (exact geometry from app/components/landing/SiteNav.tsx) ──
export const Logo: React.FC<{ size: number; tilt?: number }> = ({ size, tilt = -4 }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" style={{ display: "block", transform: `rotate(${tilt}deg)`, overflow: "visible" }}>
    <rect x="2.5" y="4.5" width="35" height="31" rx="9" fill={K.butter} stroke={K.ink} strokeWidth="2.4" />
    <path d="M12 21.5c2.2 3.4 5 5 8.4 5 3.2 0 5.9-1.5 8-4.6" fill="none" stroke={K.ink} strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="14.6" cy="16" r="1.9" fill={K.ink} />
    <circle cx="25.4" cy="16" r="1.9" fill={K.ink} />
  </svg>
);

// ── the lotus (stands in for the 🪷 emoji: a bundled drawing, not a system font) ─
export const Lotus: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={{ display: "block" }}>
    <path d="M12 4c2 2.5 2.6 5.8 0 10-2.6-4.2-2-7.5 0-10z" fill={K.rose} stroke={K.ink} strokeWidth={1.3} strokeLinejoin="round" />
    <path d="M4.5 9c3 .4 5.6 2.4 7.5 5.6-3.8.6-6.6-1.4-7.5-5.6zM19.5 9c-3 .4-5.6 2.4-7.5 5.6 3.8.6 6.6-1.4 7.5-5.6z" fill={K.roseSoft} stroke={K.ink} strokeWidth={1.3} strokeLinejoin="round" />
    <path d="M3 17.5c3 1.6 15 1.6 18 0" fill="none" stroke={K.mintInk} strokeWidth={1.4} strokeLinecap="round" />
  </svg>
);

// ── the talking tile (real geometry from app/components/chat/ChaptMark.tsx) ─────
export type MarkState = "idle" | "listening" | "thinking" | "answering" | "done";

/**
 * `t` = seconds since the state began (drives the nod / bubbles / pencil).
 * `morph` 0 → 1 turns the lilac talking tile into the butter ChaptOS mark:
 * the speech tail retracts and the tile squares up.
 */
export const Mark: React.FC<{ size: number; state: MarkState; t: number; morph?: number }> = ({ size, state, t, morph = 0 }) => {
  const m = clamp(morph);
  const fill = m < 0.5 ? K.lilac : K.butter;
  const tail = 1 - easeOut(m * 1.4);
  const nod = state === "listening" ? Math.sin(t * Math.PI * 1.6) * 4 : 0;
  const bodyH = lerp(27.5, 33, easeOut(m));
  const eyeR = state === "listening" ? 2.3 : 1.9;
  return (
    <svg width={size} height={size * 1.15} viewBox="0 -6 40 46" style={{ display: "block", overflow: "visible" }}>
      <g transform={`rotate(${nod} 20 20)`}>
        <path d={`M18.5 ${3.5 + bodyH - 0.5}l-7.2 ${6 * tail}v${-6.1 * tail}z`} fill={fill} stroke={K.ink} strokeWidth={2.2} strokeLinejoin="round" opacity={tail > 0.02 ? 1 : 0} />
        <rect x={2.5} y={3.5} width={35} height={bodyH} rx={9} fill={fill} stroke={K.ink} strokeWidth={2.2} />
        {state === "done" ? (
          <>
            <path d="M12.5 15.6q2.1-2.6 4.2 0" fill="none" stroke={K.ink} strokeWidth={2} strokeLinecap="round" />
            <path d="M23.3 15.6q2.1-2.6 4.2 0" fill="none" stroke={K.ink} strokeWidth={2} strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx={14.6} cy={14.6} r={eyeR} fill={K.ink} />
            <circle cx={25.4} cy={14.6} r={eyeR} fill={K.ink} />
          </>
        )}
        {state === "listening"
          ? <circle cx={20} cy={22} r={1.4} fill="none" stroke={K.ink} strokeWidth={1.8} />
          : <path d="M16.9 21.4q3.1 3.3 6.2 0" fill="none" stroke={K.ink} strokeWidth={2} strokeLinecap="round" />}
      </g>
      {state === "thinking" && [22.6, 27.3, 32].map((cx, i) => {
        const ph = (t * 2.4 - i * 0.28) % 1.2;
        const s = ph < 0 ? 0 : ph < 0.25 ? easeOut(ph / 0.25) : ph < 0.9 ? 1 : 1 - (ph - 0.9) / 0.3;
        return <circle key={i} cx={cx} cy={-1.3} r={1.35 * clamp(s)} fill={K.ink} />;
      })}
      {state === "answering" && (
        // the pencil writing: a cursive stroke drawn along the head's right side
        <path d="M24 31.5c1.6-1.8 2.4-.2 3.4-1.4s1.2-1.6 2.4-.4 1.8-.8 3-1" fill="none" stroke={K.lilacInk} strokeWidth={1.6} strokeLinecap="round"
          pathLength={1} strokeDasharray={1} strokeDashoffset={1 - clamp((t % 1.1) / 0.8)} />
      )}
    </svg>
  );
};

// ── chips, lines, highlighter ──────────────────────────────────────────────────
export const SeatChip: React.FC<{ text: string; tone?: string; style?: React.CSSProperties }> = ({ text, tone = K.card, style }) => (
  <div style={{
    display: "inline-flex", alignItems: "center", gap: 14, padding: "14px 24px",
    border: `2.5px solid ${K.ink}`, borderRadius: 999, background: tone, boxShadow: `4px 4px 0 ${K.ink}`,
    fontFamily: F.mono, fontWeight: 600, fontSize: 30, letterSpacing: "0.08em", textTransform: "uppercase", color: K.ink,
    whiteSpace: "nowrap", ...style,
  }}>{text}</div>
);

/** A kinetic line: Bricolage 800, stamps in (scale + settle) at t0. */
export const KLine: React.FC<{ t: number; t0: number; children: React.ReactNode; size?: number; style?: React.CSSProperties }> = ({ t, t0, children, size = 112, style }) => {
  if (t < t0) return null;
  const u = prog(t, t0, 0.18);
  const s = lerp(1.18, 1, easeOut(u));
  return (
    <div style={{
      fontFamily: F.display, fontWeight: 800, fontSize: size, letterSpacing: "-0.04em", lineHeight: 1.0, color: K.ink,
      transform: `scale(${s})`, transformOrigin: "left center", opacity: clamp(u * 3), ...style,
    }}>{children}</div>
  );
};

/** Butter highlighter swiped left → right behind a word. */
export const Hi: React.FC<{ t: number; t0: number; children: React.ReactNode; color?: string; dur?: number }> = ({ t, t0, children, color = K.butter, dur = 0.25 }) => {
  const u = easeOut(prog(t, t0, dur));
  return (
    <span style={{ position: "relative", display: "inline-block", whiteSpace: "nowrap" }}>
      <span style={{
        position: "absolute", left: "-0.08em", right: "-0.08em", top: "0.12em", bottom: "0.02em",
        background: color, borderRadius: "0.18em 0.32em 0.22em 0.4em", transform: `rotate(-0.7deg) scaleX(${u})`,
        transformOrigin: "left center", zIndex: 0,
      }} />
      <span style={{ position: "relative", zIndex: 1 }}>{children}</span>
    </span>
  );
};

/** Tap feedback: an ink ring that expands and fades (no glow). */
export const TapRing: React.FC<{ t: number; t0: number; x: number; y: number }> = ({ t, t0, x, y }) => {
  if (t < t0 || t > t0 + 0.45) return null;
  const u = prog(t, t0, 0.45);
  const r = lerp(18, 70, easeOut(u));
  return <div style={{ position: "absolute", left: x - r, top: y - r, width: r * 2, height: r * 2, borderRadius: "50%", border: `4px solid ${K.ink}`, opacity: 1 - u }} />;
};
