// Read-only: (1) member on unopened books (treasury/transactions/parties stubbed empty)
// sees the reimbursement section under the lock; (2) phone Create → Reimbursement while
// already on /treasury opens the form. Non-GET to /api/reimbursements is aborted.
// tsx --env-file=.env.local scripts/_reimburse-gaps-shot.ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, type Page } from "playwright";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const BASE = "http://localhost:3000", SLUG = "lpe", OUT = "_screenshots/reimburse";
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
async function dismissTerms(p: Page) { await p.getByText(/^Not now/).click({ timeout: 4000 }).catch(() => {}); await p.waitForTimeout(600); }
(async () => {
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const admin = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true } });
  const member = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: false, archivedAt: null, brother: { roles: { none: {} } } }, select: { brotherId: true } }).catch(() => prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: false }, select: { brotherId: true } }));
  await prisma.$disconnect();
  const b = await chromium.launch();
  async function ctxFor(id: number, w: number) {
    const ctx = await b.newContext({ viewport: { width: w, height: 900 } });
    await ctx.addCookies([{ name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(id), url: BASE }, { name: "active_org_id", value: String(org.id), url: BASE }]);
    const p = await ctx.newPage();
    await p.route(/\/api\/reimbursements/, r => r.request().method() === "GET" ? r.continue() : r.abort());
    return { ctx, p };
  }
  { // 1 · member, unopened books
    const { ctx, p } = await ctxFor(member.brotherId, 1440);
    await p.route(/\/api\/treasury(\?.*)?$/, r => r.fulfill({ json: { balance: 0, projected: 0, trend: [], openingBalance: null } }));
    await p.route(/\/api\/(transactions|parties)(\?.*)?$/, r => r.request().method() === "GET" ? r.fulfill({ json: [] }) : r.abort());
    await p.goto(`${BASE}/${SLUG}/treasury`, { waitUntil: "domcontentloaded" });
    await p.waitForSelector(".tr-locked", { timeout: 60000 }).catch(async e => { await p.screenshot({ path: `${OUT}/fail.png` }); throw e; }); await p.waitForTimeout(2500); await dismissTerms(p);
    console.log("locked reimb section", await p.locator(".tr-locked-reimb").count());
    await p.screenshot({ path: `${OUT}/member-locked.png`, fullPage: true });
    await ctx.close();
  }
  { // 2 · phone, already on treasury
    const { ctx, p } = await ctxFor(admin.brotherId, 390);
    await p.goto(`${BASE}/${SLUG}/treasury`, { waitUntil: "domcontentloaded" });
    await p.waitForSelector(".mtb-create", { timeout: 90000 }); await p.waitForTimeout(4000); await dismissTerms(p);
    await p.click(".mtb-create"); await p.waitForTimeout(700);
    await p.getByRole("button", { name: /Reimbursement/ }).last().click(); await p.waitForTimeout(1200);
    console.log("url", p.url(), "form", await p.getByText("Submit Reimbursement").count());
    await p.screenshot({ path: `${OUT}/phone-on-treasury.png` });
    await ctx.close();
  }
  await b.close();
})();
