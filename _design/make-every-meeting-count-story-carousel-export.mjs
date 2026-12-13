// Renders each slide of "Make Every Meeting Count Story Carousel.html" to a 1080×1350 PNG.
// Usage: node _design/make-every-meeting-count-story-carousel-export.mjs [scale]   (scale 1 = Instagram native, 2 = retina)
import { chromium } from "/Users/thalhat/figurints/node_modules/playwright/index.mjs";
import { mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, "make-every-meeting-count-story-carousel");
const scale = Number(process.argv[2] || 1);
mkdirSync(out, { recursive: true });

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1300, height: 1500 }, deviceScaleFactor: scale });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
await page.goto(pathToFileURL(join(here, "Make Every Meeting Count Story Carousel.html")).href);
await page.evaluate(() => document.fonts.ready);
await page.addStyleTag({ content: ":root{--z:1} .deck{padding:0;gap:0}" });
await page.waitForTimeout(300);

const slides = page.locator(".slide");
const n = await slides.count();
for (let i = 0; i < n; i++) {
  const s = slides.nth(i);
  const box = await s.boundingBox();
  if (Math.round(box.width) !== 1080 || Math.round(box.height) !== 1350) throw new Error(`slide ${i + 1} is ${box.width}×${box.height}`);
  await s.screenshot({ path: join(out, `slide-${await s.getAttribute("data-n")}.png`) });
}
// overflow check: nothing may poke past its slide's stage
const spill = await page.evaluate(() =>
  [...document.querySelectorAll(".slide")].map((s) => {
    const st = s.querySelector(".stage").getBoundingClientRect();
    const ft = s.querySelector(".foot").getBoundingClientRect();
    return { n: s.dataset.n, stageBottom: Math.round(st.bottom), footTop: Math.round(ft.top) };
  }),
);
console.log(JSON.stringify(spill));
console.log(errors.length ? "errors: " + errors.join(" | ") : "no console errors");
await browser.close();
