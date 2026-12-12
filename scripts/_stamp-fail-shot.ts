// The three failure paths in _design/Event Add Stamp Mock.html, 4x slow-mo, frames at key beats.
import { chromium } from "playwright";
import path from "node:path";
const OUT = process.env.OUT ?? "_screenshots/stamp-fail";
// [case, frames as ms after Add (real-speed ms; multiplied by 4 here)]
const CASES: [string, number[]][] = [["fast", [1150, 1500, 2050, 2500, 3200]], ["mid", [700, 1000, 1500, 2300]], ["late", [3000, 4500, 5200, 6500]]];
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  p.on("pageerror", e => console.log("pageerror", String(e)));
  p.on("console", m => { if (m.type() === "error") console.log("console", m.text()); });
  await p.goto("file://" + path.resolve("_design/Event Add Stamp Mock.html"));
  await p.waitForTimeout(400);
  await p.evaluate("toggleSlow()");
  for (const [name, frames] of CASES) {
    await p.evaluate(`replayFail('${name}')`);
    const t0 = Date.now() + 900 * 4;   // replay presses Add 900ms (×4) later
    for (const f of frames) {
      const wait = t0 + f * 4 - Date.now();
      if (wait > 0) await p.waitForTimeout(wait);
      await p.screenshot({ path: `${OUT}/${name}-${String(f).padStart(4, "0")}.png` });
    }
    const st = await p.evaluate(`({ err: document.querySelector('.err-band')?.innerText ?? null, btn: document.querySelector('#add1').textContent, title: document.querySelector('#title').value, toast: document.querySelector('.fail-toast')?.innerText ?? null, rows: document.querySelectorAll('#tl .ev').length })`);
    console.log(name, JSON.stringify(st));
    await p.waitForTimeout(1500);
  }
  await b.close();
})();
