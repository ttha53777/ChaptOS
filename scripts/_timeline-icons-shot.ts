// Timeline: no-match, delete toasts and failed-add notes. The one event shown is a stub with an id that does not exist,
// so nothing here can reach a real event on :3000. READ-ONLY: every non-GET /api call is aborted.
// OUT=… [ONLY=a,b] npx tsx --env-file=.env.local scripts/_timeline-icons-shot.ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, type Page } from "playwright";
import { mkdirSync } from "node:fs";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const BASE = "http://localhost:3000", SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT ?? "_screenshots/timeline-icons";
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
const filter = async (p: Page) => { await p.locator(".tl-seg button").filter({ hasText: /part/i }).first().click(); await p.waitForTimeout(700); };
const del = (wait: number) => async (p: Page) => {
  await p.locator(`[data-event-id="${FAKE}"]`).first().click(); await p.getByTitle("Delete event").first().click();
  await p.locator(".tl-del-slip .ds-btn.go").click(); await p.waitForSelector(".tl-del-toast.undo", { timeout: 9000 }); await p.waitForTimeout(700);
  if (wait) { await p.locator(".tl-del-toast.undo .x").click(); await p.waitForSelector(".tl-del-toast:not(.undo)", { timeout: 15000 }); await p.waitForTimeout(700); }
};
const add = async (p: Page) => {
  await p.getByRole("button", { name: /^Add Event$/i }).filter({ visible: true }).first().click(); await p.fill(".cef-title", "Test night");
  await p.locator(".cef-sheet input[type=time]").first().fill("19:00");
  await p.waitForFunction(() => !/Loading time zone|Choose a time zone/.test(document.querySelector(".cef-sheet")!.textContent!), null, { timeout: 30000 });
  await p.keyboard.press("Meta+Enter");
  await p.waitForSelector(".cef-err-band, .tl-fail-toast", { timeout: 20000 }); await p.waitForTimeout(1200);
};
const scenes: S[] = [
  { n: "none", w: 1440, go: filter }, { n: "none-phone", w: 390, theme: "dusk", go: filter },
  { n: "undo", w: 1440, go: del(0) }, { n: "undo-phone", w: 390, theme: "dusk", go: del(0) },
  { n: "fail", w: 1440, del: 500, go: del(1) }, { n: "hard", w: 1440, theme: "dusk", del: 403, go: del(1) }, { n: "gone", w: 1440, del: 404, go: del(1) },
  { n: "band", w: 1440, go: add }, { n: "band-phone", w: 390, theme: "dusk", go: add }, { n: "late", w: 1440, late: true, go: add }, { n: "late-phone", w: 390, theme: "dusk", late: true, go: add },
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
      if (r.request().method() === "DELETE" && s.del) return r.fulfill({ status: s.del, json: { error: "Not allowed", code: "FORBIDDEN" } });
      if (r.request().method() === "POST" && u.pathname === "/api/calendar") { await new Promise(x => setTimeout(x, s.late ? 5000 : 1200)); return r.fulfill({ status: 500, json: { error: "Couldn't save it. Try again." } }).catch(() => {}); }
      if (r.request().method() !== "GET") return r.abort();
      if (/delete-preview/.test(u.pathname)) return r.fulfill({ json: { attendance: 4, excuses: 0, party: null, serviceMembers: 0, fundraiser: null, programming: false } });
      if (["/api/tasks", "/api/deadlines", "/api/parties", "/api/instagram"].includes(u.pathname)) return r.fulfill({ json: [] });
      if (u.pathname === "/api/calendar") { const [e] = await get(r); return r.fulfill({ json: [{ ...e, id: FAKE, title: "Chapter Meeting", category: "chapter", date: day(3), endDate: null }] }); }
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
      console.log(s.n, await p.evaluate(() => JSON.stringify({ tiles: document.querySelectorAll("main .pp-tile").length, over: document.documentElement.scrollWidth - innerWidth,
        art: [...document.querySelectorAll(".tl-empty .pp-art, .tl-del-toast .pp-art, .tl-fail-toast .pp-art, .cef-err-band .pp-art")].map(e => { const r = e.getBoundingClientRect(); return [e.getAttribute("class"), Math.round(r.left), Math.round(r.top), Math.round(r.width)].join(","); }) })));
      if (!s.go) { const h = await p.evaluate(() => Math.max(...[...document.querySelectorAll("main, .page-ambient")].map(e => e.scrollHeight))); await p.setViewportSize({ width: w, height: Math.min(h + 80, 2600) }); await p.waitForTimeout(500); }
      await p.screenshot({ path: `${OUT}/${s.n}.png` });
    } catch (e) { console.log(s.n, "FAIL", String(e).slice(0, 160)); await p.screenshot({ path: `${OUT}/${s.n}-fail.png` }); }
    await ctx.close();
  }
  await b.close();
})();
