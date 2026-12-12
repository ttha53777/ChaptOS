import { chromium } from "playwright";
import { DRAFT_STORAGE_KEY, defaultMetrics, emptyDraft } from "../lib/onboarding/draft";
import { CREATE_THEME_STORAGE_KEY } from "../lib/onboarding/create-theme";
import { KIND_TO_TYPE } from "../lib/onboarding/kinds";
import { seatsFromTemplate } from "../lib/onboarding/seats";
import { getOrgType } from "../lib/org-types";

const out = process.argv[2]!;
const kind = "fraternity" as const;
const t = getOrgType(KIND_TO_TYPE[kind])!;
const draft = { ...emptyDraft(), step: "build", name: "Oozma Kappa", kind, founderName: "Mike Wazowski", interviewDone: true,
  enabledWorkflows: t.enabledWorkflows.filter(w => w !== "fundraisers"), metrics: defaultMetrics(kind), seats: seatsFromTemplate(KIND_TO_TYPE[kind]) };

async function main() {
  const b = await chromium.launch();
  const errs: string[] = [];
  for (const [w, h, theme] of [[1440, 900, "ivory"], [1440, 900, "dusk"], [390, 844, "ivory"]] as const) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    await ctx.addInitScript(([a, bb, c, d]) => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem(a, bb); localStorage.setItem(c, d); sessionStorage.setItem("seeded", "1"); } },
      [CREATE_THEME_STORAGE_KEY, theme, DRAFT_STORAGE_KEY, JSON.stringify(draft)] as const);
    const p = await ctx.newPage();
    p.on("pageerror", e => errs.push(String(e)));
    p.on("console", m => { if (m.type() === "error" && !/401|Failed to load resource/.test(m.text())) errs.push(m.text()); });
    await p.goto("http://localhost:3000/create?resume=1");
    await p.waitForSelector(".ocp .rail", { timeout: 60_000 });
    await p.waitForTimeout(1500);
    await p.click('.ocp .rail button[title="Timeline"]');
    await p.waitForSelector(".ocp .tl .kinds", { timeout: 20_000 });
    await p.waitForTimeout(900);
    console.log(w, theme, await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth, document.documentElement.scrollHeight].join(" ")),
      await p.$$eval(".tl .kd[role=checkbox]", n => n.map(x => `${x.getAttribute("aria-label")}:${x.getAttribute("aria-checked")}`).join(", ")));
    await p.screenshot({ path: `${out}/real-${w}-${theme}.png`, fullPage: w < 500 });
    if (w === 1440 && theme === "ivory") {
      const state = async (l: string) => console.log(l, await p.$$eval(".tl .kd[role=checkbox]", n => n.map(x => `${x.getAttribute("aria-label")}:${x.getAttribute("aria-checked")}`).join(", ")), "| slip:", await p.$$eval(".tl .cp", n => n.length), "| toast:", await p.textContent(".tl-toast.on span").catch(() => "-"));
      await p.click('.tl .kd[aria-label="Fundraising"] .bx'); await state("fundraising on →");
      await p.click('.tl .kd[aria-label="Party"] .bx'); await state("party off →");
      await p.click('.tl .kd[aria-label="Party"] .bx'); await state("party on →");
      await p.click('.tl .kd[aria-label="Social"] .bx'); await state("social off →");
      console.log("ideas:", await p.$$eval(".tl .idea", n => n.map(x => x.textContent).join(", ")));
      await p.click('.tl .idea >> text=Rush'); await state("rush added →");
      await p.fill(".tl .kd.own input", "Retreat"); await p.press(".tl .kd.own input", "Enter"); await state("retreat added →");
      await p.fill('.tl .kd[aria-label="Programming"] .kd-t input', "Speakers"); await state("renamed →");
      await p.click('.tl .kd[aria-label="Party"] .sw'); await p.waitForSelector(".tl .pal");
      await p.screenshot({ path: `${out}/real-pal.png` });
      await p.click('.tl .pal button[aria-label="Purple"]');
      console.log("deadline colour:", await p.$eval('.tl .kd[aria-label="Party"]', n => (n as HTMLElement).style.getPropertyValue("--tcl")), "pal open:", await p.$$eval(".tl .pal", n => n.length));
      await p.hover('.tl .kd[aria-label="Community Service"] .kd-t small'); await p.waitForTimeout(500);
      console.log("held:", await p.textContent(".tl .slip-h b"), "| lit:", await p.$$eval(".tl .ev.lit", n => n.map(x => x.textContent).join()));
      await p.screenshot({ path: `${out}/real-interact.png` });
      // persisted draft still parses + carries the edits
      await p.reload(); await p.waitForSelector(".ocp .rail", { timeout: 60_000 }); await p.waitForTimeout(2500); await p.click('.ocp .rail button[title="Timeline"]'); await p.waitForSelector(".ocp .tl .kinds"); await p.waitForTimeout(500); await state("after reload →"); console.log("ideas:", await p.$$eval(".tl .idea", n => n.map(x => x.textContent).join(", ")));
    }
    await ctx.close();
  }
  console.log("errors", errs);
  await b.close();
}
main();
