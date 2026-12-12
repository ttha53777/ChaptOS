// Editing in _design/Event Add Stamp Mock.html: change a time (in place), move a date (travel), no changes.
// 4x slow-mo; frames are ms after Save is pressed (real speed).
import { chromium } from "playwright";
import path from "node:path";
const OUT = process.env.OUT ?? "_screenshots/stamp-edit";
const CASES: [string, number[]][] = [["time", [-100, 300, 620, 1000, 1500]], ["move", [-100, 300, 700, 1000, 1400, 2100]], ["none", [-100, 150, 600]]];
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  p.on("pageerror", e => console.log("pageerror", String(e)));
  await p.goto("file://" + path.resolve("_design/Event Add Stamp Mock.html"));
  await p.waitForTimeout(400);
  await p.evaluate("toggleSlow()");
  for (const [name, frames] of CASES) {
    await p.evaluate(`editDemo('${name}')`);
    const t0 = Date.now() + (700 + 900) * 4;     // editDemo presses Save 1.6s (×4) later
    for (const f of frames) {
      const wait = t0 + f * 4 - Date.now();
      if (wait > 0) await p.waitForTimeout(wait);
      await p.screenshot({ path: `${OUT}/${name}-${f < 0 ? "pre" : String(f).padStart(4, "0")}.png` });
    }
    await p.waitForTimeout(3000 * 4);
    const st = await p.evaluate(`({ busy, order: [...document.querySelectorAll('#tl .ev')].map(r => r._ev.title + ' ' + r._ev.date + ' ' + (r._ev.start ?? '')).filter(t => /Halloween|Park|Friendsgiving|Dues/.test(t)), closed: document.body.classList.contains('closed'), btn: document.querySelector('#add1').textContent })`);
    console.log(name, JSON.stringify(st));
  }
  await b.close();
})();
