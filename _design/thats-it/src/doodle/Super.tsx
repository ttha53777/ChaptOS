// Film supers: big Bricolage lines whose words rise on springs (or shiver when scared),
// and leave by falling away. One thing to read at a time.
import React from "react";
import { C, F } from "../lib/theme";
import { E, noise1, prog, sp } from "../lib/motion";

export type Word = { t: string; at: number; shiver?: boolean; hi?: string; color?: string };

export const SuperLine: React.FC<{
  f: number; words: Word[]; x?: number; y: number; size: number; out?: number; outStyle?: "fall" | "lift"; align?: "center" | "left"; weight?: number;
}> = ({ f, words, x = 0, y, size, out, outStyle = "fall", align = "center", weight = 600 }) => {
  return (
    <div style={{ position: "absolute", left: 0, top: y, width: 1080, display: "flex", justifyContent: align === "center" ? "center" : "flex-start", paddingLeft: align === "left" ? x : 0,
      gap: size * 0.24, fontFamily: F.display, fontWeight: weight, fontSize: size, letterSpacing: "-0.04em", lineHeight: 1, color: C.ink, whiteSpace: "nowrap" }}>
      {words.map((w, i) => {
        const k = sp(f, w.at, { k: 210, d: 17 });
        let ty = (1 - k) * size * 0.7;
        let rot = (1 - k) * 6;
        let o = Math.min(1, k * 1.6);
        if (out !== undefined && f >= out + i * 3) {
          const q = E.inCubic(prog(f, out + i * 3, out + i * 3 + 22));
          if (outStyle === "fall") { ty += q * size * 2.2; rot += q * (i % 2 ? 24 : -18); }
          else { ty -= q * size * 0.8; }
          o *= 1 - q;
        }
        if (o <= 0.001) return <span key={i} style={{ opacity: 0 }}>{w.t}</span>;
        return (
          <span key={i} style={{ display: "inline-block", position: "relative", opacity: o, transform: `translateY(${ty}px) rotate(${rot}deg)`, color: w.color }}>
            {w.hi ? <HiMark f={f} at={w.at + 10} color={w.hi} /> : null}
            {w.shiver
              ? w.t.split("").map((ch, j) => (
                  <span key={j} style={{ display: "inline-block", transform: `translate(${noise1(j + 3, f * 1.6) * 3.2}px, ${noise1(j + 11, f * 1.9) * 3.2}px) rotate(${noise1(j + 21, f * 1.3) * 3}deg)` }}>{ch}</span>
                ))
              : w.t}
          </span>
        );
      })}
    </div>
  );
};

/** The product's highlighter (.hi): a rotated, unevenly-rounded butter swipe that grows from the left. */
export const HiMark: React.FC<{ f: number; at: number; color?: string }> = ({ f, at, color = C.butter }) => {
  const k = E.outCubic(prog(f, at, at + 16));
  return (
    <i style={{ position: "absolute", zIndex: -1, left: "-0.1em", right: "-0.1em", bottom: "0.02em", height: "0.48em", background: color, opacity: 0.9,
      borderRadius: "0.4em 0.55em 0.38em 0.6em", transform: `rotate(-1deg) scaleX(${k})`, transformOrigin: "left center" }} />
  );
};
