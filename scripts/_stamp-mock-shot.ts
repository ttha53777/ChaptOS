// Frames of _design/Event Add Stamp Mock.html from pressing Add: flight, landing, stamp, settled.
import { chromium } from "playwright";
import path from "node:path";
const OUT = process.env.OUT ?? "_screenshots/stamp-mock";
const W = Number(process.env.W ?? 1440), H = Number(process.env.H ?? 900);
const AT = [0, 180, 360, 640, 760, 1100, 3200];
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: W, height: H } })).newPage();
  p.on("pageerror", e => console.log("pageerror", String(e)));
  await p.goto("file://" + path.resolve("_design/Event Add Stamp Mock.html"));
  await p.waitForTimeout(500);
  await p.evaluate(() => (window as any).loadExample());
  await p.waitForTimeout(700);
  // 4x slow-mo, real time: screenshot latency stays small next to the motion
  await p.evaluate(() => (window as any).toggleSlow());
  await p.click("#add1");
  const t0 = Date.now();
  for (const t of AT) {
    const wait = t * 4 - (Date.now() - t0);
    if (wait > 0) await p.waitForTimeout(wait);
    await p.screenshot({ path: `${OUT}/f-${String(t).padStart(4, "0")}.png` });
  }
  await b.close();
})();
