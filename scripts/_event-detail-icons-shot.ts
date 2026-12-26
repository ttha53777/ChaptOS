// Event details: Up next, rail, picker, editor and stamps. The one event shown is a stub with an id that does not exist,
// so nothing here can reach a real event on :3000. READ-ONLY: every non-GET /api call is aborted.
// OUT=… [ONLY=a,b] npx tsx --env-file=.env.local scripts/_event-detail-icons-shot.ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, type Page } from "playwright";
import { mkdirSync } from "node:fs";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const BASE = "http://localhost:3000", SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT ?? "_screenshots/event-detail-icons";
const ONLY = process.env.ONLY?.split(",");
mkdirSync(OUT, { recursive: true });
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
type S = { n: string; w: number; theme?: string; del?: number; late?: boolean; go?: (p: Page) => Promise<void> };
const FAKE = 999999999;
// Good answers are kept between scenes and flaky ones retried, so a busy database can't fail a shot.
const kept = new Map<string, any>();
async function get(r: any) {
  const url = r.request().url();
  for (let i = 0; !kept.has(url) && i < 6; i++) { const res = await r.fetch({ timeout: 30000 }).catch(() => null); if (res?.ok()) kept.set(url, await res.json()); else await new Promise(x => setTimeout(x, 1500)); }
  return structuredClone(kept.get(url));
}
const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const D = [
  { id: "a", type: "checklist", items: [{ id: "a1", t: "Book the hall", done: true }, { id: "a2", t: "Print name tags", done: false }] },
  { id: "b", type: "budget", items: [{ id: "b1", label: "Pizza", amt: 120 }] },
  { id: "c", type: "supplies", items: [{ id: "c1", item: "Folding tables", who: null }] },
  { id: "d", type: "contact", who: null, phone: "555 0100", prefer: "text" }, { id: "e", type: "guests", mode: "plus", plus: 1 },
  { id: "f", type: "capacity", cap: 80 }, { id: "g", type: "dress", pick: "Formal", note: "" }, { id: "h", type: "directions", text: "Use the side door", code: "" },
  { id: "i", type: "links", items: [{ id: "i1", label: "Tickets", url: "https://example.com" }] }, { id: "j", type: "theme", text: "Black and gold" },
  { id: "k", type: "collabs", items: [{ id: "k1", name: "Debate Club" }] }, { id: "l", type: "custom", label: "Bring ID", kind: "yesno", value: true, options: [] },
];
const open = async (p: Page) => { await p.getByRole("button", { name: /^Add Event$/i }).filter({ visible: true }).first().click(); await p.waitForSelector(".cef-more"); await p.locator(".cef-more").scrollIntoViewIfNeeded(); await p.waitForTimeout(700); };
const page2 = async (p: Page) => { await open(p); await p.locator(".cef-more").click(); await p.waitForTimeout(900); };
const fill = async (p: Page) => { await page2(p); for (const t of ["Checklist", "Budget", "Point of contact", "Dress code", "Your own field"]) { await p.locator(".edt-kind", { hasText: t }).click(); await p.waitForTimeout(700); } await p.locator(".edt-fld", { hasText: "Budget" }).locator(".edt-chev").click(); await p.waitForTimeout(900); };
const stamps = async (p: Page) => { await fill(p); await p.locator(".cef-tabs [role=tab]").first().click(); await p.waitForTimeout(900); await p.locator(".cef-stamps").scrollIntoViewIfNeeded(); };
const rail = async (p: Page) => { await p.locator(`[data-event-id="${FAKE}"]`).first().click(); await p.waitForSelector(".evd-fold-h", { state: "attached" }); await p.waitForTimeout(900); await p.locator(".evd-fold-h").last().scrollIntoViewIfNeeded(); await p.waitForTimeout(400); };
const idle = async (p: Page) => { await p.waitForTimeout(300); };
const G: [string, (p: Page) => Promise<void>][] = [["idle", idle], ["rail", rail], ["door", open], ["empty", page2], ["filled", fill], ["stamps", stamps]];
const scenes: S[] = [["", 1440, "ivory"], ["-night", 1440, "dusk"], ["-phone", 390, "ivory"], ["-phone-night", 390, "dusk"]].flatMap(([x, w, theme]) => G.map(([n, go]) => ({ n: n + x, w: w as number, theme: theme as string, go })));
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
      if (r.request().method() === "DELETE" && s.del) return r.fulfill({ status: s.del, json: { error: "Not allowed", code: "FORBIDDEN" } });
      if (r.request().method() === "POST" && u.pathname === "/api/calendar") { await new Promise(x => setTimeout(x, s.late ? 5000 : 1200)); return r.fulfill({ status: 500, json: { error: "Couldn't save it. Try again." } }).catch(() => {}); }
      if (r.request().method() !== "GET") return r.abort();
      if (/delete-preview/.test(u.pathname)) return r.fulfill({ json: { attendance: 4, excuses: 0, party: null, serviceMembers: 0, fundraiser: null, programming: false } });
      if (["/api/tasks", "/api/deadlines", "/api/parties", "/api/instagram"].includes(u.pathname)) return r.fulfill({ json: [] });
      if (u.pathname === "/api/calendar") { const [e] = await get(r); return r.fulfill({ json: [{ ...e, id: FAKE, title: "Chapter Meeting", category: "chapter", date: day(3), endDate: null, details: D }] }); }
      if (u.pathname === "/api/auth/me") {
        const j = await get(r);
        if (j?.terms) j.terms.acceptedVersion = j.terms.version; // this browser only
        return r.fulfill({ json: j });
      }
      const j = await get(r); return j === undefined ? r.abort() : r.fulfill({ json: j });
    });
    try {
      await p.goto(`${BASE}/org/${SLUG}/timeline`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await p.addStyleTag({ content: "nextjs-portal,.fls{display:none!important}" }).catch(() => {});
      await p.waitForSelector(`[data-event-id="${FAKE}"]`, { timeout: 60000 }); await p.waitForTimeout(5000);
      if (s.go) await s.go(p);
      console.log(s.n, await p.evaluate(() => JSON.stringify({ over: document.documentElement.scrollWidth - innerWidth,
        icons: [...document.querySelectorAll(".fan i, .cef-stamp .ti, .edt-kind .ti, .edt-qk .ti, .edt-fld-h .ti, .evd-fold-h .ti, .evd-stack i, .evd-chips i")].filter(e => e.getBoundingClientRect().width).reduce((m: Record<string, string>, e) => { const c = getComputedStyle(e); m[(e.parentElement!.className || "chip").split(" ")[0]] = [c.backgroundColor, c.borderTopWidth, Math.round(e.querySelector("svg")!.getBoundingClientRect().width)].join(" "); return m; }, {}) })));
      if (!s.go) { const h = await p.evaluate(() => Math.max(...[...document.querySelectorAll("main, .page-ambient")].map(e => e.scrollHeight))); await p.setViewportSize({ width: w, height: Math.min(h + 80, 2600) }); await p.waitForTimeout(500); }
      await p.screenshot({ path: `${OUT}/${s.n}.png` });
    } catch (e) { console.log(s.n, "FAIL", String(e).slice(0, 160)); await p.screenshot({ path: `${OUT}/${s.n}-fail.png` }); }
    await ctx.close();
  }
  await b.close();
})();
