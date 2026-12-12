// Read-only: dashboard Quick actions → Request Reimbursement → Treasury form. Non-GET to /api/reimbursements is aborted.
// tsx --env-file=.env.local scripts/_reimburse-qa-shot.ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium } from "playwright";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const BASE = "http://localhost:3000", SLUG = "lpe", OUT = "/private/tmp/claude-501/-Users-thalhat-figurints/ffc943bb-3d13-4a0c-8c8a-6a72793037c5/scratchpad";
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
(async () => {
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const m = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true } });
  await prisma.$disconnect();
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addCookies([{ name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(m.brotherId), url: BASE }, { name: "active_org_id", value: String(org.id), url: BASE }]);
  const p = await ctx.newPage();
  await p.route(/\/api\/reimbursements/, r => r.request().method() === "GET" ? r.continue() : r.abort());
  await p.goto(`${BASE}/${SLUG}`, { waitUntil: "domcontentloaded" });
  await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }).catch(() => {});
  await p.waitForSelector(".ba-qa-btn", { timeout: 60000 }); await p.waitForTimeout(8000);
  await p.getByText(/^Not now/).click({ timeout: 5000 }).catch(() => {}); await p.waitForTimeout(800);
  await p.keyboard.press("Escape"); await p.waitForTimeout(500);
  await p.click(".ba-qa-btn", { force: true }); await p.waitForTimeout(500);
  await p.screenshot({ path: `${OUT}/qa-menu.png` });
  await p.getByRole("menuitem", { name: /Request Reimbursement/ }).click({ force: true });
  await p.waitForURL(/treasury/, { timeout: 60000 }); await p.waitForTimeout(6000);
  await p.getByText(/^Not now/).click({ timeout: 5000 }).catch(() => {}); await p.waitForTimeout(800);
  console.log("url", p.url());
  await p.screenshot({ path: `${OUT}/qa-treasury.png` });
  await b.close();
})();
