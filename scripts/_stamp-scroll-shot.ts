// Off-screen landings in _design/Event Add Stamp Mock.html: frames mid-flight and landed,
// plus where the flying card ends up vs the row, for each replay case. 4x slow-mo.
import { chromium } from "playwright";
import path from "node:path";
const OUT = process.env.OUT ?? "_screenshots/stamp-scroll";
const CASES: [string, string][] = [["default", "replay()"], ["below", "replay('2026-12-09', 'Toy drive', 'service')"], ["above", "replay('2026-09-17', 'Alumni brunch', 'social', true)"]];
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  p.on("pageerror", e => console.log("pageerror", String(e)));
  await p.goto("file://" + path.resolve("_design/Event Add Stamp Mock.html"));
  await p.waitForTimeout(400);
  await p.evaluate("toggleSlow()");
  for (const [name, call] of CASES) {
    await p.evaluate(call);
    await p.waitForTimeout(900 * 4 - 100);
    await p.screenshot({ path: `${OUT}/${name}-0-start.png` });
    await p.waitForTimeout(100 + 280 * 4);
    await p.screenshot({ path: `${OUT}/${name}-1-mid.png` });
    await p.waitForTimeout(280 * 4 - 40);
    const m = await p.evaluate(`(() => {
      const g = document.querySelector(".flyer"), row = [...document.querySelectorAll("#tl .ev")].find(e => e.style.visibility === "hidden" || e.querySelector(".stamp-ink"));
      function R(e) { if (!e) return null; const b = e.getBoundingClientRect(); return [b.left, b.top, b.width, b.height].map(Math.round); }
      return { flyer: R(g), row: R(row), scrollY: Math.round(scrollY) };
    })()`);
    console.log(name, JSON.stringify(m));
    await p.waitForTimeout(700 * 4);
    await p.screenshot({ path: `${OUT}/${name}-2-landed.png` });
    await p.waitForTimeout(3000 * 4);
  }
  await b.close();
})();
