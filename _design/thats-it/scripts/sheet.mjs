// Stills for review.
//   node scripts/sheet.mjs                -> one frame per beat (every 30f) tiled into out/sheet.png
//   node scripts/sheet.mjs 120 240 900    -> those frames (out/frames/f<frame>.png)
//   node scripts/sheet.mjs 0-400/20       -> a range, tiled into out/strip.png
//   SCALE=0.5 ...                         -> scale
import { bundle } from "@remotion/bundler";
import { openBrowser, renderStill, selectComposition } from "@remotion/renderer";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const outDir = path.join(root, "out", "frames");
fs.mkdirSync(outDir, { recursive: true });
const args = process.argv.slice(2);
let frames = [];
let ranged = false;
for (const a of args) {
  const m = a.match(/^(\d+)-(\d+)(?:\/(\d+))?$/);
  if (m) { ranged = true; for (let f = +m[1]; f <= +m[2]; f += +(m[3] || 10)) frames.push(f); }
  else frames.push(+a);
}
const sheet = frames.length === 0;
if (sheet) for (let f = 0; f < 2400; f += 30) frames.push(f);
const scale = +(process.env.SCALE || (sheet || ranged ? 0.25 : 0.5));
const serveUrl = await bundle({ entryPoint: path.join(root, "src/index.ts"), publicDir: path.join(root, "public") });
const browser = await openBrowser("chrome");
const inputProps = { audio: false };
const composition = await selectComposition({ serveUrl, id: "ThatsIt", inputProps, puppeteerInstance: browser });
const files = [];
for (const frame of frames) {
  const output = path.join(outDir, sheet || ranged ? `t${String(files.length).padStart(3, "0")}.png` : `f${frame}.png`);
  await renderStill({ serveUrl, composition, frame, output, scale, inputProps, puppeteerInstance: browser, imageFormat: "png" });
  files.push(output);
  process.stdout.write(`${frame} `);
}
await browser.close({ silent: true });
console.log();
if (sheet || ranged) {
  const dest = path.join(root, "out", sheet ? "sheet.png" : (process.env.NAME || "strip") + ".png");
  const cols = sheet ? 10 : Math.min(10, files.length);
  const rows = Math.ceil(files.length / cols);
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", "1", "-i", path.join(outDir, "t%03d.png"),
    "-vf", `pad=iw+6:ih+6:3:3:0xD8D0C4,tile=${cols}x${rows}`, "-frames:v", "1", dest]);
  for (const fl of files) fs.unlinkSync(fl);
  console.log("sheet:", dest);
}
