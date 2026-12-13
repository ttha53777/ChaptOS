import React from "react";
import { Composition, staticFile } from "remotion";
import { loadFont } from "@remotion/fonts";
import { Film, type FilmProps } from "./Film";
import { DURATION_FRAMES, FPS } from "./config/timing";

// The app's own faces (app/layout.tsx: next/font Geist, Geist Mono, Fraunces).
// They're served locally, so renders never depend on the network.
loadFont({ family: "Geist", url: staticFile("fonts/Geist-Variable.woff2"), weight: "100 900" });
loadFont({ family: "Geist Mono", url: staticFile("fonts/GeistMono-Variable.woff2"), weight: "100 900" });
loadFont({ family: "Fraunces", url: staticFile("fonts/Fraunces-Variable.woff2"), weight: "100 900" });

const defaults: FilmProps = { audio: true };

export const Root: React.FC = () => (
  <Composition id="AskChaptShowcase" component={Film} width={1080} height={1920} fps={FPS} durationInFrames={DURATION_FRAMES} defaultProps={defaults} />
);
