// Dashboard paper drawings (Mixed) on :3000. READ-ONLY: every non-GET /api call is aborted,
// and the layout, live check-in and activity states are stubbed in the browser.
// OUT=… tsx --env-file=.env.local scripts/_mixed-icons-shot.ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, type Page } from "playwright";
import { mkdirSync } from "node:fs";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const BASE = "http://localhost:3000", SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT ?? "_screenshots/mixed-icons";
const ONLY = process.env.ONLY?.split(",");
mkdirSync(OUT, { recursive: true });
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
const now = Date.now(), iso = (m: number) => new Date(now + m * 60000).toISOString();
const live = {
  event: { id: 999999, title: "Chapter meeting", date: iso(0).slice(0, 10), time: "8:00 PM", location: "House", mandatory: true },
  state: "open", openedAt: iso(-12), closedAt: null, closedByName: null, cancelledAt: null, msRemaining: 40 * 60000,
  me: { checkedIn: false, checkedInAt: null, excuse: null }, presentCount: 21, eligibleCount: 34, recent: [],
};
type S = { n: string; w: number; h?: number; theme?: string; live?: boolean; act?: "error" | "empty"; go?: (p: Page) => Promise<void> };
const scenes: S[] = [
  { n: "day", w: 1440 }, { n: "night", w: 1440, theme: "dusk" }, { n: "tablet", w: 820 },
  { n: "phone", w: 390, h: 844 }, { n: "phone-night", w: 390, h: 844, theme: "dusk" },
  { n: "phone-sheet", w: 390, h: 844, go: async p => { await p.locator(".dw-glance").first().click(); await p.waitForTimeout(700); } },
  { n: "arrange", w: 1440, go: async p => { await p.click(".ba-chip.customize"); await p.waitForTimeout(900); await p.locator(".dn-cover").first().click().catch(() => {}); await p.waitForTimeout(400); } },
  { n: "end", w: 1440, live: true, go: async p => { await p.getByText("End check-in…").first().click({ timeout: 9000 }); await p.waitForTimeout(700); } },
  { n: "end-phone", w: 390, h: 844, live: true, go: async p => { await p.getByText("End check-in…").first().click({ timeout: 9000 }); await p.waitForTimeout(700); } },
  { n: "spot", w: 1440, go: async p => { await p.locator('section[aria-label="Activity"]').first().click(); await p.waitForTimeout(1800); } },
  { n: "spot-error", w: 1440, act: "error", go: async p => { await p.locator('section[aria-label="Activity"]').first().click(); await p.waitForTimeout(1800); } },
  { n: "spot-nomatch-phone", w: 1100, theme: "dusk", go: async p => { await p.locator('section[aria-label="Activity"]').first().click(); await p.waitForTimeout(1500); await p.fill(".asp-search input", "zzqq"); await p.waitForTimeout(500); } },
];
(async () => {
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const m = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true } });
  await prisma.$disconnect();
  const b = await chromium.launch({ channel: "chrome" });
  for (const s of scenes) {
    if (ONLY && !ONLY.includes(s.n)) continue;
    const ctx = await b.newContext({ viewport: { width: s.w, height: s.h ?? 1000 }, reducedMotion: "reduce" });
    await ctx.addCookies([{ name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(m.brotherId), url: BASE }, { name: "active_org_id", value: String(org.id), url: BASE }]);
    await ctx.addInitScript(t => { try { localStorage.setItem("chaptos:aesthetic:v1", "paper"); localStorage.setItem("chaptos:theme:v1", t); } catch {} }, s.theme ?? "ivory");
    const p = await ctx.newPage();
    p.on("requestfailed", r => { if (r.url().includes("/api/")) console.log(s.n, "failed", r.method(), new URL(r.url()).pathname, r.failure()?.errorText); });
    p.on("response", r => { if (r.status() >= 400 && r.url().includes("/api/")) console.log(s.n, r.status(), new URL(r.url()).pathname); });
    p.on("pageerror", e => console.log(s.n, "ERR", e.message.slice(0, 200)));
    await p.route("**/api/**", async r => {
      const req = r.request(), u = new URL(req.url());
      if (req.method() !== "GET") return r.abort();
      if (u.pathname === "/api/attendance/live") return r.fulfill({ json: s.live ? live : null });
      if (u.pathname === "/api/activity" && u.searchParams.has("limit") && s.act === "error") return r.fulfill({ status: 500, json: { error: "x" } });
      if (u.pathname === "/api/auth/me") {
        const res = await r.fetch(); const j = await res.json();
        if (j?.org) j.org.dashboardLayout = { top: ["announcement"], main: ["next", "week", "activity", "money", "gpa", "social"], rail: ["needs", "members", "treasury", "docs", "dues", "service"], hidden: [], numbers: ["members", "week", "tasks"] };
        if (j?.terms) j.terms.acceptedVersion = j.terms.version; // hides the gate in this browser only
        return r.fulfill({ response: res, json: j });
      }
      return r.continue();
    });
    try {
      await p.goto(`${BASE}/org/${SLUG}`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await p.addStyleTag({ content: "nextjs-portal,.fls{display:none!important}" }).catch(() => {});
      await p.waitForSelector(".dash .card-h h2.pp-mark", { timeout: 90000, state: "attached" });
      await p.waitForFunction(() => !document.querySelector(".dash .skel, .rail-skel, .tk-skel"), null, { timeout: 40000 }).catch(() => console.log(s.n, "still loading"));
      await p.waitForTimeout(5000);
      if (s.go) await s.go(p);
      else {
        const bad = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>(".dash .card-h")].filter(h => h.offsetWidth).flatMap(h => {
          const c = h.getBoundingClientRect(), t = h.querySelector("h2")?.getBoundingClientRect(); if (!t || !t.width) return [];
          const hit = [...h.children].some(e => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.right > c.right + 1 || (!e.matches("h2,.pp-art") && r.left < t.right && r.bottom > t.top && r.top < t.bottom)); });
          return hit || t.height > 34 ? [h.innerText.replace(/\n/g, " | ")] : [];
        }));
        console.log(s.n, "headings", await p.locator(".dash .card-h h2.pp-mark").count(), "bad", JSON.stringify(bad), "overflow", await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
        // grow the viewport to the scroller's height so one shot holds the page
        const h = await p.evaluate(() => Math.max(...[...document.querySelectorAll("main, .page-ambient")].map(e => e.scrollHeight)));
        await p.setViewportSize({ width: s.w, height: Math.min(h + 80, 3200) }); await p.waitForTimeout(600);
      }
      await p.screenshot({ path: `${OUT}/${s.n}.png` }); console.log("shot", s.n);
    } catch (e) { console.log(s.n, "FAIL", String(e).slice(0, 200), p.url()); await p.screenshot({ path: `${OUT}/${s.n}-fail.png` }); }
    await ctx.close();
  }
  await b.close();
})();
