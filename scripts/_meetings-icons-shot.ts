// Meetings page empty and broken states, phone sheet, agenda templates on :3000. READ-ONLY: every non-GET /api call is aborted.
// OUT=… [ONLY=a,b] npx tsx --env-file=.env.local scripts/_meetings-icons-shot.ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, type Page } from "playwright";
import { mkdirSync } from "node:fs";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const BASE = "http://localhost:3000", SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT ?? "_screenshots/meetings-icons";
const ONLY = process.env.ONLY?.split(",");
mkdirSync(OUT, { recursive: true });
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
type S = { n: string; w: number; theme?: string; path?: string; cal?: "past" | "none" | "fail"; tpl?: unknown[]; member?: boolean; go?: (p: Page) => Promise<void> };
const more = async (p: Page) => { await p.locator(".led-row").first().click(); await p.waitForTimeout(2500); await p.getByRole("button", { name: "More", exact: true }).last().click(); await p.waitForTimeout(900); };
const tpl = [{ id: 1, name: "Chapter night", category: "chapter", body: "## Roll call\n## Reports", isDefault: true, uses: 0, updatedAt: "2026-12-01T00:00:00Z", createdAt: "2026-12-01T00:00:00Z" }];
const T = "/chapter/templates";
const scenes: S[] = [
  { n: "day", w: 1440, cal: "past" }, { n: "night", w: 1440, theme: "dusk", cal: "past" }, { n: "phone", w: 390, cal: "past" }, { n: "phone-night", w: 390, theme: "dusk", cal: "past" },
  { n: "dayone", w: 1440, cal: "none" }, { n: "fail", w: 1440, cal: "fail" }, { n: "fail-phone", w: 390, theme: "dusk", cal: "fail" },
  { n: "more-phone", w: 390, cal: "past", go: more },
  { n: "desk", w: 1440, path: T, tpl: [] }, { n: "desk-phone", w: 390, theme: "dusk", path: T, tpl: [] },
  { n: "shelf", w: 1440, path: T, tpl, go: async p => { await p.locator('main input').first().fill("zzqq"); await p.waitForTimeout(500); } },
  { n: "locked", w: 1440, path: T, tpl: [], member: true },
];
process.on("unhandledRejection", e => { if (!/disposed|closed|route.fetch|JSON/i.test(String(e))) throw e; }); // a stub in flight when its page closes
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
    p.on("response", r => { if (r.status() >= 400 && r.url().includes("/api/")) console.log(s.n, r.status(), new URL(r.url()).pathname); });
    p.on("requestfailed", r => { if (r.url().includes("/api/")) console.log(s.n, "failed", r.method(), new URL(r.url()).pathname, r.failure()?.errorText); });
    p.on("pageerror", e => console.log(s.n, "ERR", e.message.slice(0, 200)));
    await p.routeWebSocket(u => !u.host.startsWith("localhost"), () => {}); // no live minutes connection
    await p.route("**/api/**", async r => {
      const u = new URL(r.request().url());
      if (r.request().method() !== "GET") return r.abort();
      if (u.pathname === "/api/calendar/agenda-templates" && s.tpl) return r.fulfill({ json: s.tpl });
      if (u.pathname === "/api/calendar" && s.cal === "none") return r.fulfill({ json: [] });
      if (u.pathname === "/api/calendar" && s.cal === "fail") return r.fulfill({ status: 500, json: { error: "x" } });
      if (u.pathname === "/api/auth/me") {
        const res = await r.fetch(); const j = await res.json();
        if (j?.terms) j.terms.acceptedVersion = j.terms.version; // this browser only
        if (s.member && j) { j.permissions = 0; j.isOrgAdmin = false; j.isPlatformAdmin = false; }
        return r.fulfill({ response: res, json: j });
      }
      return r.continue();
    });
    try {
      await p.goto(`${BASE}/org/${SLUG}${s.path ?? "/chapter"}`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await p.addStyleTag({ content: "nextjs-portal,.fls{display:none!important}" }).catch(() => {});
      await p.waitForSelector("main .sec-label, main .mt1-cta, main .pp-art", { timeout: 60000 }); await p.waitForTimeout(5000);
      if (s.go) await s.go(p);
      console.log(s.n, await p.evaluate(() => JSON.stringify({ tiles: document.querySelectorAll("main .pp-tile").length, over: document.documentElement.scrollWidth - innerWidth,
        art: [...document.querySelectorAll("main .pp-art, .bsheet .pp-art")].map(e => { const r = e.getBoundingClientRect(); return [e.getAttribute("class"), Math.round(r.left), Math.round(r.top), Math.round(r.width)].join(","); }) })));
      if (!s.go) { const h = await p.evaluate(() => Math.max(...[...document.querySelectorAll("main, .page-ambient")].map(e => e.scrollHeight))); await p.setViewportSize({ width: w, height: Math.min(h + 80, 2600) }); await p.waitForTimeout(500); }
      await p.screenshot({ path: `${OUT}/${s.n}.png` });
    } catch (e) { console.log(s.n, "FAIL", String(e).slice(0, 160)); await p.screenshot({ path: `${OUT}/${s.n}-fail.png` }); }
    await ctx.close();
  }
  await b.close();
})();
