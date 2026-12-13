import React from "react";
import { AbsoluteFill, Audio, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { SHOTS } from "./timeline";
import { K, F } from "./tokens";
import { Paper, Grain } from "./ui";
import { Pile } from "./shots/Pile";
import { Line, Enter, Night, May, Quiet, Lockup } from "./shots/Story";
import { Riya, Aarav, Dev, Mei, Seat, Sam } from "./shots/Answers";

// One frame = one pure function of t. Shots are chosen by the absolute time,
// so any frame renders on its own, in any order.
const ORDER: [keyof typeof SHOTS, React.FC<{ t: number }>][] = [
  ["hook", Pile], ["pile", Pile], ["line", Line], ["enter", Enter], ["riya", Riya], ["aarav", Aarav], ["dev", Dev],
  ["mei", Mei], ["seat", Seat], ["night", Night], ["may", May], ["sam", Sam], ["quiet", Quiet], ["lockup", Lockup],
];

export type FilmProps = { slate: boolean; audio: boolean };

export const Film: React.FC<FilmProps> = ({ slate, audio }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const idx = ORDER.findIndex(([k]) => t >= SHOTS[k][0] && t < SHOTS[k][1]);
  const [key, Shot] = ORDER[idx === -1 ? ORDER.length - 1 : idx];
  return (
    <AbsoluteFill style={{ background: K.paper, overflow: "hidden" }}>
      <Paper />
      <Shot t={t} />
      <Grain />
      {slate && (
        // animatic only: shot number + timecode, in the bottom keep-clear band
        <div style={{ position: "absolute", left: 0, right: 0, bottom: 70, textAlign: "center", fontFamily: F.mono, fontSize: 26, color: "rgba(38,33,27,.38)" }}>
          ANIMATIC · {String(idx + 1).padStart(2, "0")} {key.toUpperCase()} · {t.toFixed(2)} s
        </div>
      )}
      {audio && <Audio src={staticFile("mix.wav")} />}
    </AbsoluteFill>
  );
};
