import React from "react";
import { Composition } from "remotion";
import { Film } from "./Film";
import { FPS, H, OUT_DURATION, W } from "./lib/timeline.js";

export const Root: React.FC = () => (
  <Composition id="AskTheChapter" component={Film} durationInFrames={OUT_DURATION} fps={FPS} width={W} height={H} defaultProps={{ audio: true }} />
);
