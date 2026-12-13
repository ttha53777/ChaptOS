// The world around the UI: faint background doodles drifting with parallax, and paper grain.
// Flat paper only — no gradients, no washes.
import React from "react";
import { C } from "../lib/theme";
import { noise1, rnd } from "../lib/motion";

const GLYPHS = [
  "M0 -14 C1 -5 5 -1 14 0 C5 1 1 5 0 14 C-1 5 -5 1 -14 0 C-5 -1 -1 -5 0 -14Z", // spark
  "M-16 0 q8 -12 16 0 t16 0", // squiggle
  "M-10 -10 L10 10 M10 -10 L-10 10", // cross
  "M0 0 m-9 0 a9 9 0 1 0 18 0 a9 9 0 1 0 -18 0", // ring
  "M-14 6 C-14 -6 -4 -10 0 -2 C4 -10 14 -6 14 6", // arch
];

export const Backdrop: React.FC<{ f: number }> = ({ f }) => (
  <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
    {Array.from({ length: 22 }, (_, i) => {
      const gx = rnd(77, i) * 1080, gy = rnd(78, i) * 1920;
      const depth = 0.35 + rnd(79, i) * 0.65;
      const x = gx + noise1(i, f * 0.004) * 30 * depth;
      const y = ((gy - f * 0.35 * depth) % 2000 + 2000) % 2000 - 40;
      const g = GLYPHS[i % GLYPHS.length];
      const filled = i % GLYPHS.length === 0;
      const col = [C.line2, C.peach, C.sky, C.lilac, C.mint][i % 5];
      return (
        <path key={i} d={g} transform={`translate(${x} ${y}) rotate(${noise1(i + 40, f * 0.006) * 30}) scale(${0.9 + depth * 0.8})`}
          fill={filled ? col : "none"} stroke={filled ? "none" : col} strokeWidth={3.5} strokeLinecap="round" opacity={0.75} />
      );
    })}
  </svg>
);

export const Grain: React.FC<{ f: number }> = ({ f }) => (
  <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, pointerEvents: "none", mixBlendMode: "multiply", opacity: 0.09 }}>
    <filter id="grain">
      <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves={2} seed={Math.floor(f / 2) % 9} stitchTiles="stitch" />
      <feColorMatrix type="matrix" values="0 0 0 0 0.15  0 0 0 0 0.13  0 0 0 0 0.1  0 0 0 0.9 0" />
    </filter>
    <rect width="100%" height="100%" filter="url(#grain)" />
  </svg>
);
