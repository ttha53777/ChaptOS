import React from "react";
import { AbsoluteFill } from "remotion";
import { C } from "../config/theme";
import { HANDOFF, REVEAL } from "../config/timing";
import { clamp, eIn, eInOut, prog } from "../lib/anim";

// 5. HANDOFF TO MORNING: the grid gives way to the light gradient, and the light
// warms and brightens into a full-frame golden glow, as if sun were coming through a
// window. That lets the edit dissolve straight into Maya's bedroom. No text.

export const Handoff: React.FC<{ t: number }> = ({ t }) => {
  // the warmth creeps in under the last of the pull-back, then floods
  const warm = eInOut(prog(t, REVEAL.start + REVEAL.dur * 0.55, HANDOFF.start - REVEAL.start - REVEAL.dur * 0.55 + 0.2));
  const flood = eIn(prog(t, HANDOFF.start, HANDOFF.dur));
  const drift = prog(t, REVEAL.start, HANDOFF.end - REVEAL.start);
  return (
    <AbsoluteFill style={{ pointerEvents: "none" }}>
      {/* low sun from the upper right */}
      <AbsoluteFill style={{
        opacity: clamp(warm * 0.75 + flood * 0.25),
        background: `radial-gradient(ellipse 90% 70% at ${78 - drift * 6}% ${12 + drift * 4}%, ${C.sunCore} 0%, ${C.sun}cc 40%, ${C.sun}00 85%)`,
        mixBlendMode: "screen",
      }} />
      {/* the full-frame glow */}
      <AbsoluteFill style={{
        opacity: flood,
        background: `radial-gradient(ellipse 120% 90% at 70% 20%, #FFFDF6 0%, ${C.sunCore} 35%, ${C.sun} 100%)`,
      }} />
    </AbsoluteFill>
  );
};
