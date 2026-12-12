// Read-only: screenshots the handoff blog post and drives each demo once.
// W=1440 tsx scripts/_handoff-shot.ts
import { chromium, type Page } from "playwright";
const OUT = "_screenshots/handoff";
const W = Number(process.env.W ?? 1440);
const errs: string[] = [];
const shot = async (p: Page, sel: string, name: string) => {
  const el = p.locator(sel).first();
  await el.scrollIntoViewIfNeeded();
  await p.waitForTimeout(500);
  await el.screenshot({ path: `${OUT}/${W}-${name}.png` });
};
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: W, height: 1000 } });
  p.on("pageerror", e => errs.push(String(e)));
  p.on("console", m => { if (m.type() === "error") errs.push(m.text()); });
  await p.goto("http://localhost:3000/blog/your-board-graduates", { waitUntil: "domcontentloaded" });
  await p.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await p.waitForSelector(".ho-scatter");
  await p.screenshot({ path: `${OUT}/${W}-hero.png` });
  // scatter
  await shot(p, ".ho-scatter", "scatter-0");
  await p.locator(".ho-src li.locked button").nth(1).click();
  await p.locator(".ho-wall .tld-btn").click();
  await shot(p, ".ho-scatter", "scatter-denied");
  await p.locator(".ho-wall .x").click();
  await p.getByRole("button", { name: "File them in Docs" }).click();
  await p.waitForTimeout(4400);
  await shot(p, ".ho-scatter", "scatter-done");
  // library
  await shot(p, ".ho-lib", "lib-0");
  await p.locator(".ho-sec.unfiled .ho-row .main").first().click();
  await shot(p, ".ho-lib", "lib-held");
  await p.locator(".ho-tab", { hasText: "Events" }).click({ force: true });
  await p.locator(".ho-sec.unfiled .ho-row .main").first().click();
  await p.locator(".ho-tab", { hasText: "Recruitment" }).click({ force: true });
  await p.waitForTimeout(300);
  await p.keyboard.press("/");
  await p.keyboard.type("dues");
  await shot(p, ".ho-lib", "lib-search");
  await p.locator(".ho-search button").click();
  console.log("as-buttons", await p.locator(".ho-as button").allInnerTexts()); await p.locator(".ho-as button").nth(1).click();
  await shot(p, ".ho-lib", "lib-member");
  // seat
  await shot(p, ".ho-seats", "seat-0");
  await p.locator(".ho-seat-d .cand").first().click();
  await p.waitForTimeout(1200);
  await shot(p, ".ho-seats", "seat-1");
  for (const role of ["President", "Secretary", "Social chair"]) {
    await p.locator(".ho-seat", { hasText: role }).click();
    await p.locator(".ho-seat-d .cand").first().click();
    await p.waitForTimeout(1100);
  }
  await shot(p, ".ho-seats", "seat-all");
  // term
  await shot(p, ".ho-term", "term-0");
  await p.getByRole("button", { name: "Make it active" }).click();
  await p.waitForTimeout(1200);
  await p.locator(".ho-ask .chips button").first().click();
  await p.waitForTimeout(1200);
  await shot(p, ".ho-term", "term-1");
  await p.locator(".ho-filed li.fresh button").click();
  await shot(p, ".ho-term", "term-old");
  // horizontal overflow check
  const ov = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  console.log("overflow", ov);
  console.log("errors", errs);
  await b.close();
})();
