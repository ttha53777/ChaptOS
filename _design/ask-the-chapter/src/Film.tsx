import React, { useEffect, useState } from "react";
import { AbsoluteFill, Audio, continueRender, delayRender, staticFile, useCurrentFrame } from "remotion";
import { fontsReady } from "./lib/theme";
import { toSrc } from "./lib/timeline.js";
import { Opening } from "./scenes/Opening";
import { Member } from "./scenes/Member";
import { Officer } from "./scenes/Officer";
import { Finale } from "./scenes/Finale";

export const Film: React.FC<{ audio?: boolean }> = ({ audio = true }) => {
  const f = toSrc(useCurrentFrame()); // scenes are authored in source frames; see WARP in timeline.js
  const [handle] = useState(() => delayRender("fonts"));
  const [ready, setReady] = useState(false);
  useEffect(() => {
    fontsReady().then(() => { setReady(true); continueRender(handle); });
  }, [handle]);
  return (
    <AbsoluteFill style={{ background: "#FFFFFF", overflow: "hidden" }}>
      <style>{`*{box-sizing:border-box} i{font-style:normal}`}</style>
      {ready && (
        <>
          <Opening f={f} />
          <Member f={f} />
          <Officer f={f} />
          <Finale f={f} />
        </>
      )}
      {audio && <Audio src={staticFile("score.wav")} />}
    </AbsoluteFill>
  );
};
