// Read-only: chapter → Settings edit (stubbed) → chapter, all client-side; does Add meeting see the new term end?
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../app/generated/prisma/client";
import { chromium, type Page } from "playwright";
import { DEV_IMPERSONATE_COOKIE, signImpersonation } from "../lib/auth/dev-bypass";
const BASE = process.env.BASE ?? "http://localhost:3001", SLUG = "lpe";
let END = "2028-12-30";
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL! }) });
async function termPill(p: Page) {
  await p.locator("button.mt-add-btn:not(.mt-tpl-btn)").first().click();
  await p.locator(".cef-sheet input[type=date]").first().fill("2026-10-26");
  await p.locator(".cef-r:has-text('Repeat') .cef-sw").first().click();
  const t = await p.locator(".cef-pick").first().textContent();
  await p.keyboard.press("Escape");
  return t;
}
(async () => {
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: SLUG }, select: { id: true } });
  const m = await prisma.membership.findFirstOrThrow({ where: { organizationId: org.id, isOrgAdmin: true }, select: { brotherId: true } });
  await prisma.$disconnect();
  const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1280, height: 900 } });
  await ctx.addCookies([{ name: DEV_IMPERSONATE_COOKIE, value: signImpersonation(m.brotherId), url: BASE }, { name: "active_org_id", value: String(org.id), url: BASE }]);
  const p = await ctx.newPage();
  await p.route(u => u.pathname.startsWith("/api/"), async r => {
    const req = r.request(), path = new URL(req.url()).pathname, meth = req.method();
    if (path === "/api/semesters" && meth === "GET") return r.fulfill({ json: [{ id: 15, label: "Fall 2026", startDate: "2026-08-22", endDate: END, isActive: true }] });
    if (path === "/api/auth/me" && process.env.STUB_ME) return r.fulfill({ json: { id: 3, name: "Officer", role: "President", isAdmin: true, email: "o@example.com", avatarUrl: null, hasCustomAvatar: false, org: null, orgId: org.id, memberships: [], permissions: 0x3fffffff, maxRank: null, roles: [] } });
    if (meth === "GET") return r.continue();
    if (path === "/api/semesters/15" && meth === "PATCH") { const body = JSON.parse(req.postData() ?? "{}"); END = body.endDate; return r.fulfill({ json: { id: 15, isActive: true, ...body } }); }
    return r.abort();
  });
  await p.goto(`${BASE}/org/${SLUG}/chapter`);
  await p.locator("button.mt-add-btn:not(.mt-tpl-btn)").first().waitFor({ timeout: 30000 });
  console.log("before:", await termPill(p));
  await p.evaluate(s => (window as any).next.router.push(`/org/${s}/settings?section=semesters`), SLUG);
  await p.getByRole("button", { name: "Edit", exact: true }).first().click();
  await p.locator('input[type="date"]').nth(1).fill("2026-12-30");
  await p.getByRole("button", { name: "Save" }).click();
  await p.getByText("2026-08-22 – 2026-12-30").waitFor();
  await p.evaluate(s => (window as any).next.router.push(`/org/${s}/chapter`), SLUG);
  await p.locator("button.mt-add-btn:not(.mt-tpl-btn)").first().waitFor({ timeout: 30000 });
  console.log("full reloads:", await p.evaluate(() => performance.getEntriesByType("navigation").length));
  console.log("after:", await termPill(p));
  await b.close();
})();
