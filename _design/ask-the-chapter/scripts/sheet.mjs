// Contact sheet: one still per beat (every 36 frames) tiled into out/sheet.png.
//   node scripts/sheet.mjs                 -> 81 beats at 1/4 scale + sheet
//   node scripts/sheet.mjs 870 1228 2879   -> those frames at full size (out/f<frame>.png)
//   SCALE=0.5 node scripts/sheet.mjs 900-1020/12   -> a range every 12 frames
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
for (const a of args) {
  const m = a.match(/^(\d+)-(\d+)(?:\/(\d+))?$/);
  if (m) for (let f = +m[1]; f <= +m[2]; f += +(m[3] || 6)) frames.push(f);
  else frames.push(+a);
}
const sheet = frames.length === 0;
if (sheet) { for (let f = 0; f < 2880; f += 36) frames.push(f); frames.push(2879); }
const scale = +(process.env.SCALE || (sheet ? 0.25 : 1));

const serveUrl = await bundle({ entryPoint: path.join(root, "src/index.ts") });
const browser = await openBrowser("chrome");
const inputProps = { audio: false };
const composition = await selectComposition({ serveUrl, id: "AskTheChapter", inputProps, puppeteerInstance: browser });
const files = [];
for (const frame of frames) {
  const output = path.join(outDir, sheet ? `b${String(files.length).padStart(3, "0")}.png` : `f${frame}.png`);
  await renderStill({ serveUrl, composition, frame, output, scale, inputProps, puppeteerInstance: browser, imageFormat: "png" });
  files.push(output);
  process.stdout.write(`${frame} `);
}
await browser.close({ silent: true });
console.log();
if (sheet) {
  const dest = path.join(root, "out", "sheet.png");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-framerate", "1", "-i", path.join(outDir, "b%03d.png"),
    "-vf", "pad=iw+6:ih+6:3:3:0xD8D0C4,tile=9x9", "-frames:v", "1", dest]);
  console.log("sheet:", dest);
}
