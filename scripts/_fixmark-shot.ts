// Read-only check of the "Fix a mark" sheet during a live window. Stubs the live
// window + sheet reads and swallows the POST (dev DB = prod, nothing is written).
// tsx --env-file=.env.local scripts/_fixmark-shot.ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium } from "playwright";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const BASE = "http://localhost:3000", SLUG = process.env.SLUG ?? "lpe", OUT = "_screenshots/fixmark";
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
(async () => {
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const m = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true } });
  const ev = await prisma.calendarEvent.findFirstOrThrow({ where: { organizationId: org.id, mandatory: true }, orderBy: { date: "desc" } });
  const roster = await prisma.membership.findMany({ where: { organizationId: org.id, archivedAt: null }, select: { brotherId: true }, orderBy: { brotherId: "asc" } });
  await prisma.$disconnect();
  const ids = roster.map(r => r.brotherId);
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 } });
  await ctx.addCookies([
    { name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(m.brotherId), url: BASE },
    { name: "active_org_id", value: String(org.id), url: BASE },
  ]);
  await ctx.addInitScript(() => { try { localStorage.setItem("chaptos:aesthetic:v1", "paper"); } catch {} });
  const p = await ctx.newPage();
  const now = Date.now();
  await p.route("**/api/attendance/live", r => r.fulfill({ json: {
    event: { id: ev.id, title: ev.title, date: ev.date, time: ev.time, schedule: ev.schedule, location: ev.location, mandatory: true },
    state: "open", openedAt: new Date(now - 4 * 60e3).toISOString(), closedAt: null, closedByName: null,
    msRemaining: 50 * 60e3, presentCount: 3, eligibleCount: ids.length, recent: [],
    me: { checkedIn: false, checkedInAt: null, excuse: null },
  } }));
  let reads = 0;
  await p.route(new RegExp(`/api/attendance/${ev.id}$`), r => {
    reads++;
    // A fourth member taps in after the sheet opened.
    const here = reads === 1 ? ids.slice(0, 3) : ids.slice(0, 4);
    r.fulfill({ json: {
      excused: [], unexcused: [], exempt: [], checkInOpen: true,
      attended: here.map((id, i) => ({ brotherId: id, brotherName: "x", at: new Date(now - (4 - i) * 60e3).toISOString() })),
    } });
  });
  let posted: unknown = null;
  await p.route("**/api/attendance", r => {
    if (r.request().method() === "POST") { posted = r.request().postDataJSON(); return r.fulfill({ status: 500, json: { error: "stubbed" } }); }
    return r.continue();
  });
  await p.goto(`${BASE}/org/${SLUG}`, { waitUntil: "domcontentloaded" });
  await p.addStyleTag({ content: "nextjs-portal{display:none!important} .ui-modal:has(.tg){display:none!important}" }).catch(() => {});
  await p.waitForSelector("section.live", { timeout: 90000 });
  await p.waitForTimeout(2000);
  const btn = p.locator("section.live .live-alt", { hasText: "Fix a mark" });
  console.log("Fix a mark button:", await btn.count());
  await p.locator("section.live").screenshot({ path: `${OUT}/01-band.png` });
  await p.screenshot({ path: `${OUT}/01b-page.png` });
  await btn.first().click();
  await p.waitForSelector("text=Not checked in yet", { timeout: 20000 });
  await p.waitForTimeout(600);
  await p.screenshot({ path: `${OUT}/02-sheet.png` });
  await p.waitForTimeout(6500); // one poll
  console.log("reads after poll:", reads);
  await p.screenshot({ path: `${OUT}/03-after-poll.png` });
  // Officer ticks the 6th member (no phone).
  await p.locator(".ui-modal input[type=checkbox]").nth(5).click();
  await p.waitForTimeout(400);
  await p.screenshot({ path: `${OUT}/04-marked.png` });
  console.log("save label:", await p.locator(".ui-modal button[type=submit]").innerText());
  await p.locator(".ui-modal button[type=submit]").click();
  await p.waitForTimeout(1500);
  console.log("POST body:", JSON.stringify(posted), "expected brother", ids[5]);
  await b.close();
})();
