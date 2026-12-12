// "Move a date" in _design/Event Add Stamp Mock.html: dense frames through the travel (4x slow-mo),
// and the card's on-screen top sampled every frame to check the motion has no kinks.
import { chromium } from "playwright";
import path from "node:path";
const OUT = process.env.OUT ?? "_screenshots/stamp-move";
const DIR = process.env.DIR ?? "down";   // down: Park cleanup Oct 21 → Nov 28; up: Friendsgiving Nov 21 → Sep 10
(async () => {
  const b = await chromium.launch();
  const p = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  p.on("pageerror", e => console.log("pageerror", String(e)));
  await p.goto("file://" + path.resolve("_design/Event Add Stamp Mock.html"));
  await p.waitForTimeout(400);
  await p.evaluate("toggleSlow()");
  if (DIR === "up") await p.evaluate(`(() => { const o = editDemo; window.editDemo = k => { renderTL(); const row = [...document.querySelectorAll('#tl .ev')].find(r => r._ev.title === 'Friendsgiving'); scrollTo(0, row.getBoundingClientRect().top + scrollY - innerHeight * .4); openEdit(row); setTimeout(() => { S.date = '2026-09-10'; syncP1(); setTimeout(save, 900 * slow); }, 700 * slow); }; })()`);
  // sample the moving card's top every animation frame
  await p.evaluate(`(() => { window.__samples = []; const name = ${JSON.stringify(DIR === "up" ? "Friendsgiving" : "Park cleanup")}; const tick = () => { const r = [...document.querySelectorAll('#tl .ev')].find(e => e._ev?.title === name); if (r && document.body.classList.contains('closed')) __samples.push([Math.round(performance.now()), Math.round(r.getBoundingClientRect().top)]); requestAnimationFrame(tick); }; requestAnimationFrame(tick); })()`);
  await p.evaluate("editDemo('move')");
  const t0 = Date.now() + 1600 * 4;
  for (const f of [400, 550, 700, 850, 1000, 1150, 1400, 1700]) {
    const wait = t0 + f * 4 - Date.now();
    if (wait > 0) await p.waitForTimeout(wait);
    await p.screenshot({ path: `${OUT}/${DIR}-${String(f).padStart(4, "0")}.png` });
  }
  await p.waitForTimeout(2500 * 4);
  const smp: [number, number][] = await p.evaluate("__samples");
  // velocity per frame; a kink is a sudden velocity jump between consecutive frames
  const v = smp.slice(1).map((s, n) => (s[1] - smp[n][1]) / Math.max(1, s[0] - smp[n][0]));
  const jumps = v.slice(1).map((x, n) => Math.abs(x - v[n])).sort((a, b) => b - a).slice(0, 5).map(x => x.toFixed(3));
  console.log(DIR, "frames", smp.length, "max px/ms", Math.max(...v.map(Math.abs)).toFixed(3), "largest frame-to-frame velocity jumps", jumps.join(" "));
  const t00 = smp[0][0];
  const idx = v.slice(1).map((x, n) => [Math.abs(x - v[n]), n + 1] as [number, number]).sort((a, b) => b[0] - a[0]).slice(0, 6);
  for (const [j, n] of idx) console.log("  jump", j.toFixed(3), "at", ((smp[n][0] - t00) / 4).toFixed(0) + "ms(real)", "around", JSON.stringify(smp.slice(Math.max(0, n - 2), n + 3).map(x => x[1])));
  console.log("order", JSON.stringify(await p.evaluate(`[...document.querySelectorAll('#tl .ev')].map(r => r._ev.title.slice(0, 12) + ' ' + r._ev.date.slice(5))`)));
  await b.close();
})();
