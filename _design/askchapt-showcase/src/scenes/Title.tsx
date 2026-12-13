import React from "react";
import { AbsoluteFill } from "remotion";
import { TITLE_LINE, TITLE_MARK, TITLE_MEET } from "../config/content";
import { C, FONT } from "../config/theme";
import { TITLE } from "../config/timing";
import { clamp, eInOut, eOut, eSpring, lerp, prog, springAt } from "../lib/anim";
import { ChaptMark, Mark } from "../components/primitives";
import { HERO } from "./Collapse";

// 2. TITLE CARD: kinetic type, word by word, then "Meet Ask Chapt."
// The warm background is drawn by the film underneath.

const SIZE = 92;

export const Title: React.FC<{ t: number }> = ({ t }) => {
  const words = TITLE_LINE.split(" ");
  // three lines: "You didn't join" / "your org to be its" / "search engine."
  // (two lines wrapped "org" onto its own line at this size)
  const lines = [words.slice(0, 3), words.slice(3, 8), words.slice(8)];
  const out = prog(t, TITLE.lineOut, 0.32);
  const clear = eInOut(prog(t, TITLE.clear, 0.2));
  const meetU = springAt(t, TITLE.meetIn, { damping: 15, stiffness: 170 });
  const tileU = springAt(t, TITLE.meetIn - 0.04, { damping: 10, stiffness: 210 });
  let w = 0;
  return (
    <AbsoluteFill>
      {/* the line */}
      {t < TITLE.lineOut + 0.45 && (
        <div style={{ position: "absolute", left: 40, width: 920, top: 500, textAlign: "center" }}>
          {lines.map((ln, li) => (
            <div key={li} style={{ fontFamily: FONT.serif, fontWeight: 600, fontSize: SIZE, lineHeight: 1.14, letterSpacing: "-0.035em", color: C.ink }}>
              {ln.map((word, i) => {
                const k = w++;
                const t0 = TITLE.wordsStart + k * TITLE.wordStagger;
                const u = eSpring(prog(t, t0, 0.42));
                const o = clamp(prog(t, t0, 0.16));
                const ou = eOut(clamp((out - k * 0.035) / 0.6)); // leave in the same order, lifted and blurred
                const marked = TITLE_MARK.includes(word);
                const body = marked ? <Mark u={eOut(prog(t, TITLE.markAt + (word === TITLE_MARK[1] ? 0.08 : 0), 0.3))}>{word}</Mark> : word;
                return (
                  <React.Fragment key={i}>
                    <span style={{
                      display: "inline-block", opacity: o * (1 - ou), transform: `translateY(${(1 - u) * 46 - ou * 40}px)`,
                      filter: `blur(${(1 - o) * 10 + ou * 10}px)`,
                    }}>{body}</span>
                    {i < ln.length - 1 ? " " : ""}
                  </React.Fragment>
                );
              })}
            </div>
          ))}
        </div>
      )}

      {/* Meet Ask Chapt. */}
      {t >= TITLE.meetIn - 0.05 && (
        <div style={{
          position: "absolute", left: 60, width: 880, top: 690, display: "flex", alignItems: "center", justifyContent: "center", gap: 34,
          opacity: 1 - clear, filter: clear > 0.01 ? `blur(${clear * 12}px)` : undefined, transform: `translateY(${-clear * 30}px)`,
        }}>
          <div style={{ width: 132, transform: `scale(${lerp(0.4, 1, tileU)}) rotate(${(1 - tileU) * -14}deg)`, opacity: clamp(tileU * 2) }}>
            <ChaptMark size={132} state={t > TITLE.meetIn + 0.3 ? "done" : "idle"} t={t} />
          </div>
          <div style={{ fontFamily: FONT.serif, fontWeight: 600, fontSize: 104, letterSpacing: "-0.04em", color: C.ink, whiteSpace: "nowrap", opacity: clamp(meetU * 1.5), transform: `translateX(${(1 - meetU) * 30}px)` }}>
            <span style={{ color: C.inkSoft, fontWeight: 500 }}>{TITLE_MEET.lead} </span>
            <Mark u={eOut(prog(t, TITLE.meetIn + 0.22, 0.32))} color={C.lilac}>{TITLE_MEET.name}</Mark>
          </div>
        </div>
      )}
      {/* keep the bar's spot honest: nothing else sits where the composer will return */}
      <div style={{ position: "absolute", left: HERO.cx, top: HERO.cy }} />
    </AbsoluteFill>
  );
};
