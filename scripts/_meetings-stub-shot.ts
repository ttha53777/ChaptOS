// Read-only: /org/<slug>/chapter On deck calendar + Past meetings date stubs, desktop + phone.
// Any non-GET to /api is aborted so nothing can write to the shared DB.
// tsx --env-file=.env.local scripts/_meetings-stub-shot.ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium } from "playwright";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const BASE = "http://localhost:3000", SLUG = "lpe", OUT = "_screenshots/meetings-stub";
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
(async () => {
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const m = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true } });
  await prisma.$disconnect();
  const b = await chromium.launch();
  const runs: [string, string, number][] = [["ivory-1440", "ivory", 1440], ["dusk-1440", "dusk", 1440], ["ivory-390", "ivory", 390], ["ivory-700", "ivory", 700]];
  for (const [name, theme, w] of runs) {
    const ctx = await b.newContext({ viewport: { width: w, height: 1000 } });
    await ctx.addCookies([
      { name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(m.brotherId), url: BASE },
      { name: "active_org_id", value: String(org.id), url: BASE },
    ]);
    await ctx.addInitScript(([t]) => { try { localStorage.setItem("chaptos:aesthetic:v1", "paper"); localStorage.setItem("chaptos:theme:v1", t); } catch {} }, [theme]);
    const p = await ctx.newPage();
    const errs: string[] = [];
    p.on("pageerror", e => errs.push(String(e)));
    await p.route(/\/api\//, r => r.request().method() === "GET" ? r.fallback() : r.abort());
    // this org has no upcoming meeting, so add one a week out (copied from a real row) to show On deck
    await p.route(/\/api\/calendar\?category=chapter/, async r => {
      if (r.request().method() !== "GET") return r.abort();
      const res = await r.fetch(); const rows = await res.json();
      const d = new Date(); d.setDate(d.getDate() + 7);
      const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      const list = Array.isArray(rows) ? rows : rows.events ?? [];
      const next = { ...list[0], id: 999999, date: day, time: "19:00", title: "Chapter Meeting", location: "Kirkland Hall 204", description: "", notesSummary: null, mandatory: true };
      return r.fulfill({ json: Array.isArray(rows) ? [next, ...rows] : { ...rows, events: [next, ...list] } });
    });
    await p.goto(`${BASE}/org/${SLUG}/chapter`, { waitUntil: "domcontentloaded" });
    await p.addStyleTag({ content: "nextjs-portal{display:none!important} .ui-modal:has(.tg){display:none!important}" }).catch(() => {});
    for (let tries = 0; ; tries++) {
      try { await p.waitForSelector(".led-row", { timeout: 40000 }); break; }
      catch { if (tries >= 2) { await p.screenshot({ path: `${OUT}/fail-${name}.png` }); throw new Error("no rows"); } await p.reload({ waitUntil: "domcontentloaded" }); }
    }
    await p.addStyleTag({ content: ".ui-modal:has(.tg){display:none!important}" });
    await p.waitForTimeout(1500);
    await p.locator(".ondeck").first().scrollIntoViewIfNeeded().catch(() => {});
    await p.evaluate(() => document.querySelector(".ondeck")?.scrollIntoView({ block: "start" }));
    await p.evaluate(() => window.scrollBy(0, -60));
    await p.screenshot({ path: `${OUT}/${name}.png` });
    if (name === "ivory-1440" || name === "ivory-390") {
      await p.evaluate(() => document.querySelector(".ondeck")?.classList.add("live"));
      await p.locator(".ondeck").screenshot({ path: `${OUT}/${name}-live.png` });
    }
    const info = await p.evaluate(() => {
      const d = document.querySelector(".led-date") as HTMLElement | null, c = document.querySelector(".od-cal") as HTMLElement | null;
      return { over: document.documentElement.scrollWidth - innerWidth, stubW: d?.getBoundingClientRect().width, calW: c?.getBoundingClientRect().width, calBand: c && getComputedStyle(c.querySelector(".top")!).backgroundColor };
    });
    console.log(name, JSON.stringify(info), "errors", errs);
    await ctx.close();
  }
  await b.close();
})();
