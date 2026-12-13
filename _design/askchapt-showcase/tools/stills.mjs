// Renders QA stills: bundle once, then one PNG per frame.
//   node tools/stills.mjs                 → the default contact frames
//   node tools/stills.mjs 30 95 400       → specific frames
//   SCALE=1 node tools/stills.mjs 600     → full resolution
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bundle } from "@remotion/bundler";
import { renderStill, selectComposition } from "@remotion/renderer";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const frames = process.argv.slice(2).map(Number).filter((n) => !Number.isNaN(n));
const scale = Number(process.env.SCALE ?? 0.5);
const outDir = path.join(root, process.env.OUT ?? "qa");

const serveUrl = await bundle({ entryPoint: path.join(root, "src/index.ts"), publicDir: path.join(root, "public") });
const composition = await selectComposition({ serveUrl, id: "AskChaptShowcase", inputProps: { audio: false } });
const list = frames.length ? frames : [10, 30, 40, 48, 54, 62, 75, 90, 100, 112, 125, 160, 175, 200, 230, 270, 300, 330, 360, 400, 430, 460, 490, 520, 560, 600, 640, 680, 720, 760, 780, 800];
for (const frame of list) {
  if (frame >= composition.durationInFrames) continue;
  const output = path.join(outDir, `f${String(frame).padStart(3, "0")}.png`);
  await renderStill({ composition, serveUrl, frame, output, scale, inputProps: { audio: false }, imageFormat: "png" });
  console.log(output);
}
