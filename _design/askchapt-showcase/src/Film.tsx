import React from "react";
import { AbsoluteFill, Audio, Sequence, getStaticFiles, staticFile, useCurrentFrame } from "remotion";
import { BEAT_A, COLLAPSE, DURATION_FRAMES, FPS, REVEAL, TITLE, checkRules, f } from "./config/timing";
import { WarmBackground, EdgeBlur } from "./components/stage";
import { Collapse } from "./scenes/Collapse";
import { Title } from "./scenes/Title";
import { Showcase } from "./scenes/Showcase";
import { Handoff } from "./scenes/Handoff";
import { clamp, eInOut, prog } from "./lib/anim";

export type FilmProps = { audio: boolean };

const has = (name: string) => {
  try {
    return getStaticFiles().some((s) => s.name === name);
  } catch {
    return false;
  }
};

if (typeof window !== "undefined") {
  const broken = checkRules();
  if (broken.length) console.warn("[AskChaptShowcase] readability rules broken:\n" + broken.join("\n"));
}

/** Every scene is a pure function of the film's absolute time t, so retiming in config never desyncs a scene. */
const At: React.FC<{ from: number; children: (t: number) => React.ReactNode }> = ({ from, children }) => {
  const frame = useCurrentFrame();
  return <>{children(frame / FPS + from)}</>;
};

export const Film: React.FC<FilmProps> = ({ audio }) => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const dof = (() => {
    // Soft edges during the showcase, a little more as the camera pulls back.
    const on = eInOut(prog(t, BEAT_A.start - 0.2, 0.6));
    const reveal = eInOut(prog(t, REVEAL.start, REVEAL.dur));
    return on * (5 + reveal * 4) * (1 - clamp(prog(t, REVEAL.end, 0.3)));
  })();
  return (
    <AbsoluteFill style={{ background: "#000" }}>
      {/* warm light: under everything from the moment the collapse turns */}
      {t >= COLLAPSE.lightEnd - 0.05 && <WarmBackground t={t} />}

      <Sequence name="1 · The collapse" from={0} durationInFrames={f(TITLE.barOut + 0.7)}>
        <At from={0}>{(tt) => <Collapse t={tt} />}</At>
      </Sequence>

      <Sequence name="2 · Title card" from={f(TITLE.start)} durationInFrames={f(TITLE.end - TITLE.start + 0.1)}>
        <At from={TITLE.start}>{(tt) => <Title t={tt} />}</At>
      </Sequence>

      <Sequence name="3–4 · Showcase + reveal" from={f(TITLE.barBack)} durationInFrames={DURATION_FRAMES - f(TITLE.barBack)}>
        <At from={TITLE.barBack}>{(tt) => <Showcase t={tt} />}</At>
      </Sequence>

      <EdgeBlur amount={dof} />

      <Sequence name="5 · Handoff to morning" from={f(REVEAL.start)}>
        <At from={REVEAL.start}>{(tt) => <Handoff t={tt} />}</At>
      </Sequence>

      {/* Placeholder audio. A missing file is skipped, so the film renders silent until you add one. */}
      {audio && has("audio/sfx.wav") && <Audio src={staticFile("audio/sfx.wav")} />}
      {audio && has("audio/music.wav") && <Audio src={staticFile("audio/music.wav")} volume={0.8} />}
    </AbsoluteFill>
  );
};
