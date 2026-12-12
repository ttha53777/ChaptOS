// Read-only: the timeline's close-fly-stamp (_design/Event Add Stamp Mock.html) on
// the real page. GET /api/calendar is a fixed spine and every write is stubbed
// (the dev DB is prod). Frames per scene in OUT/<scene>/.
// ONLY=add,fail-fast W=1440 tsx --env-file=.env.local scripts/_landing-shot.ts
import { mkdirSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, type Page } from "playwright";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";

const BASE = "http://localhost:3000";
const SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT ?? "_screenshots/landing";
const W = Number(process.env.W ?? 1440), H = Number(process.env.H ?? 900);
const ONLY = process.env.ONLY?.split(",");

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
  ev(9105, "Halloween party", 11, "party", 21), ev(9106, "Food bank shift", 13, "service", 13),
  ev(9107, "Chapter meeting", 15, "chapter", 19, true), ev(9108, "Friendsgiving", 18, "social", 18),
  ev(9109, "Chapter meeting", 22, "chapter", 19, true), ev(9110, "Winter formal", 26, "party", 20),
];

type Mode = { post?: "ok" | "fail-date" | "offline"; postDelay?: number };
async function stub(p: Page, mode: Mode, writes: string[]) {
  await p.route(u => u.pathname.startsWith("/api/"), async r => {
    const req = r.request(), url = new URL(req.url()), path = url.pathname, m = req.method();
    if (path === "/api/calendar" && m === "GET" && !url.search) return r.fulfill({ json: SPINE });
    if (path === "/api/calendar/subscription" && m === "GET") return r.fulfill({ json: { timeZone: "America/New_York" } });
    if (m === "GET") return r.continue();
    writes.push(`${m} ${path}`);
    const body = req.postDataJSON?.() ?? {};
    if (path === "/api/calendar" && m === "POST") {
      await new Promise(res => setTimeout(res, mode.postDelay ?? 300));
      if (mode.post === "fail-date") return r.fulfill({ status: 400, json: { error: "That date is outside this term (Aug 24 – Dec 18). Pick a date inside it, or start next term first.", code: "VALIDATION", details: { code: "DATE_OUTSIDE_SEMESTER" } } });
      if (mode.post === "offline") return r.abort("internetdisconnected");
      return r.fulfill({ json: { id: 9900, ...body } });
    }
    const pm = path.match(/^\/api\/calendar\/(\d+)$/);
    if (pm && m === "PATCH") {
      const base = SPINE.find(e => e.id === Number(pm[1]));
      return r.fulfill({ json: { ...base, ...body } });
    }
    return r.abort();
  });
}

async function frames(p: Page, dir: string, times: number[]) {
  const t0 = Date.now();
  for (const t of times) {
    const wait = t - (Date.now() - t0);
    if (wait > 0) await p.waitForTimeout(wait);
    await p.screenshot({ path: `${dir}/f-${String(t).padStart(4, "0")}.png` });
  }
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
(async () => {
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const m = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true } });
  await prisma.$disconnect();
  const b = await chromium.launch();
  const errors: string[] = [];

  const scenes: [string, Mode, (p: Page, dir: string) => Promise<void>][] = [
    ["add", {}, async (p, dir) => {
      await openAdd(p, "Homecoming Tailgate", day(9));
      await p.click(".cef-p1 button[type=submit]");
      await frames(p, dir, [0, 150, 300, 450, 600, 700, 900, 1300, 2000, 3600]);
    }],
    ["add-far", {}, async (p, dir) => {
      await openAdd(p, "Toy drive", day(27));
      await p.click(".cef-p1 button[type=submit]");
      await frames(p, dir, [0, 200, 400, 600, 900, 3600]);
    }],
    ["edit", {}, async (p, dir) => {
      await openEdit(p, 9105);
      await p.fill("#event-title", "Halloween costume party");
      await p.click(".cef-p1 button[type=submit]");
      await frames(p, dir, [0, 200, 400, 560, 800, 1200, 2600]);
    }],
    ["edit-move", {}, async (p, dir) => {
      await openEdit(p, 9102);
      await p.fill(".sched-date", day(16));
      await p.click(".cef-p1 button[type=submit]");
      await frames(p, dir, [0, 300, 480, 700, 900, 1100, 1400, 1700, 2100, 3600]);
    }],
    ["edit-none", {}, async (p, dir) => {
      await openEdit(p, 9104);
      await p.click(".cef-p1 button[type=submit]");
      await frames(p, dir, [0, 90, 400]);
    }],
    ["fail-fast", { post: "fail-date", postDelay: 1250 }, async (p, dir) => {
      await openAdd(p, "New Year's party", day(10));
      await p.click(".cef-p1 button[type=submit]");
      await frames(p, dir, [0, 700, 1300, 1500, 1900, 2300, 2500, 2700, 3000, 3600]);
    }],
    ["fail-mid", { post: "offline", postDelay: 200 }, async (p, dir) => {
      await openAdd(p, "Car wash", day(6));
      await p.click(".cef-p1 button[type=submit]");
      await frames(p, dir, [0, 400, 700, 1100, 1500, 2000, 2600]);
    }],
    ["fail-late", { post: "offline", postDelay: 4200 }, async (p, dir) => {
      await openAdd(p, "Pancake breakfast", day(12));
      await p.click(".cef-p1 button[type=submit]");
      await frames(p, dir, [0, 3000, 4300, 4700, 5200, 5800]);
      await p.click(".tl-fail-toast .reopen");
      await p.waitForTimeout(700);
      await p.screenshot({ path: `${dir}/reopened.png` });
    }],
  ];

  async function openAdd(p: Page, title: string, date: string) {
    await p.click(".tl-add-btn:not(.ghost)");
    await p.waitForSelector("#event-title");
    await p.fill("#event-title", title);
    await p.fill(".sched-date", date);
    const times = p.locator(".sched-inline input[type=time]");
    await times.nth(0).fill("18:00");
    await times.nth(1).fill("21:00");
    await p.waitForSelector(".cef-cat", { timeout: 30000 });
    await p.locator(".cef-cat", { hasText: "Social" }).first().click().catch(() => {});
    await p.waitForTimeout(500);
  }
  async function openEdit(p: Page, id: number) {
    await p.click(`.tl-row[data-event-id="${id}"]`);
    await p.waitForSelector(".ev-icon[title='Edit event']");
    await p.click(".ev-icon[title='Edit event']");
    await p.waitForSelector("#event-title");
    await p.waitForTimeout(500);
  }

  for (const [name, mode, run] of scenes) {
    if (ONLY && !ONLY.includes(name)) continue;
    const dir = `${OUT}/${name}`;
    mkdirSync(dir, { recursive: true });
    const ctx = await b.newContext({ viewport: { width: W, height: H } });
    await ctx.addCookies([
      { name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(m.brotherId), url: BASE },
      { name: "active_org_id", value: String(org.id), url: BASE },
    ]);
    await ctx.addInitScript(() => {
      try { localStorage.setItem("chaptos:aesthetic:v1", "paper"); localStorage.setItem("chaptos:theme:v1", "ivory"); localStorage.setItem("chaptos:timeline-view", "timeline"); } catch {}
    });
    const p = await ctx.newPage();
    p.on("pageerror", e => errors.push(`${name}: ${String(e).slice(0, 300)}`));
    p.on("console", msg => { if (msg.type() === "error" && !/Failed to load resource|calendar/i.test(msg.text())) errors.push(`${name} console: ${msg.text().slice(0, 200)}`); });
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
