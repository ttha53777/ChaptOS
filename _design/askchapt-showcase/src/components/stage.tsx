import React from "react";
import { AbsoluteFill, interpolateColors } from "remotion";
import { C, FRAME } from "../config/theme";
import { HUE_KEYS } from "../config/timing";
import { clamp, eInOut, prog } from "../lib/anim";

// ── the warm light background: slow-drifting paper-palette gradients ───────
type Mood = ReturnType<typeof HUE_KEYS>[number]["mood"];
const MOODS: Record<Mood, [string, string, string, string]> = {
  //            blob A       blob B       blob C       base wash
  night: [C.butter, C.peach, C.rose, C.paper],
  jordan: [C.peach, C.butter, C.rose, "#FFF8EE"],
  alex: [C.lilac, C.sky, C.rose, "#FBF8FF"],
  sam: [C.sky, C.mint, C.lilac, "#F6FAFF"],
  taylor: [C.mint, C.butter, C.peach, "#F7FCF5"],
  reveal: [C.butter, C.peach, C.rose, "#FFF7E8"],
};

/** Any CSS colour that interpolateColors gives back (hex or rgb/rgba), at a new alpha. */
function alpha(c: string, a: number) {
  if (c.startsWith("#")) {
    const n = parseInt(c.slice(1, 7), 16);
    return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
  }
  const m = c.match(/[\d.]+/g) ?? ["0", "0", "0"];
  return `rgba(${m[0]},${m[1]},${m[2]},${a})`;
}

function moodColors(t: number) {
  const keys = HUE_KEYS();
  let i = 0;
  while (i + 1 < keys.length && keys[i + 1].t <= t) i++;
  const cur = MOODS[keys[i].mood];
  const prev = i > 0 ? MOODS[keys[i - 1].mood] : cur;
  const u = eInOut(prog(t, keys[i].t - 0.1, 0.8)); // drift into the new hue over ~0.8s
  return cur.map((c, k) => interpolateColors(u, [0, 1], [prev[k], c]));
}

export const WarmBackground: React.FC<{ t: number; intensity?: number }> = ({ t, intensity = 1 }) => {
  const [a, b, c, wash] = moodColors(t);
  // Three big soft radial blobs on slow Lissajous paths (periods 17–29s).
  const blob = (color: string, x: number, y: number, r: number, op: number): React.CSSProperties => ({
    position: "absolute", left: x - r, top: y - r, width: r * 2, height: r * 2,
    background: `radial-gradient(circle at 50% 50%, ${alpha(color, 1)} 0%, ${alpha(color, 0.55)} 30%, ${alpha(color, 0)} 70%)`, opacity: op * intensity,
  });
  return (
    <AbsoluteFill style={{ background: wash }}>
      <div style={blob(a, 160 + Math.sin(t / 2.9) * 160, 360 + Math.cos(t / 3.7) * 180, 1050, 0.7)} />
      <div style={blob(b, 960 + Math.cos(t / 3.3) * 170, 1180 + Math.sin(t / 4.1) * 200, 1150, 0.6)} />
      <div style={blob(c, 560 + Math.sin(t / 4.6) * 240, 1820 + Math.cos(t / 2.7) * 140, 900, 0.45)} />
      <div style={blob("#FFFFFF", 500 + Math.sin(t / 5.3) * 60, 860, 820, 0.7)} />
      <Grain />
    </AbsoluteFill>
  );
};

/** A fixed film grain. It stops the soft gradients banding in h264. */
export const Grain: React.FC<{ opacity?: number }> = ({ opacity = 0.06 }) => (
  <svg style={{ position: "absolute", inset: 0, mixBlendMode: "multiply", opacity }} width={FRAME.W} height={FRAME.H}>
    <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={11} stitchTiles="stitch" /><feColorMatrix values="0 0 0 0 0.16  0 0 0 0 0.13  0 0 0 0 0.1  0 0 0 0.7 0" /></filter>
    <rect width="100%" height="100%" filter="url(#grain)" />
  </svg>
);

/** Depth of field: the edges of frame go soft. */
export const EdgeBlur: React.FC<{ amount: number; cx?: number; cy?: number }> = ({ amount, cx = 47, cy = 52 }) => {
  if (amount <= 0.01) return null;
  const mask = `radial-gradient(ellipse 62% 54% at ${cx}% ${cy}%, transparent 58%, black 100%)`;
  return (
    <AbsoluteFill style={{
      backdropFilter: `blur(${amount}px)`, WebkitBackdropFilter: `blur(${amount}px)`,
      maskImage: mask, WebkitMaskImage: mask, pointerEvents: "none",
    }} />
  );
};

export const Vignette: React.FC<{ strength: number; color?: string }> = ({ strength, color = "0,0,0" }) => (
  <AbsoluteFill style={{ background: `radial-gradient(ellipse 75% 65% at 50% 48%, rgba(${color},0) 45%, rgba(${color},${clamp(strength)}) 100%)`, pointerEvents: "none" }} />
);
