// Day-one /service check: stubs GET /api/service-events to [] so any org renders the
// empty state. Read-only (the form is opened, never submitted). MEMBER=1 views as a non-admin.
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium } from "playwright";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const BASE = "http://localhost:3000";
const SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT ?? "_screenshots/svc";
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
(async () => {
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const admin = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true } });
  const member = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: false, archivedAt: null }, select: { brotherId: true } });
  await prisma.$disconnect();
  const b = await chromium.launch();
  const runs: [string, number, string, number][] = [["officer", admin.brotherId, "ivory", 1440], ["officer", admin.brotherId, "dusk", 1440], ["officer", admin.brotherId, "ivory", 390], ["member", member.brotherId, "ivory", 1440]];
  for (const [who, id, theme, w] of runs) {
    const ctx = await b.newContext({ viewport: { width: w, height: 900 } });
    await ctx.addCookies([{ name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(id), url: BASE }, { name: "active_org_id", value: String(org.id), url: BASE }]);
    await ctx.addInitScript(([t]) => { try { localStorage.setItem("chaptos:aesthetic:v1", "paper"); localStorage.setItem("chaptos:theme:v1", t); } catch {} }, [theme]);
    const p = await ctx.newPage();
    await p.route(/\/api\/service-events(\?.*)?$/, r => r.request().method() === "GET" ? r.fulfill({ json: [] }) : r.abort());
    await p.goto(`${BASE}/${SLUG}/service`, { waitUntil: "domcontentloaded" });
    await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
    await p.waitForSelector(".psv-d1", { timeout: 60000 }); await p.waitForSelector(".sb-org-name, .sidebar-org-name, [class*=org-name]", { timeout: 30000 }).catch(() => {});
    await p.waitForTimeout(2500);
    await p.getByText("Not now", { exact: false }).first().click({ timeout: 3000 }).catch(() => {}); await p.waitForTimeout(600);
    const ov = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    console.log(who, theme, w, "overflow", ov, "cta", await p.locator(".psv-d1-cta").count(), "note", await p.locator(".psv-d1-note").count());
    await p.screenshot({ path: `${OUT}/d1-${who}-${theme}-${w}.png`, fullPage: w < 600 });
    if (who === "officer" && theme === "ivory" && w === 1440) {
      await p.keyboard.press("Escape"); await p.waitForTimeout(400); await p.click(".psv-d1-cta .psv-btn"); await p.waitForTimeout(800);
      await p.screenshot({ path: `${OUT}/d1-form.png` });
    }
    await ctx.close();
  }
  await b.close();
})();
