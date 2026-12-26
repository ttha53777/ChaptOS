// Members page headings and empty states on :3000. READ-ONLY: every non-GET /api call is aborted.
// OUT=… [ONLY=a,b] npx tsx --env-file=.env.local scripts/_members-icons-shot.ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, type Page } from "playwright";
import { mkdirSync } from "node:fs";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const BASE = "http://localhost:3000", SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT ?? "_screenshots/members-icons";
const ONLY = process.env.ONLY?.split(",");
mkdirSync(OUT, { recursive: true });
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
type S = { n: string; w: number; theme?: string; empty?: boolean; go?: (p: Page) => Promise<void> };
const none = async (p: Page) => { await p.fill(".roster .search input", "zzqq"); };
const scenes: S[] = [
  { n: "day", w: 1440 }, { n: "night", w: 1440, theme: "dusk" }, { n: "tablet", w: 820 }, { n: "phone", w: 390 }, { n: "phone-night", w: 390, theme: "dusk" },
  { n: "none", w: 1440, go: none }, { n: "none-phone", w: 390, theme: "dusk", go: none }, { n: "empty", w: 1440, empty: true }, { n: "empty-phone", w: 390, empty: true },
  { n: "spot", w: 1440, go: async p => { await p.locator(".roster tbody tr").nth(1).click(); await p.waitForTimeout(1800); } },
];
process.on("unhandledRejection", e => { if (!/disposed|closed|route.fetch/i.test(String(e))) throw e; }); // a stub in flight when its page closes
(async () => {
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const m = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true } });
  await prisma.$disconnect();
  const b = await chromium.launch({ channel: "chrome" });
  for (const s of scenes) {
    if (ONLY && !ONLY.includes(s.n)) continue;
    const w = s.w;
    const ctx = await b.newContext({ viewport: { width: w, height: w < 500 ? 844 : 900 }, reducedMotion: "reduce" });
    await ctx.addCookies([{ name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(m.brotherId), url: BASE }, { name: "active_org_id", value: String(org.id), url: BASE }]);
    await ctx.addInitScript(t => { try { localStorage.setItem("chaptos:aesthetic:v1", "paper"); localStorage.setItem("chaptos:theme:v1", t); } catch {} }, s.theme ?? "ivory");
    const p = await ctx.newPage();
    p.on("pageerror", e => console.log(s.n, "ERR", e.message.slice(0, 200)));
    await p.route("**/api/**", async r => {
      const u = new URL(r.request().url());
      if (r.request().method() !== "GET") return r.abort();
      if (u.pathname === "/api/brothers" && s.empty) return r.fulfill({ json: [] });
      if (u.pathname === "/api/auth/me") {
        const res = await r.fetch(); const j = await res.json();
        if (j?.terms) j.terms.acceptedVersion = j.terms.version; // this browser only
        return r.fulfill({ response: res, json: j });
      }
      return r.continue();
    });
    try {
      await p.goto(`${BASE}/org/${SLUG}/brothers`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await p.addStyleTag({ content: "nextjs-portal,.fls{display:none!important}" }).catch(() => {});
      await p.waitForSelector(".roster .card-h h2.pp-mark", { timeout: 60000 });
      await p.waitForFunction(() => !document.querySelector(".row-skel"), null, { timeout: 40000 }); await p.waitForTimeout(3500);
      if (s.go) await s.go(p);
      console.log(s.n, await p.evaluate(() => JSON.stringify({ tiles: document.querySelectorAll("main .pp-tile").length, over: document.documentElement.scrollWidth - innerWidth,
        head: [...document.querySelector(".roster .card-h")!.children].map(e => { const r = e.getBoundingClientRect(); return [e.tagName, Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)].join(","); }) })));
      if (s.n !== "spot") { const h = await p.evaluate(() => Math.max(...[...document.querySelectorAll("main, .page-ambient")].map(e => e.scrollHeight))); await p.setViewportSize({ width: w, height: Math.min(h + 80, 2600) }); await p.waitForTimeout(500); }
      await p.screenshot({ path: `${OUT}/${s.n}.png` });
    } catch (e) { console.log(s.n, "FAIL", String(e).slice(0, 160)); await p.screenshot({ path: `${OUT}/${s.n}-fail.png` }); }
    await ctx.close();
  }
  await b.close();
})();
