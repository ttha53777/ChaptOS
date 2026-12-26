// Service, Media and Parties: no match, failed load, the party waiting to be wrapped up. Every record is made up. READ-ONLY: every non-GET /api call is aborted.
// OUT=… [BASE=…] [ONLY=a,b] npx tsx --env-file=.env.local scripts/_smp-icons-shot.ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, type Page } from "playwright";
import { mkdirSync } from "node:fs";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const BASE = process.env.BASE ?? "http://localhost:3000", SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT ?? "_screenshots/smp-icons";
const ONLY = process.env.ONLY?.split(",");
mkdirSync(OUT, { recursive: true });
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
type S = { n: string; w: number; path: string; theme?: string; fail?: boolean; go?: (p: Page) => Promise<void> };
const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10), C = "2026-11-01T12:00:00Z";
const SERVICE = [["Food bank shift", 5, "Harbor Pantry"], ["Park cleanup", -9, "Riverside"]].map(([title, d, location], i) => ({ id: i + 1, organizationId: 1, title, date: day(d as number), location, notes: "", calendarEventId: null, createdAt: C, schedule: null }));
const POSTS = [["Rush recap", -2, "Carousel"], ["Bake sale", 3, "Story"], ["Meet the board", 9, "Reel"]].map(([title, d, type], i) => ({ id: i + 1, title, dueDate: day(d as number), postedDate: null, status: "Scheduled", type, calendarEventId: null }));
const party = (id: number, name: string, d: number, o: object = {}) => ({ id, name, date: day(d), partyType: "Open", theme: "Neon", collabOrg: "", doorRevenue: 0, attendance: 0, expenses: 0, notes: "", completed: false, completedAt: null, attendanceEventId: null, mandatory: false, schedule: null, time: null, ...o });
const PARTIES = [party(1, "Halloween bash", -3), party(2, "Winter formal", 12), party(3, "Fall mixer", -40, { completed: true, completedAt: C, doorRevenue: 820, expenses: 410 })];
const find = async (p: Page) => { await p.locator("main input").first().fill("zzqq"); await p.waitForTimeout(500); };
const members = async (p: Page) => { await p.waitForFunction(() => !/0\/0/.test(document.querySelector("main")!.textContent!), null, { timeout: 60000 }); await p.locator("main button").filter({ hasText: /^(members|brothers)/i }).first().click(); await p.waitForTimeout(400); await find(p); };
const four = (n: string, path: string, go?: S["go"], fail?: boolean): S[] => [{ n, w: 1440 }, { n: n + "-night", w: 1440, theme: "dusk" }, { n: n + "-phone", w: 390 }, { n: n + "-phone-night", w: 390, theme: "dusk" }].map(s => ({ ...s, path, go, fail }));
const scenes: S[] = [
  ...four("service", "/service", find), { n: "service-members", w: 1440, path: "/service", go: members }, { n: "service-list", w: 1440, path: "/service" },
  ...four("media", "/media", find), ...four("media-fail", "/media", undefined, true), { n: "media-list", w: 1440, path: "/media" },
  ...four("parties", "/parties"),
];
const tries: Record<string, number> = {}; // a busy machine times pages out: each gets three goes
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
      if (u.pathname === "/api/instagram") return s.fail ? r.fulfill({ status: 500, json: { error: "x" } }) : r.fulfill({ json: POSTS });
      if (u.pathname === "/api/service-events") return r.fulfill({ json: SERVICE });
      if (u.pathname === "/api/service-participation") return r.fulfill({ json: [] });
      if (u.pathname === "/api/parties") return r.fulfill({ json: PARTIES });
      if (u.pathname === "/api/parties/attendance-summary") return r.fulfill({ json: [] });
      if (u.pathname === "/api/auth/me") {
        const res = await r.fetch(); const j = await res.json();
        if (j?.terms) j.terms.acceptedVersion = j.terms.version; // this browser only
        
        return r.fulfill({ response: res, json: j });
      }
      return r.continue();
    });
    try {
      await p.goto(`${BASE}/org/${SLUG}${s.path}`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await p.addStyleTag({ content: "nextjs-portal,.fls{display:none!important}" }).catch(() => {});
      await p.waitForSelector("main .psv-meas:not(.unset), main .igp-measure, main .igp-loading .pp-art, main .pty-ledger", { timeout: 60000 }); await p.waitForTimeout(5000);
      if (s.go) await s.go(p);
      console.log(s.n, await p.evaluate(() => JSON.stringify({ tiles: document.querySelectorAll("main .pp-tile, main .calm .art, main .psv-calm .art, main .nd-icon").length, over: document.documentElement.scrollWidth - innerWidth,
        art: [...document.querySelectorAll("main .pp-art, .bsheet .pp-art")].map(e => { const r = e.getBoundingClientRect(); return [e.getAttribute("class"), Math.round(r.left), Math.round(r.top), Math.round(r.width)].join(","); }) })));
      if (!s.go) { const h = await p.evaluate(() => Math.max(...[...document.querySelectorAll("main, .page-ambient")].map(e => e.scrollHeight))); await p.setViewportSize({ width: w, height: Math.min(h + 80, 2600) }); await p.waitForTimeout(500); }
      await p.screenshot({ path: `${OUT}/${s.n}.png` });
    } catch (e) { console.log(s.n, "FAIL", String(e).slice(0, 160)); if (tries[s.n] !== 3) { tries[s.n] = (tries[s.n] ?? 1) + 1; scenes.push(s); } }
    await ctx.close();
  }
  await b.close();
})();
