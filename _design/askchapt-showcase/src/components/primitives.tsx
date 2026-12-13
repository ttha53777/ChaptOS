import React from "react";
import { C, FONT } from "../config/theme";
import { clamp, eOut, lerp, prog } from "../lib/anim";

// ── icons (paths copied from app/components/chat/icons.tsx) ─────────────────
const base = (size: number, sw: number) => ({
  width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
  strokeWidth: sw, strokeLinecap: "round" as const, strokeLinejoin: "round" as const,
});
export const IcSend: React.FC<{ size: number }> = ({ size }) => <svg {...base(size, 2)}><path d="M12 19V5M12 5l-6 6M12 5l6 6" /></svg>;
export const IcMic: React.FC<{ size: number }> = ({ size }) => <svg {...base(size, 1.8)}><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0013 0M12 17.5V21" /></svg>;
export const IcLock: React.FC<{ size: number }> = ({ size }) => <svg {...base(size, 2)}><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 018 0v3" /></svg>;
export const IcFlag: React.FC<{ size: number }> = ({ size }) => <svg {...base(size, 2)}><path d="M5 21V4M5 4h11l-2 4 2 4H5" /></svg>;
export const IcChev: React.FC<{ size: number }> = ({ size }) => <svg {...base(size, 2)}><path d="M9 6l6 6-6 6" /></svg>;
export const IcUser: React.FC<{ size: number }> = ({ size }) => <svg {...base(size, 1.9)}><circle cx="12" cy="8" r="3.6" /><path d="M5 20c1.2-3.6 4-5.4 7-5.4s5.8 1.8 7 5.4" /></svg>;

/** A tick that draws itself in (pathLength 0 → 1 over `dur` from t0). */
export const DrawTick: React.FC<{ size: number; t: number; t0: number; dur?: number; sw?: number }> = ({ size, t, t0, dur = 0.22, sw = 2.6 }) => (
  <svg {...base(size, sw)}>
    <path d="M5 13l4 4L19 7" pathLength={1} strokeDasharray={1} strokeDashoffset={1 - eOut(prog(t, t0, dur))} />
  </svg>
);

/** A paper highlighter swipe behind a word (the `.verdict em::before` mark). */
export const Mark: React.FC<{ u: number; color?: string; children: React.ReactNode }> = ({ u, color = C.butter, children }) => (
  <span style={{ position: "relative", whiteSpace: "nowrap", zIndex: 0 }}>
    <span style={{
      position: "absolute", zIndex: -1, left: "-0.08em", right: "-0.08em", top: "0.16em", bottom: "0.02em",
      background: color, opacity: C.markOpacity, borderRadius: ".4em .55em .38em .6em",
      transform: `rotate(-0.6deg) scaleX(${clamp(u)})`, transformOrigin: "left center",
    }} />
    {children}
  </span>
);

// ── the talking tile (geometry from app/components/chat/ChaptMark.tsx) ──────
export type MarkState = "idle" | "thinking" | "answering" | "done";
export const ChaptMark: React.FC<{ size: number; state: MarkState; t: number }> = ({ size, state, t }) => {
  const nod = state === "thinking" ? Math.sin(t * Math.PI * 1.4) * 2.5 : 0;
  return (
    <svg width={size} height={size * 1.15} viewBox="0 -6 40 46" style={{ display: "block", overflow: "visible" }}>
      <g transform={`rotate(${nod} 20 20)`}>
        <path d="M18.5 30.5l-7.2 6v-6.1z" fill={C.lilac} stroke={C.ink} strokeWidth={2.2} strokeLinejoin="round" />
        <rect x={2.5} y={3.5} width={35} height={27.5} rx={9} fill={C.lilac} stroke={C.ink} strokeWidth={2.2} />
        {state === "done" ? (
          <>
            <path d="M12.5 15.6q2.1-2.6 4.2 0" fill="none" stroke={C.ink} strokeWidth={2} strokeLinecap="round" />
            <path d="M23.3 15.6q2.1-2.6 4.2 0" fill="none" stroke={C.ink} strokeWidth={2} strokeLinecap="round" />
          </>
        ) : (
          <>
            <circle cx={14.6} cy={14.6} r={1.9} fill={C.ink} />
            <circle cx={25.4} cy={14.6} r={1.9} fill={C.ink} />
          </>
        )}
        <path d="M16.9 21.4q3.1 3.3 6.2 0" fill="none" stroke={C.ink} strokeWidth={2} strokeLinecap="round" />
      </g>
      {state === "thinking" && [22.6, 27.3, 32].map((cx, i) => {
        const ph = (((t * 2.4 - i * 0.28) % 1.2) + 1.2) % 1.2;
        const s = ph < 0.25 ? eOut(ph / 0.25) : ph < 0.9 ? 1 : 1 - (ph - 0.9) / 0.3;
        return <circle key={i} cx={cx} cy={-2.2} r={1.35 * clamp(s)} fill={C.ink} />;
      })}
      {state === "answering" && (
        <path d="M24 33.5c1.6-1.8 2.4-.2 3.4-1.4s1.2-1.6 2.4-.4 1.8-.8 3-1" fill="none" stroke={C.lilacInk} strokeWidth={1.6} strokeLinecap="round"
          pathLength={1} strokeDasharray={1} strokeDashoffset={1 - clamp((t % 1.1) / 0.8)} />
      )}
    </svg>
  );
};

/** The indeterminate arc spinner of the working line (`.wl-ic .arc`). Rotates with time. */
export const Arc: React.FC<{ size: number; t: number; color: string }> = ({ size, t, color }) => (
  <div style={{
    width: size, height: size, borderRadius: "50%", border: `3px solid ${color}`, borderTopColor: "transparent",
    transform: `rotate(${(t / 0.8) * 360}deg)`, boxSizing: "border-box",
  }} />
);

/** A sweep of light across a chip while its tool runs (`.wl-chip.reading::before`). */
export const Sweep: React.FC<{ t: number; color?: string }> = ({ t, color = C.lilac }) => {
  const u = (t % 1.25) / 1.25;
  const s = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; // ease-in-out per pass
  return (
    <div style={{
      position: "absolute", inset: 0, width: "60%", opacity: 0.75,
      background: `linear-gradient(90deg, transparent, ${C.lilacSoft} 30%, ${color} 50%, ${C.lilacSoft} 70%, transparent)`,
      transform: `translateX(${lerp(-100, 180, s)}%)`,
    }} />
  );
};

/** Skeleton shimmer bar (`.wl-skel`). */
export const SkelBar: React.FC<{ w: string; t: number; h?: number }> = ({ w, t, h = 34 }) => (
  <div style={{ width: w, height: h, borderRadius: 14, background: C.card3, position: "relative", overflow: "hidden" }}>
    <div style={{
      position: "absolute", inset: 0,
      background: "linear-gradient(90deg, transparent, rgba(255,252,246,.75), transparent)",
      transform: `translateX(${lerp(-100, 100, (t % 1.3) / 1.3)}%)`,
    }} />
  </div>
);

export const mono = (size: number, extra: React.CSSProperties = {}): React.CSSProperties => ({
  fontFamily: FONT.mono, fontSize: size, fontWeight: 600, letterSpacing: "0.1em", textTransform: "uppercase", ...extra,
});
