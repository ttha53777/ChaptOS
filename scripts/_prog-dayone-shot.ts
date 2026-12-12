// Read-only: stubs GET /api/programming to [] so any org renders Programming's day one.
// ROLE=admin|member THEME=ivory|dusk AES=paper|ledger W=1440 OUT=dir
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium } from "playwright";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const BASE = "http://localhost:3000", SLUG = process.env.SLUG ?? "lpe";
const OUT = process.env.OUT ?? "_screenshots/prog", THEME = process.env.THEME ?? "ivory", AES = process.env.AES ?? "paper";
const W = Number(process.env.W ?? 1440), ADMIN = (process.env.ROLE ?? "admin") === "admin";
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
(async () => {
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const m = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: ADMIN, archivedAt: null }, select: { brotherId: true } });
  await prisma.$disconnect();
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: W, height: 900 } });
  await ctx.addCookies([
    { name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(m.brotherId), url: BASE },
    { name: "active_org_id", value: String(org.id), url: BASE },
  ]);
  await ctx.addInitScript(([aes, theme]) => {
    try { localStorage.setItem("chaptos:aesthetic:v1", aes); localStorage.setItem("chaptos:theme:v1", theme); } catch {}
  }, [AES, THEME]);
  await ctx.route("**/api/programming", r => r.request().method() === "GET" ? r.fulfill({ json: [] }) : r.abort());
  const p = await ctx.newPage();
  await p.goto(`${BASE}/${SLUG}/events`, { waitUntil: "domcontentloaded" });
  await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
  await p.waitForSelector(AES === "paper" ? ".ev-d1" : ".ev-empty", { timeout: 90000 });
  await p.waitForSelector(AES === "paper" ? ".ev-d1-cta, .ev-d1-note" : ".ev-empty", { timeout: 90000 });
  await p.waitForTimeout(2500);
  // first-run notices (Ask Chapt disclaimer etc.) sit over the page; close them
  for (let i = 0; i < 3; i++) { await p.keyboard.press("Escape"); await p.waitForTimeout(300); }
  const o = await p.evaluate(() => [document.documentElement.scrollWidth - innerWidth, (document.querySelector("main") as HTMLElement).scrollWidth - (document.querySelector("main") as HTMLElement).clientWidth]);
  console.log("overflow", o);
  const tag = `${AES}-${ADMIN ? "admin" : "member"}-${THEME}-${W}`;
  await p.screenshot({ path: `${OUT}/d1-${tag}.png` });
  if (ADMIN && AES === "paper") {
    await p.click(".ev-d1-cta .ev-add"); await p.waitForTimeout(800);
    await p.screenshot({ path: `${OUT}/d1-${tag}-composer.png` });
  }
  await b.close();
})();
