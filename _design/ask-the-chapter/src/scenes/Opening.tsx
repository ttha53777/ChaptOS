// S01 Blink · S02 The chorus · S03 Lasso (f0–659), and the bar that S04 types into.
import React from "react";
import { interpolatePath } from "@remotion/paths";
import { measureText } from "@remotion/layout-utils";
import { C, F } from "../lib/theme";
import { E, glide, lerp, mixColor, prog, settle } from "../lib/motion";
import { KEYS, M, S } from "../lib/timeline.js";
import { Abs, Layer, Mark, Rise, Stroke, Svg, Typed } from "../components/kit";
import { LASSO, mapPath, qmark, roundRect } from "../lib/paths";

type Q = { k: keyof typeof KEYS; x: number; y: number; fs: number; op: number; center?: boolean };
const MAIN_FS = 44;
const QS: Q[] = [
  { k: "c1", x: 250, y: 200, fs: 42, op: 1 },
  { k: "c2", x: 1150, y: 160, fs: 32, op: 0.42 },
  { k: "c5", x: 560, y: 350, fs: 28, op: 0.42 },
  { k: "c4", x: 1240, y: 390, fs: 30, op: 1 },
  { k: "c3", x: 170, y: 760, fs: 36, op: 1 },
  { k: "c6", x: 1120, y: 820, fs: 42, op: 1 },
];

// the bar, where the lasso ends up
export const BAR = { x: 440, y: 484, w: 1040, h: 112, r: 30 };
const BAR_PATH = roundRect(BAR.x, BAR.y, BAR.w, BAR.h, BAR.r);
const TIGHT = 0.44; // chorus scale once the lasso tightens
const tighten = (x: number, y: number): [number, number] => [960 + (x - 960) * TIGHT, 400 + (y - 520) * TIGHT];
const LASSO_TIGHT = mapPath(LASSO, tighten);

export const Opening: React.FC<{ f: number }> = ({ f }) => {
  if (f >= S.s04[1]) return null;
  const mainText = "wait, when's the meeting";
  const mainW = measureText({ text: mainText, fontFamily: F.uiName, fontSize: MAIN_FS, fontWeight: "400", letterSpacing: "-0.01em" }).width;
  const mainX = 960 - mainW / 2;

  // camera: S01 sits zoomed in on the first question, S02 pulls back
  const zoom = lerp(80 / MAIN_FS, 1, glide(f, 192));
  const cam = `translate(960px, 542px) scale(${zoom}) translate(-960px, -542px)`;

  // S03: lasso draws, tightens, then collapses into the bar
  const l = f - S.s03[0];
  const tight = E.inOutCubic(prog(l, 44, 90));
  const pour = E.inCubic(prog(l, 92, 120));
  // the chorus maps (960,520) to (960,400) at TIGHT scale, then pours into the bar centre
  const s = lerp(1, TIGHT, tight) * (1 - pour * 0.98);
  const cy = lerp(520, 400, tight);
  const ty = lerp(cy, 540, pour);
  const chorusTransform = `translate(960px, ${ty}px) scale(${s}) translate(-960px, -520px)`;

  let lassoD = LASSO;
  if (l >= 44) lassoD = interpolatePath(tight, LASSO, LASSO_TIGHT);
  if (l >= 92) lassoD = interpolatePath(E.inOutCubic(prog(l, 92, 122)), LASSO_TIGHT, BAR_PATH);
  const lassoColor = mixColor(C.lilInk, C.ink, prog(l, 100, 122));
  const lassoW = lerp(6, 3, prog(l, 100, 122));
  const barOn = l >= 122;
  const barShadow = E.outCubic(prog(l, 122, 136)) * 9;

  // bar contents
  const markIn = settle(f, S.s03[0] + 124, 200, 14);
  const hop = Math.sin(Math.PI * prog(l, 140, 156)) * 14;
  const typingStarted = f >= KEYS.s04[0].f;
  const enter = M.s04Enter;
  const barExit = E.inCubic(prog(f, enter, enter + 34));

  return (
    <Layer>
      {/* chorus, under the camera */}
      {l < 122 && (
        <Layer style={{ transform: cam, transformOrigin: "0 0" }}>
          <Layer style={{ transform: chorusTransform, transformOrigin: "0 0" }}>
            <Abs x={mainX} y={520} style={{ fontFamily: F.ui, fontSize: MAIN_FS, color: C.ink, letterSpacing: "-0.01em", lineHeight: 1.2 }}>
              <Typed keys={KEYS.s01} f={f} caret="blink" caretUntil={186} />
            </Abs>
            {QS.map((q) => (
              <Abs key={q.k} x={q.x} y={q.y} style={{ fontFamily: F.ui, fontSize: q.fs, color: C.ink, opacity: q.op, letterSpacing: "-0.01em", lineHeight: 1.2 }}>
                <Typed keys={KEYS[q.k]} f={f} caret="typing" />
              </Abs>
            ))}
            <Svg>
              <Stroke d={qmark(1700, 556, 0.9)} f={f} start={330} />
              <Stroke d={qmark(116, 436, 0.75)} f={f} start={372} />
            </Svg>
          </Layer>
        </Layer>
      )}

      {/* the lasso, drawn in frame space */}
      {l >= 0 && l < 124 && (
        <Svg>
          {l < 44 ? (
            <Stroke d={LASSO} f={f} start={S.s03[0]} speed={115} />
          ) : (
            <path d={lassoD} fill="none" stroke={lassoColor} strokeWidth={lassoW} strokeLinecap="round" strokeLinejoin="round" />
          )}
        </Svg>
      )}

      {/* the bar */}
      {barOn && (
        <Abs
          x={BAR.x}
          y={BAR.y}
          style={{
            width: BAR.w,
            height: BAR.h,
            boxSizing: "border-box",
            border: `3px solid ${C.ink}`,
            borderRadius: BAR.r,
            background: "#fff",
            boxShadow: `${barShadow}px ${barShadow}px 0 ${C.lil}`,
            display: "flex",
            alignItems: "center",
            gap: 22,
            padding: "0 28px",
            transform: `translateY(${barExit * 640}px)`,
          }}
        >
          <div style={{ width: 58, display: "flex", justifyContent: "center", transform: `translateY(${-hop}px) scale(${markIn})` }}>
            <Mark size={64} face={l > 140 && l < 175 ? "happy" : "idle"} f={f} />
          </div>
          <div style={{ fontFamily: F.ui, fontSize: typingStarted ? 40 : 36, letterSpacing: "-0.01em", color: typingStarted ? C.ink : C.mut, whiteSpace: "nowrap" }}>
            {typingStarted ? (
              <span style={{ opacity: f >= enter ? 0 : 1 }}>
                <Typed keys={KEYS.s04} f={f} caret="blink" caretUntil={enter} />
              </span>
            ) : (
              <span>
                {"Ask the chapter anything…".split(" ").map((w, i) => (
                  <React.Fragment key={i}>
                    <Rise f={f} start={S.s03[0] + 132 + i * 3}>{w}</Rise>{" "}
                  </React.Fragment>
                ))}
              </span>
            )}
          </div>
        </Abs>
      )}
    </Layer>
  );
};
