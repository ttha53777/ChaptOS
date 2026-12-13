import React from "react";
import { Composition, staticFile } from "remotion";
import { loadFont } from "@remotion/fonts";
import { Film, FilmProps } from "./Film";
import { DUR } from "./timeline";

// Local fonts only (copied from the launch film), loaded before the first frame.
loadFont({ family: "Bricolage Grotesque", url: staticFile("fonts/BricolageGrotesque-200-800.woff2"), weight: "200 800" });
loadFont({ family: "Inter", url: staticFile("fonts/Inter-400-800.woff2"), weight: "400 800" });
loadFont({ family: "IBM Plex Mono", url: staticFile("fonts/IBMPlexMono-400.woff2"), weight: "400" });
loadFont({ family: "IBM Plex Mono", url: staticFile("fonts/IBMPlexMono-500.woff2"), weight: "500" });
loadFont({ family: "IBM Plex Mono", url: staticFile("fonts/IBMPlexMono-600.woff2"), weight: "600" });
// Caveat = the landing page's handwriting face (app/components/landing/hand-font.ts), for Natalie's note.
loadFont({ family: "Caveat", url: staticFile("fonts/Caveat-500-700.woff2"), weight: "500 700" });

const defaults: FilmProps = { slate: true, audio: true };

export const Root: React.FC = () => (
  <>
    <Composition id="EveryoneTextsNatalie" component={Film} width={1080} height={1920} fps={60} durationInFrames={DUR * 60} defaultProps={defaults} />
    <Composition id="EveryoneTextsNatalie30" component={Film} width={1080} height={1920} fps={30} durationInFrames={DUR * 30} defaultProps={defaults} />
  </>
);
