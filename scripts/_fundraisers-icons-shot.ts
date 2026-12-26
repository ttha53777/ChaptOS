// Fundraisers: list, detail, New dialog, failed and missing. Every fundraiser is made up. READ-ONLY: every non-GET /api call is aborted.
// OUT=… [BASE=…] [ONLY=a,b] npx tsx --env-file=.env.local scripts/_fundraisers-icons-shot.ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, type Page } from "playwright";
import { mkdirSync } from "node:fs";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const BASE = process.env.BASE ?? "http://localhost:3000", SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT ?? "_screenshots/fundraisers-icons";
const ONLY = process.env.ONLY?.split(",");
mkdirSync(OUT, { recursive: true });
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
type S = { n: string; w: number; theme?: string; path?: string; list?: "full" | "none" | "fail"; one?: string; go?: (p: Page) => Promise<void> };
const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const sup = [["Flour and sugar", 42], ["Boxes", 18.5], ["Napkins", 6]].map(([name, cost], i) => ({ id: i + 1, name, cost, position: i }));
const fr = (id: number, name: string, date: string, o: object = {}) => ({ id, calendarEventId: 900 + id, name, date, startTime: "11:00", endTime: "15:00", place: "Library steps", kind: "bake", goal: 400, supplies: sup, spent: 66.5, cameIn: null, made: null, wrappedAt: null, createdAt: "2026-11-01T12:00:00Z", ...o });
const LIST = [fr(1, "Bake sale", day(6)), fr(2, "Car wash", day(-2), { kind: "wash", supplies: [], spent: 0 }), fr(3, "Trivia night", day(-30), { kind: "other", cameIn: 512, made: 445.5, wrappedAt: "2026-11-28T12:00:00Z" })];
const compose = async (p: Page) => { await p.locator("main .fz-btn").filter({ hasText: /new|add|plan|first/i }).first().click(); await p.waitForTimeout(700); await p.locator(".fz-nf-name").fill("Spring bake sale"); await p.waitForTimeout(400); };
const scenes: S[] = [
  { n: "detail", w: 1440, path: "/1", one: "1" }, { n: "detail-night", w: 1440, theme: "dusk", path: "/1", one: "1" }, { n: "detail-phone", w: 390, path: "/1", one: "1" }, { n: "detail-phone-night", w: 390, theme: "dusk", path: "/1", one: "1" },
  { n: "bare", w: 1440, path: "/2", one: "2" }, { n: "wrapped", w: 1440, path: "/3", one: "3" },
  { n: "new", w: 1440, go: compose }, { n: "new-night", w: 1440, theme: "dusk", go: compose }, { n: "new-phone", w: 390, go: compose }, { n: "new-phone-night", w: 390, theme: "dusk", go: compose },
  { n: "list", w: 1440 }, { n: "list-phone", w: 390, theme: "dusk" }, { n: "dayone", w: 1440, list: "none" },
  { n: "fail", w: 1440, list: "fail" }, { n: "fail-phone", w: 390, theme: "dusk", list: "fail" }, { n: "missing", w: 1440, path: "/99", one: "missing" }, { n: "broken", w: 390, path: "/98", one: "broken" },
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
      if (u.pathname === "/api/fundraisers") return s.list === "fail" ? r.fulfill({ status: 500, json: { error: "x" } }) : r.fulfill({ json: s.list === "none" ? [] : LIST });
      if (/^\/api\/fundraisers\/\d+$/.test(u.pathname)) { const f = LIST.find(x => String(x.id) === s.one); return f ? r.fulfill({ json: f }) : r.fulfill({ status: s.one === "missing" ? 404 : 500, json: { error: "x" } }); }
      if (u.pathname === "/api/auth/me") {
        const res = await r.fetch(); const j = await res.json();
        if (j?.terms) j.terms.acceptedVersion = j.terms.version; // this browser only
        
        return r.fulfill({ response: res, json: j });
      }
      return r.continue();
    });
    try {
      await p.goto(`${BASE}/org/${SLUG}/fundraisers${s.path ?? ""}`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await p.addStyleTag({ content: "nextjs-portal,.fls{display:none!important}" }).catch(() => {});
      await p.waitForSelector(".fz-pad, .fz-btn, .fz-loading .pp-art", { timeout: 60000 }); await p.waitForTimeout(5000);
      if (s.go) await s.go(p);
      console.log(s.n, await p.evaluate(() => JSON.stringify({ tiles: document.querySelectorAll(".fz-scope .pp-tile, .fz-tile").length, over: document.documentElement.scrollWidth - innerWidth,
        art: [...document.querySelectorAll("main .pp-art, .bsheet .pp-art")].map(e => { const r = e.getBoundingClientRect(); return [e.getAttribute("class"), Math.round(r.left), Math.round(r.top), Math.round(r.width)].join(","); }) })));
      if (!s.go) { const h = await p.evaluate(() => Math.max(...[...document.querySelectorAll("main, .page-ambient")].map(e => e.scrollHeight))); await p.setViewportSize({ width: w, height: Math.min(h + 80, 2600) }); await p.waitForTimeout(500); }
      await p.screenshot({ path: `${OUT}/${s.n}.png` });
    } catch (e) { console.log(s.n, "FAIL", String(e).slice(0, 160)); await p.screenshot({ path: `${OUT}/${s.n}-fail.png` }); }
    await ctx.close();
  }
  await b.close();
})();
