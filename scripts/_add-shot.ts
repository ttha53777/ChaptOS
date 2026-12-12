// Read-only: the timeline's add stamp + edit fold (components/timeline/event-landing.ts)
// on the real page. GET /api/calendar is a fixed spine; every write is stubbed.
// ONLY=add,edit,fail W=390 H=844 tsx --env-file=.env.local scripts/_add-shot.ts
import { mkdirSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, type Page } from "playwright";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";

const BASE = "http://localhost:3000";
const SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT ?? "_screenshots/add";
const W = Number(process.env.W ?? 390), H = Number(process.env.H ?? 844);
const LOOK = process.env.LOOK ?? "paper", THEME = process.env.THEME ?? "ivory";
const ONLY = process.env.ONLY?.split(",");
const SLOW = Number(process.env.SLOW ?? 1);

const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const at = (date: string, hh: number) => new Date(`${date}T${String(hh).padStart(2, "0")}:00:00-04:00`).toISOString();
const ev = (id: number, title: string, n: number, category: string, hh = 19, mandatory = false) => {
  const date = day(n);
  return { id, title, date, time: null, category, mandatory, location: null, description: null, details: [],
    schedule: { kind: "timed", start: at(date, hh), end: at(date, hh + 2), timeZone: "America/New_York" },
    programmingEventId: null, partyEventId: null };
};
const SPINE = [
  ev(9101, "Chapter meeting", 1, "chapter", 19, true), ev(9102, "Park cleanup", 3, "service", 9),
  ev(9103, "Welcome back BBQ", 4, "social", 17), ev(9104, "Chapter meeting", 8, "chapter", 19, true),
  ev(9106, "Food bank shift", 13, "service", 13), ev(9107, "Chapter meeting", 15, "chapter", 19, true),
  ev(9108, "Friendsgiving", 18, "social", 18),
];
type Mode = { post?: "ok" | "500"; delay?: number };
async function stub(p: Page, mode: Mode, writes: string[]) {
  await p.route(u => u.pathname.startsWith("/api/"), async r => {
    const req = r.request(), url = new URL(req.url()), path = url.pathname, m = req.method();
    if (path === "/api/calendar" && m === "GET" && !url.search) return r.fulfill({ json: SPINE });
    if (path === "/api/calendar/subscription" && m === "GET") return r.fulfill({ json: { timeZone: "America/New_York" } });
    if (m === "GET") return r.continue();
    writes.push(`${m} ${path}`);
    await new Promise(res => setTimeout(res, mode.delay ?? 400));
    if (mode.post === "500") return r.fulfill({ status: 500, json: { error: "Internal error" } });
    if (path === "/api/calendar" && m === "POST") return r.fulfill({ json: { ...JSON.parse(req.postData() ?? "{}"), id: 9999 } });
    const pm = path.match(/^\/api\/calendar\/(\d+)$/);
    if (pm && m === "PATCH") return r.fulfill({ json: { ...SPINE.find(e => e.id === Number(pm[1])), ...JSON.parse(req.postData() ?? "{}") } });
    return r.abort();
  });
}
async function frames(p: Page, dir: string, times: number[], prefix = "f") {
  const t0 = Date.now();
  for (const t of times) {
    const wait = t * SLOW - (Date.now() - t0);
    if (wait > 0) await p.waitForTimeout(wait);
    await p.screenshot({ path: `${dir}/${prefix}-${String(t).padStart(4, "0")}.png` });
  }
}
const slowmo = (p: Page) => SLOW > 1 ? p.evaluate(s => { const o = Element.prototype.animate; Element.prototype.animate = function (k: any, opt: any) { if (typeof opt === "number") opt = opt * s; else if (opt) opt = { ...opt, duration: (opt.duration ?? 0) * s, delay: (opt.delay ?? 0) * s }; return o.call(this, k, opt); }; const st = window.setTimeout; (window as any).setTimeout = (f: any, ms = 0, ...a: any[]) => st(f, ms * s, ...a); }, SLOW) : Promise.resolve();

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
(async () => {
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const m = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true } });
  await prisma.$disconnect();
  const b = await chromium.launch();
  const errors: string[] = [];

  async function openAdd(p: Page, title: string) {
    await p.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
    await p.locator(W < 1024 ? "header button:has(svg path[d='M12 5v14M5 12h14'])" : ".tl-add-btn:not(.ghost)").last().click();
    await p.waitForSelector(".cef-sheet .cef-title");
    await p.waitForTimeout(500);
    await p.fill(".cef-sheet .cef-title", title);
    // a date a week out, so it lands mid-spine
    const date = p.locator(".cef-sheet input[type=date]").first();
    if (await date.count()) await date.fill(day(10)).catch(() => {});
    await p.locator(".cef-sheet input[type=time]").first().fill("18:00").catch(() => {});
    await p.locator(".cef-sheet input[type=time]").nth(1).fill("20:00").catch(() => {});
    await p.waitForTimeout(300);
  }
  const scenes: [string, Mode, (p: Page, dir: string) => Promise<void>][] = [
    ["add", {}, async (p, dir) => {
      await openAdd(p, "Pumpkin carving");
      await p.screenshot({ path: `${dir}/form.png` });
      await slowmo(p);
      await p.click(".cef-sheet .cef-p1 button[type=submit]");
      await frames(p, dir, [0, 100, 200, 300, 420, 560, 700, 900, 1200, 1700, 2400, 3200]);
    }],
    ["fail", { post: "500", delay: 900 }, async (p, dir) => {
      await openAdd(p, "Pumpkin carving");
      await slowmo(p);
      await p.click(".cef-sheet .cef-p1 button[type=submit]");
      await frames(p, dir, [0, 300, 700, 1000, 1300, 1700, 2100, 2500, 3000]);
    }],
    ["edit", {}, async (p, dir) => {
      await p.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
      await p.evaluate(() => document.querySelector(`.tl-row[data-event-id="9103"]`)?.scrollIntoView({ block: "center" }));
      await p.waitForTimeout(400);
      await p.click(`.tl-row[data-event-id="9103"]`);
      await p.waitForTimeout(600);
      await p.screenshot({ path: `${dir}/rail.png` });
      await p.locator(".ev-icon:not(.danger)").first().click();
      await p.waitForSelector(".cef-sheet .cef-title");
      await p.waitForTimeout(500);
      await p.fill(".cef-sheet .cef-title", "Welcome back cookout");
      await p.screenshot({ path: `${dir}/form.png` });
      await slowmo(p);
      await p.click(".cef-sheet .cef-p1 button[type=submit]");
      await frames(p, dir, [0, 150, 300, 480, 700, 1000, 1500, 2300]);
    }],
  ];
  for (const [name, mode, run] of scenes) {
    if (ONLY && !ONLY.includes(name)) continue;
    const dir = `${OUT}/${name}`;
    mkdirSync(dir, { recursive: true });
    const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: W < 700, deviceScaleFactor: 1 });
    await ctx.addCookies([
      { name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(m.brotherId), url: BASE },
      { name: "active_org_id", value: String(org.id), url: BASE },
    ]);
    await ctx.addInitScript(([look, theme]) => {
      try { localStorage.setItem("chaptos:aesthetic:v1", look); localStorage.setItem("chaptos:theme:v1", theme); localStorage.setItem("chaptos:timeline-view", "timeline"); } catch {}
    }, [LOOK, THEME]);
    const p = await ctx.newPage();
    p.on("pageerror", e => errors.push(`${name}: ${String(e).slice(0, 300)}`));
    const writes: string[] = [];
    await stub(p, mode, writes);
    await p.goto(`${BASE}/${SLUG}/timeline`, { waitUntil: "domcontentloaded" });
    await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
    await p.waitForSelector('.tl-row[data-event-id="9101"]', { timeout: 90000 });
    await p.waitForTimeout(1200);
    try { await run(p, dir); } catch (e) { errors.push(`${name} driver: ${String(e).slice(0, 300)}`); await p.screenshot({ path: `${dir}/error.png` }); }
    console.log(name, "writes:", writes.join(", ") || "none");
    await ctx.close();
  }
  await b.close();
  console.log(errors.length ? errors.join("\n") : "no page errors");
})();
