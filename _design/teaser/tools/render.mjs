// node tools/render.mjs [--fps 60] [--workers 4] [--preview] [--from s] [--to s] [--out file.mp4]
// Deterministic frame render: frame n = window.seek(n / fps) → screenshot → ffmpeg (no frames on disk).
// Motion blur is real accumulation: on frames where window.mb(t) > 1 the renderer captures
// that many sub-frames across a 324° shutter and averages them before encoding.
// Workers render contiguous segments in parallel (one Chromium each); segments are encoded
// with identical settings and joined losslessly with the concat demuxer, then muxed with audio.
import { chromium } from "/Users/thalhat/figurints/node_modules/playwright/index.mjs";
import { spawn, execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync, existsSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { PNG } = require("pngjs");

const here = dirname(fileURLToPath(import.meta.url)), root = resolve(here, "..");
const a = process.argv.slice(2), opt = (k, d) => { const i = a.indexOf("--" + k); return i < 0 ? d : a[i + 1]; }, has = k => a.includes("--" + k);
const fmt = opt("f", "v"), fps = +opt("fps", 60), preview = has("preview");
const [VW, VH] = fmt === "v" ? [1080, 1920] : [1920, 1080];
const SHUTTER = 0.9;
const enc = preview
  ? ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "23", "-preset", "veryfast", "-vf", `scale=${VW / 2}:${VH / 2}:flags=lanczos`]
  : ["-c:v", "libx264", "-pix_fmt", "yuv420p", "-crf", "16", "-preset", "slow", "-profile:v", "high", "-tune", "film", "-x264-params", "keyint=120:min-keyint=120:scenecut=0"];

// ── worker: render frames [f0, f1) into one segment ──
if (has("seg")) {
  const f0 = +opt("f0"), f1 = +opt("f1"), out = opt("seg");
  const b = await chromium.launch({ args: ["--force-color-profile=srgb", "--disable-lcd-text"] });
  const page = await b.newPage({ viewport: { width: VW, height: VH }, deviceScaleFactor: 1 });
  const errs = []; page.on("pageerror", e => errs.push(String(e)));
  await page.goto(`file://${root}/index.html${opt("q") ? "?" + opt("q") : ""}`);
  await page.evaluate(() => window.READY);
  const cdp = await page.context().newCDPSession(page);
  const shot = async t => { await page.evaluate(t => window.seek(t), t); const r = await cdp.send("Page.captureScreenshot", { format: "png", optimizeForSpeed: true }); return Buffer.from(r.data, "base64"); };
  const ff = spawn("ffmpeg", ["-v", "error", "-y", "-f", "image2pipe", "-framerate", String(fps), "-c:v", "png", "-i", "-", ...enc, "-r", String(fps), out], { stdio: ["pipe", "inherit", "inherit"] });
  const t0 = Date.now(); let blurred = 0;
  for (let f = f0; f < f1; f++) {
    const t = f / fps, n = preview ? 1 : await page.evaluate(t => window.mb(t), t);
    let png;
    if (n <= 1) png = await shot(t);
    else {
      blurred++;
      let acc = null, W = 0, H = 0;
      for (let k = 0; k < n; k++) {
        const ts = t + ((k + 0.5) / n - 0.5) * SHUTTER / fps;
        const img = PNG.sync.read(await shot(Math.max(0, ts)));
        if (!acc) { W = img.width; H = img.height; acc = new Uint32Array(W * H * 3); }
        const d = img.data; for (let i = 0, j = 0; i < d.length; i += 4, j += 3) { acc[j] += d[i]; acc[j + 1] += d[i + 1]; acc[j + 2] += d[i + 2]; }
      }
      const o = new PNG({ width: W, height: H, colorType: 2, inputColorType: 2, inputHasAlpha: false });
      const buf = Buffer.alloc(W * H * 3); for (let j = 0; j < buf.length; j++) buf[j] = Math.round(acc[j] / n);
      o.data = buf;
      png = PNG.sync.write(o, { colorType: 2, inputColorType: 2, inputHasAlpha: false, deflateLevel: 1 });
    }
    if (!ff.stdin.write(png)) await new Promise(r => ff.stdin.once("drain", r));
    if ((f - f0) % 120 === 0) console.log(`[${f0}-${f1}] ${f - f0}/${f1 - f0}  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  }
  ff.stdin.end();
  await new Promise((r, j) => ff.on("close", c => (c ? j(new Error("ffmpeg " + c)) : r())));
  await b.close();
  if (errs.length) { console.error("page errors:\n" + errs.join("\n")); process.exit(1); }
  console.log(`[${f0}-${f1}] done, ${blurred} blurred frames, ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  process.exit(0);
}

// ── main: split, run workers, concat, mux ──
const DUR = 12, from = +opt("from", 0), to = +opt("to", DUR);
const F0 = Math.round(from * fps), F1 = Math.round(to * fps), workers = +opt("workers", 4);
const out = resolve(opt("out", `${root}/out/chaptos-teaser-${fmt === "v" ? "9x16" : "16x9"}${preview ? "-preview" : ""}.mp4`));
const tmp = `${root}/out/.segs-${fmt}${preview ? "-p" : ""}`; rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });
// segment boundaries on 2-second (keyframe) multiples so every segment opens on an IDR
const per = Math.ceil((F1 - F0) / workers / 120) * 120, segs = [];
for (let s = F0; s < F1; s += per) segs.push([s, Math.min(F1, s + per)]);
const t0 = Date.now();
await Promise.all(segs.map(([s, e], i) => new Promise((res, rej) => {
  const p = spawn(process.execPath, [fileURLToPath(import.meta.url), "--seg", `${tmp}/s${String(i).padStart(2, "0")}.mp4`, "--f0", String(s), "--f1", String(e), "--f", fmt, "--fps", String(fps), ...(preview ? ["--preview"] : [])], { stdio: "inherit" });
  p.on("close", c => (c ? rej(new Error("worker " + i + " failed")) : res()));
})));
writeFileSync(`${tmp}/list.txt`, segs.map((_, i) => `file 's${String(i).padStart(2, "0")}.mp4'`).join("\n"));
const video = `${tmp}/video.mp4`;
execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", `${tmp}/list.txt`, "-c", "copy", video]);
const audio = `${root}/out/mix.wav`;
const aStart = from;
execFileSync("ffmpeg", ["-v", "error", "-y", "-i", video, "-ss", String(aStart), "-t", String(to - from), "-i", audio,
  "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-c:a", "aac", "-b:a", "320k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart", "-shortest", out]);
rmSync(tmp, { recursive: true, force: true });
console.log(`→ ${out}  (${(statSync(out).size / 1e6).toFixed(1)} MB, ${((Date.now() - t0) / 1000).toFixed(0)}s)`);
