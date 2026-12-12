// Read-only: the timeline's strike-stamp-tear delete (_design/Event Delete Tear Mock.html)
// on the real page. GET /api/calendar is a fixed spine, the delete preview and every
// write are stubbed (the dev DB is prod). Frames per scene in OUT/<scene>/.
// ONLY=tear,undo W=1440 LOOK=paper THEME=ivory tsx --env-file=.env.local scripts/_delete-shot.ts
import { mkdirSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, type Page } from "playwright";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";

const BASE = "http://localhost:3000";
const SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT ?? "_screenshots/delete";
const W = Number(process.env.W ?? 1440), H = Number(process.env.H ?? 900);
const LOOK = process.env.LOOK ?? "paper", THEME = process.env.THEME ?? "ivory";
const ONLY = process.env.ONLY?.split(",");

const day = (n: number) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const at = (date: string, hh: number) => new Date(`${date}T${String(hh).padStart(2, "0")}:00:00-04:00`).toISOString();
const ev = (id: number, title: string, n: number, category: string, hh = 19, mandatory = false, partyEventId: number | null = null) => {
  const date = day(n);
  return { id, title, date, time: null, category, mandatory, location: null, description: null, details: [],
    schedule: { kind: "timed", start: at(date, hh), end: at(date, hh + 2), timeZone: "America/New_York" },
    programmingEventId: null, partyEventId };
};
const SPINE = [
  ev(9101, "Chapter meeting", 1, "chapter", 19, true), ev(9102, "Park cleanup", 3, "service", 9),
  ev(9103, "Welcome back BBQ", 4, "social", 17), ev(9104, "Chapter meeting", 8, "chapter", 19, true),
  ev(9105, "Halloween party", 11, "party", 21, false, 77), ev(9106, "Food bank shift", 13, "service", 13),
  ev(9107, "Chapter meeting", 15, "chapter", 19, true), ev(9108, "Friendsgiving", 18, "social", 18),
  ev(9109, "Chapter meeting", 22, "chapter", 19, true), ev(9110, "Winter formal", 26, "party", 20),
  // alone in its month, so deleting it folds the month header away too
  ev(9111, "Alumni brunch", 50, "social", 11),
];
const PREVIEW = { attendance: 0, excuses: 2, party: { name: "Halloween party", doorRevenue: 412, expenses: 90, completed: false }, serviceMembers: 0, programming: false, blocked: null };

type Mode = { preview?: "ok" | "parties" | "401" | "403" | "404"; previewDelay?: number; del?: "ok" | "500" | "500-once" | "404" | "403" | "offline"; delDelay?: number };
async function stub(p: Page, mode: Mode, writes: string[]) {
  let attempts = 0;
  await p.route(u => u.pathname.startsWith("/api/"), async r => {
    const req = r.request(), url = new URL(req.url()), path = url.pathname, m = req.method();
    if (path === "/api/calendar" && m === "GET" && !url.search) return r.fulfill({ json: SPINE });
    if (path === "/api/calendar/subscription" && m === "GET") return r.fulfill({ json: { timeZone: "America/New_York" } });
    const pv = path.match(/^\/api\/calendar\/(\d+)\/delete-preview$/);
    if (pv && m === "GET") {
      writes.push(`GET preview ${pv[1]}`);
      await new Promise(res => setTimeout(res, mode.previewDelay ?? 120));
      const pm = mode.preview ?? "ok";
      if (pm === "401") return r.fulfill({ status: 401, json: { error: "Not signed in" } });
      if (pm === "403") return r.fulfill({ status: 403, json: { error: "Forbidden" } });
      if (pm === "404") return r.fulfill({ status: 404, json: { error: "Calendar event not found" } });
      const base = Number(pv[1]) === 9105 ? PREVIEW : { ...PREVIEW, excuses: 0, party: null, attendance: 0 };
      return r.fulfill({ json: pm === "parties" ? { ...base, blocked: "MANAGE_PARTIES" } : base });
    }
    if (m === "GET") return r.continue();
    writes.push(`${m} ${path}`);
    if (/^\/api\/calendar\/\d+$/.test(path) && m === "DELETE") {
      attempts++;
      await new Promise(res => setTimeout(res, mode.delDelay ?? 250));
      const dm = mode.del ?? "ok";
      if (dm === "500" || (dm === "500-once" && attempts === 1)) return r.fulfill({ status: 500, json: { error: "Internal error" } });
      if (dm === "404") return r.fulfill({ status: 404, json: { error: "Calendar event not found" } });
      if (dm === "403") return r.fulfill({ status: 403, json: { error: "Managing parties is required" } });
      if (dm === "offline") return r.abort("internetdisconnected");
      return r.fulfill({ status: 204, body: "" });
    }
    return r.abort();
  });
}

async function frames(p: Page, dir: string, times: number[], prefix = "f") {
  const t0 = Date.now();
  for (const t of times) {
    const wait = t - (Date.now() - t0);
    if (wait > 0) await p.waitForTimeout(wait);
    await p.screenshot({ path: `${dir}/${prefix}-${String(t).padStart(4, "0")}.png` });
  }
}
const leftovers = (p: Page) => p.evaluate(() => ({
  pieces: document.querySelectorAll(".tl-piece, .tl-scrap").length,
  ink: document.querySelectorAll(".tl-stamp.off, .tl-strike, .tl-tape").length,
  going: document.querySelectorAll(".tl-row[data-going]").length,
  rows: document.querySelectorAll(".tl-layout .spine > .tl-row").length,
  party: !!document.querySelector('.tl-row[data-event-id="9105"]'),
  toast: document.querySelector(".tl-del-toast")?.textContent?.replace(/\s+/g, " ").trim() ?? null,
  scrollW: document.documentElement.scrollWidth - innerWidth,
}));

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
(async () => {
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const m = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true } });
  await prisma.$disconnect();
  const b = await chromium.launch();
  const errors: string[] = [];

  async function askDelete(p: Page, id = Number(process.env.ID ?? 9105)) {
    // the page settled (tasks and the rest load after the spine), the row in view
    await p.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
    await p.evaluate(i => document.querySelector(`.tl-row[data-event-id="${i}"]`)?.scrollIntoView({ block: "center" }), id);
    await p.waitForTimeout(400);
    await p.click(`.tl-row[data-event-id="${id}"]`);
    await p.waitForSelector(".ev-icon.danger", { state: "visible" });
    await p.waitForTimeout(350);
    await p.click(".ev-icon.danger");
    await p.waitForSelector(".tl-del-slip");
  }

  const scenes: [string, Mode, (p: Page, dir: string, writes: string[]) => Promise<void>][] = [
    ["tear", {}, async (p, dir, writes) => {
      await askDelete(p);
      await p.waitForSelector(".tl-del-slip .ds-chip:not(.wait)");
      await p.waitForTimeout(500);
      await p.screenshot({ path: `${dir}/slip.png` });
      await p.click(".tl-del-slip .ds-btn.go");
      await frames(p, dir, [0, 120, 260, 420, 600, 900, 1250, 1400, 1550, 1750, 2000, 2300, 2700, 3300]);
      console.log("  after tear", JSON.stringify(await leftovers(p)));
      await p.waitForTimeout(6000);
      await p.screenshot({ path: `${dir}/sent.png` });
      console.log("  after send", JSON.stringify(await leftovers(p)), writes.join(" | "));
    }],
    ["undo", {}, async (p, dir, writes) => {
      await askDelete(p);
      await p.waitForSelector(".tl-del-slip .ds-chip:not(.wait)");
      await p.click(".tl-del-slip .ds-btn.go");
      await p.waitForSelector(".tl-del-toast.undo .act");
      await p.waitForTimeout(900);
      await p.screenshot({ path: `${dir}/toast.png` });
      // the toast never sits still (its fuse burns), so Playwright's "stable" check would wait it out
      await p.click(".tl-del-toast.undo .act", { force: true });
      await frames(p, dir, [0, 200, 400, 600, 800, 1000, 1300, 1700, 2300, 3200]);
      console.log("  after undo", JSON.stringify(await leftovers(p)), writes.join(" | "));
    }],
    ["undo-key", {}, async (p, _dir, writes) => {
      await askDelete(p, 9103);
      await p.waitForSelector(".tl-del-slip .ds-chip:not(.wait)");
      await p.click(".tl-del-slip .ds-btn.go");
      await p.waitForTimeout(400);
      await p.keyboard.press("Meta+z");
      await p.waitForTimeout(5000);
      console.log("  after early ⌘Z", JSON.stringify(await leftovers(p)), writes.join(" | "));
    }],
    ["fail-500", { del: "500" }, async (p, dir, writes) => {
      await askDelete(p);
      await p.waitForSelector(".tl-del-slip .ds-chip:not(.wait)");
      await p.click(".tl-del-slip .ds-btn.go");
      await p.waitForSelector(".tl-del-toast.undo .x");
      await p.waitForTimeout(800);
      await p.click(".tl-del-toast.undo .x");
      await frames(p, dir, [0, 600, 1400, 1800, 2200, 2600, 3200, 4200]);
      console.log("  after 500", JSON.stringify(await leftovers(p)), writes.join(" | "));
      await p.click(".tl-del-toast.fail .act");
      await p.waitForTimeout(500);
      await p.screenshot({ path: `${dir}/retry.png` });
    }],
    ["retry-once", { del: "500-once" }, async (p, _dir, writes) => {
      await askDelete(p);
      await p.waitForSelector(".tl-del-slip .ds-chip:not(.wait)");
      await p.click(".tl-del-slip .ds-btn.go");
      await p.waitForSelector(".tl-del-toast.undo .x");
      await p.waitForTimeout(800);
      await p.click(".tl-del-toast.undo .x");
      await p.waitForTimeout(3500);
      console.log("  after 500 then 204", JSON.stringify(await leftovers(p)), writes.join(" | "));
    }],
    ["gone-404", { del: "404" }, async (p, dir, writes) => {
      await askDelete(p);
      await p.waitForSelector(".tl-del-slip .ds-chip:not(.wait)");
      await p.click(".tl-del-slip .ds-btn.go");
      await p.waitForSelector(".tl-del-toast.undo .x");
      await p.waitForTimeout(800);
      await p.click(".tl-del-toast.undo .x");
      await p.waitForTimeout(1800);
      await p.screenshot({ path: `${dir}/gone.png` });
      console.log("  after 404", JSON.stringify(await leftovers(p)), writes.join(" | "));
    }],
    ["blocked-parties", { preview: "parties" }, async (p, dir, writes) => {
      await askDelete(p);
      await p.waitForSelector(".tl-del-slip.blocked");
      await p.waitForTimeout(500);
      await p.screenshot({ path: `${dir}/slip.png` });
      await p.click(".tl-del-slip .ds-btn:not(.go)");
      await p.waitForTimeout(600);
      console.log("  after OK", JSON.stringify(await leftovers(p)), writes.join(" | "));
    }],
    ["blocked-signin", { preview: "401" }, async (p, dir) => {
      await askDelete(p);
      await p.waitForSelector(".tl-del-slip.blocked");
      await p.waitForTimeout(500);
      await p.screenshot({ path: `${dir}/slip.png` });
    }],
    ["pressed-early", { previewDelay: 1500, preview: "parties" }, async (p, dir, writes) => {
      await askDelete(p);
      await p.click(".tl-del-slip .ds-btn.go");
      await p.waitForTimeout(300);
      await p.screenshot({ path: `${dir}/holding.png` });
      await p.waitForSelector(".tl-del-slip.blocked");
      await p.waitForTimeout(400);
      await p.screenshot({ path: `${dir}/blocked.png` });
      console.log("  pressed before the check", JSON.stringify(await leftovers(p)), writes.join(" | "));
    }],
    ["grid", {}, async (p, dir, writes) => {
    // the calendar grid has no spine to tear on: the chip just goes, Undo brings it back
    await p.waitForSelector(".tl-cal-grid .chip");
    await p.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
    await p.click(".tl-cal-grid .chip:has-text('Halloween party')");
    await p.waitForSelector(".ev-icon.danger", { state: "visible" });
    await p.waitForTimeout(400);
    await p.click(".ev-icon.danger");
    await p.waitForSelector(".tl-del-slip .ds-chip:not(.wait)");
    await p.click(".tl-del-slip .ds-btn.go");
    await p.waitForTimeout(700);
    await p.screenshot({ path: `${dir}/gone.png` });
    const chip = () => p.locator(".tl-cal-grid .chip:has-text('Halloween party')").count();
    console.log("  chip after delete", await chip());
    await p.click(".tl-del-toast.undo .act");
    await p.waitForTimeout(600);
    await p.screenshot({ path: `${dir}/back.png` });
    console.log("  chip after undo", await chip(), JSON.stringify(await leftovers(p)), writes.join(" | "));
  }],
  ["reduced", {}, async (p, dir, writes) => {
    await p.emulateMedia({ reducedMotion: "reduce" });
    await askDelete(p);
    await p.waitForSelector(".tl-del-slip .ds-chip:not(.wait)");
    await p.click(".tl-del-slip .ds-btn.go");
    await p.waitForTimeout(150);
    await p.screenshot({ path: `${dir}/after.png` });
    console.log("  reduced, right after", JSON.stringify(await leftovers(p)));
    await p.click(".tl-del-toast.undo .act");
    await p.waitForTimeout(300);
    console.log("  reduced, after undo", JSON.stringify(await leftovers(p)), writes.join(" | "));
  }],
  ["esc", {}, async (p, _dir, writes) => {
    await askDelete(p);
    const focused = await p.evaluate(() => document.activeElement?.textContent);
    await p.keyboard.press("Escape");
    await p.waitForTimeout(400);
    console.log("  focus on open:", focused, "| slip after Esc:", await p.locator(".tl-del-slip").count(), JSON.stringify(await leftovers(p)), writes.join(" | "));
  }],
  ["lonely-month", {}, async (p, dir, writes) => {
      // the last event of its month: its header folds away with it
      const id = 9111;
      await p.waitForLoadState("networkidle", { timeout: 20000 }).catch(() => {});
      // further-out months fold into a bar until asked for
      const bar = p.locator(".past-bar.ahead").last();
      if (await bar.count()) { await bar.click(); await p.waitForTimeout(500); }
      await askDelete(p, id);
      await p.waitForSelector(".tl-del-slip .ds-chip:not(.wait)");
      await p.click(".tl-del-slip .ds-btn.go");
      await frames(p, dir, [0, 1300, 1700, 1900, 2100, 2400, 3000]);
      console.log("  lonely month", JSON.stringify(await leftovers(p)), writes.join(" | "));
    }],
  ];

  for (const [name, mode, run] of scenes) {
    if (ONLY && !ONLY.includes(name)) continue;
    const dir = `${OUT}/${name}`;
    mkdirSync(dir, { recursive: true });
    const ctx = await b.newContext({ viewport: { width: W, height: H }, hasTouch: W < 700 });
    await ctx.addCookies([
      { name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(m.brotherId), url: BASE },
      { name: "active_org_id", value: String(org.id), url: BASE },
    ]);
    await ctx.addInitScript(([look, theme, view]) => {
      try { localStorage.setItem("chaptos:aesthetic:v1", look); localStorage.setItem("chaptos:theme:v1", theme); localStorage.setItem("chaptos:timeline-view", view); } catch {}
    }, [LOOK, THEME, name === "grid" ? "calendar" : "timeline"]);
    const p = await ctx.newPage();
    p.on("pageerror", e => errors.push(`${name}: ${String(e).slice(0, 300)}`));
    p.on("console", msg => { if (msg.type() === "error" && !/Failed to load resource|calendar|net::ERR/i.test(msg.text())) errors.push(`${name} console: ${msg.text().slice(0, 200)}`); });
    const writes: string[] = [];
    await stub(p, mode, writes);
    await p.goto(`${BASE}/${SLUG}/timeline`, { waitUntil: "domcontentloaded" });
    await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
    await p.waitForSelector(name === "grid" ? ".tl-cal-grid" : '.tl-row[data-event-id="9101"]', { timeout: 90000 });
    await p.waitForTimeout(1200);
    try { await run(p, dir, writes); } catch (e) { errors.push(`${name} driver: ${String(e).slice(0, 300)}`); await p.screenshot({ path: `${dir}/error.png` }); }
    console.log(name, "writes:", writes.join(", ") || "none");
    await ctx.close();
  }
  await b.close();
  console.log(errors.length ? errors.join("\n") : "no page errors");
})();
