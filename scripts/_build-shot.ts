import { chromium } from "playwright";
import { DRAFT_STORAGE_KEY, defaultMetrics, emptyDraft } from "../lib/onboarding/draft";
import { CREATE_THEME_STORAGE_KEY } from "../lib/onboarding/create-theme";
import { KIND_TO_TYPE } from "../lib/onboarding/kinds";
import { seatsFromTemplate } from "../lib/onboarding/seats";
import { getOrgType } from "../lib/org-types";
import { TERMS_VERSION } from "../lib/terms";

const out = process.argv[2]!;
const kind = "fraternity" as const;
const t = getOrgType(KIND_TO_TYPE[kind])!;
const draft = { ...emptyDraft(), step: "build", name: "Oozma Kappa", kind, founderName: "Mike Wazowski", interviewDone: true,
  enabledWorkflows: t.enabledWorkflows, metrics: defaultMetrics(kind), seats: seatsFromTemplate(KIND_TO_TYPE[kind]), ...(process.env.BUILDING ? { termsAccepted: TERMS_VERSION } : {}) };
const sizes = (process.env.SIZES ?? "1440x900,1366x768,1280x720,390x844,375x667").split(",").map(s => s.split("x").map(Number) as [number, number]);

let document_scroll: unknown;
async function main() {
  const b = await chromium.launch();
  for (const [w, h] of sizes) {
    const ctx = await b.newContext({ viewport: { width: w, height: h } });
    await ctx.addInitScript(([a, bb, c, d]) => { if (!sessionStorage.getItem("seeded")) { localStorage.setItem(a, bb); localStorage.setItem(c, d); sessionStorage.setItem("seeded", "1"); } },
      [CREATE_THEME_STORAGE_KEY, process.env.THEME ?? "ivory", DRAFT_STORAGE_KEY, JSON.stringify(draft)] as const);
    const p = await ctx.newPage();
    if (process.env.BUILDING) await p.route("**/api/orgs", () => {}); // hang: hold the building phase
    await p.goto(`http://localhost:3000/create${process.env.BUILDING ? "?resume=1" : ""}`);
    await p.waitForSelector(process.env.BUILDING ? ".ocp .bld" : ".ocp .ticket", { timeout: 60_000 });
    await p.waitForTimeout(1200);
    console.log(`${w}x${h}`, document_scroll = await p.evaluate("document.documentElement.scrollHeight"), await p.evaluate(`[".ocp .top",".ocp .stage",".ocp .ticket",".ocp .tk-top",".ocp .tk-b",".ocp .rail",".ocp .bld"].map(s=>{const e=document.querySelector(s);if(!e)return s+":-";const b=e.getBoundingClientRect();return s.slice(5)+":"+Math.round(b.top)+"-"+Math.round(b.bottom)}).join(" ")`));
    await p.screenshot({ path: `${out}/build-${w}x${h}.png` });
    await ctx.close();
  }
  await b.close();
}
main();
