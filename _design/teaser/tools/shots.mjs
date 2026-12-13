// node tools/shots.mjs <dir> t1,t2,… [--f w|v] [--sheet cols]  → PNG per time (+ contact sheet)
import { chromium } from "/Users/thalhat/figurints/node_modules/playwright/index.mjs";
import { mkdirSync, rmSync } from "node:fs";
import { execFileSync } from "node:child_process";
const root = new URL("..", import.meta.url).pathname;
const a = process.argv.slice(2), opt = k => { const i = a.indexOf("--" + k); return i < 0 ? null : a[i + 1]; };
const dir = root + "qa/" + a[0]; rmSync(dir, { recursive: true, force: true }); mkdirSync(dir, { recursive: true });
let times = a[1].includes(":") ? (() => { const [s, e, st] = a[1].split(":").map(Number); const r = []; for (let t = s; t < e - 1e-9; t += st) r.push(+t.toFixed(4)); return r; })() : a[1].split(",").map(Number);
const f = opt("f") || "v", dims = f === "v" ? [1080, 1920] : [1920, 1080];
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: dims[0], height: dims[1] } });
const errs = []; p.on("pageerror", e => errs.push(String(e))); p.on("console", m => m.type() === "error" && errs.push(m.text()));
await p.goto(`file://${root}index.html${opt("q") ? "?" + opt("q") : ""}`); await p.evaluate(() => window.READY);
for (const t of times) { await p.evaluate(t => window.seek(t), t); await p.screenshot({ path: `${dir}/t${t.toFixed(3).padStart(7, "0")}.png` }); }
await b.close();
if (errs.filter(e => !e.includes("ERR_FILE_NOT_FOUND")).length) console.log("ERRORS:\n" + errs.join("\n"));
const cols = +(opt("sheet") || 0);
if (cols) {
  const sw = f === "v" ? 270 : 480, sh = f === "v" ? 480 : 270;
  execFileSync("ffmpeg", ["-v", "error", "-y", "-pattern_type", "glob", "-i", `${dir}/t*.png`, "-vf", `scale=${sw}:${sh},tile=${cols}x${Math.ceil(times.length / cols)}:padding=4:color=black`, "-frames:v", "1", `${dir}/sheet.png`]);
}
console.log(`${times.length} frames → ${dir}`);
