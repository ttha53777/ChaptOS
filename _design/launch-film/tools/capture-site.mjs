// node tools/capture-site.mjs → assets/site/*.png + site-report.json
import { chromium } from "/Users/thalhat/figurints/node_modules/playwright/index.mjs";
import { writeFileSync } from "node:fs";
const out = new URL("../assets/site/", import.meta.url).pathname;
const b = await chromium.launch();
const report = {};
for (const [name, vp] of [["desk", { width: 1920, height: 1080 }], ["phone", { width: 430, height: 932 }]]) {
  const p = await b.newPage({ viewport: vp, deviceScaleFactor: 2 });
  await p.goto("https://chaptos.com", { waitUntil: "networkidle", timeout: 60000 });
  await p.waitForTimeout(1500);
  await p.screenshot({ path: out + `${name}-fold.png` });
  // scroll through to trigger reveals
  const H = await p.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < H; y += vp.height * 0.7) { await p.evaluate(y => scrollTo(0, y), y); await p.waitForTimeout(350); }
  await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(600);
  await p.screenshot({ path: out + `${name}-full.png`, fullPage: true });
  if (name === "desk") {
    report.title = await p.title();
    report.text = await p.evaluate(() => document.body.innerText.slice(0, 6000));
    report.fonts = await p.evaluate(() => [...new Set([...document.querySelectorAll("*")].map(e => getComputedStyle(e).fontFamily))].slice(0, 20));
    report.links = await p.evaluate(() => [...document.querySelectorAll("link[rel*=icon], meta[property^=og]")].map(l => l.outerHTML));
    report.svgs = await p.evaluate(() => [...document.querySelectorAll("header svg, nav svg, a[href='/'] svg")].slice(0, 5).map(s => s.outerHTML.slice(0, 3000)));
    // per-section screenshots
    const secs = await p.$$("section");
    report.sections = secs.length;
    for (let i = 0; i < secs.length && i < 14; i++) { try { await secs[i].scrollIntoViewIfNeeded(); await p.waitForTimeout(500); await secs[i].screenshot({ path: out + `sec-${String(i).padStart(2, "0")}.png` }); } catch (e) {} }
  }
  await p.close();
}
writeFileSync(out + "site-report.json", JSON.stringify(report, null, 1));
await b.close();
console.log("ok");
