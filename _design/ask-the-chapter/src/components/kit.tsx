import React from "react";
import { evolvePath, getLength, getPointAtLength } from "@remotion/paths";
import { C, F } from "../lib/theme";
import { E, caretOn, clamp, lerp, mixColor, prog, settle } from "../lib/motion";
import { typedAt } from "../lib/timeline.js";

type Key = { f: number; ch: string };

export const Abs: React.FC<{ x?: number; y?: number; style?: React.CSSProperties; children?: React.ReactNode }> = ({ x = 0, y = 0, style, children }) => (
  <div style={{ position: "absolute", left: x, top: y, ...style }}>{children}</div>
);

export const Layer: React.FC<{ style?: React.CSSProperties; children?: React.ReactNode }> = ({ style, children }) => (
  <div style={{ position: "absolute", inset: 0, ...style }}>{children}</div>
);

/* ---------- typing ---------- */
export const Caret: React.FC<{ on: boolean; color?: string }> = ({ on, color = C.ink }) => (
  <span style={{ display: "inline-block", width: "0.065em", height: "1.08em", background: color, verticalAlign: "-0.17em", marginLeft: "0.05em", opacity: on ? 1 : 0 }} />
);

export const lastTyped = (keys: Key[], f: number) => {
  let l: number | null = null;
  for (const k of keys) { if (k.f <= f) l = k.f; else break; }
  return l;
};

/** Text as typed by frame f. caret: "typing" shows it only while keys land, "blink" keeps blinking after. */
export const Typed: React.FC<{ keys: Key[]; f: number; caret?: "typing" | "blink" | "none"; caretUntil?: number; color?: string }> = ({ keys, f, caret = "typing", caretUntil, color }) => {
  const s = typedAt(keys, f);
  const lk = lastTyped(keys, f);
  const started = f >= keys[0].f - 20;
  const done = f > keys[keys.length - 1].f + 18;
  let on = false;
  if (caret !== "none" && started && (caretUntil === undefined || f < caretUntil)) {
    if (caret === "typing") on = !done && caretOn(f, lk);
    else on = caretOn(f, lk);
  }
  return (
    <span style={{ whiteSpace: "pre" }}>
      {s}
      {caret !== "none" && <Caret on={on} color={color} />}
    </span>
  );
};

/* ---------- words rising into a clip ---------- */
export const Rise: React.FC<{ f: number; start: number; dur?: number; children: React.ReactNode; style?: React.CSSProperties }> = ({ f, start, dur = 18, children, style }) => {
  const p = E.outQuint(prog(f, start, start + dur));
  return (
    <span style={{ display: "inline-block", overflow: "hidden", verticalAlign: "bottom", padding: "0.06em 0.03em 0.16em", margin: "-0.06em -0.03em -0.16em", ...style }}>
      <span style={{ display: "inline-block", transform: `translateY(${(1 - p) * 115}%)` }}>{children}</span>
    </span>
  );
};

/** A sentence that rises word by word. Wrap the emphasised span in *stars*; it gets the lilac highlighter. */
export const Verdict: React.FC<{ text: string; f: number; start: number; stagger?: number; hlAt?: number; hlColor?: string; ulAt?: number }> = ({ text, f, start, stagger = 4, hlAt, hlColor = C.lil, ulAt }) => {
  const parts: { w: string; em: boolean }[] = [];
  let em = false;
  text.split(/(\*)/).forEach((seg) => {
    if (seg === "*") { em = !em; return; }
    seg.split(/(\s+)/).forEach((w) => { if (w.trim()) parts.push({ w, em }); });
  });
  // group consecutive emphasised words so one highlighter spans them
  const groups: { words: string[]; em: boolean; idx: number }[] = [];
  parts.forEach((p, i) => {
    const g = groups[groups.length - 1];
    if (g && g.em && p.em) g.words.push(p.w);
    else groups.push({ words: [p.w], em: p.em, idx: i });
  });
  return (
    <span>
      {groups.map((g, gi) => {
        const words = g.words.map((w, wi) => (
          <React.Fragment key={wi}>
            <Rise f={f} start={start + (g.idx + wi) * stagger}>{w}</Rise>
            {wi < g.words.length - 1 ? " " : ""}
          </React.Fragment>
        ));
        const next = groups[gi + 1];
        const sep = next && !/^[.,!?;:]/.test(next.words[0]) ? " " : "";
        if (!g.em) return <React.Fragment key={gi}>{words}{sep}</React.Fragment>;
        const h = hlAt !== undefined ? E.inOutCubic(prog(f, hlAt, hlAt + 16)) : 0;
        const u = ulAt !== undefined ? prog(f, ulAt, ulAt + 18) : 0;
        return (
          <React.Fragment key={gi}>
            <span style={{ position: "relative", display: "inline-block", whiteSpace: "nowrap" }}>
              {hlAt !== undefined && (
                <span style={{ position: "absolute", left: "-0.1em", right: "-0.1em", top: "0.14em", bottom: "0.02em", background: hlColor, borderRadius: "0.3em 0.16em 0.34em 0.14em", transform: `rotate(-1.3deg) scaleX(${h})`, transformOrigin: "0 50%", zIndex: 0 }} />
              )}
              <span style={{ position: "relative", zIndex: 1 }}>{words}</span>
              {ulAt !== undefined && u > 0 && (
                <svg viewBox="0 0 300 30" preserveAspectRatio="none" style={{ position: "absolute", left: "-2%", width: "104%", top: "88%", height: "0.3em", overflow: "visible" }}>
                  <path d="M6 18 C 60 9, 110 25, 160 15 S 250 9, 294 16" fill="none" stroke={C.lilInk} strokeWidth={7} strokeLinecap="round" vectorEffect="non-scaling-stroke" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - E.inOutSine(u)} />
                </svg>
              )}
            </span>
            {sep}
          </React.Fragment>
        );
      })}
    </span>
  );
};

/* ---------- the pencil ---------- */
export const PENCIL_SPEED = 40; // px per frame along the path
export const strokeFrames = (d: string, speed = PENCIL_SPEED) => Math.max(6, Math.ceil(getLength(d) / speed));

const PencilGlyph: React.FC<{ x: number; y: number; angle: number; s?: number; op?: number }> = ({ x, y, angle, s = 1, op = 1 }) => (
  <g transform={`translate(${x} ${y}) rotate(${angle}) scale(${s})`} opacity={op}>
    <g transform="rotate(-38)">
      <path d="M0 0 L16 -7 L16 7 Z" fill="#F3E2C2" stroke={C.ink} strokeWidth={3} strokeLinejoin="round" />
      <path d="M0 0 L5.5 -2.4 L5.5 2.4 Z" fill={C.ink} />
      <rect x={16} y={-7} width={52} height={14} fill={C.lil} stroke={C.ink} strokeWidth={3} strokeLinejoin="round" />
      <rect x={68} y={-7} width={11} height={14} rx={2} fill={C.rose} stroke={C.ink} strokeWidth={3} strokeLinejoin="round" />
    </g>
  </g>
);

/** A path that draws itself at hand speed, with the pencil riding its tip. Coordinates are frame pixels. */
export const Stroke: React.FC<{ d: string; f: number; start: number; color?: string; width?: number; speed?: number; pencil?: boolean; ease?: (x: number) => number }> = ({ d, f, start, color = C.lilInk, width = 6, speed, pencil = true, ease = E.inOutSine }) => {
  const dur = strokeFrames(d, speed);
  const raw = prog(f, start, start + dur);
  if (f < start) return null;
  const p = ease(raw);
  const ev = evolvePath(Math.max(0.0001, p), d);
  const len = getLength(d);
  let tip = null as React.ReactNode;
  if (pencil && raw > 0 && f < start + dur + 8) {
    const pt = getPointAtLength(d, len * p) ?? { x: 0, y: 0 };
    const lift = prog(f, start + dur, start + dur + 8);
    const enter = prog(f, start - 1, start + 4);
    tip = <PencilGlyph x={pt.x + lift * 30} y={pt.y - lift * 40} angle={0} s={lerp(0.6, 1, E.outCubic(enter)) * (1 - lift * 0.4)} op={1 - lift} />;
  }
  return (
    <g>
      <path d={d} fill="none" stroke={color} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={ev.strokeDasharray} strokeDashoffset={ev.strokeDashoffset} />
      {tip}
    </g>
  );
};

export const Svg: React.FC<{ children: React.ReactNode; style?: React.CSSProperties }> = ({ children, style }) => (
  <svg viewBox="0 0 1920 1080" width={1920} height={1080} style={{ position: "absolute", inset: 0, overflow: "visible", pointerEvents: "none", ...style }}>{children}</svg>
);

/* ---------- the talking tile ---------- */
export type MarkFace = "idle" | "think" | "happy";
/**
 * morph 0 = the Ask Chapt talking tile (lilac, speech tail); 1 = the ChaptOS smile tile (butter, no tail).
 * face swaps instantly (a blink hides it), never cross-fades.
 */
export const Mark: React.FC<{ size: number; face?: MarkFace; f?: number; morph?: number; brandFace?: boolean; squint?: number; style?: React.CSSProperties }> = ({ size, face = "idle", f = 0, morph = 0, brandFace, squint = 1, style }) => {
  const m = clamp(morph);
  const fill = mixColor(C.lil, C.but, m);
  const sw = lerp(1.9, 2.4, m);
  const brand = brandFace ?? m > 0.5;
  const thinkOn = face === "think";
  const bub = (i: number) => (thinkOn ? 0.35 + 0.65 * Math.max(0, Math.sin(((f / 60) * Math.PI * 2) / 1.2 - i * 0.9)) : 0);
  return (
    <svg viewBox="0 -4 40 44" width={size * (40 / 44)} height={size} style={{ overflow: "visible", ...style }}>
      <path d="M19.5 28 L11.3 37 V28 Z" fill={fill} stroke={C.ink} strokeWidth={sw} strokeLinejoin="round" style={{ transformBox: "fill-box", transformOrigin: "50% 0", transform: `scaleY(${1 - m})` }} opacity={m > 0.98 ? 0 : 1} />
      <rect x={2.5} y={lerp(3.5, 4.5, m)} width={35} height={lerp(27.5, 31, m)} rx={9} fill={fill} stroke={C.ink} strokeWidth={sw} />
      {brand ? (
        <g>
          <g style={{ transformBox: "fill-box", transformOrigin: "50% 50%", transform: `scaleY(${squint})` }}>
            <circle cx={14.6} cy={16} r={1.9} fill={C.ink} />
            <circle cx={25.4} cy={16} r={1.9} fill={C.ink} />
          </g>
          <path d="M12 21.5c2.2 3.4 5 5 8.4 5 3.2 0 5.9-1.5 8-4.6" fill="none" stroke={C.ink} strokeWidth={sw} strokeLinecap="round" />
        </g>
      ) : face === "happy" ? (
        <g>
          <path d="M12.5 15.6q2.1-2.6 4.2 0M23.3 15.6q2.1-2.6 4.2 0" fill="none" stroke={C.ink} strokeWidth={sw} strokeLinecap="round" style={{ transformBox: "fill-box", transformOrigin: "50% 50%", transform: `scaleY(${squint})` }} />
          <path d="M16.9 21.4q3.1 3.3 6.2 0" fill="none" stroke={C.ink} strokeWidth={sw} strokeLinecap="round" />
        </g>
      ) : face === "think" ? (
        <g>
          <circle cx={15.6} cy={13.4} r={1.9} fill={C.ink} />
          <circle cx={26.4} cy={13.4} r={1.9} fill={C.ink} />
          <path d="M18.2 22.4h3.6" fill="none" stroke={C.ink} strokeWidth={sw} strokeLinecap="round" />
          {[0, 1, 2].map((i) => (
            <circle key={i} cx={22.6 + i * 4.7} cy={-1.3 - bub(i) * 1.2} r={1.35} fill={C.lilInk} opacity={0.3 + bub(i) * 0.7} />
          ))}
        </g>
      ) : (
        <g>
          <g style={{ transformBox: "fill-box", transformOrigin: "50% 50%", transform: `scaleY(${squint})` }}>
            <circle cx={14.6} cy={14.6} r={1.9} fill={C.ink} />
            <circle cx={25.4} cy={14.6} r={1.9} fill={C.ink} />
          </g>
          <path d="M16.9 21.4q3.1 3.3 6.2 0" fill="none" stroke={C.ink} strokeWidth={sw} strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
};

/* ---------- interface pieces ---------- */
export const QCard: React.FC<{ fs?: number; children: React.ReactNode; fill?: number; shadow?: string; press?: number }> = ({ fs = 42, children, fill = 1, shadow = C.sky, press = 0 }) => (
  <div
    style={{
      display: "inline-block",
      fontFamily: F.ui,
      fontSize: fs,
      color: C.ink,
      letterSpacing: "-0.01em",
      whiteSpace: "nowrap",
      padding: "18px 30px",
      borderRadius: "34px 34px 10px 34px",
      background: `rgba(255,255,255,${fill})`,
      border: `3px solid rgba(38,33,27,${fill})`,
      boxShadow: `${7 * fill * (1 - press * 0.7)}px ${7 * fill * (1 - press * 0.7)}px 0 ${shadow}`,
      transform: `translate(${press * 5}px, ${press * 5}px)`,
    }}
  >
    {children}
  </div>
);

/** Source chip: dashed while reading, mint with a check once read. */
export const Chip: React.FC<{ label: string; f: number; start: number; readAt: number }> = ({ label, f, start, readAt }) => {
  const a = settle(f, start, 220, 20);
  const read = f >= readAt;
  const pop = read ? 1 + 0.08 * Math.sin(Math.PI * prog(f, readAt, readAt + 8)) : 1;
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 8,
        fontFamily: F.mono,
        fontWeight: 500,
        fontSize: 25,
        letterSpacing: "0.02em",
        padding: "8px 20px",
        borderRadius: 999,
        border: read ? `2px solid ${C.mint}` : `2px dashed ${C.faint}`,
        background: read ? C.mintS : "#fff",
        color: read ? C.mintInk : C.mut,
        transform: `translateY(${(1 - a) * 18}px) scale(${a * pop})`,
        opacity: f < start ? 0 : 1,
      }}
    >
      <span style={{ width: read ? "auto" : 0, overflow: "hidden" }}>✓</span>
      {label}
    </span>
  );
};

export const Mono: React.FC<{ children: React.ReactNode; size?: number; color?: string; track?: number; style?: React.CSSProperties }> = ({ children, size = 20, color = C.mut, track = 0.1, style }) => (
  <span style={{ fontFamily: F.mono, fontWeight: 500, fontSize: size, letterSpacing: `${track}em`, color, ...style }}>{children}</span>
);

export const Stamp: React.FC<{ text: string; f: number; start: number; fs?: number; color?: string; rot?: number }> = ({ text, f, start, fs = 50, color = C.mintInk, rot = -8 }) => {
  if (f < start) return null;
  const p = E.outQuart(prog(f, start, start + 9));
  const s = lerp(1.9, 1, p);
  return (
    <div
      style={{
        display: "inline-block",
        fontFamily: F.display,
        fontWeight: 700,
        letterSpacing: "0.06em",
        fontSize: fs,
        color,
        border: `6px solid ${color}`,
        borderRadius: 14,
        padding: "6px 22px",
        background: "rgba(255,255,255,0.82)",
        transform: `rotate(${rot}deg) scale(${s})`,
        opacity: clamp(p * 1.6),
      }}
    >
      {text}
    </div>
  );
};

/** Pointer: ink outline, white fill. press 0..1 shrinks it. */
export const Pointer: React.FC<{ x: number; y: number; press?: number; op?: number }> = ({ x, y, press = 0, op = 1 }) => (
  <svg width={60} height={70} viewBox="-4 -4 40 46" style={{ position: "absolute", left: x, top: y, overflow: "visible", opacity: op, transform: `scale(${1 - press * 0.12})`, transformOrigin: "0 0" }}>
    <path d="M0 0 L0 33 L8.5 25.5 L14.5 38.5 L20.5 35.8 L14.6 23 L25.5 22.5 Z" fill="#fff" stroke={C.ink} strokeWidth={3} strokeLinejoin="round" />
  </svg>
);

/** The draft card: assembles row by row from `start`. */
export const DraftCard: React.FC<{
  f: number; start: number; width: number; kicker: string; title: string; rows: [string, string][];
  perm?: string; action: string; press?: number; shadow?: string; kickerColor?: string; minHeight?: number;
}> = ({ f, start, width, kicker, title, rows, perm, action, press = 0, shadow = C.but, kickerColor = C.butInk, minHeight }) => {
  const a = settle(f, start, 150, 19);
  const row = (i: number) => E.outQuint(prog(f, start + 8 + i * 6, start + 26 + i * 6));
  const n = rows.length;
  return (
    <div
      style={{
        width,
        background: "#fff",
        border: `3px solid ${C.ink}`,
        borderRadius: 28,
        boxShadow: `${11 * a}px ${11 * a}px 0 ${shadow}`,
        padding: "30px 36px",
        display: "flex",
        flexDirection: "column",
        minHeight,
        gap: 16,
        transform: `translateY(${(1 - a) * 40}px) scale(${0.94 + 0.06 * a})`,
        transformOrigin: "50% 100%",
        opacity: f < start ? 0 : clamp(a * 3),
      }}
    >
      <div><Rise f={f} start={start + 4}><Mono size={19} color={kickerColor}>{kicker}</Mono></Rise></div>
      <div style={{ fontFamily: F.display, fontWeight: 600, fontSize: 50, letterSpacing: "-0.025em", lineHeight: 1, color: C.ink }}>
        <Rise f={f} start={start + 6}>{title}</Rise>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "auto 1fr", gap: "12px 30px", borderTop: `2px dashed ${C.line}`, paddingTop: 18, alignItems: "baseline" }}>
        {rows.map(([k, v], i) => (
          <React.Fragment key={k}>
            <span style={{ opacity: row(i), transform: `translateY(${(1 - row(i)) * 14}px)` }}><Mono size={18}>{k}</Mono></span>
            <span style={{ fontFamily: F.ui, fontSize: 31, color: C.ink, opacity: row(i), transform: `translateY(${(1 - row(i)) * 14}px)`, display: "inline-block" }}>{v}</span>
          </React.Fragment>
        ))}
      </div>
      {perm && (
        <div style={{ opacity: row(n), transform: `translateY(${(1 - row(n)) * 14}px)` }}>
          <Mono size={22} color={C.mintInk} track={0.02}>✓ {perm}</Mono>
        </div>
      )}
      <div style={{ display: "flex", justifyContent: "flex-end", gap: 14, marginTop: "auto", paddingTop: 6, opacity: row(n + 1), transform: `translateY(${(1 - row(n + 1)) * 14}px)` }}>
        <span style={{ fontFamily: F.ui, fontWeight: 500, fontSize: 26, padding: "12px 28px", borderRadius: 16, border: `2.5px solid ${C.ink}`, color: C.ink }}>Edit</span>
        <span style={{ fontFamily: F.ui, fontWeight: 500, fontSize: 26, padding: "12px 28px", borderRadius: 16, border: `2.5px solid ${C.ink}`, background: C.ink, color: "#fff", transform: `translateY(${press * 3}px) scale(${1 - press * 0.04})`, display: "inline-block" }}>{action}</span>
      </div>
    </div>
  );
};
