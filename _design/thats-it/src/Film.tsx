// "That's it." — the ChaptOS getting-started ad. 1080×1920, 60 fps, 38 s.
// Every scene is a pure function of the absolute frame; nothing is carried between frames.
import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { C, UI_CSS, fontsReady } from "./lib/theme";
import { S } from "./lib/timeline.js";
import { SPRITE } from "./ui/sprite";
import { Backdrop, Grain } from "./doodle/World";
import { S1Tangle } from "./scenes/S1Tangle";
import { S3Name } from "./scenes/S3Name";
import { S4Talk } from "./scenes/S4Talk";
import { S5File } from "./scenes/S5File";
import { S6Open } from "./scenes/S6Open";
import { S7Invite } from "./scenes/S7Invite";
import { S8End } from "./scenes/S8End";

const on = (f: number, r: number[]) => f >= r[0] && f < r[1];

export const Film: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const f = useCurrentFrame();
  const [handle] = useState(() => delayRender("fonts"));
  const [ready, setReady] = useState(false);
  useEffect(() => { fontsReady().then(() => { setReady(true); continueRender(handle); }); }, [handle]);
  if (!ready) return <AbsoluteFill style={{ background: C.paper }} />;
  return (
    <AbsoluteFill style={{ background: C.paper, overflow: "hidden" }}>
      <style>{UI_CSS}</style>
      <svg width={0} height={0} style={{ position: "absolute" }}><defs dangerouslySetInnerHTML={{ __html: SPRITE }} /></svg>
      <Backdrop f={f} />
      {on(f, S.tangle) && <S1Tangle f={f} />}
      {on(f, S.name) && <S3Name f={f} />}
      {on(f, S.talk) && <S4Talk f={f} />}
      {on(f, S.file) && <S5File f={f} />}
      {on(f, S.open) && <S6Open f={f} />}
      {on(f, S.invite) && <S7Invite f={f} />}
      {on(f, S.end) && <S8End f={f} />}
      <Grain f={f} />
      {audio && <Audio src={staticFile("score.wav")} />}
    </AbsoluteFill>
  );
};
