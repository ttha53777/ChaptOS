// Docs: pinned cards, rows, day one, no match, failed load, Move and Add. Library is made up. READ-ONLY: every non-GET /api call is aborted.
// OUT=… [BASE=…] [ONLY=a,b] npx tsx --env-file=.env.local scripts/_docs-icons-shot.ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, type Page } from "playwright";
import { mkdirSync } from "node:fs";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const BASE = process.env.BASE ?? "http://localhost:3000", SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT ?? "_screenshots/docs-icons";
const ONLY = process.env.ONLY?.split(",");
mkdirSync(OUT, { recursive: true });
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
type S = { n: string; w: number; theme?: string; lib?: "full" | "none" | "fail"; member?: boolean; go?: (p: Page) => Promise<void> };
const G = "https://docs.google.com/", d0 = "2026-11-03T12:00:00Z";
const doc = (id: number, title: string, url: string, folderId: number | null, pinned = false, faviconUrl: string | null = null, description: string | null = "Ratified in April") =>
  ({ id, title, url, description, ogImage: null, ogTitle: null, faviconUrl, embedOk: null, createdAt: d0, updatedAt: d0, createdById: 1, createdByName: "Jordan Park", folderId, pinnedAt: pinned ? d0 : null, position: null });
// An inline picture stands in for a website's own icon, so nothing is fetched from outside.
const FAV = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16"><rect width="16" height="16" rx="3" fill="#D3412F"/><path d="M4 11V5l4 4 4-4v6" stroke="#fff" fill="none" stroke-width="1.6"/></svg>');
const DOCS = [
  doc(1, "Chapter bylaws", G + "document/d/1", 1, true, FAV), doc(2, "Fall budget", G + "spreadsheets/d/1", 2, true), doc(3, "Reimbursement form", "https://forms.gle/x", 2, true, null, null),
  doc(4, "Formal photos", "https://drive.google.com/drive/f", null, true), doc(5, "Grand Hall contract", "https://grandhall.example/c", 2, true), doc(6, "National website", "https://national.example", 1, true, FAV),
  doc(11, "Officer handbook", G + "document/d/2", 1), doc(12, "Risk policy", G + "document/d/3", 1, false, FAV), doc(13, "Dues tracker", G + "spreadsheets/d/2", 2), doc(14, "Excuse form", "https://forms.gle/y", 1),
  doc(15, "Shared drive", "https://drive.google.com/drive/g", 2), doc(16, "Venue shortlist", "https://venues.example/a/long/one", null, false, null, null), doc(17, "Hazing hotline", "https://hotline.example", 1, false, FAV),
];
const FOLDERS = [[1, "Bylaws & Policies"], [2, "Money"], [3, "Empty one"]].map(([id, name]) => ({ id, name, createdAt: d0, updatedAt: d0, createdById: 1, pinnedAt: null, position: null }));
const find = async (p: Page) => { await p.locator(".dx-search input").fill("zzqq"); await p.waitForTimeout(500); };
const menu = (item: RegExp) => async (p: Page) => { const r = p.locator(".dx-row").first(); await r.hover(); await r.locator(".dx-menu-btn").click(); await p.waitForTimeout(300); await p.locator(".dx-menu button").filter({ hasText: item }).first().click(); await p.waitForTimeout(900); };
const add = async (p: Page) => { await p.getByRole("button", { name: /add doc/i }).first().click(); await p.waitForTimeout(900); };
const scenes: S[] = [
  { n: "day", w: 1440 }, { n: "night", w: 1440, theme: "dusk" }, { n: "phone", w: 390 }, { n: "phone-night", w: 390, theme: "dusk" }, { n: "member", w: 1440, member: true },
  { n: "nomatch", w: 1440, go: find }, { n: "nomatch-phone", w: 390, theme: "dusk", go: find },
  { n: "fail", w: 1440, lib: "fail" }, { n: "fail-phone", w: 390, theme: "dusk", lib: "fail" },
  { n: "dayone", w: 1440, lib: "none" }, { n: "dayone-night", w: 1440, theme: "dusk", lib: "none" }, { n: "dayone-phone", w: 390, lib: "none" },
  { n: "move", w: 1440, go: menu(/move/i) }, { n: "move-night", w: 1440, theme: "dusk", go: menu(/move/i) }, { n: "add", w: 1440, go: add },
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
      if (u.pathname === "/api/docs") return s.lib === "fail" ? r.fulfill({ status: 500, json: { error: "Something went wrong" } }) : r.fulfill({ json: s.lib === "none" ? [] : DOCS });
      if (u.pathname === "/api/docs/folders") return r.fulfill({ json: s.lib === "none" ? [] : FOLDERS });
      if (u.pathname === "/api/auth/me") {
        const res = await r.fetch(); const j = await res.json();
        if (j?.terms) j.terms.acceptedVersion = j.terms.version; // this browser only
        if (s.member && j) { j.permissions = 0; j.isOrgAdmin = false; j.isPlatformAdmin = false; }
        return r.fulfill({ response: res, json: j });
      }
      return r.continue();
    });
    try {
      await p.goto(`${BASE}/org/${SLUG}/docs`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await p.addStyleTag({ content: "nextjs-portal,.fls{display:none!important}" }).catch(() => {});
      await p.waitForSelector("main .dx-row, main .dx1-card, main .dx-empty", { timeout: 60000 }); await p.waitForTimeout(5000);
      if (s.go) await s.go(p);
      console.log(s.n, await p.evaluate(() => JSON.stringify({ tiles: document.querySelectorAll("main .pp-tile, main .dx-empty .ic").length, over: document.documentElement.scrollWidth - innerWidth,
        art: [...document.querySelectorAll("main .pp-art, .bsheet .pp-art")].map(e => { const r = e.getBoundingClientRect(); return [e.getAttribute("class"), Math.round(r.left), Math.round(r.top), Math.round(r.width)].join(","); }) })));
      if (!s.go) { const h = await p.evaluate(() => Math.max(...[...document.querySelectorAll("main, .page-ambient")].map(e => e.scrollHeight))); await p.setViewportSize({ width: w, height: Math.min(h + 80, 2600) }); await p.waitForTimeout(500); }
      await p.screenshot({ path: `${OUT}/${s.n}.png` });
    } catch (e) { console.log(s.n, "FAIL", String(e).slice(0, 160)); await p.screenshot({ path: `${OUT}/${s.n}-fail.png` }); }
    await ctx.close();
  }
  await b.close();
})();
