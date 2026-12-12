import { chromium } from "playwright";
const F = "file:///Users/thalhat/figurints/_design/Dashboard%20Universal%20Paper%20Mock.html";
const OUT = process.env.OUT!;
(async () => {
  const b = await chromium.launch();
  for (const [w, h, theme, org, tag] of [[1440,900,"day","robotics","d"],[1440,900,"night","frat","n"],[390,844,"day","run","m"]] as const) {
    const p = await b.newPage({ viewport: { width: w, height: h } });
    const errs: string[] = []; p.on("pageerror", e => errs.push(String(e)));
    await p.goto(F); await p.waitForTimeout(400);
    await p.evaluate(([t,o]) => { document.documentElement.dataset.theme = t; (document.querySelector(`[data-org="${o}"]`) as HTMLElement).click(); }, [theme, org]);
    await p.waitForTimeout(2200);
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    await p.screenshot({ path: `${OUT}/u-${tag}.png`, fullPage: true });
    console.log(tag, "overflow", ov, errs);
  }
  await b.close();
})();
