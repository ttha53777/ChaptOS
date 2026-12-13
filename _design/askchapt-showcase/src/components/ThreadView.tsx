import React, { useLayoutEffect, useRef, useState } from "react";
import { continueRender, delayRender } from "remotion";
import { SHEET } from "../config/theme";
import { springAt } from "../lib/anim";
import { VIEWPORT } from "./chrome";

/**
 * A thread block mounts at time `at`, and `render(t)` draws it at time t.
 * The view scrolls like the real `.cs-thread`: when the mounted blocks
 * overflow the viewport, it springs up so the newest one stays in view.
 *
 * Scrolling has to be a pure function of time, so every block's FINAL height
 * is measured once from a hidden copy (render(∞)). Each overflow step then
 * eases in from the moment that block mounts.
 */
export type Block = { key: string; at: number; render: (t: number) => React.ReactNode };

export const ThreadView: React.FC<{ t: number; blocks: Block[]; bottomPad?: number; viewportBottom?: number }> = ({ t, blocks, bottomPad = 20, viewportBottom = VIEWPORT.bottom }) => {
  const measureRef = useRef<HTMLDivElement>(null);
  const [heights, setHeights] = useState<number[] | null>(null);
  const [handle] = useState(() => delayRender("measure thread"));
  const sig = blocks.map((b) => b.key).join("|");

  useLayoutEffect(() => {
    const el = measureRef.current;
    if (!el) return;
    const hs = Array.from(el.children).map((c) => (c as HTMLElement).getBoundingClientRect().height);
    // getBoundingClientRect includes ancestor transforms (camera scale), so use offsetHeight.
    const hs2 = Array.from(el.children).map((c) => (c as HTMLElement).offsetHeight);
    setHeights(hs2.length ? hs2 : hs);
    continueRender(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig]);

  const vpH = viewportBottom - VIEWPORT.top;
  let scroll = 0;
  if (heights) {
    let acc = 0;
    let prevTarget = 0;
    blocks.forEach((b, i) => {
      acc += heights[i] ?? 0;
      const target = Math.max(0, acc + bottomPad - vpH);
      const step = target - prevTarget;
      if (step > 0) scroll += step * springAt(t, b.at, { damping: 22, stiffness: 120 });
      prevTarget = Math.max(prevTarget, target);
    });
  }
  const fade = "linear-gradient(to bottom, transparent 0, black 70px, black 100%)";
  const inner = SHEET.w - SHEET.padX * 2 - SHEET.border * 2;
  return (
    <>
      <div style={{ position: "absolute", left: SHEET.padX, top: VIEWPORT.top, width: inner, height: vpH, overflow: "hidden", maskImage: scroll > 1 ? fade : undefined, WebkitMaskImage: scroll > 1 ? fade : undefined }}>
        <div style={{ transform: `translateY(${-scroll}px)` }}>
          {blocks.map((b) => (t >= b.at ? <div key={b.key} style={{ display: "flow-root" }}>{b.render(t)}</div> : null))}
        </div>
      </div>
      {/* hidden measuring copy: every block in its final state */}
      <div ref={measureRef} aria-hidden style={{ position: "absolute", left: -10000, top: 0, width: inner, visibility: "hidden" }}>
        {blocks.map((b) => <div key={b.key} style={{ display: "flow-root" }}>{b.render(1e6)}</div>)}
      </div>
    </>
  );
};
