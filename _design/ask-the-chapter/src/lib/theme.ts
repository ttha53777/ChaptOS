// ChaptOS paper tokens, moved onto pure white. Ink = people, lilac = Chapt.
import { loadFont as loadBricolage } from "@remotion/google-fonts/BricolageGrotesque";
import { loadFont as loadInter } from "@remotion/google-fonts/Inter";
import { loadFont as loadPlex } from "@remotion/google-fonts/IBMPlexMono";

export const C = {
  white: "#FFFFFF",
  ink: "#26211B",
  mut: "#8A7F70",
  faint: "#B8AE9F",
  line: "#E7DDCB",
  lil: "#E1D8FF", lilS: "#F1EDFF", lilInk: "#6244CC",
  sky: "#CFE2FF", skyS: "#EAF2FF", skyInk: "#2A66C7",
  but: "#FFE5A0", butS: "#FFF6DC", butInk: "#9C6B08",
  mint: "#C7EFDA", mintS: "#E6F8EF", mintInk: "#1B815B",
  rose: "#FFD6E6", roseS: "#FFEDF4", roseInk: "#C23C77",
  peach: "#FFD5C4", peachS: "#FFEDE5", peachInk: "#C9542D",
};

const bric = loadBricolage("normal", { weights: ["500", "600", "700"], subsets: ["latin"] });
const inter = loadInter("normal", { weights: ["400", "500", "600"], subsets: ["latin"] });
const plex = loadPlex("normal", { weights: ["500", "600"], subsets: ["latin"] });

export const F = {
  display: `${bric.fontFamily}, Inter, sans-serif`,
  displayName: bric.fontFamily,
  ui: `${inter.fontFamily}, system-ui, sans-serif`,
  uiName: inter.fontFamily,
  mono: `${plex.fontFamily}, ui-monospace, monospace`,
  monoName: plex.fontFamily,
};

export const fontsReady = () => Promise.all([bric.waitUntilDone(), inter.waitUntilDone(), plex.waitUntilDone()]);
