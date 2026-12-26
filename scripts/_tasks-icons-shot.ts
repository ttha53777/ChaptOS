// Tasks: list, spotlight, sheets, delete, day one. Every task and poll shown is made up,
// so nothing here can reach a real task on :3000. READ-ONLY: every non-GET /api call is aborted.
// OUT=… [ONLY=a,b] npx tsx --env-file=.env.local scripts/_tasks-icons-shot.ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, type Page } from "playwright";
import { mkdirSync } from "node:fs";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const BASE = "http://localhost:3000", SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT ?? "_screenshots/tasks-icons";
const ONLY = process.env.ONLY?.split(",");
mkdirSync(OUT, { recursive: true });
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
type S = { n: string; w: number; theme?: string; go?: (p: Page) => Promise<void> };
// Good answers are kept between scenes and flaky ones retried, so a busy database can't fail a shot.
const kept = new Map<string, any>();
async function get(r: any) {
  const url = r.request().url();
  for (let i = 0; !kept.has(url) && i < 6; i++) { const res = await r.fetch({ timeout: 30000 }).catch(() => null); if (res?.ok()) kept.set(url, await res.json()); else await new Promise(x => setTimeout(x, 1500)); }
  return structuredClone(kept.get(url));
}
const day = (n: number) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10);
const T = (id: number, title: string, due: number | null, over: object = {}) => ({ id, title, dueDate: due == null ? null : day(due), dueTime: null, status: "open", notes: null, createdById: null, completedById: null, completedAt: null,
  createdAt: new Date(Date.now() - 6e8).toISOString(), assignments: [], everyone: "any", doneCount: null, memberCount: null, ...over });
const tasks = [T(1, "Send October minutes", -2), T(2, "Confirm the DJ", 6), T(4, "Return the folding tables", null), T(8, "Update the bylaws", -5, { status: "done", completedAt: new Date(Date.now() - 864e5).toISOString() })];
const polls = [{ id: 1, question: "Where should we hold spring formal?", closeDate: day(4), status: "open", createdById: null, closedById: null, closedAt: null, createdAt: new Date().toISOString(),
  options: ["The house", "Lakeside", "Loft"].map((label, i) => ({ id: 10 + i, label, position: i, voteCount: null })), assignments: [], everyone: true, totalVotes: 7, assigneeCount: 12, myVoteOptionId: null, sealed: true }];
const spot = (title: string) => async (p: Page) => { await p.getByText(title, { exact: true }).filter({ visible: true }).first().click(); await p.waitForSelector(".tks-spot.on"); await p.waitForTimeout(900); };
const del = async (p: Page) => { await spot("Confirm the DJ")(p); await p.locator('.tks-spot [aria-label="Delete"]').click(); await p.waitForTimeout(900); };
const btn = (name: RegExp) => async (p: Page) => { await p.locator(".tks-head-btns button", { hasText: name }).click(); await p.waitForSelector(".tks-sheet"); await p.waitForTimeout(900); };
const G: [string, (p: Page) => Promise<void>][] = [["page", async () => {}], ["spot-late", spot("Send October minutes")], ["spot-soon", spot("Confirm the DJ")], ["spot-done", async p => { const f = p.getByText("Update the bylaws", { exact: true }); if (!await f.isVisible().catch(() => false)) await p.getByText(/show all|finished/i).first().click(); await spot("Update the bylaws")(p); }], ["delete", del], ["task", btn(/New task/)], ["poll", btn(/New poll/)], ["day-one", async () => {}]];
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
      if (r.request().method() !== "GET") return r.abort();
      const none = s.n.startsWith("day-one");
      if (u.pathname === "/api/tasks") return r.fulfill({ json: none ? [] : tasks });
      if (u.pathname === "/api/polls") return r.fulfill({ json: none ? [] : polls });
      if (/^\/api\/tasks\/\d+$/.test(u.pathname)) return r.fulfill({ json: { id: 1, parts: null, history: [] } });
      if (u.pathname === "/api/auth/me") {
        const j = await get(r);
        if (j?.terms) j.terms.acceptedVersion = j.terms.version; // this browser only
        return r.fulfill({ json: j });
      }
      const j = await get(r); return j === undefined ? r.abort() : r.fulfill({ json: j });
    });
    try {
      await p.goto(`${BASE}/org/${SLUG}/tasks`, { waitUntil: "domcontentloaded", timeout: 90000 });
      await p.addStyleTag({ content: "nextjs-portal,.fls{display:none!important}" }).catch(() => {});
      await p.waitForSelector(s.n.startsWith("day-one") ? ".tks-d1" : ".nt", { timeout: 60000 }); await p.waitForTimeout(5000);
      if (s.go) await s.go(p);
      console.log(s.n, await p.evaluate(() => JSON.stringify({ over: document.documentElement.scrollWidth - innerWidth,
        boxed: [...document.querySelectorAll("svg")].filter(e => e.getBoundingClientRect().width).map(e => e.parentElement!).filter(e => { const c = getComputedStyle(e), r = e.getBoundingClientRect(); return e.tagName !== "BUTTON" && r.width < 60 && Math.abs(r.width - r.height) < 3 && (c.backgroundColor !== "rgba(0, 0, 0, 0)" || c.borderTopWidth !== "0px"); }).map(e => (e.closest("[class]")!.getAttribute("class") + "/" + e.parentElement!.className)).filter((x, i, a) => a.indexOf(x) === i),
        ends: [...document.querySelectorAll(".tks-spot .end i")].map(e => getComputedStyle(e).color) })));
      if (!s.go) { const h = await p.evaluate(() => Math.max(...[...document.querySelectorAll("main, .page-ambient")].map(e => e.scrollHeight))); await p.setViewportSize({ width: w, height: Math.min(h + 80, 2600) }); await p.waitForTimeout(500); }
      await p.screenshot({ path: `${OUT}/${s.n}.png` });
    } catch (e) { console.log(s.n, "FAIL", String(e).slice(0, 160)); await p.screenshot({ path: `${OUT}/${s.n}-fail.png` }); }
    await ctx.close();
  }
  await b.close();
})();
