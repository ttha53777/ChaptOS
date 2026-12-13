// S10 Everything else · S11 Ask the Chapter · S12 ChaptOS (f2220–2879).
import React from "react";
import { measureText } from "@remotion/layout-utils";
import { C, F } from "../lib/theme";
import { E, caretOn, clamp, lerp, mixColor, prog, settle } from "../lib/motion";
import { KEYS, M, S, typedAt } from "../lib/timeline.js";
import { Abs, Layer, Mark, Mono, Rise, lastTyped } from "../components/kit";

/* ---------------- S10 tiles ---------------- */
type TileDef = { k: keyof typeof KEYS; x: number; y: number; border?: string; shadow?: string; body: (f: number, at: number) => React.ReactNode };
const TILE_W = 500, TILE_H = 300;
const line = (txt: string, f: number, at: number) => <Rise f={f} start={at}>{txt}</Rise>;
const TILES: TileDef[] = [
  { k: "r1", x: 170, y: 190, body: (f, at) => (<>
      <Rise f={f} start={at}><Mono size={19} color={C.peachInk}>MINUTES · OCT 7</Mono></Rise>
      <div style={{ fontFamily: F.ui, fontSize: 30, lineHeight: 1.3, color: C.ink, display: "grid" }}>
        {line("Retreat is Nov 6–8", f, at + 2)}{line("Showcase moves to the Union", f, at + 4)}{line("Merch goes to Campus Ink", f, at + 6)}
      </div></>) },
  { k: "r2", x: 710, y: 190, body: (f, at) => (<>
      <div style={{ fontFamily: F.display, fontWeight: 600, fontSize: 116, letterSpacing: "-0.04em", lineHeight: 1, color: C.ink }}><Rise f={f} start={at}>$2,310</Rise></div>
      <div style={{ fontFamily: F.ui, fontSize: 30, color: C.mut }}><Rise f={f} start={at + 3}>left in the fall budget</Rise></div></>) },
  { k: "r3", x: 1250, y: 190, shadow: C.mint, body: (f, at) => (<>
      <Rise f={f} start={at}><Mono size={19} color={C.mintInk}>DRAFT · JUST YOU</Mono></Rise>
      <div style={{ fontFamily: F.ui, fontSize: 30, lineHeight: 1.3, color: C.ink, display: "grid" }}>
        <Rise f={f} start={at + 2}><b style={{ fontWeight: 600 }}>Log your service hours</b></Rise>{line("3.0 hrs · Sat, Oct 10", f, at + 4)}
      </div></>) },
  { k: "r4", x: 440, y: 550, border: C.roseInk, body: (f, at) => (<>
      <Rise f={f} start={at}><Mono size={19} color={C.roseInk}>LOCKED · NEEDS MANAGE TREASURY</Mono></Rise>
      <div style={{ fontFamily: F.ui, fontSize: 30, lineHeight: 1.3, color: C.ink, display: "grid" }}>
        {line("Held by the Treasurer.", f, at + 2)}<Rise f={f} start={at + 4}>Ask <b style={{ fontWeight: 600 }}>Maya Chen</b> to record it.</Rise>
      </div></>) },
  { k: "r5", x: 980, y: 550, body: (f, at) => (<>
      <div style={{ fontFamily: F.display, fontWeight: 600, fontSize: 80, letterSpacing: "-0.03em", lineHeight: 1, color: C.ink }}><Rise f={f} start={at}>31 here</Rise></div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(14, 1fr)", gap: 6, marginTop: 6 }}>
        {Array.from({ length: 42 }, (_, i) => {
          const a = E.outBack(prog(f, at + 2 + i * 0.4, at + 8 + i * 0.4), 2);
          return <i key={i} style={{ display: "block", aspectRatio: "1", borderRadius: "50%", background: i < 31 ? C.sky : "transparent", boxShadow: i < 31 ? "none" : `inset 0 0 0 2px ${C.line}`, transform: `scale(${a})` }} />;
        })}
      </div></>) },
];

/* ---------------- S11 / S12 ending ---------------- */
const FS = 184;
const WORDS = ["Ask", "the", "Chapt", "er", ".", "OS"] as const;
type Wk = (typeof WORDS)[number];

export const Finale: React.FC<{ f: number }> = ({ f }) => {
  if (f < S.s10[0]) return null;

  /* layout of the end line (S10 needs the caret spot) */
  const t = f;
  const m = (s: string) => measureText({ text: s, fontFamily: F.displayName, fontSize: FS, fontWeight: "700", letterSpacing: "-0.045em" }).width;
  const wd: Record<Wk, number> = { Ask: m("Ask"), the: m("the"), Chapt: m("Chapt"), er: m("er"), ".": m("."), OS: m("OS") };
  const sp = m("A A") - m("AA");
  const tH = 1.1 * FS, tW = (tH * 40) / 44, gap = 0.15 * FS;
  const totA = wd.Ask + sp + wd.the + sp + wd.Chapt + wd.er + wd["."];
  const A: Record<string, number> = {};
  A.Ask = (1920 - totA) / 2; A.the = A.Ask + wd.Ask + sp; A.Chapt = A.the + wd.the + sp; A.er = A.Chapt + wd.Chapt; A["."] = A.er + wd.er;
  const yT = 360;
  const CARET_AT = 2444; // the mark has become the caret
  const caretCx = A.Ask + FS * 0.035, caretCy = yT + FS * 0.52;

  /* S10 */
  const tiles = f < CARET_AT && (
    <Layer>
      {TILES.map((tl, i) => {
        const land = S.s10[0] + 8 + i * 36;
        if (f < land) return null;
        const a = settle(f, land, 200, 18);
        const keys = KEYS[tl.k];
        const ansAt = keys[keys.length - 1].f + 2;
        const col = E.inCubic(prog(f, M.s10Collapse - 2 + i * 1.5, M.s10Collapse + 12 + i * 1.5));
        const cx = tl.x + TILE_W / 2, cy = tl.y + TILE_H / 2;
        const tx = lerp(0, 960 - cx, col), ty = lerp(0, 540 - cy, col);
        return (
          <Abs key={tl.k} x={tl.x} y={tl.y} style={{ width: TILE_W, height: TILE_H, boxSizing: "border-box", background: "#fff", border: `3px solid ${tl.border ?? C.ink}`, borderRadius: 26, padding: "24px 28px", display: "flex", flexDirection: "column", gap: 10, boxShadow: tl.shadow ? `9px 9px 0 ${tl.shadow}` : "none", transform: `translate(${tx}px, ${ty + (1 - a) * 40}px) scale(${(0.86 + 0.14 * a) * (1 - col)})`, opacity: clamp(a * 3) }}>
            <div style={{ fontFamily: F.ui, fontSize: 23, color: C.mut, whiteSpace: "nowrap" }}>
              {typedAt(keys, f)}
            </div>
            {tl.body(f, ansAt)}
          </Abs>
        );
      })}
      {(() => {
        // the mark swallows the tiles, gulps, then shrinks on its way to the caret spot and becomes the caret
        if (f < M.s10Collapse) return null;
        const gulp = Math.sin(Math.PI * prog(f, M.silence - 3, M.silence + 7));
        const go = E.inOutCubic(prog(f, M.silence, CARET_AT));
        const mx = lerp(960, caretCx, go), my = lerp(540, caretCy, go);
        const shrink = E.inCubic(prog(f, M.silence + 2, M.silence + 10));
        const swap = M.silence + 9;
        if (f < swap) {
          const sc = settle(f, M.s10Collapse, 200, 15) * (1 + 0.14 * gulp) * lerp(1, 0.2, shrink);
          return (
            <Abs x={mx} y={my} style={{ transform: `translate(-50%, -50%) scale(${sc})` }}>
              <Mark size={130} face="happy" f={f} />
            </Abs>
          );
        }
        const st = E.outCubic(prog(f, swap, CARET_AT));
        const w = lerp(26, FS * 0.03, st), h = lerp(26, FS * 0.84, st);
        return <Abs x={mx - w / 2} y={my - h / 2} style={{ width: w, height: h, borderRadius: lerp(9, 0, st), background: mixColor(C.lilInk, C.ink, st) }} />;
      })()}
    </Layer>
  );

  if (f < S.s11[0]) return tiles || null;

  const totB = wd.Ask + sp + wd.Chapt + gap + tW;
  const B: Record<string, number> = {};
  B.Ask = (1920 - totB) / 2; B.Chapt = B.Ask + wd.Ask + sp; B.the = B.Ask + wd.Ask + sp * 0.5; B.er = B.Chapt + wd.Chapt; B["."] = B.er + wd.er; B.tile = B.Chapt + wd.Chapt + gap;
  const totC = tW + gap + wd.Chapt + wd.OS;
  const Cx: Record<string, number> = {};
  Cx.tile = (1920 - totC) / 2; Cx.Chapt = Cx.tile + tW + gap; Cx.OS = Cx.Chapt + wd.Chapt;
  const tileY = yT - 0.12 * FS;

  // typing "Ask the Chapter." (S11) and "OS" (S12)
  const keys = KEYS.s11;
  const typed = typedAt(keys, t);
  const visible: Record<Wk, number> = { Ask: 0, the: 0, Chapt: 0, er: 0, ".": 0, OS: 0 };
  const map: [Wk, number][] = [];
  ["Ask", " ", "the", " ", "Chapt", "er", "."].forEach((w) => { if (w === " ") map.push([" " as Wk, 0]); else for (let i = 0; i < w.length; i++) map.push([w as Wk, i]); });
  for (let i = 0; i < typed.length; i++) { const [w, ci] = map[i]; if (w !== (" " as Wk)) visible[w] = ci + 1; }
  visible.OS = t >= M.s12S ? 2 : t >= M.s12O ? 1 : 0;

  const close = settle(t, 2565, 150, 16);
  const slide = E.inOutCubic(prog(t, 2640, 2662));
  const drop = E.inCubic(prog(t, 2556, 2573));
  const askDrop = E.inCubic(prog(t, 2640, 2658));
  const strike1 = E.inOutSine(prog(t, M.s11Strike1, M.s11Strike1 + 12));
  const strike2 = E.inOutSine(prog(t, M.s11Strike2, M.s11Strike2 + 8));

  const pos: Record<Wk, { x: number; y: number; s: number; o: number }> = {
    Ask: { x: lerp(A.Ask, B.Ask, close), y: yT + askDrop * 0.6 * FS, s: 1, o: 1 - askDrop },
    the: { x: lerp(A.the, B.the, close * 0.5), y: yT + drop * 0.22 * FS, s: 1 - 0.1 * drop, o: 1 - drop },
    Chapt: { x: t < 2640 ? lerp(A.Chapt, B.Chapt, close) : lerp(B.Chapt, Cx.Chapt, slide), y: yT, s: 1, o: 1 },
    er: { x: lerp(A.er, B.er, close), y: yT + drop * 0.22 * FS, s: 1 - 0.1 * drop, o: 1 - drop },
    ".": { x: lerp(A["."], B["."], close), y: yT + drop * 0.22 * FS, s: 1, o: 1 - drop },
    OS: { x: Cx.OS, y: yT, s: 1, o: 1 },
  };

  // caret
  let caretX: number | null = null, caretVis = false;
  if (t >= CARET_AT && t < M.s11Strike1 - 4) {
    const n = typed.length;
    if (n === 0) caretX = A.Ask;
    else {
      const [w, ci] = map[n - 1];
      caretX = w === (" " as Wk) ? A[map[n - 2][0]] + wd[map[n - 2][0]] + sp : A[w] + m(w.slice(0, ci + 1));
    }
    caretVis = t < CARET_AT + 14 || caretOn(t, lastTyped(keys, t));
  } else if (t >= 2694 && t < 2727) {
    caretX = Cx.OS + (visible.OS ? m("OS".slice(0, visible.OS)) : 0);
    caretVis = t < 2714 || (t >= 2720 && t < 2726);
  }

  // the tile
  const appear = E.outBack(prog(t, M.s11TileIn, M.s11TileIn + 15), 1.9);
  const hop = Math.sin(Math.PI * prog(t, M.s11Hop, M.s11Hop + 15));
  const jump = E.inOutCubic(prog(t, M.s12Jump, M.s12Land));
  const morph = E.inOutCubic(prog(t, 2651, 2671));
  const sq = Math.sin(Math.PI * prog(t, M.s12Land, M.s12Land + 9));
  const blink = prog(t, 2659, 2665);
  let tx: number, ty: number, rot = 0, sx = 1, sy = 1;
  if (t < M.s12Jump) { tx = B.tile; ty = tileY - hop * 0.16 * FS; sx = sy = appear; }
  else { tx = lerp(B.tile, Cx.tile, jump); ty = tileY - Math.sin(Math.PI * jump) * 0.78 * FS; rot = -10 * Math.sin(Math.PI * jump); sx = 1 + 0.05 * sq; sy = 1 - 0.08 * sq; }
  const squint = 1 - 0.9 * Math.sin(Math.PI * blink);
  const brandFace = blink >= 0.5;

  const TAG = ["The", "operating", "system", "for", "student", "orgs."];

  return (
    <Layer>
      {tiles}
      {WORDS.map((w) => {
        const p = pos[w];
        const chars = w.split("");
        return (
          <Abs key={w} x={0} y={0} style={{ transform: `translate(${p.x}px, ${p.y}px) scale(${p.s})`, transformOrigin: "0 75%", opacity: p.o, fontFamily: F.display, fontWeight: 700, fontSize: FS, letterSpacing: "-0.045em", lineHeight: 1, whiteSpace: "pre", color: C.ink }}>
            {chars.map((c, i) => <span key={i} style={{ visibility: i < visible[w] ? "visible" : "hidden" }}>{c}</span>)}
            {(w === "the" || w === "er") && (w === "the" ? strike1 : strike2) > 0 && (
              <svg viewBox="0 0 200 30" preserveAspectRatio="none" style={{ position: "absolute", left: "-4%", width: "108%", top: "44%", height: "0.3em", overflow: "visible" }}>
                <path d={w === "the" ? "M2 18 C 50 12, 120 20, 198 10" : "M2 16 C 60 12, 130 18, 198 11"} fill="none" stroke={C.lilInk} strokeWidth={9} strokeLinecap="round" vectorEffect="non-scaling-stroke" pathLength={1} strokeDasharray="1 1" strokeDashoffset={1 - (w === "the" ? strike1 : strike2)} />
              </svg>
            )}
          </Abs>
        );
      })}
      {caretX !== null && (
        <Abs x={caretX + FS * 0.02} y={yT + FS * 0.1} style={{ width: FS * 0.03, height: FS * 0.84, background: C.ink, opacity: caretVis ? 1 : 0 }} />
      )}
      {t >= M.s11TileIn && (
        <Abs x={0} y={0} style={{ transform: `translate(${tx}px, ${ty}px) rotate(${rot}deg) scale(${sx}, ${sy})`, transformOrigin: `${tW / 2}px ${tH * 0.8}px` }}>
          <Mark size={tH} face={t < M.s12Jump ? "happy" : brandFace ? "idle" : "happy"} f={t} morph={morph} brandFace={brandFace} squint={squint} />
        </Abs>
      )}
      <Abs x={0} y={yT + 1.32 * FS} style={{ width: 1920, textAlign: "center", fontFamily: F.ui, fontSize: 44, letterSpacing: "-0.01em", color: C.ink }}>
        {TAG.map((w, i) => <React.Fragment key={i}><Rise f={t} start={M.s12Tag + i * 4} dur={20}>{w}</Rise>{i < TAG.length - 1 ? " " : ""}</React.Fragment>)}
      </Abs>
      <Abs x={0} y={yT + 1.32 * FS + 84} style={{ width: 1920, textAlign: "center" }}>
        <Rise f={t} start={M.s12Tag + 30} dur={20}><Mono size={24} track={0.16}>CHAPTOS.COM</Mono></Rise>
      </Abs>
    </Layer>
  );
};

